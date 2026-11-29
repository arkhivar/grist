// Capture the destination at click time. A later teacher or view change must
// never redirect an accepted write or put its preview in the new selection.
const salaryLessonFooterGroups = new WeakMap();
const salaryLessonPreviews = new Set();
const salaryLessonWriteQueue = [];
let salaryLessonPreviewId = 0;
let salaryLessonSaving = false;
let salaryLastLessonClick = 0;

function salaryFooterWritesActive(selectionKey) {
  for (const entry of salaryLessonPreviews) {
    if (selectionKey === undefined || entry.selection === selectionKey) return true;
  }
  return false;
}

function salaryLessonPreviewHtml(entry, cols) {
  const cells = cols.map(col => {
    const value = Object.hasOwn(entry.fields, col) ? renderCell(entry.preview[col], col, entry.preview) : '';
    return `<td><span class="cell-display-value">${value}</span></td>`;
  }).join('');
  return `<tr class="salary-pending-lesson" data-lesson-preview="${entry.previewId}" aria-label="Saving lesson">`
    + '<td class="salary-pending-status" title="Saving lesson" aria-hidden="true">…</td>'
    + cells + '<td></td></tr>';
}

function salaryGroupLessonPreviews(group, cols) {
  return [...salaryLessonPreviews]
    .filter(entry => entry.selection === salaryClassSelectionKey && entry.view === salaryPeriodView
      && entry.groupKey === group.key && (entry.id == null || !allRecords.some(record => record.id === entry.id)))
    .map(entry => salaryLessonPreviewHtml(entry, cols)).join('');
}

function salaryFinishLessonPreviews(entries, repainting = false) {
  for (const entry of entries) {
    if (salaryLessonPreviews.delete(entry) && !repainting)
      content.querySelector(`tr[data-lesson-preview="${entry.previewId}"]`)?.remove();
  }
}

function salaryApplyCreatedLessons(records, entries) {
  const offsets = new Map();
  for (const scroller of content.querySelectorAll('.group .scroll-inner')) {
    if (scroller.scrollTop) offsets.set(scroller.closest('.group').dataset.groupKey, scroller.scrollTop);
  }
  const button = document.activeElement.closest('.group-add-row');
  const buttonTop = button?.getBoundingClientRect().top;
  const groupKey = button?.closest('.group').dataset.groupKey;
  salaryFinishLessonPreviews(entries, true);
  applyIncomingRecords(records, false, () => {
    // Monthly items can create a dated lesson in a previously collapsed week.
    if (!salaryPayrollActive()) return;
    for (const entry of entries) {
      if (entry.view === salaryPeriodView && entry.groupKey.startsWith('payroll-monthly:'))
        salaryRevealClassPeriod(entry.id);
    }
  });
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

function salaryQueueLesson(button) {
  if (cellHistoryBusy) throw new Error('Finish the current edit before adding a lesson.');
  const group = salaryLessonFooterGroups.get(button);
  const context = salaryLessonAddContext(group);
  if (!context.enabled) throw new Error(context.reason);
  const { fields } = context;
  const preview = {};
  for (const [col, raw] of Object.entries(fields)) preview[col] = salaryDisplayClassCell(col, raw, preview);
  const entry = { fields, preview, previewId: ++salaryLessonPreviewId, tableId: selectedTableId,
    selection: salaryClassSelectionKey, view: salaryPeriodView, groupKey: group.key };
  salaryLessonPreviews.add(entry);
  salaryLessonWriteQueue.push(entry);
  // Append below the control so the next click can land at the same position.
  const cols = orderedDisplayColumns(parseGroupBy(groupBy).col);
  button.closest('tfoot').insertAdjacentHTML('beforeend', salaryLessonPreviewHtml(entry, cols));
  salaryLastLessonClick = Date.now();
  updateCellHistoryControls();
  if (!salaryLessonSaving) void salarySaveQueuedLessons();
}

async function salaryWriteLessonBatch(batch, saved) {
  const actions = batch.map(entry => ['AddRecord', entry.tableId, null, entry.fields]);
  const result = await grist.docApi.applyUserActions(actions, { parseStrings: false });
  const ids = Array.isArray(result?.retValues) ? result.retValues.map(Number) : [];
  if (ids.length !== batch.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0)
      || new Set(ids).size !== ids.length) {
    // Grist may already have applied the actions. Read back the current selection without resending them.
    if (batch.some(entry => entry.selection === salaryClassSelectionKey)) salaryDeferredClassRefresh = true;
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

async function salarySaveQueuedLessons() {
  salaryLessonSaving = true;
  try {
    while (salaryLessonWriteQueue.length) {
      const saved = new Map();
      do {
        const batch = salaryLessonWriteQueue.splice(0);
        try {
          await salaryWriteLessonBatch(batch, saved);
        } catch (error) {
          salaryFinishLessonPreviews(batch);
          showToast(actionErrorMessage('Add row', error));
        }
        // Let fast successive clicks share one snapshot even on a local Grist server.
        // Slow remote writes already leave this interval open for further clicks.
        const remaining = salaryLastLessonClick + 220 - Date.now();
        if (!salaryLessonWriteQueue.length && saved.size && remaining > 0)
          await new Promise(resolve => setTimeout(resolve, remaining));
      } while (salaryLessonWriteQueue.length);
      for (const [selection, entries] of saved) {
        try {
          await salaryLoadCreatedLessons(entries, selection);
        } catch (error) {
          showToast(actionErrorMessage('Verify added lessons', error));
        } finally {
          salaryFinishLessonPreviews(entries);
        }
      }
    }
  } finally {
    salaryLessonSaving = false;
    updateCellHistoryControls();
    salaryResumeFooterSelection();
  }
}
