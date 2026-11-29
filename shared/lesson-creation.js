// Each widget captures its grouping fields at click time and reconciles saved IDs
// against its own Grist selection. Pending rows stay outside editing and history.
const lessonFooterGroups = new WeakMap();
const lessonPreviews = new Set();
const lessonWriteQueue = [];
let lessonPreviewId = 0;
let lessonSaving = false;
let lastLessonClick = 0;

function footerWritesActive(selectionKey) {
  for (const entry of lessonPreviews) {
    if (selectionKey === undefined || entry.selection === selectionKey) return true;
  }
  return false;
}

function lessonPreviewHtml(entry, cols) {
  const cells = cols.map(col => {
    const value = Object.hasOwn(entry.preview, col) ? renderCell(entry.preview[col], col, entry.preview) : '';
    return `<td><span class="cell-display-value">${value}</span></td>`;
  }).join('');
  return `<tr class="pending-lesson" data-lesson-preview="${entry.previewId}" aria-label="Saving lesson">`
    + '<td class="pending-lesson-status" title="Saving lesson" aria-hidden="true">…</td>'
    + cells + '<td></td></tr>';
}

function groupLessonPreviews(group, cols) {
  return [...lessonPreviews]
    .filter(entry => entry.selection === lessonSource.selection && entry.view === lessonSource.view
      && entry.groupKey === group.key && (entry.id == null || !allRecords.some(record => record.id === entry.id)))
    .map(entry => lessonPreviewHtml(entry, cols)).join('');
}

function finishLessonPreviews(entries, repainting = false) {
  for (const entry of entries) {
    if (lessonPreviews.delete(entry) && !repainting)
      content.querySelector(`tr[data-lesson-preview="${entry.previewId}"]`)?.remove();
  }
}

function applyCreatedLessons(records, entries) {
  const offsets = new Map();
  for (const scroller of content.querySelectorAll('.group .scroll-inner')) {
    if (scroller.scrollTop) offsets.set(scroller.closest('.group').dataset.groupKey, scroller.scrollTop);
  }
  const button = document.activeElement.closest('.group-add-row');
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
    const footer = group.querySelector('.group-add-row');
    footer.focus({ preventScroll: true });
    // Keep the active + at the same screen position in capped groups and in the widget viewport.
    if (scroller.scrollHeight > scroller.clientHeight)
      scroller.scrollTop += footer.getBoundingClientRect().top - buttonTop;
    widgetScroll.scrollTop += footer.getBoundingClientRect().top - buttonTop;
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
  if (ready) entry.ready = ready.then(values => { entry.fields = values; },
    error => { entry.prepareError = error; });
  lessonPreviews.add(entry);
  lessonWriteQueue.push(entry);
  // Append below the control so the next click can land at the same position.
  const cols = orderedDisplayColumns(parseGroupBy(groupBy).col);
  button.closest('tfoot').insertAdjacentHTML('beforeend', lessonPreviewHtml(entry, cols));
  lastLessonClick = Date.now();
  updateCellHistoryControls();
  if (!lessonSaving) void saveQueuedLessons();
}

async function writeLessonBatch(batch, saved) {
  if (batch.some(entry => entry.ready)) {
    await Promise.all(batch.map(entry => entry.ready));
    const failed = batch.filter(entry => entry.prepareError);
    if (failed.length) {
      finishLessonPreviews(failed);
      showToast(actionErrorMessage('Add row', failed[0].prepareError));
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
    rememberHistoryEntry({ kind: 'create', label: 'Add row', tableId, id, fields });
    if (!saved.has(entry.selection)) saved.set(entry.selection, []);
    saved.get(entry.selection).push(entry);
  });
  recordActionDiagnostic('Add row', 'ok', `lessons=${ids.join(',')}`);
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
          finishLessonPreviews(batch);
          showToast(actionErrorMessage('Add row', error));
        }
        // Let fast successive clicks share one snapshot even on a local Grist server.
        // Slow remote writes already leave this interval open for further clicks.
        const remaining = lastLessonClick + 220 - Date.now();
        if (!lessonWriteQueue.length && saved.size && remaining > 0)
          await new Promise(resolve => setTimeout(resolve, remaining));
      } while (lessonWriteQueue.length);
      for (const [selection, entries] of saved) {
        try {
          await lessonSource.reconcile(entries, selection);
        } catch (error) {
          showToast(actionErrorMessage('Verify added lessons', error));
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
