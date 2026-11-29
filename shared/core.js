  // ── 1. UI strings (English only — everything depends on T) ──
  const T = {
      groupBy:         'Group by',
      sortBy:          'Sort groups',
      expandAll:       'Expand all',
      collapseAll:     'Collapse all',
      settingsLabel:   'Display settings',
      columnsLabel:    'Show, hide, or move columns',
      columnMoveHint:  'Drag to move; Alt+Up or Alt+Down to reorder',
      undo:            'Undo',
      redo:            'Redo',
      nothingToUndo:   'Nothing to undo',
      nothingToRedo:   'Nothing to redo',
      chooseCol:       '— choose —',
      sortAlphaAsc:    'A → Z',
      sortAlphaDesc:   'Z → A',
      sortCountDesc:   'Count ↓',
      sortCountAsc:    'Count ↑',
      sectionMaxH:     'Max height per group',
      sectionBool:     'True / false display',
      sectionEditable: 'Editable fields',
      sectionColumns:  'Column layout',
      columnLayoutHint: 'Use the Columns button to show, hide, or move fields. Drag a header edge to resize; double-click the edge to reset its width.',
      resetColumns:    'Reset column layout',
      resizeColumn:    'Resize column',
      reorderColumn:   'Drag to reorder column',
      editableHint:    'Choose Text fields. Writable Text/Choice group fields, numbers, and DateTime are enabled automatically.',
      editableLoading: 'Loading writable columns…',
      editableNone:    'No writable Text, number, or DateTime fields are visible.',
      editableAuto:    'DateTime · automatic',
      editCell:        'Edit text',
      editNumber:      'Edit number',
      editDateTime:    'Edit date and time',
      editTitle:       'Edit',
      editRecord:      'Record',
      dateTimeLabel:   'Vladivostok date and time (VLAT)',
      dateTimeToday:   'Today',
      dateTimeClear:   'Clear',
      dateTimePreviousMonth: 'Previous month',
      dateTimeNextMonth: 'Next month',
      dateTimePreviousYear: 'Previous year',
      dateTimeNextYear: 'Next year',
      dateTimeChooseDate: 'Choose a date',
      dateTimeChooseTime: 'Choose a Vladivostok time (VLAT)',
      dateTimeEarlier: 'Earlier times',
      dateTimeLater: 'Later times',
      editCancel:      'Cancel',
      editSave:        'OK',
      editShortcut:    'Ctrl/Cmd+Enter to save · Esc to cancel',
      editCharacters:  'characters',
      fillCells:       'Drag to fill cells',
      addRow:          'Add row',
      addRowToGroup:   'Add row to',
      addRowUnavailable: 'Cannot add row',
      reset:           'Reset',
      noGroups:        'No groups — choose a grouping column.',
      emptyTitle:      'No column selected',
      emptySub:        'Choose a column in the toolbar above<br>to group records.',
      emptyTitleNoRec: 'No records',
      emptySubNoRec:   'The selected table contains no records.',
      emptyNoDataTitle: 'No records to read columns from',
      emptyNoDataSub:   'The current table or filter returned zero rows.<br>Open an unfiltered view or pick another linked row, then choose a grouping column.',
      groups:          'groups',
      records:         'records',
      record:          'record',
      groupCaption:    'Group:',
      emptyGroup:      '(empty)',
      resetMaxH:       'Reset maximum height',
      boolFormatLabel: 'Boolean format:',
      ariaToolbar:     'Grouping options',
      ariaSettings:    'Display settings',
      ariaContent:     'Record groups',
      ariaGroupRegion: 'Records — ',
      cellEmpty:       'empty value',
      byDay:           'by day',
      byMonth:         'by month',
      byYear:          'by year',
      limitMaxH:       'Limit group height',
      dupRecord:       'Duplicate record',
      delRecord:       'Delete record',
      confirmDel:      'Confirm delete?',
      actionFailed:    'Action failed',
      selCount:        '{n} selected',
      selDup:          'Duplicate selected',
      selDel:          'Delete selected',
      selClear:        'Clear',
      rowGrip:         'Select or drag record',
      rowSelect:       'Select record',
      moveRecords:     'Move records',
      confirmDelSel:   'Confirm deleting the selection?',
      boolTrue:  ['✓ true',  'Yes',   'True',  'true',  '1'],
      boolFalse: ['✗ false', 'No',    'False', 'false', '0'],
      boolLabels: ['✓ / ✗', 'Yes / No', 'True / False', '● badge', '1 / 0'],
  };
  if (typeof WIDGET_CONFIG !== 'undefined' && WIDGET_CONFIG.monthlyOnly) {
    T.groups = 'months';
    T.records = 'classes';
    T.record = 'class';
    T.ariaContent = 'Monthly classes';
    T.ariaGroupRegion = 'Classes — ';
    T.emptyTitle = 'Loading salary records…';
    T.emptySub = 'Select a teacher in the linked Grist section.';
    T.emptyTitleNoRec = 'No classes for this selection';
    T.emptySubNoRec = 'Select a teacher in the linked Grist section.';
    T.emptyNoDataTitle = 'No classes for this selection';
    T.emptyNoDataSub = 'Select a teacher in the linked Grist section.';
  }
  const WIDGET_VERSION = '7.84';
  const sharedNumberFormatter = new Intl.NumberFormat(LOCALE, {
    useGrouping: false, maximumSignificantDigits: 15,
  });

  function formatNumberValue(value) {
    return sharedNumberFormatter.format(Object.is(value, -0) ? 0 : value);
  }

  // ── Dates: Grist sends Date/DateTime as epoch seconds (UTC) ──
  const DATE_GRANULARITIES = ['day', 'month', 'year'];
  const GRAN_I18N_KEY = { day: 'byDay', month: 'byMonth', year: 'byYear' };

  // ── 2. Constants (use T) ──────────────────────────
  function makeBoolFormats() {
    return [
      { key: 'check', label: T.boolLabels[0],
        t: `<span style="color:#16a34a;font-weight:500">${T.boolTrue[0]}</span>`,
        f: `<span style="color:#dc2626">${T.boolFalse[0]}</span>` },
      { key: 'oui',   label: T.boolLabels[1],
        t: `<span style="color:#16a34a;font-weight:500">${T.boolTrue[1]}</span>`,
        f: `<span style="color:#dc2626">${T.boolFalse[1]}</span>` },
      { key: 'tf',    label: T.boolLabels[2],
        t: `<span style="color:#16a34a;font-weight:500">${T.boolTrue[2]}</span>`,
        f: `<span style="color:#dc2626">${T.boolFalse[2]}</span>` },
      { key: 'badge', label: T.boolLabels[3],
        t: `<span style="display:inline-block;padding:1px 7px;border-radius:9px;background:#dcfce7;color:#166534;font-size:10px;font-weight:600">${T.boolTrue[3]}</span>`,
        f: `<span style="display:inline-block;padding:1px 7px;border-radius:9px;background:#fee2e2;color:#991b1b;font-size:10px;font-weight:600">${T.boolFalse[3]}</span>` },
      { key: 'num',   label: T.boolLabels[4],
        t: '<span class="cell-num">1</span>',
        f: '<span class="cell-num cell-null">0</span>' },
    ];
  }
  const BOOL_FORMATS = makeBoolFormats();

  // ── 3. State ───────────────────────────────────────────────
  let allRecords = [];
  let allColumns = [];
  let knownDateCols = new Set();   // date-like columns already observed (persists across empty fetches)
  let groupBy    = '';
  let sortMode   = 'alpha-desc';
  let rowSort = { column: '', direction: 'asc' };
  let rowSortConfigured = false;
  let optionsLoaded = false;
  let metadataLoaded = false;
  let collapsed  = new Set();
  let boolFmtKey = 'check';
  let maxGroupH  = 200;
  let limitMaxH  = false;          // false = unlimited height (default)
  let dateLikeCache = new Map();   // col → bool, reset on every onRecords
  let grantedAccessLevel = 'unknown';
  let writableColumnIdsPromise = null;
  let selectedTableId = 'unknown';
  let writableColumnIds = [];
  let writableColumnTypes = {};
  let columnTypes = {};
  let columnOrder = [];
  let columnVisibility = {};
  let columnWidths = {};
  let editableColumns = new Set();
  let editableColumnsConfigured = false;
  let editableDefaultsApplied = false;
  let editingCell = null;
  let selectedCell = null;
  let cellRangeEnd = null;
  let cellSelectionDrag = null;
  let suppressCellClickUntil = 0;
  let copiedCell = null;
  let activeFillDrag = null;
  const cellUndoStack = [];
  const cellRedoStack = [];
  let cellHistoryBusy = false;
  const actionDiagnostics = [];
  const armedDeletes = new Map();  // id (string) → timeoutId, two-step confirmation
  const selectedIds = new Set();   // ids (string) of selected records

  // ── 4. DOM refs ───────────────────────────────────────────
  const groupSelect   = document.getElementById('group-select');
  const sortSelect    = document.getElementById('sort-select');
  const widgetScroll  = document.getElementById('widget-scroll');
  const content       = document.getElementById('content');
  const columnStrip   = document.getElementById('column-strip');
  const statsbar      = document.getElementById('statsbar');
  const emptyState    = document.getElementById('empty-state');
  const settingsPanel = document.getElementById('settings-panel');
  const btnSettings   = document.getElementById('btn-settings');
  const btnColumns    = document.getElementById('btn-columns');
  const columnControl = document.getElementById('column-control');
  const columnControlSearch = document.getElementById('column-control-search');
  const columnControlList = document.getElementById('column-control-list');
  const btnUndo       = document.getElementById('btn-undo');
  const btnRedo       = document.getElementById('btn-redo');
  const boolRow       = document.getElementById('bool-row');
  const editableColList = document.getElementById('editable-col-list');
  const btnResetColumns = document.getElementById('btn-reset-columns');
  const cellEditor      = document.getElementById('cell-editor');
  const cellEditorDialog = document.getElementById('cell-editor-dialog');
  const cellEditorText  = document.getElementById('cell-editor-text');
  const cellEditorNumber = document.getElementById('cell-editor-number');
  const cellEditorError = document.getElementById('cell-editor-error');
  const cellEditorDateTimePanel = document.getElementById('cell-editor-datetime-panel');
  const cellEditorDateTime = document.getElementById('cell-editor-datetime');
  const cellEditorDate = document.getElementById('cell-editor-date');
  const cellEditorTime = document.getElementById('cell-editor-time');
  const cellEditorWeekday = document.getElementById('cell-editor-weekday');
  const datePicker          = document.getElementById('date-picker');
  const datePickerMonth    = document.getElementById('date-picker-month');
  const datePickerGrid     = document.getElementById('date-picker-grid');
  const datePickerPrev     = document.getElementById('date-picker-prev');
  const datePickerNext     = document.getElementById('date-picker-next');
  const datePickerPrevYear = document.getElementById('date-picker-prev-year');
  const datePickerNextYear = document.getElementById('date-picker-next-year');
  const datePickerTimeList = document.getElementById('date-picker-time-list');
  const datePickerTimeUp   = document.getElementById('date-picker-time-up');
  const datePickerTimeDown = document.getElementById('date-picker-time-down');
  const datePickerToday    = document.getElementById('date-picker-today');
  const datePickerClear    = document.getElementById('date-picker-clear');
  const datePickerFooterActions = document.getElementById('date-picker-footer-actions');
  const cellEditorCount = document.getElementById('cell-editor-count');
  const btnEditorCancel = document.getElementById('btn-editor-cancel');
  const btnEditorSave   = document.getElementById('btn-editor-save');
  let   statGroups    = document.getElementById('stat-groups');
  let   statRecords   = document.getElementById('stat-records');

  // ── 5. Apply strings to the static DOM ─────────────────────
  function applyI18nToDOM() {
    if (groupSelect) {
      document.querySelector('label[for="group-select"]').textContent = T.groupBy;
      groupSelect.options[0].textContent = T.chooseCol;
    }
    document.querySelector('label[for="sort-select"]').textContent  = T.sortBy;
    document.getElementById('btn-settings').setAttribute('aria-label', T.settingsLabel);
    btnColumns.setAttribute('aria-label', T.columnsLabel);
    btnColumns.title = T.columnsLabel;
    document.querySelector('.history-controls').setAttribute('aria-label', `${T.undo} / ${T.redo}`);
    const sortOpts = document.querySelectorAll('#sort-select option');
    sortOpts[0].textContent = T.sortAlphaAsc;
    sortOpts[1].textContent = T.sortAlphaDesc;
    sortOpts[2].textContent = T.sortCountDesc;
    sortOpts[3].textContent = T.sortCountAsc;
    document.getElementById('lbl-limitmaxh-txt').textContent     = T.limitMaxH;
    document.getElementById('maxh-range').setAttribute('aria-label', T.sectionMaxH);
    document.getElementById('lbl-bool').textContent              = T.sectionBool;
    document.getElementById('lbl-editable').textContent          = T.sectionEditable;
    document.getElementById('editable-hint').textContent         = T.editableHint;
    document.getElementById('lbl-column-layout').textContent     = T.sectionColumns;
    document.getElementById('column-layout-hint').textContent    = T.columnLayoutHint;
    document.getElementById('btn-reset-columns').textContent     = T.resetColumns;
    document.documentElement.lang = 'en';
    document.getElementById('btn-reset-maxh').textContent        = T.reset;
    document.getElementById('btn-reset-maxh').setAttribute('aria-label', T.resetMaxH);
    document.querySelector('.toolbar').setAttribute('aria-label', T.ariaToolbar);
    document.getElementById('settings-panel').setAttribute('aria-label', T.ariaSettings);
    document.getElementById('content').setAttribute('aria-label', T.ariaContent);
    // Rewrite the stats spans (preserves the ids)
    const statSpans = document.getElementById('statsbar').querySelectorAll(':scope > span');
    statSpans[0].innerHTML = '<span class="stat-val" id="stat-groups">0</span> ' + T.groups;
    statSpans[2].innerHTML = '<span class="stat-val" id="stat-records">0</span> ' + T.records;
    document.querySelector('.empty-title').textContent = T.emptyTitle;
    document.querySelector('.empty-sub').innerHTML     = T.emptySub;
    // Multi-select action bar (bottom of the window)
    document.getElementById('sel-count-txt').textContent = T.selCount.replace('{n}', '0');
    document.getElementById('btn-sel-dup').textContent   = T.selDup;
    document.getElementById('btn-sel-del').textContent   = T.selDel;
    document.getElementById('btn-sel-clear').textContent = T.selClear;
    document.getElementById('version-badge').textContent = 'v' + WIDGET_VERSION;
    document.getElementById('lbl-diag').textContent = 'Diagnostics';
    document.getElementById('btn-editor-cancel').textContent = T.editCancel;
    document.getElementById('btn-editor-save').textContent = T.editSave;
    document.getElementById('cell-editor-shortcut').textContent = T.editShortcut;
    document.getElementById('date-picker').setAttribute('aria-label', T.dateTimeLabel);
    document.getElementById('date-picker-today').textContent = T.dateTimeToday;
    document.getElementById('date-picker-clear').textContent = T.dateTimeClear;
    document.getElementById('date-picker-prev').setAttribute('aria-label', T.dateTimePreviousMonth);
    document.getElementById('date-picker-next').setAttribute('aria-label', T.dateTimeNextMonth);
    document.getElementById('date-picker-prev-year').setAttribute('aria-label', T.dateTimePreviousYear);
    document.getElementById('date-picker-next-year').setAttribute('aria-label', T.dateTimeNextYear);
    document.getElementById('date-picker-grid').setAttribute('aria-label', T.dateTimeChooseDate);
    document.getElementById('date-picker-time-list').setAttribute('aria-label', T.dateTimeChooseTime);
    document.getElementById('date-picker-time-up').setAttribute('aria-label', T.dateTimeEarlier);
    document.getElementById('date-picker-time-down').setAttribute('aria-label', T.dateTimeLater);
  }
  applyI18nToDOM();
  statGroups  = document.getElementById('stat-groups');
  statRecords = document.getElementById('stat-records');

  // ── 6. Utilities ────────────────────────────────────────
  function hasBoolCol() {
    const groupCol = parseGroupBy(groupBy).col;
    return allColumns.filter(c => c !== groupCol)
      .some(c => allRecords.some(r => typeof r[c] === 'boolean'));
  }

  function refreshBoolSection() {
    const s = document.getElementById('bool-section');
    if (s) s.style.display = hasBoolCol() ? '' : 'none';
  }

  function applyMaxGroupH() {
    const app = document.getElementById('app');
    app.style.setProperty('--max-group-h', maxGroupH + 'px');
    app.classList.toggle('limit-maxh', limitMaxH);
  }

  function updateStickyTop() {
    // No-op (layout is now fixed, kept for compatibility)
  }

  function esc(s) {
    return String(s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  const REFERENCE_LABELS = Symbol('referenceLabels');

  function setReferenceDisplay(record, col, labels) {
    if (!Object.prototype.hasOwnProperty.call(record, REFERENCE_LABELS)) {
      Object.defineProperty(record, REFERENCE_LABELS, {
        value: Object.create(null), enumerable: false,
      });
    }
    const items = labels.filter(label => label != null && label !== '')
      .map(label => String(label));
    record[REFERENCE_LABELS][col] = items;
    record[col] = items.join(', ');
  }

  function renderReferencePills(labels) {
    const items = (Array.isArray(labels) ? labels : [labels])
      .filter(label => label != null && label !== '' && label !== 0)
      .map(label => String(label));
    if (!items.length)
      return `<span class="cell-null" aria-label="${T.cellEmpty}">—</span>`;
    return '<span class="cell-ref-list">' + items.map(label =>
      `<span class="cell-ref-pill" title="${esc(label)}">${esc(label)}</span>`).join('')
      + '</span>';
  }

  function referenceDisplayLabels(value, isList = false) {
    if (value == null || value === '' || value === 0) return [];
    if (!Array.isArray(value)) return [String(value)];
    if (value[0] === 'l') return referenceDisplayLabels(value[1], true);
    if (value[0] === 'r') return referenceDisplayLabels(value[2], true);
    if (value[0] === 'L')
      return value.slice(1).flatMap(item => referenceDisplayLabels(item));
    if (value[0] === 'R') return referenceDisplayLabels(value[2]);
    return isList ? value.flatMap(item => referenceDisplayLabels(item))
      : [String(value)];
  }

  // ── 6b. Dates: detection, parsing, bucketing ─────────────
  // A column is "date-like" if it has ≥ 1 non-empty value and all of
  // its non-empty values are:
  //  - numbers in the epoch range [1980-01-01, 2100-01-01] UTC
  //    (Grist sends Date/DateTime as seconds), or
  //  - ISO 8601 strings (YYYY-MM-DD with optional time/offset)
  //    that parse into the same range. Strings without a timezone
  //    designator are interpreted as UTC.
  function isDateLikeColumn(col) {
    // A declared date column keeps its type even when every selected value is cleared.
    const type = (columnTypes[col] || '').split(':')[0];
    if (type === 'Date' || type === 'DateTime') return true;
    if (dateLikeCache.has(col)) return dateLikeCache.get(col);
    let has = false;
    for (const r of allRecords) {
      const v = r[col];
      if (v == null || v === '') continue;
      if (typeof v === 'number') {
        if (v < DATE_EPOCH_MIN || v > DATE_EPOCH_MAX) {
          dateLikeCache.set(col, false);
          return false;
        }
      } else if (typeof v === 'string' || typeof v === 'object') {
        if (parseDateValueSec(v) == null) {
          dateLikeCache.set(col, false);
          return false;
        }
      } else {
        dateLikeCache.set(col, false);
        return false;
      }
      has = true;
    }
    dateLikeCache.set(col, has);
    return has;
  }

  // Decode the selection: "col::day|month|year" or plain "col".
  function parseGroupBy(val) {
    const m = /^(.*)::(day|month|year)$/.exec(val || '');
    return m ? { col: m[1], granularity: m[2] }
             : { col: val, granularity: null };
  }

  // UTC bucket start in milliseconds (day / month / year).
  function bucketStartMs(epochSec, granularity) {
    const d = new Date(epochSec * 1000);
    const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
    if (granularity === 'year')  return Date.UTC(y, 0, 1);
    if (granularity === 'month') return Date.UTC(y, m, 1);
    return Date.UTC(y, m, day);
  }

  // Localized bucket label (always UTC).
  function bucketLabel(ms, granularity) {
    const d = new Date(ms);
    if (granularity === 'year') return String(d.getUTCFullYear());
    if (granularity === 'month')
      return d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
