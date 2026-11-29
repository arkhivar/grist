// Each widget captures its grouping fields at click time and reconciles saved IDs
// against its own Grist selection. Pending rows stay outside editing and history.
const lessonFooterGroups = new WeakMap();
const lessonPreviews = new Set();
const lessonWriteQueue = [];
let lessonPreviewId = 0;
let lessonSaving = false;
let lastLessonClick = 0;

function lessonWritesActive(selectionKey) {
  for (const entry of lessonPreviews) {
    if (selectionKey === undefined || entry.selection === selectionKey) return true;
  }
  return false;
}

function lessonPreviewHtml(entry, cols) {
  const copy = entry.duplicateOf;
  const status = copy ? 'Duplicating lesson' : 'Saving lesson';
  const cells = cols.map(col => {
    const show = Object.hasOwn(entry.preview, col) && (!copy || writableColumnIds.includes(col));
    const value = show ? renderCell(entry.preview[col], col, entry.preview) : '';
    const alignment = isNumericDisplayColumn(col) ? ' class="cell-number"' : '';
    return `<td${alignment}><span class="cell-display-value">${value}</span></td>`;
  }).join('');
  return `<tr class="pending-lesson" data-lesson-preview="${entry.previewId}" aria-label="${status}" aria-busy="true"`
    + (copy ? ` data-duplicate-of="${copy}"` : '') + '>'
    + `<td class="pending-lesson-status" title="${status}" aria-hidden="true">…</td>`
    + cells + '<td></td></tr>';
}

function groupLessonPreviews(group, cols) {
  const previews = { footer: '', afterRow: new Map() };
  if (!lessonPreviews.size) return previews;
  const ids = new Set(group.records.map(row => Number(row.id)));
  for (const entry of lessonPreviews) {
    if (entry.selection !== lessonSource.selection || entry.view !== lessonSource.view || ids.has(entry.id)) continue;
    if (entry.duplicateOf && ids.has(entry.duplicateOf)) {
      const earlier = previews.afterRow.get(entry.duplicateOf) || '';
      previews.afterRow.set(entry.duplicateOf, earlier + lessonPreviewHtml(entry, cols));
    } else if (!entry.duplicateOf && entry.groupKey === group.key) {
      previews.footer += lessonPreviewHtml(entry, cols);
    }
  }
  return previews;
}

function finishLessonPreviews(entries, repainting = false) {
  const removed = new Set();
  for (const entry of entries) {
    if (lessonPreviews.delete(entry) && !repainting) removed.add(String(entry.previewId));
  }
  if (removed.size) {
    for (const row of content.querySelectorAll('tr[data-lesson-preview]')) {
      if (removed.has(row.dataset.lessonPreview)) row.remove();
    }
  }
}

function applyCreatedLessons(records, entries) {
  const offsets = new Map();
  for (const scroller of content.querySelectorAll('.group .scroll-inner')) {
    if (scroller.scrollTop) offsets.set(scroller.closest('.group').dataset.groupKey, scroller.scrollTop);
  }
  const button = document.activeElement?.closest('.group-add-row, button[data-act="dup"]');
  const buttonTop = button?.getBoundingClientRect().top;
  const groupKey = button?.closest('.group').dataset.groupKey;
  // Keyboard navigation can scroll the app's clipped outer container as well as the grid.
  const appScrollTop = groupedApp.scrollTop;
  finishLessonPreviews(entries, true);
  applyIncomingRecords(records, false, () => lessonSource.beforeRender?.(entries));
  groupedApp.scrollTop = appScrollTop;
  for (const group of content.querySelectorAll('.group')) {
    const scroller = group.querySelector('.scroll-inner');
    if (!scroller) continue;
    const offset = offsets.get(group.dataset.groupKey);
    if (offset) scroller.scrollTop = offset;
    if (group.dataset.groupKey !== groupKey) continue;
    const control = button.dataset.act === 'dup'
      ? group.querySelector(`button[data-act="dup"][data-id="${button.dataset.id}"]`)
      : group.querySelector('.group-add-row');
    if (!control) continue;
    control.focus({ preventScroll: true });
    // Preserve the active button's screen position across the authoritative repaint.
    if (scroller.scrollHeight > scroller.clientHeight)
      scroller.scrollTop += control.getBoundingClientRect().top - buttonTop;
    widgetScroll.scrollTop += control.getBoundingClientRect().top - buttonTop;
  }
}

function queueLesson(button) {
  if (cellHistoryBusy) throw new Error('Finish the current edit before adding a lesson.');
  const group = lessonFooterGroups.get(button);
  const context = getAddRowContext(group);
  if (!context.enabled) throw new Error(context.reason);
  const { fields, preview, ready } = lessonSource.capture(group, context);
  const entry = { fields, preview, previewId: ++lessonPreviewId, tableId: selectedTableId,
    selection: lessonSource.selection, view: lessonSource.view, groupKey: group.key };
  // Start resolving the original student at click time, even when earlier writes are still pending.
  if (ready) entry.ready = ready.then(values => { entry.fields = values; });
  // Append below the control so the next click can land at the same position.
  const cols = orderedDisplayColumns(parseGroupBy(groupBy).col);
  button.closest('tfoot').insertAdjacentHTML('beforeend', lessonPreviewHtml(entry, cols));
  enqueueLessonWrites([entry]);
}

function queueDuplicateLessons(ids, onSaved, sourceRow) {
  const selected = new Set(ids.map(validRecordId));
  const records = allRecords.filter(row => selected.has(Number(row.id)));
  if (!records.length || records.length !== selected.size)
    throw new Error('A selected lesson is no longer available.');
  const original = new Map(records.map(row => [Number(row.id), row]));
  const visible = sourceRow ? [sourceRow] : content.querySelectorAll('tr[data-record-id]');
  const rows = new Map(Array.from(visible, row => [Number(row.dataset.recordId), row]));
  const cols = orderedDisplayColumns(parseGroupBy(groupBy).col);
  // One fresh read represents this entire gesture. A missing source cancels the whole selection.
  const read = readDuplicateLessonFields([...selected]);
  const entries = [...selected].map(id => {
    const entry = { duplicateOf: id, preview: original.get(id), previewId: ++lessonPreviewId,
      selection: lessonSource.selection, view: lessonSource.view };
    entry.ready = read.then(({ tableId, fieldsById }) => {
      entry.tableId = tableId;
      entry.fields = fieldsById.get(id);
    });
    let anchor = rows.get(id);
    if (anchor) {
      while (anchor.nextElementSibling?.dataset.duplicateOf === String(id)) anchor = anchor.nextElementSibling;
      anchor.insertAdjacentHTML('afterend', lessonPreviewHtml(entry, cols));
    }
    return entry;
  });
  entries[0].onSaved = onSaved;
  enqueueLessonWrites(entries);
}

function enqueueLessonWrites(entries) {
  for (const entry of entries) {
    if (entry.ready) entry.ready = entry.ready.catch(error => { entry.prepareError = error; });
    lessonPreviews.add(entry);
    lessonWriteQueue.push(entry);
  }
  lastLessonClick = Date.now();
  updateCellHistoryControls();
  if (!lessonSaving) void saveQueuedLessons();
}

function reportLessonWriteFailure(entries, error) {
  finishLessonPreviews(entries);
  const action = entries.every(entry => entry.duplicateOf) ? 'Duplicate' : 'Add row';
  showToast(actionErrorMessage(action, error));
}

async function writeLessonBatch(batch, saved) {
  if (batch.some(entry => entry.ready)) {
    await Promise.all(batch.map(entry => entry.ready));
    const failed = batch.filter(entry => entry.prepareError);
    if (failed.length) {
      reportLessonWriteFailure(failed, failed[0].prepareError);
      batch = batch.filter(entry => !entry.prepareError);
      if (!batch.length) return;
    }
  }
  const actions = batch.map(entry => ['AddRecord', entry.tableId, null, entry.fields]);
  const result = await grist.docApi.applyUserActions(actions, { parseStrings: false });
  const ids = Array.isArray(result?.retValues) ? result.retValues.map(Number) : [];
  if (ids.length !== batch.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0)
      || new Set(ids).size !== ids.length) {
    // Grist may already have applied the actions. Read back the current selection without resending them.
    if (batch.some(entry => entry.selection === lessonSource.selection)) lessonSource.refreshAfterMissingIds();
    throw new Error('Grist returned an incomplete list of created lesson IDs. Refreshing Attendance.');
  }
  batch.forEach((entry, index) => {
    entry.id = ids[index];
    const { tableId, id, fields } = entry;
    if (!entry.duplicateOf) rememberHistoryEntry({ kind: 'create', label: 'Add row', tableId, id, fields });
    if (!saved.has(entry.selection)) saved.set(entry.selection, []);
    saved.get(entry.selection).push(entry);
  });
  for (const entry of batch) entry.onSaved?.();
  recordActionDiagnostic(batch.every(entry => entry.duplicateOf) ? 'Duplicate' : 'Add row', 'ok',
    `lessons=${ids.join(',')}`);
}

async function saveQueuedLessons() {
  lessonSaving = true;
  try {
    while (lessonWriteQueue.length) {
      const saved = new Map();
      do {
        const batch = lessonWriteQueue.splice(0);
        try {
          await writeLessonBatch(batch, saved);
        } catch (error) {
          reportLessonWriteFailure(batch, error);
        }
        // Let fast successive clicks share one snapshot even on a local Grist server.
        // Slow remote writes already leave this interval open for further clicks.
        const remaining = lastLessonClick + 220 - Date.now();
        if (!lessonWriteQueue.length && saved.size && remaining > 0 && batch.some(entry => !entry.duplicateOf))
          await new Promise(resolve => setTimeout(resolve, remaining));
      } while (lessonWriteQueue.length);
      for (const [selection, entries] of saved) {
        try {
          await lessonSource.reconcile(entries, selection);
        } catch (error) {
          showToast(actionErrorMessage('Refresh saved lessons', error));
        } finally {
          finishLessonPreviews(entries);
        }
      }
    }
  } finally {
    lessonSaving = false;
    updateCellHistoryControls();
    lessonSource.resume();
  }
}
