// Shared Reference and Reference List editor for grouped-table widgets.
const referenceEditor = document.getElementById('salary-ref-editor');
const referenceSearch = document.getElementById('salary-ref-search');
const referenceOptions = document.getElementById('salary-ref-options');
const referenceStatus = document.getElementById('salary-ref-status');
const referenceClear = document.getElementById('salary-ref-clear');
const referenceSave = document.getElementById('salary-ref-save');
let referenceEditorContext = null;
let referenceEditorRequest = 0;
let referenceEditorSaving = false;
const referenceDisplayLabelsByColumn = new Map();

function referenceIds(value) {
  const raw = normalizeTypedCell(value);
  const values = Array.isArray(raw)
    ? (raw[0] === 'L' ? raw.slice(1) : raw) : [raw];
  return values.map(item => Number(normalizeTypedCell(item)))
    .filter(id => Number.isInteger(id) && id > 0);
}

async function fetchReferenceSourceRecord(recordId) {
  const record = typeof salaryFetchClassRecord === 'function'
    ? await salaryFetchClassRecord(recordId)
    : await grist.viewApi.fetchSelectedRecord(recordId, {
      cellFormat: 'typed', expandRefs: false,
    });
  if (!record) throw new Error(`Record ${recordId} is unavailable`);
  return record;
}

function referenceDisplayLabel(col, id) {
  if (id == null || id === 0) return '';
  return referenceDisplayLabelsByColumn.get(col)?.get(Number(id)) || String(id);
}

function referenceClipboardCell(record, col) {
  const type = cellColumnType(col);
  const labels = record[REFERENCE_LABELS]?.[col]
    ?? referenceDisplayLabels(record[col], type === 'RefList');
  return { type, refTable: String(columnTypes[col] || '').split(':')[1], labels,
    text: labels.length > 1 ? JSON.stringify(labels) : labels[0] || '' };
}

function tableRecordReader(table) {
  if (!Array.isArray(table?.id)) throw new Error('Grist returned an invalid source table.');
  const indices = new Map(table.id.map((id, index) => [Number(id), index]));
  const columns = Object.keys(table).filter(col => Array.isArray(table[col]));
  return id => {
    const index = indices.get(Number(id));
    if (index == null) throw new Error(`Class record ${id} is unavailable`);
    return Object.fromEntries(columns.map(col => [col, table[col][index]]));
  };
}

async function referenceWriteRecords(ids) {
  if (typeof salaryFetchClassRecord !== 'function')
    return new Map(await Promise.all(ids.map(async id => [id, await fetchReferenceSourceRecord(id)])));
  // A range paste reads the original Attendance table once, rather than once per cell.
  const table = await grist.docApi.fetchTable(await activeTableOps().getTableId());
  const rowFor = tableRecordReader(table);
  return new Map(ids.map(id => [id, rowFor(id)]));
}

async function pastedReferenceValue(input, col, reads, isCurrent) {
  const type = cellColumnType(col);
  const refTable = String(columnTypes[col] || '').split(':')[1];
  const period = typeof salaryClassPeriodField === 'function' && salaryClassPeriodField(col);
  const packet = input && typeof input === 'object';
  if (packet && input.refTable && input.refTable !== refTable)
    throw new Error(`Paste blocked: links to ${input.refTable} cannot be pasted into links to ${refTable}`);
  if (!reads.choices.has(col) && period) {
    reads.choices.set(col, salaryReadPeriodChoices(selectedTableId, col, reads).then(result => {
      if (columnBaseType(result.meta.type) !== type)
        throw new Error(`The type of ${col} changed. Reload the widget before pasting.`);
      return result.choices;
    }));
  } else if (!reads.choices.has(col)) {
    reads.tables ||= grist.docApi.fetchTable('_grist_Tables');
    reads.columns ||= grist.docApi.fetchTable('_grist_Tables_column');
    if (!reads.targets.has(refTable)) reads.targets.set(refTable, grist.docApi.fetchTable(refTable));
    reads.choices.set(col, referenceChoices(col, {
      tables: reads.tables, columns: reads.columns, table: reads.targets.get(refTable), isCurrent,
    }));
  }
  const choices = await reads.choices.get(col);
  const text = String(packet ? input.value ?? '' : input ?? '').trim();
  let labels = packet && Array.isArray(input.labels) ? input.labels : text ? [text] : [];
  const matchesLabel = (choice, label) => choice.label === label
    || (period && label !== '' && (choice.displayNum === label || choice.isoKey === label));
  // Match an entire label first: a comma can be part of one linked record's name.
  if (!(packet && Array.isArray(input.labels)) && type === 'RefList' && text
      && !choices.some(choice => matchesLabel(choice, text))) {
    if (text.startsWith('[')) {
      labels = JSON.parse(text);
      if (!Array.isArray(labels) || labels.some(label => typeof label !== 'string'))
        throw new Error('Paste requires a list of linked record names');
    } else if (text.includes(',')) {
      const rows = decodeClipboardGrid(text, ',');
      if (rows.length !== 1) throw new Error('Paste requires one list of linked record names per cell');
      labels = rows[0].map(label => label.trim());
    }
  }
  const ids = [...new Set(labels.map(label => {
    const matches = choices.filter(choice => matchesLabel(choice, label));
    if (matches.length === 1) return matches[0].id;
    if (matches.length > 1)
      throw new Error(`Multiple linked records named "${label}"; paste #ID or use the picker`);
    const id = /^#?\d+$/.test(label) ? Number(label.replace(/^#/, '')) : null;
    if (id && choices.some(choice => choice.id === id)) return id;
    throw new Error(`Linked record "${label}" not found in ${refTable}`);
  }))];
  if ((type === 'Ref' || period) && ids.length > 1) throw new Error('Paste requires one linked record for this column');
  return type === 'RefList' ? ['L', ...ids] : ids[0] || 0;
}

function closeReferenceEditor() {
  referenceEditorRequest++;
  if (referenceEditorContext?.anchor?.isConnected)
    referenceEditorContext.anchor.setAttribute('aria-expanded', 'false');
  referenceEditorContext = null;
  referenceEditor.hidden = true;
  referenceSearch.value = '';
  referenceOptions.replaceChildren();
  referenceStatus.textContent = '';
  referenceSave.hidden = true;
  referenceSearch.disabled = false;
  referenceClear.disabled = false;
  referenceSave.disabled = false;
}

function positionReferenceEditor() {
  if (!referenceEditorContext) return;
  const anchor = referenceEditorContext.anchor;
  if (!anchor?.isConnected) { reanchorReferenceEditor(); return; }
  const rect = anchor.getBoundingClientRect();
  const width = Math.min(360, window.innerWidth - 16);
  referenceEditor.style.width = `${width}px`;
  referenceEditor.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
  const height = referenceEditor.getBoundingClientRect().height || 260;
  const below = rect.bottom + height + 6 <= window.innerHeight;
  referenceEditor.style.top = `${Math.max(8, below ? rect.bottom + 6 : rect.top - height - 6)}px`;
}

function reanchorReferenceEditor() {
  if (!referenceEditorContext) return;
  const { recordId, col, source } = referenceEditorContext;
  if (source && !source.isCurrent()) { closeReferenceEditor(); return; }
  const kind = referenceEditorContext.anchor?.dataset.editKind || 'reference';
  const anchor = [...content.querySelectorAll(`button[data-edit-kind="${kind}"]`)]
    .find(button => button.dataset.editId === String(recordId) && button.dataset.editCol === col);
  if (!anchor || anchor.closest('.collapsed')) {
    if (!source || (!referenceEditorSaving && !source.isLoading())) closeReferenceEditor();
    return;
  }
  referenceEditorContext.anchor = anchor;
  anchor.setAttribute('aria-expanded', 'true');
  positionReferenceEditor();
}

function renderReferenceOptions() {
  if (!referenceEditorContext) return;
  const query = referenceSearch.value.trim().toLocaleLowerCase();
  const { source, choices, isList } = referenceEditorContext;
  const matches = choices.filter(choice => source?.matchesQuery
    ? source.matchesQuery(choice, query)
    : choice.label.toLocaleLowerCase().includes(query) || String(choice.id).includes(query));
  referenceOptions.setAttribute('aria-multiselectable', String(isList));
  referenceOptions.replaceChildren();
  matches.slice(0, 80).forEach(choice => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'salary-ref-option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(isList
      ? referenceEditorContext.draftIds.has(choice.id) : choice.id === referenceEditorContext.currentId));
    if (source?.setOptionLabel) source.setOptionLabel(option, choice);
    else option.textContent = `${choice.label}  #${choice.id}`;
    option.addEventListener('click', () => {
      if (!isList) { saveReference(choice.id, choice.label); return; }
      if (referenceEditorContext.draftIds.has(choice.id)) referenceEditorContext.draftIds.delete(choice.id);
      else referenceEditorContext.draftIds.add(choice.id);
      renderReferenceOptions();
    });
    referenceOptions.appendChild(option);
  });
  referenceStatus.textContent = matches.length > 80
    ? `${matches.length} matches · type to narrow` : `${matches.length} matches`;
  positionReferenceEditor();
}

async function referenceChoices(col, shared = null) {
  const refTable = String(columnTypes[col] || '').split(':')[1];
  if (!refTable) throw new Error(`Reference table is unknown for ${col}`);
  const [tables, columns, table] = await Promise.all([
    shared?.tables || grist.docApi.fetchTable('_grist_Tables'),
    shared?.columns || grist.docApi.fetchTable('_grist_Tables_column'),
    shared?.table || grist.docApi.fetchTable(refTable),
  ]);
  const tableIndex = (tables.tableId || []).indexOf(selectedTableId);
  const tableRef = tables.id?.[tableIndex];
  const sourceIndex = (columns.colId || []).findIndex((id, index) =>
    id === col && columns.parentId[index] === tableRef);
  const visibleId = columns.visibleCol?.[sourceIndex];
  const visibleIndex = (columns.id || []).indexOf(visibleId);
  const visibleCol = columns.colId?.[visibleIndex];
  const labelCol = visibleCol && Array.isArray(table[visibleCol]) ? visibleCol
    : ['Name', 'name', 'label', 'Label'].find(id => Array.isArray(table[id]));
  const choices = (table.id || []).map((id, index) => ({
    id: Number(id),
    label: labelCol && table[labelCol][index] != null && table[labelCol][index] !== ''
      ? String(table[labelCol][index]) : String(id),
  }));
  choices.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  if (!shared?.isCurrent || shared.isCurrent())
    referenceDisplayLabelsByColumn.set(col, new Map(choices.map(choice => [choice.id, choice.label])));
  return choices;
}

async function preloadReferenceChoices(cols, isCurrent) {
  if (!cols.length) return;
  // Share fetches within this load; opening an editor still reads fresh choices.
  const tables = grist.docApi.fetchTable('_grist_Tables');
  const columns = grist.docApi.fetchTable('_grist_Tables_column');
  const refTables = new Map();
  await Promise.allSettled(cols.map(col => {
    const tableId = String(columnTypes[col] || '').split(':')[1];
    if (tableId && !refTables.has(tableId))
      refTables.set(tableId, grist.docApi.fetchTable(tableId));
    return referenceChoices(col, { tables, columns, table: refTables.get(tableId), isCurrent });
  }));
}

async function openReferenceEditor(idStr, col, anchor, source = null) {
  if (referenceEditorSaving || cellHistoryBusy) return;
  closeReferenceEditor();
  const request = referenceEditorRequest;
  referenceEditorContext = {
    recordId: validRecordId(idStr), col, anchor, source, choices: [], currentId: 0,
    isList: !source && columnTypes[col]?.startsWith('RefList:'), currentIds: [], draftIds: new Set(),
    loaded: false,
  };
  referenceEditor.hidden = false;
  referenceSave.hidden = !referenceEditorContext.isList;
  anchor?.setAttribute('aria-expanded', 'true');
  referenceStatus.textContent = 'Loading records…';
  referenceClear.disabled = true;
  referenceSave.disabled = true;
  positionReferenceEditor();
  referenceSearch.focus();
  try {
    if (source) {
      const { choices, currentId, before } = await source.load(Number(idStr), col);
      if (request !== referenceEditorRequest || !source.isCurrent()) return;
      Object.assign(referenceEditorContext, { choices, currentId, before });
    } else {
      const [choices, raw] = await Promise.all([
        referenceChoices(col, { isCurrent: () => request === referenceEditorRequest }),
        fetchReferenceSourceRecord(Number(idStr)),
      ]);
      if (request !== referenceEditorRequest) return;
      referenceEditorContext.choices = choices;
      if (referenceEditorContext.isList) {
        referenceEditorContext.currentIds = referenceIds(raw[col]);
        referenceEditorContext.draftIds = new Set(referenceEditorContext.currentIds);
      } else {
        referenceEditorContext.currentId = referenceIds(raw[col])[0] || 0;
      }
    }
    referenceEditorContext.loaded = true;
    referenceClear.disabled = referenceEditorSaving;
    referenceSave.disabled = referenceEditorSaving;
    renderReferenceOptions();
  } catch (error) {
    if (request === referenceEditorRequest)
      referenceStatus.textContent = error.message || String(error);
  }
}

async function saveReference(id, label) {
  if (!referenceEditorContext?.loaded || cellHistoryBusy || referenceEditorSaving) return;
  const context = referenceEditorContext;
  const sourceRecords = allRecords;
  const { recordId, col, currentId } = context;
  if (id === currentId) {
    closeReferenceEditor();
    if (context.source) context.anchor.focus({ preventScroll: true });
    return;
  }
  referenceSearch.disabled = true;
  referenceClear.disabled = true;
  referenceEditorSaving = true;
  referenceStatus.textContent = 'Saving…';
  try {
    if (context.source) {
      const isCurrent = () => referenceEditorContext === context && context.source.isCurrent();
      await context.source.save(recordId, col, context.before, id, isCurrent);
      if (isCurrent()) {
        const anchor = context.anchor;
        const returnFocus = referenceEditor.contains(document.activeElement) || document.activeElement === document.body;
        closeReferenceEditor();
        if (returnFocus && anchor.isConnected) {
          anchor.focus({ preventScroll: true });
          anchor.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
      }
      return;
    }
    await activeTableOps().update({ id: recordId, fields: { [col]: id } },
      { parseStrings: false });
    const record = sourceRecords === allRecords
      ? allRecords.find(item => Number(item.id) === recordId) : null;
    if (record) setReferenceDisplay(record, col, id ? [label] : []);
    rememberCellHistory('Edit reference', col, [{ id: recordId, before: currentId, after: id }]);
    const isCurrent = referenceEditorContext === context;
    if (isCurrent) closeReferenceEditor();
    if (sourceRecords === allRecords) render();
    if (isCurrent) requestAnimationFrame(focusSelectedCell);
  } catch (error) {
    if (referenceEditorContext === context)
      referenceStatus.textContent = actionErrorMessage('Edit reference', error);
    else showToast(actionErrorMessage('Edit reference', error));
  } finally {
    referenceEditorSaving = false;
    referenceSearch.disabled = false;
    referenceClear.disabled = Boolean(referenceEditorContext && !referenceEditorContext.loaded);
    referenceSave.disabled = Boolean(referenceEditorContext && !referenceEditorContext.loaded);
  }
}

async function saveReferenceList() {
  if (!referenceEditorContext?.isList || !referenceEditorContext.loaded
      || cellHistoryBusy || referenceEditorSaving) return;
  const context = referenceEditorContext;
  const sourceRecords = allRecords;
  const { recordId, col, currentIds, draftIds } = context;
  const nextIds = [...draftIds];
  if (currentIds.length === nextIds.length
      && currentIds.every((id, index) => id === nextIds[index])) {
    closeReferenceEditor();
    return;
  }
  referenceEditorSaving = true;
  referenceSearch.disabled = true;
  referenceClear.disabled = true;
  referenceSave.disabled = true;
  referenceStatus.textContent = 'Saving…';
  try {
    await activeTableOps().update({ id: recordId, fields: { [col]: ['L', ...nextIds] } },
      { parseStrings: false });
    const record = sourceRecords === allRecords
      ? allRecords.find(item => Number(item.id) === recordId) : null;
    if (record) setReferenceDisplay(record, col,
      nextIds.map(id => referenceDisplayLabel(col, id)));
    rememberCellHistory('Edit references', col, [{ id: recordId,
      before: ['L', ...currentIds], after: ['L', ...nextIds] }]);
    const isCurrent = referenceEditorContext === context;
    if (isCurrent) closeReferenceEditor();
    if (sourceRecords === allRecords) render();
    if (isCurrent) requestAnimationFrame(focusSelectedCell);
  } catch (error) {
    if (referenceEditorContext === context)
      referenceStatus.textContent = actionErrorMessage('Edit references', error);
    else showToast(actionErrorMessage('Edit references', error));
  } finally {
    referenceEditorSaving = false;
    referenceSearch.disabled = false;
    referenceClear.disabled = Boolean(referenceEditorContext && !referenceEditorContext.loaded);
    referenceSave.disabled = Boolean(referenceEditorContext && !referenceEditorContext.loaded);
  }
}

referenceSearch.addEventListener('input', renderReferenceOptions);
referenceSearch.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  const first = referenceOptions.querySelector('.salary-ref-option');
  if (first) { event.preventDefault(); first.click(); }
});
referenceClear.addEventListener('click', () => {
  if (!referenceEditorContext?.loaded || referenceEditorSaving) return;
  if (referenceEditorContext.isList) {
    referenceEditorContext.draftIds.clear();
    renderReferenceOptions();
  } else saveReference(0, '');
});
referenceSave.addEventListener('click', saveReferenceList);
document.addEventListener('pointerdown', event => {
  if (!referenceEditor.hidden && !referenceEditor.contains(event.target)
      && !referenceEditorContext?.anchor?.contains(event.target)) closeReferenceEditor();
}, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !referenceEditor.hidden) {
    event.preventDefault();
    const anchor = referenceEditorContext?.source && referenceEditorContext.anchor;
    closeReferenceEditor();
    if (anchor?.isConnected) anchor.focus({ preventScroll: true });
  }
});
window.addEventListener('resize', positionReferenceEditor);
document.addEventListener('scroll', positionReferenceEditor, true);
