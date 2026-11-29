// Grist sends display labels to onRecords. Read the underlying student and
// sprint links from the exact lesson IDs visible when the footer was clicked.
let sprintLessonSelection = 0;
let sprintDeferredLessonRecords = null;
let sprintLessonReads = new WeakMap();
let sprintRefreshLessonView = false;

function sprintLessonStudentColumn(records) {
  const columns = Object.keys(records[0] || {}).filter(col => /^(students?|students?_name)$/i.test(col));
  const studentColumns = columns.filter(col => /^students?$/i.test(col));
  const candidates = studentColumns.length ? studentColumns : columns;
  return candidates.length === 1 ? candidates[0] : null;
}

function sprintCommonValues(rows, valuesForRow) {
  if (!rows.length) return [];
  let common = [...new Set(valuesForRow(rows[0]))];
  for (let i = 1; i < rows.length && common.length; i++) {
    const values = valuesForRow(rows[i]);
    common = common.filter(value => values.includes(value));
  }
  return common;
}

function sprintStudentLabels(records, col) {
  return sprintCommonValues(records, row => referenceDisplayLabels(row[col], true));
}

function sprintFirstLessonDate(records, col, type) {
  let earliest = Infinity;
  for (const row of records) {
    const sec = parseDateValueSec(normalizeTypedCell(row[col]));
    if (Number.isFinite(sec) && sec >= DATE_EPOCH_MIN && sec <= DATE_EPOCH_MAX)
      earliest = Math.min(earliest, sec);
  }
  const local = !Number.isFinite(earliest) ? dateTimeWallDate()
    : type === 'DateTime' ? dateTimeWallDate(earliest) : new Date(earliest * 1000);
  const first = bucketStartMs(local.getTime() / 1000, 'month') / 1000;
  return type === 'DateTime' ? parseDateTimeWallSec(formatUtcDateSec(first)) : first;
}

async function sprintReadLessonRows(records) {
  const options = { cellFormat: 'typed', expandRefs: false, includeColumns: 'all' };
  if (records.length === 1 && grist.viewApi?.fetchSelectedRecord) {
    const id = Number(records[0].id);
    const row = await grist.viewApi.fetchSelectedRecord(id, options);
    if (!row || (row.id != null && Number(row.id) !== id))
      throw new Error('The original lesson is no longer available.');
    return (rowId, col) => Number(rowId) === id ? row[col] : undefined;
  }
  const raw = grist.viewApi?.fetchSelectedTable
    ? await grist.viewApi.fetchSelectedTable(options) : await grist.docApi.fetchTable(selectedTableId);
  const positions = new Map(raw.id.map((id, index) => [Number(id), index]));
  if (records.some(row => !positions.has(Number(row.id))))
    throw new Error('The original student selection is no longer available.');
  return (id, col) => raw[col]?.[positions.get(Number(id))];
}

function sprintCaptureLesson(group, context) {
  const records = allRecords;
  const fields = { [context.col]: context.value };
  const start = dateTimeStartColumn(writableColumnTypes);
  const type = columnBaseType(writableColumnTypes[start]);
  if (context.col.toLowerCase() === 'sprint' && (type === 'Date' || type === 'DateTime')) {
    fields[start] = sprintFirstLessonDate(group.records, start, type);
    if (fields[start] == null) throw new Error('The lesson month is outside the supported date range.');
  }
  const preview = { ...fields };
  const student = sprintLessonStudentColumn(records);
  const labels = student && student !== context.col ? sprintStudentLabels(records, student) : [];
  const studentType = columnBaseType(columnTypes[student]);
  // Some hosts expand a list as one string. Only the raw IDs can establish
  // whether "A, B" and "A" refer to a shared student.
  const readStudent = labels.length > 0 || (student !== context.col && studentType === 'RefList');
  const rawGroup = (context.type === 'Ref' || context.type === 'RefList') && group.key !== '\x00__empty__';
  if (!rawGroup && !readStudent) return { fields, preview };
  if (rawGroup) preview[context.col] = group.writeValue;
  if (labels.length) {
    if (!writableColumnIds.includes(student)) throw new Error(`The student field "${student}" is read-only.`);
    setReferenceDisplay(preview, student, labels);
  }
  let read = sprintLessonReads.get(records);
  if (!read) {
    read = sprintReadLessonRows(records);
    sprintLessonReads.set(records, read);
    read.catch(() => sprintLessonReads.delete(records));
  }
  return { fields, preview, ready: read.then(valueFor => {
    const stored = { ...fields };
    const raw = (id, col) => {
      const value = valueFor(id, col);
      if (value === undefined) throw new Error(`The original lesson field "${col}" is unavailable.`);
      return normalizeTypedCell(value);
    };
    if (rawGroup) {
      const value = raw(group.records[0].id, context.col);
      if (!referenceIds(value).length || !group.records.every(row => cellValuesEqual(raw(row.id, context.col), value)))
        throw new Error('This group label matches different linked records. Choose a unique sprint before adding a lesson.');
      stored[context.col] = value;
    }
    if (readStudent) {
      const shared = sprintCommonValues(records, row => {
        const value = raw(row.id, student);
        return studentType === 'Ref' || studentType === 'RefList' ? referenceIds(value) : [value];
      });
      if (!shared.length && !labels.length) return stored; // Generic unlinked groups can contain unrelated students.
      if (shared.length !== 1 || shared[0] == null || shared[0] === '')
        throw new Error('Select one student before adding a lesson. The visible names do not identify one shared student.');
      if (!writableColumnIds.includes(student)) throw new Error(`The student field "${student}" is read-only.`);
      stored[student] = studentType === 'RefList' ? ['L', shared[0]] : shared[0];
    }
    return stored;
  }) };
}

function sprintReceiveLessonRecords(records) {
  if (lessonWritesActive(sprintLessonSelection) && records.length && allRecords.length) {
    const student = sprintLessonStudentColumn(allRecords);
    const labels = row => JSON.stringify(student ? row[student] : null);
    const incoming = new Map(records.map(row => [Number(row.id), labels(row)]));
    if (allRecords.every(row => incoming.get(Number(row.id)) === labels(row))
        && (!student || cellValuesEqual(sprintStudentLabels(records, student), sprintStudentLabels(allRecords, student)))) {
      sprintDeferredLessonRecords = records;
      return;
    }
  }
  ++sprintLessonSelection;
  sprintDeferredLessonRecords = null;
  sprintRefreshLessonView = false;
  applyIncomingRecords(records);
}

async function sprintCurrentLessonRows() {
  // Match onRecords' expanded labels, displayed columns, and native filters.
  if (grist.fetchSelectedTable) return grist.fetchSelectedTable({ format: 'rows' });
  if (grist.viewApi?.fetchSelectedTable)
    return grist.viewApi.fetchSelectedTable({ format: 'rows', keepEncoded: false, expandRefs: true });
  return null;
}

async function sprintLoadCreatedLessons(entries, selection) {
  const added = entries.filter(entry => !entry.duplicateOf);
  let mismatches = [];
  if (added.length) {
    const table = await grist.docApi.fetchTable(added[0].tableId);
    const indices = new Map(table.id.map((id, index) => [Number(id), index]));
    mismatches = added.filter(({ id, fields }) => !storedRowMatchesFields(table, indices.get(id), fields));
  }
  if (selection === sprintLessonSelection) {
    const deferred = sprintDeferredLessonRecords;
    let records = deferred || allRecords;
    const present = new Set(records.map(row => Number(row.id)));
    if (entries.some(entry => !present.has(entry.id))) {
      const fresh = await sprintCurrentLessonRows();
      if (fresh && !Array.isArray(fresh)) throw new Error('Grist returned invalid selected lesson rows.');
      records = sprintDeferredLessonRecords !== deferred ? sprintDeferredLessonRecords : fresh || records;
    }
    if (selection === sprintLessonSelection) {
      sprintDeferredLessonRecords = null;
      queueRowAnimations(entries.filter(entry => !mismatches.includes(entry)).map(entry => entry.id), 'row-enter', 950);
      applyCreatedLessons(records, entries);
    }
  }
  if (mismatches.length)
    throw new Error(`Grist created ${mismatches.map(entry => '#' + entry.id).join(', ')} but did not retain the assigned field values. Check column defaults, formulas, or triggers.`);
  if (added.length) showToast(added.length === 1 ? T.addRow : `Added ${added.length} lessons`, 'success');
}

async function sprintResumeLessonSelection() {
  sprintLessonReads = new WeakMap();
  const selection = sprintLessonSelection;
  let records = sprintDeferredLessonRecords;
  sprintDeferredLessonRecords = null;
  if (sprintRefreshLessonView) {
    sprintRefreshLessonView = false;
    try {
      records = await sprintCurrentLessonRows() || records;
    } catch (error) { showToast(actionErrorMessage('Refresh lessons', error)); }
  }
  if (records && selection === sprintLessonSelection) {
    if (lessonWritesActive(selection)) sprintReceiveLessonRecords(records);
    else applyCreatedLessons(records, []);
  }
}

const lessonSource = {
  get selection() { return sprintLessonSelection; },
  get view() { return groupBy; },
  capture: sprintCaptureLesson,
  receive: sprintReceiveLessonRecords,
  reconcile: sprintLoadCreatedLessons,
  resume: sprintResumeLessonSelection,
  refreshAfterMissingIds() { sprintRefreshLessonView = true; },
};
