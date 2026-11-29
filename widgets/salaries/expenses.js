// Salary payments are read from Transactions and matched by the raw teacher
// reference ID. Linked summary group lists select original All_att class rows.
let salaryPaymentsByMonth = new Map();
let salaryAllPayments = [];
let salaryPaymentsLoaded = false;
// These source-qualified keys identify payment edits and pre-7.75 layout options.
const salaryPaymentPeriodFields = { salary_forMonth: 'forMonth', salary_forWeek: 'forWeek' };
let salaryAvailablePaymentColumns = [WIDGET_CONFIG.receivedColumn];
let salaryWritablePaymentPeriodTypes = new Map();
let salaryPaymentMonthRegistry = null;
let salaryPaymentWeekRegistry = null;
let salaryWeekLabelsRequest = -1;
let salaryPaymentRequest = 0;
let salaryPendingPeriodReveal = null;
let salaryClassColumnsRequest = 0;
let salaryClassRowsLoading = false;
let salaryClassLoadError = '';
let salaryClassSourceId = null;
let salaryClassSelectionKey = null;
let salaryLastSelectedRecords = [];
let salaryDeferredClassRefresh = false;
let salaryClassesSelectedByTeacher = false;
let salarySelectedTeacherIds = new Set();
const selectedSalaryExpenseIds = new Set();
let salaryExpenseAnchorId = null;
const salaryRefreshButton = document.getElementById('btn-refresh-payments');
const salaryPaymentStatus = document.getElementById('salary-payment-status');

function salaryAmount(value) {
  return formatNumberValue(value);
}

function salaryPaymentRowsFor(key) {
  return salaryPaymentsByMonth.get(key) || [];
}

function salaryAddPaymentGroups(groups) {
  if (!salaryPaymentsLoaded) return;
  for (const key of salaryPaymentsByMonth.keys()) {
    if (groups.has(key)) continue;
    const empty = key === '\x00__empty__';
    groups.set(key, {
      key,
      label: empty ? null : bucketLabel(Number(key), 'month'),
      sortKey: empty ? null : Number(key),
      writeValue: null,
      records: [],
    });
  }
}

function salaryGroupTotalsHtml(group, displayCols) {
  const wage = sumColumn(group.records, 'wage');
  const payments = Array.isArray(group.payments) ? group.payments : salaryPaymentRowsFor(group.key);
  const received = payments.reduce((total, row) =>
    total + (Number.isFinite(row.amount) ? row.amount : 0), 0);
  const wageLabel = wage == null ? '—' : salaryAmount(wage);
  const count = sumColumn(group.records, 'count');
  const countLabel = count == null ? '—' : salaryAmount(count);
  const receivedLabel = salaryPaymentsLoaded ? salaryAmount(received) : '—';
  const matched = salaryPaymentsLoaded && wage != null
    && Math.abs(Math.abs(wage) - received) < 0.005;
  return '<span class="group-sums">'
    + (displayCols.includes('wage') ? `<span class="group-sum salary-income-sum" data-column="wage"`
    + ` title="Wage: ${esc(wageLabel)}" aria-label="Wage: ${esc(wageLabel)}">${esc(wageLabel)}</span>`
    : '')
    + (displayCols.includes(WIDGET_CONFIG.receivedColumn)
      ? `<span class="group-sum salary-received-sum${matched ? ' salary-matched' : ''}"`
    + ` data-column="${esc(WIDGET_CONFIG.receivedColumn)}"`
    + ` title="Paid: ${esc(receivedLabel)}${matched ? ' · amounts match' : ''}"`
    + ` aria-label="Paid: ${esc(receivedLabel)}${matched ? '; amounts match' : ''}">`
    + `${esc(receivedLabel)}</span>` : '')
    + (displayCols.includes('count') && isNumericColumn('count')
      ? `<span class="group-sum" data-column="count" title="Sum of count: ${esc(countLabel)}"`
      + ` aria-label="Sum of count: ${esc(countLabel)}">${esc(countLabel)}</span>` : '')
    + '</span>';
}

function salaryPaymentColumns() {
  return salaryAvailablePaymentColumns;
}

function salaryIsPaymentPeriodColumn(col) {
  return Object.hasOwn(salaryPaymentPeriodFields, col);
}

function salaryMigratePeriodColumnOptions() {
  // A combined field takes the first saved position of either source.
  columnOrder = [...new Set(columnOrder.map(col =>
    salaryIsPaymentPeriodColumn(col) ? salaryPaymentPeriodFields[col] : col))];
  for (const [previous, field] of Object.entries(salaryPaymentPeriodFields)) {
    for (const settings of [columnWidths, columnVisibility]) {
      if (!Object.hasOwn(settings, previous)) continue;
      if (!Object.hasOwn(settings, field)) settings[field] = settings[previous];
      delete settings[previous];
    }
    if (rowSort.column === previous) rowSort = { ...rowSort, column: field };
  }
}

function salaryRecordPeriodMeta(tableId, field, { tables, columns }) {
  const column = salaryPeriodRegistryColumnMeta(tableId, field, tables, columns);
  return column && salaryIsPeriodReference(field, column.type) ? column : null;
}

function salaryPaymentPeriodRegistry(field) {
  const monthly = field === 'forMonth';
  const linkedRegistry = monthly ? salaryPaymentMonthRegistry : salaryPaymentWeekRegistry;
  if (!linkedRegistry || !salaryPayrollActive()) return linkedRegistry;
  // Assigning a week or replaying history refreshes Weekly's registry maps.
  return monthly ? salaryPeriodMonths : salaryPeriodWeeks;
}

function salaryPeriodCellInfo(ref, registry) {
  if (ref.empty) return { label: '', sortKey: null };
  if (!ref.valid) return { label: 'Invalid link', sortKey: null };
  const period = registry?.get(ref.id);
  return { label: salaryPeriodCellLabel(period, ref.id), sortKey: period?.valid ? period.sortKey : ref.id };
}

function salaryPaymentPeriodCell(row, field) {
  const ref = salaryPeriodReference(field === 'forMonth' ? row.monthRef : row.weekRef);
  return salaryPeriodCellInfo(ref, salaryPaymentPeriodRegistry(field));
}

async function salaryLoadVisibleWeekLabels(cols) {
  const request = salaryPaymentRequest;
  if (!cols.includes('forWeek') || salaryPayrollActive() || request === salaryWeekLabelsRequest
      || !salaryAllPayments.some(row => salaryPeriodReference(row.weekRef).id)) return;
  salaryWeekLabelsRequest = request;
  try {
    const metadata = await salaryLoadPeriodMetadata();
    if (request !== salaryPaymentRequest || !salaryRecordPeriodMeta(WIDGET_CONFIG.expensesTableId, 'forWeek', metadata)) return;
    const { weeks } = await salaryLoadPeriodRegistries();
    if (request !== salaryPaymentRequest) return;
    salaryPaymentWeekRegistry = weeks;
    render();
  } catch (_) {
    // Calendar payments stay available with reference IDs if week labels cannot load.
  }
}

function salaryColumnLabel(col) {
  if (salaryTeacherColumnIds.includes(col)) return 'per';
  if (col === WIDGET_CONFIG.receivedColumn) return 'paid';
  return col;
}

function salaryTableRowsHtml(cols, group, classRowHtml) {
  const payments = group.payments || salaryPaymentRowsFor(group.key);
  const teacherColumn = salaryTeacherColumn(columnTypes);
  const groupedDateColumn = parseGroupBy(groupBy).col;
  const dateColumn = dateTimeStartColumn(cols)
    || (cols.includes(groupedDateColumn) ? groupedDateColumn
      : cols.find(col => ['Date', 'DateTime'].includes(columnBaseType(columnTypes[col]))));
  const rows = group.records.map(record => ({ record })).concat(payments.map(payment => ({ payment })));
  const col = rowSort.column;
  const type = rowSortColumnType();
  const ordered = col && isDisplayColumn(col)
    ? sortRowsByKey(rows, ({ record, payment }) => {
      if (record) {
        if (salaryClassPeriodField(col)) {
          const registry = col === 'forMonth' ? salaryClassMonthRegistry : salaryPeriodWeeks;
          return salaryPeriodCellInfo(salaryClassPeriodReference(record, col), registry).sortKey;
        }
        return isPaymentOnlyColumn(col) ? null : rowSortKey(record[col], type);
      }
      if (salaryIsPeriodField(col)) return salaryPaymentPeriodCell(payment, col).sortKey;
      if (col === dateColumn) return payment.sec;
      if (col === teacherColumn) return payment.performanceIds.map(id => referenceDisplayLabel(col, id)).join(', ');
      if (col === WIDGET_CONFIG.receivedColumn) return rowSortKey(payment.amount, 'Numeric');
      if (col === 'notes') return rowSortKey(payment.notes, 'Text');
      return null;
    }) : rows;
  return ordered.map(({ record, payment }) => record
    ? classRowHtml(record) : salaryPaymentRowHtml(cols, payment, dateColumn, teacherColumn)).join('');
}

function salaryPaymentRowHtml(cols, row, dateColumn, teacherColumn) {
  const source = `Salary payment from ${WIDGET_CONFIG.expensesTableId} #${row.id}`;
  const title = row.monthAssignmentNote ? `${source} · ${row.monthAssignmentNote}` : source;
  return `<tr class="salary-payment-row${selectedSalaryExpenseIds.has(String(row.id)) ? ' row-selected' : ''}" data-expense-id="${esc(row.id)}"`
    + ` title="${esc(title)}">`
    + `<td class="row-grip-cell"><button type="button" class="row-grip salary-expense-grip"`
    + ` data-expense-id="${esc(row.id)}" draggable="false"`
    + ` aria-pressed="${String(selectedSalaryExpenseIds.has(String(row.id)))}"`
    + ` aria-label="Select salary payment ${esc(row.id)}"`
    + ` title="Select salary payment">${gripIconHtml()}</button></td>`
    + cols.map(col => {
      if (col === dateColumn)
        return `<td class="salary-payment-date"><span class="cell-display-value cell-num">${esc(row.dateLabel)}</span></td>`;
      if (col === teacherColumn)
        return `<td>${renderReferencePills(row.performanceIds.map(id => referenceDisplayLabel(col, id)))}</td>`;
      if (col === WIDGET_CONFIG.receivedColumn)
        return `<td class="cell-number salary-payment-amount"><span class="cell-display-value cell-num">${Number.isFinite(row.amount) ? esc(salaryAmount(row.amount)) : '—'}</span></td>`;
      if (salaryIsPeriodField(col) && salaryAvailablePaymentColumns.includes(col)) {
        const value = renderReferencePills([salaryPaymentPeriodCell(row, col).label]);
        if (!salaryWritablePaymentPeriodTypes.has(col))
          return `<td data-payment-period="${col}">${value}</td>`;
        return `<td class="cell-editable" data-payment-period="${col}">`
          + `<button type="button" class="cell-edit-btn" data-edit-kind="payment-period"`
          + ` data-edit-id="${esc(row.id)}" data-edit-col="salary_${col}" aria-label="Edit ${col} for payment ${esc(row.id)}"`
          + ` aria-haspopup="dialog" aria-controls="salary-ref-editor" aria-expanded="false">`
          + `<span class="cell-edit-value">${value}</span></button></td>`;
      }
      if (col === 'notes')
        return `<td class="salary-payment-notes"><span class="cell-display-value" title="${esc(row.notes)}">${esc(row.notes)}</span></td>`;
      return '<td></td>';
    }).join('')
    + '<td class="row-actions"></td></tr>';
}

function salaryRefreshExpenseSelection() {
  content.querySelectorAll('.salary-expense-grip[data-expense-id]').forEach(grip => {
    const selected = selectedSalaryExpenseIds.has(grip.dataset.expenseId);
    grip.setAttribute('aria-pressed', String(selected));
    grip.closest('tr')?.classList.toggle('row-selected', selected);
  });
}

function salaryClearExpenseSelection() {
  if (!selectedSalaryExpenseIds.size) return;
  selectedSalaryExpenseIds.clear();
  salaryExpenseAnchorId = null;
  salaryRefreshExpenseSelection();
}

// Keep payment cells out of Attendance ranges and bulk row actions. Their native
// buttons own focus, so a second ordinary click or Enter/F2 can open the picker.
content.addEventListener('pointerdown', event => {
  if (event.button === 0 && event.target.closest('button[data-edit-kind="payment-period"]'))
    event.preventDefault();
});
content.addEventListener('focusin', event => {
  if (!event.target.closest('button[data-edit-kind="payment-period"]')) return;
  if (selectedCell) clearSelectedCell();
  if (selectedIds.size) {
    selectedIds.clear();
    selectionAnchorId = null;
    finishSelectionChange();
  }
  salaryClearExpenseSelection();
});
content.addEventListener('keydown', event => {
  const button = event.target.closest('button[data-edit-kind="payment-period"]');
  if (!button) return;
  if (isCellClearKey(event) && document.activeElement === button) {
    event.preventDefault();
    if (!event.repeat) salaryClearPaymentPeriod(button);
    return;
  }
  if (event.key !== 'F2' && event.key !== 'Enter') return;
  event.preventDefault();
  button.click();
});
content.addEventListener('click', event => {
  const button = event.target.closest('button[data-edit-kind="payment-period"]');
  if (!button || !button.isConnected || cellHistoryBusy || inlineEditorInput()) return;
  const open = !event.detail || document.activeElement === button;
  button.focus({ preventScroll: true });
  if (!open) return;
  salaryOpenRecordPeriod(button.dataset.editId, button.dataset.editCol, button);
});

content.addEventListener('click', event => {
  const grip = event.target.closest('.salary-expense-grip[data-expense-id]');
  if (!grip) return;
  event.preventDefault();
  event.stopPropagation();
  const id = grip.dataset.expenseId;
  if (selectedIds.size) {
    selectedIds.clear();
    selectionAnchorId = null;
    finishSelectionChange();
  }
  const additive = event.ctrlKey || event.metaKey;
  if (event.shiftKey) {
    const orderedIds = [...content.querySelectorAll('.salary-expense-grip[data-expense-id]')]
      .filter(button => !button.closest('.group.collapsed'))
      .map(button => button.dataset.expenseId);
    const targetIndex = orderedIds.indexOf(id);
    if (targetIndex < 0) return;
    let anchorIndex = orderedIds.indexOf(salaryExpenseAnchorId);
    if (anchorIndex < 0) {
      salaryExpenseAnchorId = id;
      anchorIndex = targetIndex;
    }
    if (!additive) selectedSalaryExpenseIds.clear();
    orderedIds.slice(Math.min(anchorIndex, targetIndex), Math.max(anchorIndex, targetIndex) + 1)
      .forEach(expenseId => selectedSalaryExpenseIds.add(expenseId));
  } else if (additive) {
    if (selectedSalaryExpenseIds.has(id)) selectedSalaryExpenseIds.delete(id);
    else selectedSalaryExpenseIds.add(id);
    salaryExpenseAnchorId = id;
  } else {
    const alreadySoleSelected = selectedSalaryExpenseIds.size === 1
      && selectedSalaryExpenseIds.has(id);
    selectedSalaryExpenseIds.clear();
    if (!alreadySoleSelected) selectedSalaryExpenseIds.add(id);
    salaryExpenseAnchorId = alreadySoleSelected ? null : id;
  }
  salaryRefreshExpenseSelection();
});

function salaryRawRef(value) {
  const id = Number(Array.isArray(value) && value[0] === 'R' ? value[2] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function salaryGroupIds(value) {
  if (!Array.isArray(value)) return [];
  if (value[0] === 'l') return salaryGroupIds(value[1]);
  if (value[0] === 'r')
    return (Array.isArray(value[2]) ? value[2] : []).map(salaryRawRef).filter(id => id != null);
  if (value[0] !== 'L') return [];
  return value.slice(1).map(salaryRawRef).filter(id => id != null);
}

function salaryReferenceIds(value) {
  return referenceIds(value);
}

function salaryDisplayClassCell(col, value, record) {
  if (Array.isArray(value) && value[0] === 'l')
    return salaryDisplayClassCell(col, value[1], record);
  const type = columnTypes[col] || '';
  if (salaryIsPeriodField(col) && /^(Ref|RefList):/.test(type))
    return salarySetClassPeriodValue(record, col, value);
  if (type.startsWith('Ref:')) {
    const id = salaryRawRef(value);
    setReferenceDisplay(record, col, id == null ? [] : [referenceDisplayLabel(col, id)]);
    return record[col];
  }
  if (type.startsWith('RefList:')) {
    setReferenceDisplay(record, col,
      salaryGroupIds(value).map(id => referenceDisplayLabel(col, id)));
    return record[col];
  }
  if (Array.isArray(value) && (value[0] === 'D' || value[0] === 'd'))
    return value[1];
  return value;
}

function salaryIsSameClassSelection(selectedRecords) {
  // Adding a lesson expands a summary's group RefList without changing the selected summary row.
  const key = JSON.stringify(selectedRecords.map(row => [row.id, Array.isArray(row.group),
    ...salaryTeacherColumnIds.map(col => row[col])]));
  const same = selectedRecords.length > 0 && key === salaryClassSelectionKey;
  if (!same) {
    salarySelectedTeacherIds = new Set();
    salaryPendingPeriodReveal = null;
    salaryDeferredClassRefresh = false;
  }
  salaryClassSelectionKey = key;
  return same;
}

function salaryReceiveClassSelection(selectedRecords) {
  const same = salaryIsSameClassSelection(selectedRecords);
  salaryLastSelectedRecords = selectedRecords;
  if (same && lessonWritesActive(salaryClassSelectionKey)) {
    salaryDeferredClassRefresh = true;
    return;
  }
  if (!same && typeof salaryClosePeriodEditor === 'function') salaryClosePeriodEditor();
  salaryLoadClassColumns(selectedRecords, records => {
    applyIncomingRecords(records, false);
    salaryRefreshPayments(true, same);
  }, { keepPayments: same });
  if (!same) applyIncomingRecords([], false);
}

function salaryResumeFooterSelection() {
  if (!salaryDeferredClassRefresh || lessonWritesActive(salaryClassSelectionKey)) return;
  salaryDeferredClassRefresh = false;
  salaryReceiveClassSelection(salaryLastSelectedRecords);
}

async function salaryLoadCreatedLessons(entries, selectionKey) {
  const request = salaryClassColumnsRequest;
  const current = () => selectionKey === salaryClassSelectionKey;
  const added = entries.filter(entry => !entry.duplicateOf);
  if (!current() && !added.length) return;
  let changed = [];
  // The following read includes callbacks already received. A later one may describe a newer edit.
  if (current()) salaryDeferredClassRefresh = false;
  try {
    const classes = await grist.docApi.fetchTable(await salaryResolveClassTableId());
    if (!Array.isArray(classes.id)) throw new Error('Attendance rows are unavailable');
    if (added.length) {
      const indices = new Map(classes.id.map((id, index) => [Number(id), index]));
      changed = added.filter(entry => !storedRowMatchesFields(classes, indices.get(entry.id), entry.fields));
    }
    let applied = false;
    if (current() && request === salaryClassColumnsRequest) {
      await salaryLoadClassColumns(salaryLastSelectedRecords, records => {
        queueRowAnimations(entries.filter(entry => entry.duplicateOf).map(entry => entry.id), 'row-enter', 950);
        applyCreatedLessons(records, entries);
        applied = true;
      }, { keepPayments: true, storedClasses: classes });
    }
    if (current() && !applied) salaryDeferredClassRefresh = true;
  } catch (error) {
    // A failed verification must not prevent the authoritative rows from loading on a later read.
    if (current()) salaryDeferredClassRefresh = true;
    throw error;
  }
  if (changed.length)
    throw new Error(`Grist created ${changed.map(entry => '#' + entry.id).join(', ')} but did not retain the assigned field values. Check column defaults, formulas, or triggers.`);
}

function salaryClearPaymentSnapshot() {
  salaryPaymentsByMonth = new Map();
  salaryAllPayments = [];
  salaryPaymentsLoaded = false;
}

async function salaryLoadClassColumns(selectedRecords, apply, { keepPayments = false, storedClasses = null } = {}) {
  salaryLastSelectedRecords = selectedRecords;
  const request = ++salaryClassColumnsRequest;
  salaryClassRowsLoading = selectedRecords.length > 0;
  salaryClassLoadError = '';
  if (!keepPayments) {
    ++salaryPaymentRequest;
    salaryClearPaymentSnapshot();
  }
  if (!storedClasses)
    salaryPaymentStatus.textContent = selectedRecords.length ? 'Loading classes…' : 'No teacher selected';
  if (!selectedRecords.length) { apply([]); return; }
  try {
    const sourceId = storedClasses && salaryClassSourceId ? salaryClassSourceId : await grist.selectedTable.getTableId();
    await getWritableColumnIds();
    const classTableId = await salaryResolveClassTableId();
    const teacherColumn = salaryTeacherColumn(columnTypes);
    const teacherTableId = /^(?:Ref|RefList):(.+)$/.exec(columnTypes[teacherColumn] || '')?.[1];
    const teacherSource = sourceId === teacherTableId;
    // Some Grist builds report the source table ID for a summary section.
    // The selected records still carry the summary's group RefList in that case.
    const linkedRows = sourceId === classTableId
      && selectedRecords.some(row => salaryGroupIds(row.group).length
        || (!Object.hasOwn(columnTypes, 'group') && Array.isArray(row.group)));
    let selectedSource = null;
    if (linkedRows) {
      // The AddRecord acknowledgement can precede the summary's updated group RefList.
      selectedSource = storedClasses && grist.viewApi?.fetchSelectedTable
        ? grist.viewApi.fetchSelectedTable({ cellFormat: 'typed', expandRefs: false, includeColumns: 'all' })
        : { id: selectedRecords.map(row => row.id), group: selectedRecords.map(row => row.group),
          [teacherColumn]: selectedRecords.map(row => row[salaryTeacherColumn(row)]) };
    } else if (!teacherSource && sourceId !== classTableId) {
      selectedSource = grist.docApi.fetchTable(sourceId);
    }
    const [source, classes] = await Promise.all([
      selectedSource,
      storedClasses || grist.docApi.fetchTable(classTableId),
    ]);
    if (request !== salaryClassColumnsRequest) return;
    if (!Array.isArray(classes.id)) throw new Error('Attendance rows are unavailable');
    let classIds;
    const teacherIds = new Set();
    if (teacherSource) {
      selectedRecords.forEach(row => {
        const id = salaryRawRef(row.id);
        if (id != null) teacherIds.add(id);
      });
      const classTeacherColumn = salaryRequireTeacherColumn(classes, classTableId);
      classIds = classes.id.filter((id, index) => salaryReferenceIds(classes[classTeacherColumn][index])
        .some(teacherId => teacherIds.has(teacherId)));
    } else if (!source) classIds = selectedRecords.map(row => salaryRawRef(row.id));
    else {
      if (!Array.isArray(source.id) || !Array.isArray(source.group))
        throw new Error(`${sourceId}.group must link to Attendance rows`);
      const sourceById = new Map(source.id.map((id, index) => [Number(id), index]));
      const sourceTeacherColumn = salaryTeacherColumn(source);
      classIds = selectedRecords.flatMap(row => {
        const index = sourceById.get(Number(row.id));
        if (index != null && Array.isArray(source[sourceTeacherColumn]))
          salaryReferenceIds(source[sourceTeacherColumn][index]).forEach(id => teacherIds.add(id));
        return index == null ? [] : salaryGroupIds(source.group[index]);
      });
    }
    const selectedIds = new Set(classIds.filter(id => id != null));
    const refCols = Object.keys(columnTypes).filter(col =>
      !salaryClassPeriodField(col) && /^(Ref|RefList):/.test(columnTypes[col]));
    const hasClassLink = field => salaryClassPeriodField(field) && classes.id.some((id, index) =>
      selectedIds.has(Number(id)) && salaryPeriodReference(classes[field]?.[index]).id);
    // A month assignment affects Calendar wage totals even when the teacher has no payments.
    // Week labels are optional in Calendar and can fall back to the raw ID.
    const [labelsRead, monthRead] = await Promise.allSettled([
      storedClasses ? null : preloadReferenceChoices(refCols, () => request === salaryClassColumnsRequest),
      hasClassLink('forMonth') ? salaryLoadMonthRegistry() : null,
      hasClassLink('forWeek') ? salaryLoadPeriodRegistries() : null,
    ]);
    if (request !== salaryClassColumnsRequest) return;
    if (labelsRead.status === 'rejected') throw labelsRead.reason;
    if (monthRead.status === 'rejected') throw monthRead.reason;
    // Keep the month map with these class rows if an independent ledger refresh fails.
    salaryClassMonthRegistry = monthRead.value?.months ?? null;
    if (source && !teacherIds.size) {
      const labels = referenceDisplayLabelsByColumn.get(teacherColumn);
      selectedRecords.forEach(row => {
        const label = String(row[salaryTeacherColumn(row)] ?? '');
        labels?.forEach((value, id) => {
          if (value === label) teacherIds.add(id);
        });
      });
    }
    if (source && !selectedIds.size && !teacherIds.size)
      throw new Error(`${sourceId}.group has no Attendance rows or teacher for this selection`);
    // Direct class selections normally get these IDs during the subsequent ledger load.
    if (storedClasses && !teacherIds.size) {
      const teacherCol = salaryRequireTeacherColumn(classes, classTableId);
      classes.id.forEach((id, index) => {
        if (selectedIds.has(Number(id)))
          salaryReferenceIds(classes[teacherCol][index]).forEach(teacher => teacherIds.add(teacher));
      });
    }
    salarySelectedTeacherIds = teacherIds;
    salaryClassesSelectedByTeacher = teacherSource;
    salaryClassSourceId = sourceId;
    const cols = Object.keys(columnTypes).filter(col => Array.isArray(classes[col]));
    const records = classes.id.flatMap((id, index) => {
      if (!selectedIds.has(Number(id))) return [];
      const record = { id: Number(id) };
      cols.forEach(col => { record[col] = salaryDisplayClassCell(col, classes[col][index], record); });
      return [record];
    });
    // A teacher can have payments before their first class. Metadata still
    // supplies the class columns and monthly grouping for that empty selection.
    if (teacherIds.size && !records.length) {
      allColumns = cols;
      reconcileColumnOrder();
    }
    apply(records);
  } catch (error) {
    if (request !== salaryClassColumnsRequest) return;
    if (storedClasses) throw error;
    salaryClassRowsLoading = false;
    salarySelectedTeacherIds = new Set();
    salaryClearPaymentSnapshot();
    salaryClassLoadError = error.message || String(error);
    apply([]);
    salaryPaymentStatus.textContent = `Classes unavailable: ${salaryClassLoadError}`;
    showToast(`Load Attendance classes failed: ${salaryClassLoadError}`);
  } finally {
    if (request === salaryClassColumnsRequest) salaryClassRowsLoading = false;
  }
}

async function salaryRefreshPayments(alreadyRendered = false, keepPayments = false) {
  const request = ++salaryPaymentRequest;
  const classIds = new Set(allRecords.map(record => Number(record.id)));
  if (!keepPayments) salaryClearPaymentSnapshot();
  salaryRefreshButton.disabled = true;
  const hasSelection = classIds.size || salarySelectedTeacherIds.size;
  salaryPaymentStatus.textContent = hasSelection ? 'Loading payments…' : 'No teacher selected';
  if (!hasSelection) {
    salaryClearPaymentSnapshot();
    salaryPendingPeriodReveal = null;
    salaryClearExpenseSelection();
    salaryRefreshButton.disabled = false;
    return;
  }
  if (!alreadyRendered) render();

  try {
    await getWritableColumnIds();
    if (request !== salaryPaymentRequest) return;
    const teacherIds = new Set(salarySelectedTeacherIds);
    const payroll = typeof salaryPayrollActive === 'function' && salaryPayrollActive();
    const results = await Promise.allSettled([
      teacherIds.size ? null : grist.docApi.fetchTable(selectedTableId),
      grist.docApi.fetchTable(WIDGET_CONFIG.expensesTableId),
      payroll ? salaryLoadPeriodRegistries() : null,
    ]);
    if (request !== salaryPaymentRequest) return;
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
    const [classes, expenses, payrollPeriods] = results.map(result => result.value);
    const expenseTeacherColumn = salaryRequireTeacherColumn(expenses, WIDGET_CONFIG.expensesTableId);
    if (!Array.isArray(expenses.id) || !Array.isArray(expenses.datetime) || !Array.isArray(expenses.amount))
      throw new Error(`${WIDGET_CONFIG.expensesTableId} must have datetime and amount columns`);
    salaryAvailablePaymentColumns = [WIDGET_CONFIG.receivedColumn,
      ...Object.keys(salaryPeriodTargets).filter(field => Array.isArray(expenses[field]))];
    if (payroll && (!Array.isArray(expenses.forWeek) || !Array.isArray(expenses.forMonth)))
      throw new Error(`${WIDGET_CONFIG.expensesTableId} must have forWeek and forMonth Reference columns for payroll periods`);

    if (!teacherIds.size) {
      const classTeacherColumn = salaryRequireTeacherColumn(classes, selectedTableId);
      if (!Array.isArray(classes.id)) throw new Error(`${selectedTableId} rows are unavailable`);
      classes.id.forEach((id, index) => {
        if (classIds.has(Number(id)))
          salaryReferenceIds(classes[classTeacherColumn][index]).forEach(teacherId => teacherIds.add(teacherId));
      });
    }
    if (!teacherIds.size)
      throw new Error(`No Performance reference found in the selected ${selectedTableId} classes`);
    const payments = [];
    expenses.id.forEach((id, index) => {
      const performanceIds = salaryReferenceIds(expenses[expenseTeacherColumn][index]);
      if (!performanceIds.some(teacherId => teacherIds.has(teacherId))) return;
      const sec = parseDateValueSec(expenses.datetime[index]);
      const row = {
        id, sec, performanceIds,
        weekRef: expenses.forWeek?.[index], monthRef: expenses.forMonth?.[index],
        dateLabel: sec == null ? '—' : formatDateTimeSec(sec),
        notes: Array.isArray(expenses.notes) && expenses.notes[index] != null
          ? String(expenses.notes[index]) : '',
        amount: expenses.amount[index] == null || expenses.amount[index] === ''
          ? null : Number(expenses.amount[index]),
      };
      payments.push(row);
    });

    // Calendar uses the cash month unless a selected payment explicitly names a month.
    const monthRefs = !payroll && Array.isArray(expenses.forMonth)
      ? payments.map(row => salaryPeriodReference(row.monthRef)) : [];
    let assignedMonths = null;
    let displayedWeeks = null;
    const writablePeriods = new Map();
    const needsMonths = payroll || monthRefs.some(ref => ref.id > 0);
    if (needsMonths || (payments.length && salaryAvailablePaymentColumns.some(salaryIsPeriodField))) {
      const metadata = await salaryLoadPeriodMetadata().catch(error => {
        if (needsMonths) throw error;
        // Cash-month grouping remains available when optional edit metadata cannot be read.
        recordActionDiagnostic('Payment period metadata', 'error', error.message || String(error));
        return null;
      });
      if (request !== salaryPaymentRequest) return;
      for (const field of Object.keys(salaryPeriodTargets)) {
        const meta = metadata && salaryRecordPeriodMeta(WIDGET_CONFIG.expensesTableId, field, metadata);
        if (meta && !meta.isFormula && Array.isArray(expenses[field])) writablePeriods.set(field, meta.type);
      }
      if (needsMonths && salaryRecordPeriodMeta(WIDGET_CONFIG.expensesTableId, 'forMonth', metadata)) {
        const { months } = payrollPeriods || await salaryLoadMonthRegistry();
        if (request !== salaryPaymentRequest) return;
        assignedMonths = months;
      }
      if (payrollPeriods && salaryRecordPeriodMeta(WIDGET_CONFIG.expensesTableId, 'forWeek', metadata))
        displayedWeeks = payrollPeriods.weeks;
    }

    let invalidAssignments = 0;
    const months = new Map();
    payments.forEach((row, index) => {
      let key = row.sec == null ? '\x00__empty__'
        : String(bucketStartMs(dateTimeWallDate(row.sec).getTime() / 1000, 'month'));
      const monthRef = monthRefs[index];
      if (monthRef && !monthRef.empty) {
        const assigned = assignedMonths?.get(monthRef.id);
        if (assigned?.valid) {
          const assignedKey = String(assigned.sortKey);
          if (assignedKey !== key) row.monthAssignmentNote = `Assigned to ${assigned.label} by forMonth`;
          key = assignedKey;
        } else {
          invalidAssignments++;
          row.monthAssignmentNote = 'Invalid month assignment in forMonth';
        }
      }
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(row);
    });
    salarySelectedTeacherIds = teacherIds;
    months.forEach(rows => rows.sort((a, b) => (b.sec ?? -Infinity) - (a.sec ?? -Infinity)
      || Number(b.id) - Number(a.id)));
    salaryPaymentsByMonth = months;
    salaryPaymentMonthRegistry = assignedMonths;
    salaryPaymentWeekRegistry = displayedWeeks;
    salaryWritablePaymentPeriodTypes = writablePeriods;
    salaryAllPayments = payments;
    salaryPaymentsLoaded = true;
    const presentIds = new Set(payments.map(row => String(row.id)));
    selectedSalaryExpenseIds.forEach(id => {
      if (!presentIds.has(id)) selectedSalaryExpenseIds.delete(id);
    });
    if (!selectedSalaryExpenseIds.size) salaryExpenseAnchorId = null;
    const count = payments.length;
    const assignmentStatus = invalidAssignments
      ? ` · ${invalidAssignments} invalid month assignment${invalidAssignments === 1 ? '' : 's'}` : '';
    salaryPaymentStatus.textContent = `${count} ${count === 1 ? 'payment' : 'payments'}${assignmentStatus}`;
  } catch (error) {
    if (request !== salaryPaymentRequest) return;
    salaryClearPaymentSnapshot();
    const message = error && error.message ? error.message : String(error);
    salaryPaymentStatus.textContent = `Payments unavailable: ${message}`;
    showToast(`Load payments failed: ${message}`);
  } finally {
    if (request === salaryPaymentRequest) {
      if (salaryPendingPeriodReveal) {
        const { recordId, source, view } = salaryPendingPeriodReveal;
        if (view === salaryPeriodView) {
          if (source === 'payment') salaryRevealPaymentPeriod(recordId);
          else salaryRevealClassPeriod(recordId);
        }
        salaryPendingPeriodReveal = null;
      }
      salaryRefreshButton.disabled = false;
      render();
    }
  }
}

salaryRefreshButton.addEventListener('click', () => {
  if (typeof salaryInvalidatePeriodRegistries === 'function') salaryInvalidatePeriodRegistries();
  if (typeof salaryClassPeriodField === 'function' && ['forMonth', 'forWeek'].some(salaryClassPeriodField))
    salaryReloadClassPeriods();
  else salaryRefreshPayments();
});
