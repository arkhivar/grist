#!/usr/bin/env node
'use strict';

// Payroll registries organize editable classes and payment period assignments.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const sec = value => Date.parse(value) / 1000;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
async function waitFor(condition, label = 'payroll period view') {
  const deadline = Date.now() + 2500;
  while (Date.now() < deadline) {
    if (condition()) { await tick(); return; }
    await tick();
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function fixture({ view = 'calendar', paymentOnly = false, deferWeeks = false,
  weekFailure = false, wrongMonthType = false, formulaMonth = false,
  deferMonths = false, monthFailure = '', monthRefs = [0, 201, 0, 0, 0, 201, 201],
  transactionMonthType = 'Ref:MonthRegistry', transactionWeekType = 'Ref:WeekRegistry',
  commonStudent = false, savedCollapsed, savedLayout = {}, deferTransactions = false,
  attendanceWeek = false, classPeriodTypes = {}, registryDisplayNums = false } = {}) {
  const html = read('salaries.html');
  const dom = new JSDOM(html, { url: 'https://arkhivar.github.io/grist/salaries.html',
    runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  const doc = win.document;
  const attendance = {
    id: [11, 12, 13],
    start: ['2026-09-27T23:00:00Z', '2026-10-04T14:30:00Z', '2026-06-29T15:00:00Z'].map(sec),
    end: ['2026-09-28T00:00:00Z', '2026-10-04T15:30:00Z', '2026-06-29T16:00:00Z'].map(sec),
    t: [['L', 7], ['L', 7], ['L', 7]],
    notes: ['Office hours', 'Next Monday in VLAT', 'June office hours'],
    wage: [100, -25, 200], count: [-1000, -250, -2000], sprint: ['Office', 'Office', 'Office'],
  };
  if (commonStudent) attendance.student = [41, 41, 41];
  if (attendanceWeek) attendance.forWeek = ['School week A', 'School week B', 'School week C'];
  for (const col of Object.keys(classPeriodTypes)) attendance[col] = [0, 0, 0];
  const transactions = {
    id: [1001, 1002, 1003, 1004, 1005, 1006, 1007],
    per: [['L', 7], ['L', 7], ['L', 7], ['L', 7], ['L', 7], ['L', 7], ['L', 8]],
    datetime: ['2026-07-09T01:00:00Z', '2026-07-10T01:00:00Z', '2026-10-08T01:00:00Z',
      '2026-07-12T01:00:00Z', '2026-08-01T01:00:00Z', '2026-10-08T02:00:00Z',
      '2026-07-05T01:00:00Z'].map(sec),
    amount: [300, 50, 100, 40, 5, 6, 75],
    notes: ['June week paid in July', 'June monthly bonus', 'October week',
      'Week has no assigned month', 'No period', 'Week payment assigned to June', 'Payment before any office hours'],
    forWeek: [101, 0, 102, 104, 0, 102, 0],
    forMonth: monthRefs?.slice(),
  };
  if (monthRefs == null) delete transactions.forMonth;
  const weeks = {
    id: [101, 102, 103, 104],
    weekStart: ['2026-06-29', '2026-09-28', '2026-10-05', '2026-07-06'].map(sec),
    weekEnd: ['2026-07-06', '2026-10-05', '2026-10-12', '2026-07-13'].map(sec),
    forMonth: [201, 204, 204, 0],
    isoKey: ['2026-W27', '2026-W40', '2026-W41', '2026-W28'],
    label: ['June week', 'Cross-month week', 'October week', 'Unassigned week'],
  };
  const months = {
    id: [201, 202, 203, 204],
    monthStart: ['2026-06-01', '2026-07-01', '2026-09-01', '2026-10-01'].map(sec),
    monthEnd: ['2026-07-01', '2026-08-01', '2026-10-01', '2026-11-01'].map(sec),
  };
  if (registryDisplayNums) {
    months.id.push(205);
    months.monthStart.push(sec('2026-11-01'));
    months.monthEnd.push(sec('2026-12-01'));
    months.displayNum = ['', '26-07(J)', '26-09(S)', '26-10(O)', '26-11(N)'];
    weeks.displayNum = ['26-27w', '26-40w', '26-41w', ''];
  }
  const tables = { id: [1, 2, 3, 4, 5, 6],
    tableId: ['ALL_ATT', 'PERFORMANCE', 'Transactions', 'WeekRegistry', 'MonthRegistry', 'FOLKS'] };
  const metadata = { id: [], parentId: [], colId: [], type: [], isFormula: [], visibleCol: [] };
  function column(parent, col, type, formula = false, visibleCol = 0) {
    metadata.id.push(100 + metadata.id.length); metadata.parentId.push(parent);
    metadata.colId.push(col); metadata.type.push(type); metadata.isFormula.push(formula);
    metadata.visibleCol.push(visibleCol);
  }
  column(2, 'name', 'Text');
  const teacherLabelRef = metadata.id[0];
  column(6, 'Name', 'Text');
  const studentLabelRef = metadata.id[1];
  Object.keys(attendance).filter(col => col !== 'id').forEach(col =>
    column(1, col, ['start', 'end'].includes(col) ? 'DateTime:Asia/Vladivostok'
      : col === 't' ? 'RefList:PERFORMANCE' : col === 'student' ? 'Ref:FOLKS'
        : classPeriodTypes[col] || (['wage', 'count'].includes(col) ? 'Numeric' : 'Text'),
    col === 'count', col === 't' ? teacherLabelRef : col === 'student' ? studentLabelRef : 0));
  Object.keys(transactions).filter(col => col !== 'id').forEach(col =>
    column(3, col, col === 'per' ? 'RefList:PERFORMANCE' : col === 'datetime' ? 'DateTime:Asia/Vladivostok'
      : col === 'amount' ? 'Numeric' : col === 'forWeek' ? transactionWeekType
        : col === 'forMonth' ? transactionMonthType : 'Text', false, col === 'per' ? teacherLabelRef : 0));
  Object.keys(weeks).filter(col => col !== 'id').forEach(col =>
    column(4, col, ['weekStart', 'weekEnd'].includes(col) ? 'Date'
      : col === 'forMonth' ? wrongMonthType ? 'Text' : 'Ref:MonthRegistry' : 'Text',
    col === 'forMonth' && formulaMonth));
  Object.keys(months).filter(col => col !== 'id').forEach(col =>
    column(5, col, col === 'displayNum' ? 'Text' : 'Date'));

  const calls = { fetches: [], writes: [], creates: [], options: [] };
  let writeFailure = null;
  let monthReadFailure = monthFailure;
  let onRecords;
  let onOptions;
  let releaseWeeks;
  const weekGate = deferWeeks ? new Promise(resolve => { releaseWeeks = resolve; }) : null;
  let releaseMonths;
  const monthGate = deferMonths ? new Promise(resolve => { releaseMonths = resolve; }) : null;
  let releaseTransactions;
  const transactionsGate = deferTransactions
    ? new Promise(resolve => { releaseTransactions = resolve; }) : null;
  win.grist = {
    ready(value) { assert.equal(value.requiredAccess, 'full'); },
    onRecords(callback) { onRecords = callback; }, onOptions(callback) { onOptions = callback; },
    setOption(key, value) { calls.options.push([key, plain(value)]); },
    selectedTable: { getTableId: async () => 'PERFORMANCE' },
    docApi: {
      async fetchTable(name) {
        calls.fetches.push(name);
        if (name === '_grist_Tables') return tables;
        if (name === '_grist_Tables_column') return metadata;
        if (name === 'ALL_ATT') return attendance;
        if (name === 'PERFORMANCE') return { id: [7, 8], name: ['me', 'zz'] };
        if (name === 'FOLKS') return { id: [41], Name: ['Common student'] };
        if (name === 'Transactions') {
          if (transactionsGate) await transactionsGate;
          return transactions;
        }
        if (name === 'WeekRegistry') {
          if (weekGate) await weekGate;
          if (weekFailure) throw new Error('Registry read denied by document rule');
          return weeks;
        }
        if (name === 'MonthRegistry') {
          if (monthGate) await monthGate;
          if (monthReadFailure) throw new Error(monthReadFailure);
          return months;
        }
        throw new Error(`Unexpected table ${name}`);
      },
      async applyUserActions(actions, options) {
        if (actions.some(([kind]) => kind !== 'RemoveRecord')) assert.equal(options?.parseStrings, false);
        if (writeFailure) throw writeFailure;
        const retValues = [];
        for (const [kind, table, id, fields] of actions) {
          if (kind === 'RemoveRecord') {
            assert.equal(table, 'ALL_ATT');
            const index = attendance.id.indexOf(id);
            assert(index >= 0);
            Object.values(attendance).forEach(values => values.splice(index, 1));
            retValues.push(null);
            continue;
          }
          if (kind === 'AddRecord') {
            assert.equal(table, 'ALL_ATT');
            const createdId = id || Math.max(...attendance.id) + 1;
            Object.entries(attendance).forEach(([col, values]) =>
              values.push(col === 'id' ? createdId : plain(fields[col] ?? null)));
            calls.creates.push({ table, id: createdId, fields: plain(fields), options: plain(options) });
            retValues.push(createdId);
            continue;
          }
          assert.equal(kind, 'UpdateRecord');
          const source = { ALL_ATT: attendance, WeekRegistry: weeks, Transactions: transactions }[table];
          assert(source, `unexpected write target ${table}`);
          const index = source.id.indexOf(id);
          assert(index >= 0, `write used a teacher ID instead of a ${table} row`);
          for (const [col, value] of Object.entries(fields)) {
            const columnIndex = metadata.colId.findIndex((name, i) =>
              name === col && metadata.parentId[i] === tables.id[tables.tableId.indexOf(table)]);
            if (metadata.isFormula[columnIndex]) {
              assert.equal(metadata.formula?.[columnIndex], '', 'Grist rejects writes to a calculated column');
              metadata.isFormula[columnIndex] = false; // Grist converts an empty formula on the first write.
            }
            source[col][index] = plain(value);
          }
          calls.writes.push({ table, id, fields: plain(fields), options: plain(options) });
          retValues.push(null);
        }
        return { retValues };
      },
    },
  };
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
    .map(match => match[1]).filter(src => !/^https?:/.test(src)).map(src => src.split('?')[0]);
  win.eval(scripts.map(read).join('\n;\n') + `
    window.payrollVisibleTestRows = () => visibleCellRows().map(row => row[0].dataset.cellId);
    window.payrollWriteTestCell = (id, col, value) => writeCellValues('Edit', [id], col, value);
    window.payrollFillTestPeriod = (col, source, target) => {
      activeFillDrag = { recordId: String(source), col, targetCells: [findDataCell(String(target), col)] };
      return finishCellFill(true);
    };
    window.payrollRangeTestState = () => ({ selected: selectedCell, rangeEnd: cellRangeEnd });
  `);
  function select(id = paymentOnly ? 8 : 7) { onRecords([{ id, name: id === 7 ? 'me' : 'zz' }]); }
  onOptions({ salaryPeriodView: view, ...savedLayout,
    ...(savedCollapsed === undefined ? {} : { salaryPeriodCollapsed: savedCollapsed }) },
  { accessLevel: 'full' });
  select();
  const leaf = key => [...doc.querySelectorAll('.group[data-group-key]')]
    .find(card => decodeURIComponent(card.dataset.groupKey) === key);
  const parent = key => [...doc.querySelectorAll('.salary-month[data-group-key]')]
    .find(card => decodeURIComponent(card.dataset.groupKey) === key);
  function expand(card) {
    assert(card, 'expected payroll group is absent');
    if (card.classList.contains('collapsed')) card.querySelector('.group-header').click();
  }
  function expandAll() {
    for (const selector of ['.salary-month.collapsed', '.group.collapsed']) {
      for (let attempt = 0; doc.querySelector(selector) && attempt < 30; attempt++)
        expand(doc.querySelector(selector));
      assert(!doc.querySelector(selector), 'expanding periods left an inaccessible group');
    }
  }
  function changeView(value) {
    const control = doc.getElementById('salary-view-select');
    assert(control, 'payroll view control was not added');
    control.value = value;
    control.dispatchEvent(new win.Event('change', { bubbles: true }));
  }
  return { win, doc, attendance, transactions, weeks, months, metadata, calls, select, selectRecords: onRecords,
    leaf, parent, expand, expandAll, changeView,
    calendarMonth: label => [...doc.querySelectorAll('.group[data-group-label]')]
      .find(card => card.dataset.groupLabel === label),
    payment: id => doc.querySelector(`tr[data-expense-id="${id}"]`),
    work: id => doc.querySelector(`tr[data-record-id="${id}"]`),
    releaseWeeks() { releaseWeeks?.(); },
    releaseMonths() { releaseMonths?.(); },
    releaseTransactions() { releaseTransactions?.(); },
    failMonthReads(message) { monthReadFailure = message; },
    failWrites(message) { writeFailure = message ? new Error(message) : null; },
    status: () => doc.getElementById('salary-payment-status').textContent,
    classIds: () => [...doc.querySelectorAll('tr[data-record-id]')].map(row => Number(row.dataset.recordId)).sort((a, b) => a - b),
    paymentIds: () => [...doc.querySelectorAll('.salary-payment-row')].map(row => Number(row.dataset.expenseId)).sort((a, b) => a - b),
    async loaded() {
      await waitFor(() => doc.querySelector('#column-strip th[data-column="start"]')
        && doc.getElementById('salary-payment-status').textContent.includes(paymentOnly ? '1 payment' : '6 payments'),
      'teacher-linked classes and payments');
      if (view === 'payroll') await waitFor(() => doc.querySelector('.salary-month'), 'payroll registry grouping');
    },
    async assign(weekId, monthId) {
      const button = doc.querySelector(`.salary-week-month[data-week-id="${weekId}"]`);
      assert(button, `week ${weekId} has no month assignment button`);
      button.click();
      await waitFor(() => !doc.getElementById('salary-month-picker').hidden, 'month assignment popover');
      const choice = monthId ? doc.querySelector(`#salary-month-options button[data-month-id="${monthId}"]`)
        : doc.getElementById('salary-month-clear');
      assert(choice, `month ${monthId} is absent from assignment choices`);
      choice.click();
    },
  };
}

function columnStripHeaders(doc) {
  return [...doc.querySelectorAll('#column-strip th')];
}

function tableCell(doc, row, column) {
  const index = columnStripHeaders(doc).findIndex(header => header.dataset.column === column);
  assert(index >= 0, `expected a visible header for ${column}`);
  assert(row?.cells[index], `expected a cell for ${column}`);
  return row.cells[index];
}

async function openPaymentPeriod(h, paymentId, field) {
  const anchor = h.payment(paymentId)?.querySelector(`[data-payment-period="${field}"] button`);
  assert(anchor, `missing ${field} picker on payment ${paymentId}`);
  anchor.click();
  await waitFor(() => !h.doc.getElementById('salary-ref-editor').hidden
    && !h.doc.getElementById('salary-ref-clear').disabled
    && h.doc.querySelector('#salary-ref-options [role="option"]'), `loaded ${field} choices`);
}

function chooseRegistryPeriod(h, label) {
  const choice = [...h.doc.querySelectorAll('#salary-ref-options [role="option"]')]
    .find(option => option.textContent.includes(label));
  assert(choice, `no registry choice matching ${label}`);
  choice.click();
}

function searchPeriodOptions(h, picker, query) {
  const input = h.doc.getElementById(`salary-${picker}-search`);
  input.value = query;
  input.dispatchEvent(new h.win.Event('input', { bubbles: true }));
  return [...h.doc.querySelectorAll(`#salary-${picker}-options [role="option"]`)];
}

async function openClassPeriod(h, id, field) {
  const cell = h.work(id)?.querySelector(`td[data-cell-col="${field}"]`);
  assert(cell, `missing ${field} on Attendance row ${id}`);
  cell.click();
  if (h.doc.getElementById('salary-ref-editor').hidden) cell.click();
  await waitFor(() => !h.doc.getElementById('salary-ref-editor').hidden
    && !h.doc.getElementById('salary-ref-clear').disabled
    && h.doc.querySelector('#salary-ref-options [role="option"]'), `Attendance ${field} choices`);
}

function setFixtureFormula(h, tableRef, field, body) {
  const i = h.metadata.colId.findIndex((col, index) => col === field && h.metadata.parentId[index] === tableRef);
  assert(i >= 0);
  h.metadata.isFormula[i] = true;
  h.metadata.formula ??= [];
  h.metadata.formula[i] = body;
  return i;
}

function pasteClassText(h, id, field, text) {
  const cell = tableCell(h.doc, h.work(id), field);
  if (!cell.classList.contains('cell-selected')) cell.click();
  const event = new h.win.Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: type => type === 'text/plain' ? text : '' } });
  cell.dispatchEvent(event);
}

let passed = 0;
let failed = 0;

function holdLessonWrites(h) {
  const api = h.win.grist.docApi;
  const apply = api.applyUserActions;
  const gate = { started: 0 };
  const wait = new Promise((resolve, reject) => { gate.release = resolve; gate.fail = reject; });
  api.applyUserActions = async (actions, options) => {
    if (actions.some(([kind]) => kind === 'AddRecord')) {
      gate.started++;
      await wait;
    }
    return apply(actions, options);
  };
  gate.restore = () => { api.applyUserActions = apply; };
  return gate;
}

async function test(name, config, check) {
  const h = fixture(config);
  try { await check(h); passed++; console.log(`PASS Salaries payroll: ${name}`); }
  catch (error) { failed++; console.error(`FAIL Salaries payroll: ${name}\n${error.stack || error}`); }
  finally { h.win.close(); }
}

async function main() {
  await test('explicit month links take precedence in Calendar months and the registry is shared across views',
    { savedLayout: { columnVisibility: { salary_forWeek: false } } }, async h => {
      await h.loaded();
      assert.equal(h.doc.getElementById('salary-view-select').value, 'calendar');
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 1);
      assert(!h.calls.fetches.includes('WeekRegistry'));
      assert(!h.doc.querySelector('.salary-month'));
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'June 2026');
      assert.equal(h.payment(1006)?.closest('.group').dataset.groupLabel, 'June 2026',
        'Calendar months should honor forMonth even when the payment also has a forWeek link');
      assert.equal(h.payment(1001)?.closest('.group').dataset.groupLabel, 'July 2026',
        'a week-only payment should still use its cash month');
      assert.equal(h.payment(1005)?.closest('.group').dataset.groupLabel, 'August 2026',
        'an unassigned payment should still use its cash month');
      assert.match(h.payment(1002).querySelector('.salary-payment-date').textContent, /2026-07-10 11:00/);
      assert.equal(h.payment(1002).querySelector('.salary-payment-amount').textContent, '50');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      const june = h.calendarMonth('June 2026');
      assert.equal(june.querySelector('.group-sum[data-column="salary_received"]').textContent, '56');
      assert.equal(june.querySelector('.group-sum[data-column="wage"]').textContent, '200');
      assert.equal(h.calendarMonth('July 2026').querySelector('.salary-received-sum').textContent, '340');
      assert.deepEqual(h.calls.writes, []);

      h.changeView('payroll');
      await waitFor(() => h.parent('payroll-month:201'));
      assert(h.calls.options.some(([key, value]) => key === 'salaryPeriodView' && value === 'payroll'));
      assert.equal(h.calls.fetches.filter(name => name === 'WeekRegistry').length, 1);
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 1);
      h.changeView('calendar');
      await waitFor(() => !h.doc.querySelector('.salary-month') && h.paymentIds().length === 6);
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      h.changeView('payroll');
      await waitFor(() => h.parent('payroll-month:201'));
      assert.equal(h.calls.fetches.filter(name => /Registry$/.test(name)).length, 2,
        'changing view repeatedly reloaded registry tables');
    });

  for (const [kind, monthRefs] of [
    ['blank', [0, null, '', 0, null, '', 201]],
    ['absent', null],
  ]) {
    await test(`Calendar months groups by cash date with ${kind} forMonth values`,
      { monthRefs, savedLayout: { columnVisibility: { salary_forWeek: false } } }, async h => {
      await h.loaded();
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'July 2026');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert(!h.calls.fetches.some(name => /Registry$/.test(name)),
        'a month registry read was started without a matching payment with an explicit month');
      if (kind === 'absent') {
        h.doc.getElementById('btn-columns').click();
        assert(!h.doc.querySelector('.column-control-row[data-column="forMonth"]'),
          'a missing ledger field was offered as an optional column');
      }
    });
  }

  await test('invalid Calendar month links keep their cash months and report the problem',
    { monthRefs: [0, 999, 204, 0, 0, 0, 201] }, async h => {
      h.months.monthEnd[3] = sec('2026-11-02');
      await h.loaded();
      assert.match(h.status(), /invalid month assignment/i);
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'July 2026',
        'a missing registry row removed the payment from its cash month');
      assert.equal(h.payment(1003)?.closest('.group').dataset.groupLabel, 'October 2026',
        'an invalid registry row removed the payment from its cash month');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.equal(h.calendarMonth('July 2026').querySelector('.salary-received-sum').textContent, '390');
      assert.deepEqual(h.calls.writes, []);
    });

  await test('Calendar months accepts one typed month link in a Reference List',
    { transactionMonthType: 'RefList:MonthRegistry',
      monthRefs: [['L', 201, 204], ['r', 'MonthRegistry', [201]], 0, 0, 0, 0, 201] }, async h => {
      await h.loaded();
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'June 2026');
      assert.equal(h.payment(1001)?.closest('.group').dataset.groupLabel, 'July 2026',
        'a multi-month list selected an arbitrary month');
      assert.match(h.status(), /\b1 invalid month assignment\b/i);
    });

  await test('Calendar months rejects references to another table even when the IDs match',
    { transactionMonthType: 'Ref:WeekRegistry', monthFailure: 'MonthRegistry is unavailable',
      savedLayout: { columnVisibility: { salary_forWeek: false } } }, async h => {
      await h.loaded();
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'July 2026');
      assert.equal(h.payment(1006)?.closest('.group').dataset.groupLabel, 'October 2026');
      assert.match(h.status(), /\b2 invalid month assignments\b/i);
      assert(!h.calls.fetches.includes('MonthRegistry'), 'a wrong-target Reference triggered a registry read');
    });

  await test('Calendar months reports a registry read failure and retries on refresh',
    { monthFailure: 'Month registry read denied by document rule',
      savedLayout: { columnVisibility: { salary_forWeek: false } } }, async h => {
      await waitFor(() => h.status().includes('Payments unavailable'), 'missing month registry warning');
      assert.match(h.status(), /Month registry read denied by document rule/);
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.paymentIds(), []);
      assert.equal(h.calendarMonth('June 2026').querySelector('.salary-received-sum').textContent, '—');
      h.failMonthReads('');
      h.doc.getElementById('btn-refresh-payments').click();
      await h.loaded();
      assert.equal(h.payment(1002)?.closest('.group').dataset.groupLabel, 'June 2026');
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 2);
      assert(!h.calls.fetches.includes('WeekRegistry'));
    });

  await test('Calendar month registry shares pending reads across teachers and reloads on refresh',
    { deferMonths: true }, async h => {
      await waitFor(() => h.calls.fetches.includes('MonthRegistry'), 'pending Calendar month load');
      h.select(8);
      await waitFor(() => h.calls.fetches.filter(name => name === 'Transactions').length === 2,
        'new teacher payments request');
      h.releaseMonths();
      await waitFor(() => h.status() === '1 payment' && h.payment(1007), 'second teacher payments');
      assert.deepEqual(h.classIds(), []);
      assert.deepEqual(h.paymentIds(), [1007]);
      assert.equal(h.payment(1007).closest('.group').dataset.groupLabel, 'June 2026');
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 1);

      h.months.monthStart[0] = sec('2026-11-01');
      h.months.monthEnd[0] = sec('2026-12-01');
      h.doc.getElementById('btn-refresh-payments').click();
      await waitFor(() => h.payment(1007)?.closest('.group').dataset.groupLabel === 'November 2026',
        'payment regrouped after registry refresh');
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 2);
      assert(!h.calls.fetches.includes('WeekRegistry'));
      assert.deepEqual(h.paymentIds(), [1007]);
      assert.deepEqual(h.calls.writes, []);
    });

  await test('crossing weeks honor explicit payment months and registry defaults, counting each row once',
    { view: 'payroll' }, async h => {
      await h.loaded();
      const june = h.parent('payroll-month:201');
      const october = h.parent('payroll-month:204');
      const unassigned = h.parent('payroll-unassigned');
      assert(june && october && unassigned);
      assert.equal(h.leaf('payroll-week:101').closest('.salary-month'), june);
      assert.equal(h.leaf('payroll-week:102').closest('.salary-month'), october,
        'a crossing week used its September start instead of its manual October parent');
      assert.equal(h.leaf('payroll-week:104').closest('.salary-month'), unassigned,
        'an unassigned week silently used its July date as a parent');
      assert(h.leaf('payroll-review').closest('.salary-month') === unassigned);
      const monthly = [...june.querySelectorAll('.group')]
        .find(card => card.dataset.groupLabel === 'Monthly items');
      assert(monthly, 'monthly bonus was not kept separate from weekly items');
      assert.equal(june.querySelector('.group-sum[data-column="salary_received"]').textContent, '356');
      assert.equal(june.querySelector('.group-sum[data-column="wage"]').textContent, '200');
      assert.equal(october.querySelector('.group-sum[data-column="wage"]').textContent, '75');
      assert.equal(october.querySelector('.group-sum[data-column="count"]').textContent, '-1250');
      assert.equal(october.querySelector('.group-sum[data-column="salary_received"]').textContent, '100');
      assert.equal(unassigned.querySelector('.group-sum[data-column="salary_received"]').textContent, '45');
      assert.equal(h.doc.querySelectorAll('tr[data-record-id]').length, 0,
        'collapsed payroll weeks rendered every class row eagerly');
      h.expandAll();
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual([...h.leaf('payroll-week:103').querySelectorAll('tr[data-record-id]')]
        .map(row => Number(row.dataset.recordId)), [12], 'VLAT Monday was assigned to the previous week');
      assert(h.leaf('payroll-week:101').querySelector('[data-expense-id="1001"] .salary-payment-date')
        .textContent.includes('2026-07-09'), 'grouping period overwrote the real cash date');
      const visibleMonthly = [...h.parent('payroll-month:201').querySelectorAll('.group')]
        .find(card => card.dataset.groupLabel === 'Monthly items');
      assert(visibleMonthly.querySelector('[data-expense-id="1002"]'), 'June bonus paid in July moved to July');
      const explicitWeek = h.payment(1006).closest('.group');
      assert.equal(explicitWeek.closest('.salary-month'), h.parent('payroll-month:201'));
      assert.match(explicitWeek.dataset.groupLabel, /^2026-W40\b/);
      assert(!explicitWeek.querySelector('.salary-week-month'), 'the registry picker cannot move an explicit payment');
      assert.equal(h.payment(1003).closest('.group'), h.leaf('payroll-week:102'));
      assert.equal(h.doc.querySelector('tr[data-record-id="11"]').closest('.group'), h.leaf('payroll-week:102'));
      explicitWeek.querySelector('.group-header').click();
      assert(!h.payment(1006), 'collapsed June week still renders its payment');
      assert(h.payment(1003), 'collapsing the June copy also collapsed the October week');
      h.expandAll();
      assert.equal(h.payment(1005).closest('.group'), h.leaf('payroll-review'));
      const sortColumn = col => h.doc.querySelector(
        `#column-strip th[data-column="${col}"] .column-sort-button`).click();
      const leafRowIds = key => [...h.leaf(key).querySelectorAll('tbody tr')]
        .map(row => Number(row.dataset.recordId || row.dataset.expenseId));
      assert.deepEqual(leafRowIds('payroll-week:101'), [1001, 13], 'start desc should place the later cash date first');
      sortColumn('start');
      assert.equal(h.doc.querySelector('#column-strip th[data-column="start"]').getAttribute('aria-sort'), 'ascending');
      assert.deepEqual(leafRowIds('payroll-week:101'), [13, 1001], 'start asc should place the earlier class first');
      sortColumn('salary_received');
      assert.deepEqual(leafRowIds('payroll-week:101'), [1001, 13]);
      assert.equal(h.parent('payroll-unassigned').querySelector('.group-sum[data-column="salary_received"]').textContent, '45');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.calls.writes, []);
    });

  await test('explicit weeks and months group signed payments without assigning the shared week',
    { view: 'payroll', transactionWeekType: 'RefList:WeekRegistry',
      monthRefs: [['R', 'MonthRegistry', 201], 201, 0, 0, 0, 201, 201] }, async h => {
      h.weeks.forMonth[0] = 0;
      h.transactions.forWeek[0] = ['r', 'WeekRegistry', [101]];
      h.transactions.forWeek[3] = 101;
      h.transactions.forWeek[5] = 101;
      h.transactions.amount[0] = -300;
      await h.loaded();
      h.expandAll();
      const assignedWeek = () => h.payment(1001).closest('.group');
      assert.equal(assignedWeek().closest('.salary-month'), h.parent('payroll-month:201'));
      assert.match(assignedWeek().dataset.groupLabel, /^2026-W27\b/);
      assert.equal(h.payment(1006).closest('.group'), assignedWeek());
      assert.equal(h.payment(1004).closest('.salary-month'), h.parent('payroll-unassigned'));
      assert.equal(h.doc.querySelector('tr[data-record-id="13"]').closest('.group'), h.payment(1004).closest('.group'));
      assert(!assignedWeek().querySelector('.salary-week-month'));
      assert(assignedWeek().querySelector('.group-add-row').disabled);
      assert.match(h.payment(1001).querySelector('.salary-payment-date').textContent, /2026-07-09 11:00/);
      assert.equal(h.payment(1001).querySelector('.salary-payment-amount').textContent.trim(), '-300');
      assert.equal(assignedWeek().querySelector('.salary-received-sum').textContent, '-294');
      assert.equal(h.parent('payroll-month:201').querySelector('.salary-received-sum').textContent, '-244');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.equal(h.weeks.forMonth[0], 0);
      assert.deepEqual(h.calls.writes, []);

      const sort = () => h.doc.querySelector('#column-strip th[data-column="salary_received"] .column-sort-button').click();
      const ordered = () => [...assignedWeek().querySelectorAll('tr[data-expense-id]')].map(row => Number(row.dataset.expenseId));
      sort();
      assert.deepEqual(ordered(), [1001, 1006]);
      sort();
      assert.deepEqual(ordered(), [1006, 1001]);
      await h.assign(101, 201);
      await waitFor(() => h.payment(1004)?.closest('.salary-month') === h.parent('payroll-month:201'),
        'week-only payment moved to the shared month');
      h.expandAll();
      assert.equal(h.payment(1004).closest('.group'), assignedWeek());
      assert.equal(h.doc.querySelector('tr[data-record-id="13"]').closest('.group'), assignedWeek());
      assert.equal(assignedWeek().querySelector('.salary-received-sum').textContent, '-254');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
    });

  await test('invalid links stay in review; a valid payment month overrides an invalid shared parent',
    { view: 'payroll', monthRefs: [201, 999, ['L', 201, 204], 201, 201, 0, 201] }, async h => {
      h.weeks.forMonth[0] = 999;
      h.weeks.weekEnd[3] = sec('2026-07-14');
      h.transactions.forWeek[4] = 999;
      h.transactions.forWeek[5] = 101;
      await h.loaded();
      h.expandAll();
      assert.equal(h.payment(1001).closest('.salary-month'), h.parent('payroll-month:201'));
      assert.match(h.payment(1001).closest('.group').dataset.groupLabel, /^2026-W27\b/);
      assert.deepEqual([...h.leaf('payroll-review').querySelectorAll('tr[data-expense-id]')]
        .map(row => Number(row.dataset.expenseId)).sort(), [1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.calls.writes, []);
    });

  for (const target of ['week', 'month']) {
    const wrongType = target === 'week' ? { transactionWeekType: 'Ref:MonthRegistry' }
      : { transactionMonthType: 'Ref:WeekRegistry' };
    await test(`Weekly rejects a ${target} link targeting another table even when the ID matches`,
      { view: 'payroll', ...wrongType }, async h => {
        await h.loaded();
        h.expandAll();
        assert.equal(h.payment(1006).closest('.group'), h.leaf('payroll-review'));
        assert.equal(h.payment(target === 'week' ? 1001 : 1002).closest('.group'), h.leaf('payroll-review'));
        assert.equal(h.payment(target === 'week' ? 1002 : 1001).closest('.salary-month'), h.parent('payroll-month:201'));
        assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
        assert.deepEqual(h.calls.writes, []);
      });
  }

  await test('Weekly shows the original ledger links after count by default',
    { view: 'payroll' }, async h => {
      await h.loaded();
      const select = h.doc.getElementById('salary-view-select');
      assert.equal(select.value, 'payroll', 'renaming the view changed its saved value');
      assert.equal(select.selectedOptions[0].textContent.trim(), 'Weekly');
      h.expandAll();
      const columns = columnStripHeaders(h.doc).map(header => header.dataset.column);
      const count = columns.indexOf('count');
      assert(count >= 0);
      assert.deepEqual(columns.slice(count + 1, count + 3), ['forMonth', 'forWeek']);
      h.doc.getElementById('btn-columns').click();
      for (const column of ['forMonth', 'forWeek']) {
        const control = h.doc.querySelector(`.column-control-row[data-column="${column}"]`);
        assert(control, `missing Columns control for ${column}`);
        assert.equal(control.querySelector('.column-control-name').textContent.trim(), column);
        const toggle = control.querySelector('.column-control-toggle');
        assert.equal(toggle.checked, true);
        const header = columnStripHeaders(h.doc).find(cell => cell.dataset.column === column);
        assert.equal(header?.querySelector('.column-name').textContent.trim(), column);
      }

      const monthly = h.payment(1002);
      const weekly = h.payment(1001);
      const assigned = h.payment(1006);
      assert.equal(tableCell(h.doc, monthly, 'forMonth').textContent.trim(), 'June 2026');
      assert.match(tableCell(h.doc, monthly, 'forWeek').textContent.trim(), /^(?:—)?$/);
      assert.equal(tableCell(h.doc, weekly, 'forWeek').textContent.trim(), '2026-W27');
      assert.match(tableCell(h.doc, weekly, 'forMonth').textContent.trim(), /^(?:—)?$/,
        'a parent month was displayed as an explicit transaction month link');
      assert.equal(tableCell(h.doc, assigned, 'forMonth').textContent.trim(), 'June 2026');
      assert.equal(tableCell(h.doc, assigned, 'forWeek').textContent.trim(), '2026-W40');
      assert.equal(assigned.closest('.salary-month'), h.parent('payroll-month:201'));

      const attendanceRow = h.doc.querySelector('tr[data-record-id="13"]');
      for (const column of ['forMonth', 'forWeek']) {
        assert.match(tableCell(h.doc, attendanceRow, column).textContent.trim(), /^(?:—)?$/,
          'an Attendance row showed an inferred ledger assignment');
        const cell = tableCell(h.doc, attendanceRow, column);
        assert.notEqual(cell.dataset.cellWritable, 'true');
        assert(!cell.querySelector('button, input, [contenteditable="true"]'), 'Attendance offered a payment period editor');
      }
      assert.equal(h.parent('payroll-month:201').querySelector('.salary-received-sum').textContent, '356');
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.calls.writes, []);
    });

  await test('older saved layouts insert new period fields after count and preserve explicit visibility',
    { deferTransactions: true, savedLayout: { columnOrder: ['notes', 'count', 'sprint', 'start'],
      columnVisibility: { salary_forMonth: false } } }, async h => {
      await waitFor(() => h.calls.fetches.includes('Transactions'));
      h.releaseTransactions();
      await h.loaded();
      const columns = () => columnStripHeaders(h.doc).map(header => header.dataset.column).filter(Boolean);
      assert.deepEqual(columns().slice(0, 5), ['notes', 'count', 'forWeek', 'sprint', 'start']);
      assert(!columns().includes('forMonth'));
      h.doc.getElementById('btn-columns').click();
      h.doc.querySelector('.column-control-row[data-column="forMonth"] .column-control-toggle').click();
      assert.deepEqual(columns().slice(0, 6), ['notes', 'count', 'forMonth', 'forWeek', 'sprint', 'start']);
      h.doc.getElementById('btn-reset-columns').click();
      const restored = columns();
      assert.equal(restored[0], 'start');
      assert.deepEqual(restored.slice(restored.indexOf('count'), restored.indexOf('sprint') + 1),
        ['count', 'forMonth', 'forWeek', 'sprint']);
    });

  await test('the merged column keeps native Attendance text and payment links when options arrive before Transactions',
    { deferTransactions: true, attendanceWeek: true, savedLayout: {
      columnVisibility: { salary_forMonth: true, salary_forWeek: true },
      columnOrder: ['start', 'salary_forWeek', 'notes', 'salary_forMonth', 'forWeek'],
    } }, async h => {
      await waitFor(() => h.calls.fetches.includes('Transactions')
        && columnStripHeaders(h.doc).some(header => header.dataset.column === 'start'),
      'Attendance headers while the ledger is loading');
      h.releaseTransactions();
      await h.loaded();

      assert.deepEqual(columnStripHeaders(h.doc).filter(header => header.dataset.column)
        .slice(0, 4).map(header => header.dataset.column),
      ['start', 'forWeek', 'notes', 'forMonth']);
      assert.equal(columnStripHeaders(h.doc).filter(header => header.dataset.column === 'forWeek').length, 1);
      assert.equal(tableCell(h.doc, h.payment(1002), 'forMonth').textContent.trim(), 'June 2026');
      await waitFor(() => tableCell(h.doc, h.payment(1001), 'forWeek').textContent.trim() === '2026-W27',
        'Calendar week label after restoring its visibility');
      const julyPaymentIds = () => [...h.calendarMonth('July 2026').querySelectorAll('tr[data-expense-id]')]
        .map(row => Number(row.dataset.expenseId));
      assert.deepEqual(julyPaymentIds(), [1004, 1001]);
      h.doc.querySelector('#column-strip th[data-column="forWeek"] .column-sort-button').click();
      assert.deepEqual(julyPaymentIds(), [1001, 1004], 'forWeek should sort payment rows by their assigned week');
      const attendanceRow = h.doc.querySelector('tr[data-record-id="13"]');
      const attendanceWeek = tableCell(h.doc, attendanceRow, 'forWeek');
      assert.equal(attendanceWeek.textContent.trim(), 'School week C');
      assert.equal(attendanceWeek.dataset.cellWritable, 'true');
      assert(!attendanceWeek.querySelector('[data-edit-kind="payment-period"]'));
      assert.deepEqual(h.calls.writes, []);
    });

  await test('payment-only teacher works; cached registry reads survive teacher changes', { view: 'payroll', paymentOnly: true },
    async h => {
      h.transactions.forWeek[6] = 101;
      await h.loaded();
      h.expandAll();
      assert.deepEqual(h.classIds(), []);
      assert.deepEqual(h.paymentIds(), [1007]);
      assert.equal(h.payment(1007).closest('.group'), h.leaf('payroll-week:101'));
      assert(!h.leaf('payroll-week:101').querySelector('.salary-week-month'),
        'a shared month picker was offered for a payment with its own matching month');
      assert.equal(h.parent('payroll-month:201').querySelector('.group-sum[data-column="salary_received"]').textContent, '75');
      h.select(7);
      await waitFor(() => h.status() === '6 payments');
      h.expandAll();
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.equal(h.calls.fetches.filter(name => name === 'WeekRegistry').length, 1);
      assert.equal(h.calls.fetches.filter(name => name === 'MonthRegistry').length, 1);
    });

  const classPeriods = { forMonth: 'Ref:MonthRegistry', forWeek: 'RefList:WeekRegistry' };
  await test('Calendar displays registry codes on both row sources and searches months by code or name',
    { classPeriodTypes: classPeriods, registryDisplayNums: true }, async h => {
      h.attendance.forMonth[0] = 204;
      h.attendance.forWeek[0] = ['L', 102];
      h.transactions.forMonth[5] = 204;
      await h.loaded();
      const pills = row => ['forMonth', 'forWeek'].map(col =>
        tableCell(h.doc, row, col).querySelector('.cell-ref-pill')?.textContent);
      await waitFor(() => pills(h.payment(1006))[1] === '26-40w', 'compact week on payment row');
      for (const row of [h.work(11), h.payment(1006)])
        assert.deepEqual(pills(row), ['26-10(O)', '26-40w']);
      assert.equal(pills(h.payment(1002))[0], 'June 2026', 'blank month code falls back to the readable name');
      assert.equal(pills(h.payment(1004))[1], '2026-W28', 'blank week code falls back to ISO week');
      await openClassPeriod(h, 11, 'forMonth');
      const all = searchPeriodOptions(h, 'ref', '');
      assert(all.every(option => !/#\d+/.test(option.textContent)));
      assert(all.some(option => option.textContent.trim() === 'June 2026'));
      for (const partial of ['NoVeMb', '26-11(n']) {
        const results = searchPeriodOptions(h, 'ref', partial);
        assert.equal(results.length, 1);
        assert.deepEqual([...results[0].children].map(span => span.textContent.trim()), ['26-11(N)', 'November 2026']);
      }
      chooseRegistryPeriod(h, 'November 2026');
      await waitFor(() => h.work(11)?.closest('.group').dataset.groupLabel === 'November 2026'
        && !h.doc.getElementById('btn-undo').disabled, 'regrouped lesson');
      assert.equal(pills(h.work(11))[0], '26-11(N)');
      assert.deepEqual(h.calls.writes.map(write => [write.table, write.fields]), [['ALL_ATT', { forMonth: 205 }]]);
      pasteClassText(h, 11, 'forMonth', 'July 2026');
      await waitFor(() => h.work(11)?.closest('.group').dataset.groupLabel === 'July 2026'
        && !h.doc.getElementById('btn-undo').disabled);
      assert.equal(pills(h.work(11))[0], '26-07(J)');
      pasteClassText(h, 11, 'forMonth', '26-11(N)');
      await waitFor(() => h.attendance.forMonth[0] === 205 && !h.doc.getElementById('btn-undo').disabled);
      assert.equal(h.transactions.forMonth[5], 204);
      h.weeks.displayNum[1] = 'Autumn W40';
      h.doc.getElementById('btn-refresh-payments').click();
      await waitFor(() => h.work(11) && h.payment(1006) && pills(h.work(11))[1] === 'Autumn W40'
        && pills(h.payment(1006))[1] === 'Autumn W40', 'both row sources use the refreshed registry value');
    });

  await test('Weekly searches codes, ISO weeks and dates, saves raw payment links and offers named month choices',
    { classPeriodTypes: classPeriods, view: 'payroll', registryDisplayNums: true }, async h => {
      h.weeks.weekStart[3] = sec('2026-12-28');
      h.weeks.weekEnd[3] = sec('2027-01-04');
      await h.loaded();
      h.expandAll();
      await openPaymentPeriod(h, 1001, 'forWeek');
      assert(searchPeriodOptions(h, 'ref', '').every(option => !/#\d+/.test(option.textContent)));
      assert.equal(searchPeriodOptions(h, 'ref', '26-41w')[0].textContent, '26-41w (Oct 5 - Oct 11)');
      assert.equal(searchPeriodOptions(h, 'ref', 'jan 3')[0].textContent, '2026-W53 (Dec 28 - Jan 3)');
      for (const partial of ['26-40W', '2026-w40', '2026-09-28', '2026-10-04', 'sEp 28']) {
        const results = searchPeriodOptions(h, 'ref', partial);
        assert.equal(results.length, 1);
        const parts = [...results[0].children].map(span => span.textContent.trim());
        assert.deepEqual(parts, ['26-40w', '(Sep 28 - Oct 4)']);
      }
      chooseRegistryPeriod(h, '26-40w');
      await waitFor(() => h.payment(1001)?.closest('.group') === h.leaf('payroll-week:102')
        && !h.doc.getElementById('btn-undo').disabled, 'payment assigned to the selected week');
      assert.equal(tableCell(h.doc, h.payment(1001), 'forWeek').querySelector('.cell-ref-pill').textContent, '26-40w');
      assert.deepEqual(h.calls.writes.map(write => [write.table, write.fields]), [['Transactions', { forWeek: 102 }]]);
      h.doc.querySelector('.salary-week-month[data-week-id="102"]').click();
      for (const partial of ['26-11', 'novemb']) {
        const results = searchPeriodOptions(h, 'month', partial);
        assert.equal(results.length, 1);
        assert.deepEqual([...results[0].children].map(span => span.textContent.trim()), ['26-11(N)', 'November 2026']);
        assert(!/#\d+/.test(results[0].textContent));
      }
    });

  await test('legacy column preferences merge once and sort weeks across classes and payments',
    { classPeriodTypes: classPeriods, deferTransactions: true, savedLayout: {
      columnOrder: ['notes', 'salary_forWeek', 'sprint', 'forWeek', 'forMonth', 'salary_forMonth'],
      columnVisibility: { salary_forMonth: true, forMonth: false, salary_forWeek: true },
      columnWidths: { salary_forMonth: 168, forMonth: 139, salary_forWeek: 157 },
      rowSort: { column: 'salary_forWeek', direction: 'asc' },
    } }, async h => {
      h.attendance.forMonth.fill(201);
      h.attendance.forWeek = [['L', 101], ['L', 103], ['L', 104]];
      h.transactions.id[5] = 11;
      await waitFor(() => h.calls.fetches.includes('Transactions'));
      h.releaseTransactions();
      await h.loaded();
      const columns = () => columnStripHeaders(h.doc).map(header => header.dataset.column).filter(Boolean);
      assert.deepEqual(columns().slice(0, 3), ['notes', 'forWeek', 'sprint']);
      assert(!columns().includes('forMonth'));
      const header = () => h.doc.querySelector('#column-strip th[data-column="forWeek"]');
      assert.equal(header().getAttribute('aria-sort'), 'ascending');
      assert.equal(h.doc.querySelector('col[data-column="forWeek"]').style.width, '157px');
      const rows = () => [...h.calendarMonth('June 2026').querySelectorAll('tr[data-expense-id], tr[data-record-id]')];
      const sortedIds = () => rows().map(row => row.dataset.recordId
        ? 'class ' + row.dataset.recordId : 'payment ' + row.dataset.expenseId);
      await waitFor(() => tableCell(h.doc, h.payment(11), 'forWeek').textContent.trim() === '2026-W40', 'week labels');
      assert.deepEqual(sortedIds(), ['class 11', 'class 13', 'payment 11', 'class 12', 'payment 1002']);
      header().querySelector('.column-sort-button').click();
      assert.deepEqual(sortedIds(), ['class 12', 'payment 11', 'class 13', 'class 11', 'payment 1002']);
      await waitFor(() => h.calls.options.some(([key, value]) =>
        key === 'rowSort' && value.column === 'forWeek' && value.direction === 'desc'), 'canonical sort preference');
      h.doc.getElementById('btn-columns').click();
      h.doc.querySelector('.column-control-row[data-column="forMonth"] .column-control-toggle').click();
      assert.deepEqual(columns().slice(0, 4), ['notes', 'forWeek', 'sprint', 'forMonth']);
      assert.equal(h.doc.querySelector('col[data-column="forMonth"]').style.width, '139px');
    });

  await test('class-only payroll month recovers from a failed registry read on Refresh without a teacher change',
    { classPeriodTypes: classPeriods, monthRefs: null, monthFailure: 'Payroll month access temporarily denied' }, async h => {
      delete h.transactions.forWeek;
      h.transactions.per.fill(['L', 8]);
      h.attendance.forMonth[0] = 202;
      await waitFor(() => h.doc.body.textContent.includes('Payroll month access temporarily denied'),
        'class registry error visible');
      assert(!h.work(11), 'unresolved month override was counted in the scheduled month');
      h.failMonthReads('');
      h.doc.getElementById('btn-refresh-payments').click();
      await waitFor(() => h.work(11)?.closest('.group').dataset.groupLabel === 'July 2026',
        'Refresh recovered a class period for the existing teacher');
      assert.equal(h.status(), '0 payments');
      assert.deepEqual(h.paymentIds(), []);
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      const columns = columnStripHeaders(h.doc).map(header => header.dataset.column);
      assert.deepEqual(columns.slice(columns.indexOf('count'), columns.indexOf('sprint') + 1),
        ['count', 'forMonth', 'forWeek', 'sprint']);
      assert.equal(h.calendarMonth('July 2026').querySelector('.group-sum[data-column="wage"]').textContent, '100');
      assert.deepEqual(h.calls.writes, []);
    });

  await test('Calendar assigns a class to another month, keeping its date, wage, count and separate payment',
    { classPeriodTypes: classPeriods, monthRefs: [0, 0, 0, 0, 0, 0, 0] }, async h => {
      h.transactions.id[0] = 11;
      h.attendance.forWeek[0] = ['r', 'WeekRegistry', [101]];
      await h.loaded();
      const group = () => h.work(11)?.closest('.group').dataset.groupLabel;
      const sum = (month, field) => h.calendarMonth(month).querySelector(`.group-sum[data-column="${field}"]`).textContent;
      const start = h.attendance.start[0];
      const fields = columnStripHeaders(h.doc).filter(header => header.dataset.column);
      const countIndex = fields.findIndex(header => header.dataset.column === 'count');
      assert.deepEqual(fields.slice(countIndex + 1, countIndex + 4).map(header => header.querySelector('.column-name').textContent),
        ['forMonth', 'forWeek', 'sprint']);
      h.doc.getElementById('btn-columns').click();
      const controls = [...h.doc.querySelectorAll('.column-control-name')]
        .map(control => control.textContent.trim()).filter(label => /forMonth|forWeek/.test(label));
      assert.deepEqual(controls, ['forMonth', 'forWeek']);
      h.doc.getElementById('btn-columns').click();
      assert.equal(group(), 'September 2026', 'a week link alone should keep the scheduled Calendar month');
      h.calendarMonth('June 2026').querySelector('.group-header').click();
      await openClassPeriod(h, 11, 'forMonth');
      chooseRegistryPeriod(h, 'June 2026');
      await waitFor(() => group() === 'June 2026' && !h.doc.getElementById('btn-undo').disabled, 'assigned class grouped in June');
      assert(!h.calendarMonth('June 2026').classList.contains('collapsed'));
      assert.equal(sum('June 2026', 'wage'), '300');
      assert.equal(sum('June 2026', 'count'), '-3000');
      assert.equal(h.payment(11).closest('.group'), h.calendarMonth('July 2026'));
      assert.equal(sum('July 2026', 'salary_received'), '390');
      assert.equal(h.transactions.forMonth[0], 0);
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.calls.writes[0], { table: 'ALL_ATT', id: 11,
        fields: { forMonth: 201 }, options: { parseStrings: false } });

      await openClassPeriod(h, 11, 'forMonth');
      h.doc.getElementById('salary-ref-clear').click();
      await waitFor(() => group() === 'September 2026' && !h.doc.getElementById('btn-undo').disabled);
      assert.equal(sum('June 2026', 'wage'), '200');
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => group() === 'June 2026' && !h.doc.getElementById('btn-redo').disabled);
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => group() === 'September 2026');
      assert.deepEqual(h.calls.writes.map(write => write.fields), [201, 0, 201, 0].map(forMonth => ({ forMonth })));
      assert(h.calls.writes.every(write => write.id === 11 && write.table === 'ALL_ATT'));
      assert.equal(h.attendance.start[0], start);
      assert.deepEqual(h.attendance.forWeek[0], ['r', 'WeekRegistry', [101]]);

      await openPaymentPeriod(h, 11, 'forMonth');
      const originalButton = tableCell(h.doc, h.payment(11), 'forMonth').querySelector('button');
      h.select(7);
      await waitFor(() => !originalButton.isConnected && h.payment(11) &&
        tableCell(h.doc, h.payment(11), 'forMonth').querySelector('button')?.getAttribute('aria-expanded') === 'true',
        'same-teacher refresh reanchors to the payment with the shared ID');
      assert.notEqual(tableCell(h.doc, h.work(11), 'forMonth').querySelector('button')?.getAttribute('aria-expanded'), 'true');
      chooseRegistryPeriod(h, 'October 2026');
      await waitFor(() => h.payment(11)?.closest('.group').dataset.groupLabel === 'October 2026');
      assert.equal(group(), 'September 2026');
      assert.equal(h.attendance.forMonth[0], 0);
      assert.deepEqual(h.calls.writes.at(-1), { table: 'Transactions', id: 11,
        fields: { forMonth: 204 }, options: { parseStrings: false } });
    });

  await test('Weekly combines explicit class assignments with scheduled weeks and month-only undated work',
    { view: 'payroll', classPeriodTypes: classPeriods }, async h => {
      h.attendance.forWeek[0] = ['l', ['r', 'WeekRegistry', [101]]];
      h.attendance.forMonth = [['R', 'MonthRegistry', 202], 201, 201];
      h.attendance.start[2] = null;
      await h.loaded();
      h.expandAll();
      const july = h.parent('payroll-month:202'), june = h.parent('payroll-month:201');
      const assigned = h.work(11).closest('.group');
      assert.equal(assigned.closest('.salary-month'), july);
      assert.match(assigned.dataset.groupLabel, /^2026-W27\b/);
      assert(!assigned.querySelector('.salary-week-month'), 'a shared week default cannot move this explicitly assigned class');
      assert.equal(h.work(12).closest('.salary-month'), june);
      assert.match(h.work(12).closest('.group').dataset.groupLabel, /^2026-W41\b/);
      assert.equal(h.work(13).closest('.salary-month'), june);
      assert.equal(h.work(13).closest('.group').dataset.groupLabel, 'Monthly items');
      assert.equal(july.querySelector('.group-sum[data-column="wage"]').textContent, '100');
      assert.equal(june.querySelector('.group-sum[data-column="wage"]').textContent, '175');
      assert.equal(june.querySelector('.group-sum[data-column="count"]').textContent, '-2250');
      assert.equal(june.querySelector('.salary-received-sum').textContent, '356');
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.calls.writes, []);

      assigned.querySelector('.group-add-row').click();
      await waitFor(() => h.calls.creates.length === 1, 'Attendance footer in an overridden week');
      const created = h.calls.creates[0];
      assert.equal(created.table, 'ALL_ATT');
      assert.equal(created.fields.start, sec('2026-06-30T14:00:00Z'));
      assert(!Object.hasOwn(created.fields, 'forWeek'), 'July 1 already belongs to the clicked week');
      assert.equal(created.fields.forMonth, 202);
      h.select(7);
      await waitFor(() => h.work(created.id) && h.work(created.id).closest('.salary-month') === h.parent('payroll-month:202'),
        'new class stays in the assigned payroll month');
      assert.equal(h.work(created.id).closest('.group'), h.work(11).closest('.group'));
    });

  await test('Weekly class picker writes one raw week, reveals its destination and clears back to the scheduled week',
    { view: 'payroll', classPeriodTypes: classPeriods }, async h => {
      setFixtureFormula(h, 1, 'forWeek', '');
      await h.loaded();
      h.expandAll();
      const start = h.attendance.start[0];
      const classWeek = () => h.work(11)?.closest('.group').dataset.groupLabel;
      h.parent('payroll-month:201').querySelector('.group-header').click();
      await openClassPeriod(h, 11, 'forWeek');
      chooseRegistryPeriod(h, '2026-W27');
      await waitFor(() => classWeek()?.includes('2026-W27') && !h.doc.getElementById('btn-undo').disabled);
      assert.equal(h.work(11).closest('.salary-month'), h.parent('payroll-month:201'));
      assert.equal(h.leaf('payroll-week:101').querySelector('.group-sum[data-column="wage"]').textContent, '300');
      assert.deepEqual(h.calls.writes[0], { table: 'ALL_ATT', id: 11, fields: { forWeek: ['L', 101] }, options: { parseStrings: false } });
      await openClassPeriod(h, 11, 'forWeek');
      h.doc.getElementById('salary-ref-clear').click();
      await waitFor(() => classWeek()?.includes('2026-W40') && !h.doc.getElementById('btn-undo').disabled);
      assert.equal(h.work(11).closest('.salary-month'), h.parent('payroll-month:204'));
      assert.deepEqual(h.calls.writes[1].fields, { forWeek: ['L'] });
      assert.equal(h.attendance.start[0], start);
      assert.deepEqual(h.weeks.forMonth, [201, 204, 204, 0]);
    });

  await test('invalid class links flag Calendar and route Weekly work to review; valid formula months can group',
    { classPeriodTypes: classPeriods }, async h => {
      h.attendance.forWeek = [['L', 101, 102], 0, 0];
      h.attendance.forMonth = [201, 999, 203];
      const formula = h.metadata.colId.findIndex((col, index) => col === 'forMonth' && h.metadata.parentId[index] === 1);
      h.metadata.isFormula[formula] = true;
      await h.loaded();
      await waitFor(() => h.work(13)?.closest('.group').dataset.groupLabel === 'September 2026');
      assert.equal(h.work(11).closest('.group'), h.calendarMonth('June 2026'));
      assert.equal(h.work(12).closest('.group'), h.calendarMonth('October 2026'));
      assert.match(h.doc.getElementById('salary-class-period-status').textContent, /1 invalid class month/i);
      assert(!h.work(11).querySelector('[data-cell-col="forMonth"] button[data-edit-id]'), 'formula month has an editor');
      h.changeView('payroll');
      await waitFor(() => h.parent('payroll-unassigned') && h.status().includes('6 payments'));
      h.expandAll();
      assert.equal(h.work(11).closest('.group'), h.leaf('payroll-review'));
      assert.equal(h.work(12).closest('.group'), h.leaf('payroll-review'));
      assert.equal(h.work(13).closest('.salary-month'), h.parent('payroll-month:203'));
      assert.deepEqual(h.classIds(), [11, 12, 13]);
      assert.deepEqual(h.calls.writes, []);
    });

  await test('pasting a class month updates grouping from the raw registry ID and Undo restores its date group',
    { classPeriodTypes: classPeriods, monthRefs: null, savedLayout: { columnVisibility: { salary_forWeek: false } } },
    async h => {
      setFixtureFormula(h, 1, 'forMonth', '');
      await h.loaded();
      const paymentCell = tableCell(h.doc, h.payment(1001), 'forMonth');
      assert.match(paymentCell.textContent.trim(), /^(?:—)?$/);
      assert(!paymentCell.querySelector('button'), 'a missing Transactions field offered a payment editor');
      pasteClassText(h, 11, 'forMonth', '#201');
      const month = () => h.work(11)?.closest('.group').dataset.groupLabel;
      await waitFor(() => month() === 'June 2026' && !h.doc.getElementById('btn-undo').disabled,
        'pasted class month assignment');
      assert.deepEqual(h.calls.writes[0], { table: 'ALL_ATT', id: 11, fields: { forMonth: 201 }, options: { parseStrings: false } });
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => month() === 'September 2026' && !h.doc.getElementById('btn-redo').disabled);
      assert.deepEqual(h.calls.writes[1].fields, { forMonth: 0 });
    });

  await test('first assignments on blank-formula Attendance references support picking, pasting and Undo',
    { view: 'payroll', classPeriodTypes: { forMonth: 'Ref:MonthRegistry', forWeek: 'Ref:WeekRegistry' } }, async h => {
      const monthIndex = setFixtureFormula(h, 1, 'forMonth', '');
      const weekIndex = setFixtureFormula(h, 1, 'forWeek', '');
      const payments = plain(h.transactions);
      await h.loaded();
      h.expandAll();
      const lessonWeek = () => h.work(11)?.closest('.group');
      const undo = h.doc.getElementById('btn-undo');
      h.work(11).querySelector('[data-act="dup"]').click();
      await waitFor(() => h.calls.creates.length === 1 && !h.doc.querySelector('[data-duplicate-of]'));
      assert(!Object.hasOwn(h.calls.creates[0].fields, 'forWeek'));
      assert(!Object.hasOwn(h.calls.creates[0].fields, 'forMonth'));
      await openClassPeriod(h, 11, 'forMonth');
      chooseRegistryPeriod(h, 'June 2026');
      await waitFor(() => lessonWeek() === h.leaf('payroll-week:102:month:201') && !undo.disabled,
        'first lesson month assignment');
      assert.equal(h.metadata.isFormula[monthIndex], false);
      assert.equal(h.metadata.isFormula[weekIndex], true);
      h.work(11).querySelector('[data-act="dup"]').click();
      await waitFor(() => h.calls.creates.length === 2 && !h.doc.querySelector('[data-duplicate-of]'));
      assert.equal(h.calls.creates[1].fields.forMonth, 201);
      assert(!Object.hasOwn(h.calls.creates[1].fields, 'forWeek'));
      pasteClassText(h, 11, 'forWeek', '2026-W27');
      await waitFor(() => lessonWeek() === h.leaf('payroll-week:101') && !undo.disabled, 'first lesson week paste');
      assert.equal(h.metadata.isFormula[weekIndex], false);
      undo.click();
      await waitFor(() => lessonWeek() === h.leaf('payroll-week:102:month:201') && !undo.disabled);
      undo.click();
      await waitFor(() => lessonWeek() === h.leaf('payroll-week:102') && !h.doc.getElementById('btn-redo').disabled);
      assert.deepEqual(h.calls.writes.map(write => [write.table, write.id, write.fields]), [
        ['ALL_ATT', 11, { forMonth: 201 }], ['ALL_ATT', 11, { forWeek: 101 }],
        ['ALL_ATT', 11, { forWeek: 0 }], ['ALL_ATT', 11, { forMonth: 0 }],
      ]);
      assert.deepEqual(h.transactions, payments);
    });

  await test('calculated lesson periods and unrelated blank formula fields remain read-only',
    { classPeriodTypes: classPeriods, commonStudent: true }, async h => {
      setFixtureFormula(h, 1, 'forMonth', '$dateRegistry.month');
      setFixtureFormula(h, 1, 'forWeek', ' ');
      setFixtureFormula(h, 1, 'student', '');
      await h.loaded();
      for (const col of ['forMonth', 'forWeek', 'student']) {
        const cell = tableCell(h.doc, h.work(11), col);
        assert(!cell.querySelector('button[data-edit-id]'), col + ' incorrectly has an editor');
        pasteClassText(h, 11, col, '#201');
        await waitFor(() => h.doc.getElementById('toast').textContent.includes('"' + col + '" is read-only'));
      }
      assert(tableCell(h.doc, h.payment(1001), 'forMonth').querySelector('button'));
      assert.deepEqual(h.calls.writes, []);
    });

  await test('pending class period save cancels when the teacher changes', { classPeriodTypes: classPeriods }, async h => {
    await h.loaded();
    await openClassPeriod(h, 11, 'forMonth');
    const fetch = h.win.grist.docApi.fetchTable;
    let release;
    h.win.grist.docApi.fetchTable = name => {
      if (name !== 'ALL_ATT' || release) return fetch(name);
      return new Promise(resolve => { release = () => resolve(h.attendance); });
    };
    chooseRegistryPeriod(h, 'June 2026');
    await waitFor(() => release, 'save rechecks the original Attendance row');
    h.select(8);
    await waitFor(() => h.status() === '1 payment');
    release();
    await tick(); await tick();
    assert.deepEqual(h.calls.writes, []);
    assert.equal(h.attendance.forMonth[0], 0);
    assert.deepEqual(h.classIds(), []);
    assert.deepEqual(h.paymentIds(), [1007]);
  });

  await test('class picker rechecks the teacher on the original Attendance row before saving', { classPeriodTypes: classPeriods },
    async h => {
      await h.loaded();
      await openClassPeriod(h, 11, 'forMonth');
      h.attendance.t[0] = ['L', 8];
      chooseRegistryPeriod(h, 'June 2026');
      await waitFor(() => /no longer in the selected salary records/i.test(h.doc.getElementById('salary-ref-status').textContent),
        'reassigned class is rejected');
      assert.equal(h.attendance.forMonth[0], 0);
      assert.deepEqual(h.calls.writes, []);
    });

  await test('Calendar month picker moves a payment once and updates signed totals through Clear, Undo and Redo',
    { monthRefs: [0, 0, 0, 0, 0, 0, 0] }, async h => {
      h.transactions.amount[0] = -300;
      await h.loaded();
      const group = () => h.payment(1001)?.closest('.group').dataset.groupLabel;
      const total = month => h.calendarMonth(month).querySelector('.salary-received-sum').textContent;
      assert.equal(group(), 'July 2026');
      const cashDate = h.payment(1001).querySelector('.salary-payment-date').textContent;
      h.calendarMonth('June 2026').querySelector('.group-header').click();
      await openPaymentPeriod(h, 1001, 'forMonth');
      chooseRegistryPeriod(h, 'June 2026');
      await waitFor(() => group() === 'June 2026', 'moved payment in June');
      assert(!h.calendarMonth('June 2026').classList.contains('collapsed'));
      assert.equal(total('June 2026'), '-300');
      assert.equal(total('July 2026'), '90');
      assert.equal(h.payment(1001).querySelector('.salary-payment-date').textContent, cashDate);
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
      assert.deepEqual(h.calls.writes[0], { table: 'Transactions', id: 1001,
        fields: { forMonth: 201 }, options: { parseStrings: false } });

      await openPaymentPeriod(h, 1001, 'forMonth');
      assert.match(h.doc.querySelector('#salary-ref-options [aria-selected="true"]').textContent, /June 2026/);
      h.doc.getElementById('salary-ref-clear').click();
      await waitFor(() => group() === 'July 2026', 'cleared payment back in its cash month');
      assert.equal(total('July 2026'), '-210');
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => group() === 'June 2026', 'undone Clear restored June assignment');
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => group() === 'July 2026', 'redone Clear restored cash month');
      assert.deepEqual(h.calls.writes.map(write => write.fields), [201, 0, 201, 0].map(forMonth => ({ forMonth })));
      assert(h.calls.writes.every(write => write.table === 'Transactions' && write.id === 1001));
      assert.equal(h.transactions.forWeek[0], 101);
    });

  await test('Weekly payment picker changes a RefList week, revealing its collapsed destination',
    { view: 'payroll', transactionWeekType: 'RefList:WeekRegistry' }, async h => {
      h.transactions.forWeek[0] = ['r', 'WeekRegistry', [101]];
      const originalDefaults = plain(h.weeks.forMonth);
      await h.loaded();
      h.expandAll();
      h.leaf('payroll-week:102').querySelector('.group-header').click();
      h.parent('payroll-month:204').querySelector('.group-header').click();
      await openPaymentPeriod(h, 1001, 'forWeek');
      chooseRegistryPeriod(h, '2026-W40');
      const week = () => h.payment(1001)?.closest('.group').dataset.groupLabel;
      await waitFor(() => week()?.includes('2026-W40'), 'payment in expanded W40');
      assert.equal(h.payment(1001).closest('.salary-month'), h.parent('payroll-month:204'));
      assert.deepEqual(h.calls.writes[0], { table: 'Transactions', id: 1001,
        fields: { forWeek: ['L', 102] }, options: { parseStrings: false } });
      assert.equal(h.leaf('payroll-week:102').querySelector('.salary-received-sum').textContent, '400');
      assert.equal(h.parent('payroll-month:201').querySelector('.salary-received-sum').textContent, '56');
      assert.equal(h.parent('payroll-month:204').querySelector('.salary-received-sum').textContent, '400');

      h.doc.getElementById('btn-undo').click();
      await waitFor(() => week()?.includes('2026-W27'), 'Undo restoring original week');
      assert.deepEqual(h.calls.writes[1].fields, { forWeek: ['L', 101] });
      await openPaymentPeriod(h, 1001, 'forWeek');
      h.doc.getElementById('salary-ref-clear').click();
      await waitFor(() => h.payment(1001)?.closest('.group').dataset.groupKey === 'payroll-review',
        'payment with cleared week in Needs review');
      assert.deepEqual(h.calls.writes[2].fields, { forWeek: ['L'] });
      assert.equal(h.transactions.forMonth[0], 0);
      assert.deepEqual(h.weeks.forMonth, originalDefaults);
      h.expandAll();
      assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
    });

  await test('Clear can repair a multi-month payment and Undo restores every original ID',
    { transactionMonthType: 'RefList:MonthRegistry', monthRefs: [0, ['L', 201, 203], 0, 0, 0, 0, 0] }, async h => {
      await h.loaded();
      assert.match(h.status(), /invalid month assignment/);
      await openPaymentPeriod(h, 1002, 'forMonth');
      h.doc.getElementById('salary-ref-clear').click();
      await waitFor(() => h.status() === '6 payments' && h.calls.writes.length === 1, 'invalid month cleared');
      assert.deepEqual(h.calls.writes[0].fields, { forMonth: ['L'] });
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.calls.writes.length === 2 && /invalid month assignment/.test(h.status()),
        'restored original multi-month assignment');
      assert.deepEqual(h.calls.writes[1].fields, { forMonth: ['L', 201, 203] });
      assert.equal(h.payment(1002).closest('.group'), h.calendarMonth('July 2026'));
    });

  await test('Backspace clears the focused payment period and Undo restores the raw links on Transactions',
    { transactionMonthType: 'RefList:MonthRegistry', monthRefs: [0, ['L', 201], 0, 0, 0, 0, 0],
      classPeriodTypes: classPeriods }, async h => {
      h.transactions.id[1] = 11; // Same row ID and field name as a visible class.
      h.attendance.forMonth[0] = 204;
      await h.loaded();
      const button = () => h.payment(11)?.querySelector('[data-payment-period="forMonth"] button');
      button().focus();
      const press = options => button().dispatchEvent(new h.win.KeyboardEvent('keydown',
        { key: 'Backspace', bubbles: true, cancelable: true, ...options }));
      press({ repeat: true });
      press({ ctrlKey: true });
      await tick();
      assert.deepEqual(h.calls.writes, []);
      assert.equal(press({}), false, 'Backspace should be consumed by the focused payment cell');
      await waitFor(() => h.doc.activeElement === button()
        && h.payment(11)?.closest('.group') === h.calendarMonth('July 2026'), 'cleared payment regrouped and focused');
      assert(h.doc.getElementById('salary-ref-editor').hidden);
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.payment(11)?.closest('.group') === h.calendarMonth('June 2026'), 'undone payment clear');
      assert.deepEqual(h.calls.writes.map(({ table, id, fields }) => [table, id, fields]),
        [['Transactions', 11, { forMonth: ['L'] }], ['Transactions', 11, { forMonth: ['L', 201] }]]);
      assert.equal(h.attendance.forMonth[0], 204);
      h.transactions.forMonth[1] = ['L', 203]; // An external edit arrived before a widget refresh.
      button().focus();
      press({});
      await waitFor(() => h.doc.getElementById('toast').textContent.includes('period changed in Transactions'),
        'stale visible period rejected');
      assert.deepEqual(h.transactions.forMonth[1], ['L', 203]);
      assert.equal(h.calls.writes.length, 2);
    });

  await test('a refused payment edit reports the ledger error and preserves the row and totals', {}, async h => {
    await h.loaded();
    await openPaymentPeriod(h, 1002, 'forMonth');
    h.failWrites('Salary assignment denied by ledger permission');
    chooseRegistryPeriod(h, 'October 2026');
    await waitFor(() => h.doc.body.textContent.includes('Salary assignment denied by ledger permission'), 'ledger write error');
    assert.equal(h.transactions.forMonth[1], 201);
    assert.equal(h.payment(1002).closest('.group'), h.calendarMonth('June 2026'));
    assert.equal(h.calendarMonth('June 2026').querySelector('.salary-received-sum').textContent, '56');
    assert.deepEqual(h.calls.writes, []);
    assert(h.doc.getElementById('btn-undo').disabled);
  });

  await test('payment fields with formulas or incorrect registry targets cannot be edited',
    { transactionWeekType: 'Ref:MonthRegistry' }, async h => {
      setFixtureFormula(h, 3, 'forMonth', '');
      await h.loaded();
      const row = h.payment(1002);
      assert.equal(tableCell(h.doc, row, 'forMonth').textContent.trim(), 'June 2026');
      for (const field of ['forMonth', 'forWeek']) {
        const cell = tableCell(h.doc, row, field);
        assert(!cell.querySelector('button:not(:disabled)'));
        cell.click(); cell.click();
        assert(h.doc.getElementById('salary-ref-editor').hidden);
      }
      assert.deepEqual(h.calls.writes, []);
    });

  await test('pending payment edit cannot write after the selected teacher changes', {}, async h => {
    await h.loaded();
    await openPaymentPeriod(h, 1002, 'forMonth');
    const fetch = h.win.grist.docApi.fetchTable;
    let release;
    h.win.grist.docApi.fetchTable = table => {
      if (table !== 'Transactions') return fetch(table);
      h.win.grist.docApi.fetchTable = fetch;
      return new Promise(resolve => { release = () => resolve(h.transactions); });
    };
    chooseRegistryPeriod(h, 'October 2026');
    await waitFor(() => release, 'save rechecks the source transaction');
    h.select(8);
    await waitFor(() => h.status() === '1 payment', 'next teacher loaded during save');
    release();
    await tick(); await tick();
    assert.deepEqual(h.calls.writes, []);
    assert.deepEqual(h.paymentIds(), [1007]);
    assert.equal(h.transactions.forMonth[1], 201);
    assert(h.doc.getElementById('salary-ref-editor').hidden);
  });

  await test('a same-teacher refresh reveals a moved payment after overlapping ledger and class reads', {}, async h => {
    await h.loaded();
    h.calendarMonth('October 2026').querySelector('.group-header').click();
    await openPaymentPeriod(h, 1002, 'forMonth');
    const fetch = h.win.grist.docApi.fetchTable;
    let releaseLedger, releaseClasses;
    h.win.grist.docApi.fetchTable = table => {
      if (table === 'Transactions' && !releaseLedger)
        return new Promise(resolve => { releaseLedger = () => resolve(h.transactions); });
      if (table === 'ALL_ATT' && !releaseClasses)
        return new Promise(resolve => { releaseClasses = () => resolve(h.attendance); });
      return fetch(table);
    };
    chooseRegistryPeriod(h, 'October 2026');
    await waitFor(() => releaseLedger, 'save waiting on the ledger');
    h.select(7);
    await waitFor(() => releaseClasses, 'refresh waiting on classes for the same teacher');
    releaseLedger();
    await waitFor(() => h.calls.writes.length === 1, 'same-teacher save completes during the class refresh');
    releaseClasses();
    await waitFor(() => h.status() === '6 payments'
      && h.payment(1002)?.closest('.group').dataset.groupLabel === 'October 2026', 'pending destination revealed');
    assert(!h.calendarMonth('October 2026').classList.contains('collapsed'));
    assert.equal(h.calendarMonth('October 2026').querySelector('.salary-received-sum').textContent, '150');
    assert.deepEqual(h.paymentIds(), [1001, 1002, 1003, 1004, 1005, 1006]);
    assert.deepEqual(h.calls.writes.map(write => write.fields), [{ forMonth: 204 }]);
  });

  await test('Undo keeps a newer transaction assignment from another editor', {}, async h => {
    await h.loaded();
    await openPaymentPeriod(h, 1002, 'forMonth');
    chooseRegistryPeriod(h, 'October 2026');
    await waitFor(() => h.payment(1002)?.closest('.group').dataset.groupLabel === 'October 2026');
    h.transactions.forMonth[1] = 203;
    h.doc.getElementById('btn-undo').click();
    await waitFor(() => /changed|stale/i.test(h.doc.getElementById('toast').textContent),
      'Undo reports the external transaction edit');
    assert.equal(h.transactions.forMonth[1], 203);
    assert.equal(h.calls.writes.length, 1);
  });

  await test('Redo reports a deleted registry choice and preserves the current payment assignment', {}, async h => {
    await h.loaded();
    const month = () => h.payment(1002)?.closest('.group').dataset.groupLabel;
    await openPaymentPeriod(h, 1002, 'forMonth');
    chooseRegistryPeriod(h, 'September 2026');
    await waitFor(() => month() === 'September 2026');
    h.doc.getElementById('btn-undo').click();
    await waitFor(() => month() === 'June 2026');
    const deletedIndex = h.months.id.indexOf(203);
    for (const values of Object.values(h.months)) values.splice(deletedIndex, 1);
    h.doc.getElementById('btn-redo').click();
    await waitFor(() => /period.*no longer available/i.test(h.doc.getElementById('toast').textContent),
      'Redo reports the deleted target');
    assert.equal(month(), 'June 2026');
    assert.equal(h.transactions.forMonth[1], 201);
    assert.deepEqual(h.calls.writes.map(write => write.fields), [{ forMonth: 203 }, { forMonth: 201 }]);
  });

  await test('month assignment uses registry IDs; Undo/Redo preserve shared global assignment', { view: 'payroll' },
    async h => {
      await h.loaded();
      await h.assign(102, 203);
      await waitFor(() => h.calls.writes.length === 1 && h.parent('payroll-month:203'));
      assert.deepEqual(h.calls.writes[0], { table: 'WeekRegistry', id: 102,
        fields: { forMonth: 203 }, options: { parseStrings: false } });
      assert.equal(h.leaf('payroll-week:102').closest('.salary-month'), h.parent('payroll-month:203'));
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.calls.writes.length === 2);
      assert.deepEqual(h.calls.writes[1].fields, { forMonth: 204 });
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => h.calls.writes.length === 3);
      assert.deepEqual(h.calls.writes[2].fields, { forMonth: 203 });
      await h.assign(102, 0);
      await waitFor(() => h.calls.writes.length === 4);
      assert.deepEqual(h.calls.writes[3].fields, { forMonth: 0 });
      assert.equal(h.leaf('payroll-week:102').closest('.salary-month'), h.parent('payroll-unassigned'));
      h.expandAll();
      assert.equal(h.payment(1006).closest('.salary-month'), h.parent('payroll-month:201'),
        'clearing the shared week month moved a payment with its own month');
      assert(h.calls.writes.every(write => write.table === 'WeekRegistry'), 'registry Undo targeted Attendance');
      assert(h.calls.fetches.filter(name => name === 'WeekRegistry').length >= 4,
        'month assignment did not freshly read its original registry value');
    });

  await test('failed registry write surfaces real error and leaves week in its original month', { view: 'payroll' },
    async h => {
      await h.loaded();
      h.failWrites('Week assignment denied by document rule');
      await h.assign(102, 203);
      await waitFor(() => [h.doc.getElementById('toast'), h.doc.getElementById('salary-month-status')]
        .some(node => node?.textContent.includes('Week assignment denied by document rule')));
      assert.equal(h.calls.writes.length, 0);
      assert.equal(h.leaf('payroll-week:102').closest('.salary-month'), h.parent('payroll-month:204'));
    });

  await test('pending month assignment is cancelled when the linked teacher changes', { view: 'payroll' },
    async h => {
      await h.loaded();
      const fetchTable = h.win.grist.docApi.fetchTable;
      let releaseRead;
      let deferOneRead = true;
      h.win.grist.docApi.fetchTable = name => {
        if (name === 'WeekRegistry' && deferOneRead) {
          deferOneRead = false;
          return new Promise(resolve => { releaseRead = () => resolve(h.weeks); });
        }
        return fetchTable(name);
      };
      await h.assign(102, 203);
      await waitFor(() => releaseRead);
      h.select(8);
      releaseRead();
      await waitFor(() => h.status() === '1 payment');
      await tick(); await tick();
      assert.equal(h.calls.writes.length, 0, 'a previous teacher\'s pending month assignment was applied');
      assert.equal(h.weeks.forMonth[h.weeks.id.indexOf(102)], 204);
    });

  await test('Undo checks a fresh registry value before replacing another user\'s assignment',
    { view: 'payroll' }, async h => {
      await h.loaded();
      await h.assign(102, 203);
      await waitFor(() => h.calls.writes.length === 1);
      h.weeks.forMonth[h.weeks.id.indexOf(102)] = 201;
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.doc.getElementById('toast').textContent.includes('changed outside this edit'));
      assert.equal(h.calls.writes.length, 1, 'Undo overwrote a newer shared month assignment');
      assert.equal(h.weeks.forMonth[h.weeks.id.indexOf(102)], 201);
    });

  await test('existing class editor writes original Attendance IDs and payment grips remain selectors',
    { view: 'payroll' }, async h => {
      await h.loaded();
      h.expandAll();
      const cell = h.doc.querySelector('[data-cell-id="11"][data-cell-col="notes"]');
      cell.click(); cell.click();
      const input = h.doc.getElementById('cell-editor-text');
      assert.equal(input.closest('td'), cell);
      input.value = 'Edited office hours';
      input.dispatchEvent(new h.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await waitFor(() => h.calls.writes.some(write => write.table === 'ALL_ATT'));
      assert.deepEqual(h.calls.writes.find(write => write.table === 'ALL_ATT'), { table: 'ALL_ATT', id: 11,
        fields: { notes: 'Edited office hours' }, options: { parseStrings: false } });
      h.expandAll();
      const grip = h.doc.querySelector('.salary-expense-grip[data-expense-id="1001"]');
      assert.equal(grip.draggable, false);
      grip.click();
      assert.equal(grip.getAttribute('aria-pressed'), 'true');
      grip.click();
      assert.equal(grip.getAttribute('aria-pressed'), 'false');
      assert(!h.doc.querySelector('.salary-payment-row [data-cell-writable="true"]'));
    });

  await test('a collapsed month removes descendant cells from range and clipboard navigation',
    { view: 'payroll' }, async h => {
      await h.loaded();
      h.expandAll();
      assert.deepEqual(plain(h.win.payrollVisibleTestRows()).sort(), ['11', '12', '13']);
      const june = h.parent('payroll-month:201');
      june.querySelector('.group-header').click();
      await waitFor(() => h.parent('payroll-month:201').classList.contains('collapsed'));
      assert.deepEqual(plain(h.win.payrollVisibleTestRows()).sort(), ['11', '12'],
        'hidden June rows remained eligible for Shift/range paste');
    });

  await test('editing start reveals a collapsed destination week and month through Undo/Redo',
    { view: 'payroll' }, async h => {
      await h.loaded();
      h.expandAll();
      h.leaf('payroll-week:101').querySelector('.group-header').click();
      h.parent('payroll-month:201').querySelector('.group-header').click();
      const startCell = id => h.doc.querySelector(`[data-cell-id="${id}"][data-cell-col="start"]`);
      startCell(11).click();
      startCell(12).dispatchEvent(new h.win.MouseEvent('click', { shiftKey: true, bubbles: true }));
      assert(h.win.payrollRangeTestState().rangeEnd, 'the pre-edit cell range was not established');
      const original = h.attendance.start[0];
      const destination = h.attendance.start[2];
      await h.win.payrollWriteTestCell(11, 'start', destination);
      await waitFor(() => h.leaf('payroll-week:101')?.querySelector('tr[data-record-id="11"]'),
        'edited work row in its revealed destination week');
      assert(!h.parent('payroll-month:201').classList.contains('collapsed'));
      assert(!h.leaf('payroll-week:101').classList.contains('collapsed'));
      assert.equal(h.win.payrollRangeTestState().rangeEnd, null, 'the moved row retained a stale range');
      assert.deepEqual(plain(h.win.payrollRangeTestState().selected), { recordId: '11', col: 'start' });

      h.leaf('payroll-week:102').querySelector('.group-header').click();
      h.parent('payroll-month:204').querySelector('.group-header').click();
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.calls.writes.length === 2
        && h.leaf('payroll-week:102')?.querySelector('tr[data-record-id="11"]'), 'Undo revealing the original work period');
      assert(!h.parent('payroll-month:204').classList.contains('collapsed'));
      assert(!h.leaf('payroll-week:102').classList.contains('collapsed'));

      h.leaf('payroll-week:101').querySelector('.group-header').click();
      h.parent('payroll-month:201').querySelector('.group-header').click();
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => h.calls.writes.length === 3
        && h.leaf('payroll-week:101')?.querySelector('tr[data-record-id="11"]'), 'Redo revealing the edited work period');
      assert(!h.parent('payroll-month:201').classList.contains('collapsed'));
      assert(!h.leaf('payroll-week:101').classList.contains('collapsed'));
      assert.deepEqual(h.calls.writes.map(write => ({ table: write.table, id: write.id, fields: write.fields })),
        [destination, original, destination].map(start => ({ table: 'ALL_ATT', id: 11, fields: { start } })));
    });

  await test('week footer creates a blank first-of-month lesson in the clicked week for the selected teacher',
    { view: 'payroll', commonStudent: true, classPeriodTypes: classPeriods }, async h => {
      await h.loaded();
      h.expandAll();
      const add = h.leaf('payroll-week:103').querySelector('.group-add-row');
      assert.equal(add.disabled, false, 'an existing work week has no usable Add record control');
      add.click();
      await waitFor(() => h.calls.creates.length === 1, 'new work record');
      assert.deepEqual(h.calls.creates[0], { table: 'ALL_ATT', id: 14,
        fields: { start: sec('2026-09-30T14:00:00Z'), t: ['L', 7], forWeek: ['L', 103] },
        options: { parseStrings: false } });
      // Grist publishes the linked source again after AddRecord completes.
      h.select(7);
      await waitFor(() => h.doc.querySelector('tr[data-record-id="14"]'), 'verified new Attendance row');
      assert(h.leaf('payroll-week:103').querySelector('tr[data-record-id="14"]'),
        'the new work record did not stay in its payroll week');
      assert.equal(h.calls.writes.length, 0, 'adding a work record rewrote a registry or payment');
    });

  await test('saved month and week collapse settings survive a fresh widget instance', { view: 'payroll' },
    async h => {
      await h.loaded();
      h.expandAll();
      h.leaf('payroll-week:102').querySelector('.group-header').click();
      h.parent('payroll-month:201').querySelector('.group-header').click();
      await waitFor(() => h.calls.options.some(([key, value]) => key === 'salaryPeriodCollapsed'
        && JSON.parse(value).includes('payroll-month:201') && JSON.parse(value).includes('payroll-week:102')));
      const saved = h.calls.options.filter(([key]) => key === 'salaryPeriodCollapsed').at(-1)[1];
      const reloaded = fixture({ view: 'payroll', savedCollapsed: saved });
      try {
        await reloaded.loaded();
        assert(reloaded.parent('payroll-month:201').classList.contains('collapsed'));
        assert(reloaded.leaf('payroll-week:102').classList.contains('collapsed'));
        assert(!reloaded.leaf('payroll-week:103').classList.contains('collapsed'),
          'an explicitly saved expanded week returned to its initial collapsed state');
        assert.deepEqual(reloaded.classIds(), [12]);
      } finally { reloaded.win.close(); }
    });

  await test('slow registry load cannot restore a previous teacher', { view: 'payroll', deferWeeks: true }, async h => {
    await waitFor(() => h.calls.fetches.includes('WeekRegistry'));
    h.select(8);
    h.releaseWeeks();
    await waitFor(() => h.status() === '1 payment' && h.parent('payroll-month:201'));
    h.expandAll();
    assert.deepEqual(h.classIds(), []);
    assert.deepEqual(h.paymentIds(), [1007]);
    assert.equal(h.calls.fetches.filter(name => name === 'WeekRegistry').length, 1);
  });

  await test('registry failures remain actionable and calendar view can still be used',
    { view: 'payroll', weekFailure: true }, async h => {
      await waitFor(() => h.doc.body.textContent.includes('Registry read denied by document rule'));
      assert(!h.doc.querySelector('.salary-month'), 'failed registry read made fake calendar period groups');
      assert(h.calls.fetches.includes('MonthRegistry'), 'a failed sibling skipped the remaining registry read');
      h.changeView('calendar');
      await waitFor(() => h.classIds().length === 3 && h.paymentIds().length === 6);
      await waitFor(() => tableCell(h.doc, h.payment(1001), 'forWeek').textContent.includes('#101'),
        'raw week reference when registry labels are unavailable');
      assert.equal(h.status(), '6 payments');
      assert.equal(h.calendarMonth('July 2026').querySelector('.salary-received-sum').textContent, '340');
    });

  for (const config of [{ wrongMonthType: true }, { formulaMonth: true }]) {
    await test(`unsafe registry assignment metadata is rejected: ${Object.keys(config)[0]}`,
      { view: 'payroll', ...config }, async h => {
        await waitFor(() => /WeekRegistry.*forMonth|forMonth.*WeekRegistry/s.test(h.doc.body.textContent));
        assert.equal(h.calls.writes.length, 0);
        assert(!h.doc.querySelector('.salary-week-month:not(:disabled)'),
          'an unsupported registry field remained writable');
      });
  }

  await test('class week clipboard accepts the displayed ISO week, fills one valid link and rejects multiple weeks',
    { view: 'payroll', classPeriodTypes: { forWeek: 'RefList:WeekRegistry' } }, async h => {
      await h.loaded();
      h.expandAll();
      function clipboard(id, action, text = '') {
        const cell = h.work(id).querySelector('td[data-cell-col="forWeek"]');
        if (!cell.classList.contains('cell-selected')) cell.click();
        const data = { 'text/plain': text };
        const event = new h.win.Event(action, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: {
          getData: type => data[type] || '', setData: (type, value) => { data[type] = value; },
        } });
        cell.dispatchEvent(event);
        return data['text/plain'];
      }
      clipboard(11, 'paste', '2026-W27');
      await waitFor(() => h.work(11)?.closest('.group') === h.leaf('payroll-week:101')
        && !h.doc.getElementById('btn-undo').disabled, 'class moved to pasted ISO week');
      assert.deepEqual(h.attendance.forWeek[0], ['L', 101]);
      assert.equal(clipboard(11, 'copy'), '2026-W27');
      clipboard(12, 'paste', '2026-W27, 2026-W40');
      await waitFor(() => /one linked record/.test(h.doc.getElementById('toast').textContent));
      assert.equal(h.calls.writes.length, 1);
      await h.win.payrollFillTestPeriod('forWeek', 11, 12);
      assert.deepEqual(h.attendance.forWeek[1], ['L', 101]);
      assert.equal(h.work(12).closest('.group'), h.leaf('payroll-week:101'));
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => h.work(12)?.closest('.group') === h.leaf('payroll-week:103')
        && !h.doc.getElementById('btn-redo').disabled, 'Undo restores the scheduled class week');
      h.attendance.forWeek[1] = ['L', 104];
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => /changed/i.test(h.doc.getElementById('toast').textContent));
      assert.deepEqual(h.attendance.forWeek[1], ['L', 104]);
      assert.equal(h.calls.writes.length, 3, 'Redo overwrote another editor’s assignment');
      assert(h.calls.writes.every(write => write.table === 'ALL_ATT'));
    });

  await test('Calendar footer uses its assigned month even when the existing class was scheduled elsewhere',
    { classPeriodTypes: { forMonth: 'Ref:MonthRegistry' } }, async h => {
      h.attendance.forMonth[0] = 202;
      await h.loaded();
      const group = h.work(11).closest('.group');
      assert.equal(group.dataset.groupLabel, 'July 2026');
      group.querySelector('.group-add-row').click();
      await waitFor(() => h.calls.creates.length === 1);
      assert.deepEqual(h.calls.creates[0].fields, { start: sec('2026-06-30T14:00:00Z'), t: ['L', 7] });
      h.select(7);
      await waitFor(() => h.work(14)?.closest('.group').dataset.groupLabel === 'July 2026');
    });

  await test('payment-only Calendar footer uses the selected teacher and the first of the month',
    { paymentOnly: true }, async h => {
      h.transactions.datetime[6] = sec('2028-02-02');
      h.transactions.forMonth[6] = 0;
      await h.loaded();
      const add = h.calendarMonth('February 2028').querySelector('.group-add-row');
      assert.equal(add.disabled, false);
      add.click();
      await waitFor(() => h.calls.creates.length === 1);
      assert.deepEqual(h.calls.creates[0].fields, { start: sec('2028-01-31T14:00:00Z'), t: ['L', 8] });
    });

  await test('payment-only Weekly footer sets the month when its first day falls in another payroll month',
    { view: 'payroll', paymentOnly: true, classPeriodTypes: classPeriods }, async h => {
      h.transactions.forMonth[6] = 202;
      await h.loaded();
      h.expandAll();
      const monthly = h.leaf('payroll-monthly:202');
      const add = monthly.querySelector('.group-add-row');
      assert.equal(add.disabled, false);
      add.click();
      await waitFor(() => h.calls.creates.length === 1);
      assert.deepEqual(h.calls.creates[0].fields, { start: sec('2026-06-30T14:00:00Z'), t: ['L', 8], forMonth: 202 });
      assert.equal(h.weeks.forMonth[0], 201);
      await waitFor(() => h.work(14)?.closest('.salary-month') === h.parent('payroll-month:202')
        && h.work(14).closest('.group').dataset.groupKey === 'payroll-week:101:month:202');
      assert.deepEqual(h.calls.writes, []);
    });

  await test('Date-only December and a single Reference teacher retain their native storage',
    { paymentOnly: true }, async h => {
      const classColumn = col => h.metadata.colId.findIndex((name, i) => name === col && h.metadata.parentId[i] === 1);
      h.metadata.type[classColumn('start')] = 'Date';
      h.metadata.type[classColumn('t')] = 'Ref:PERFORMANCE';
      h.attendance.t = [7, 7, 7];
      h.transactions.forMonth[6] = 0;
      h.transactions.datetime[6] = sec('2027-12-02');
      await h.loaded();
      h.calendarMonth('December 2027').querySelector('.group-add-row').click();
      await waitFor(() => h.calls.creates.length === 1);
      assert.deepEqual(h.calls.creates[0].fields, { start: sec('2027-12-01'), t: 8 });
    });

  await test('a payment-only teacher sees the new lesson, Undo and Redo without reselecting the teacher',
    { paymentOnly: true }, async h => {
      await h.loaded();
      const month = () => h.calendarMonth('June 2026');
      month().querySelector('.group-add-row').click();
      const added = () => month()?.querySelector('tr[data-record-id="14"]');
      await waitFor(() => added() && !h.doc.getElementById('btn-undo').disabled, 'created lesson in open month');
      assert.deepEqual(h.calls.creates[0].fields, { start: sec('2026-05-31T14:00:00Z'), t: ['L', 8] });
      h.doc.getElementById('btn-undo').click();
      await waitFor(() => !added() && !h.doc.getElementById('btn-redo').disabled, 'undone lesson');
      assert.equal(h.attendance.id.includes(14), false);
      h.doc.getElementById('btn-redo').click();
      await waitFor(() => added() && !h.doc.getElementById('btn-undo').disabled, 'redone lesson');
      assert.equal(h.calls.creates[1].id, 14);
      assert.equal(month().querySelectorAll('tr[data-expense-id="1007"]').length, 1);
    });

  await test('duplicating a weekly lesson copies raw period links and keeps same-ID payments in place',
    { view: 'payroll', classPeriodTypes: classPeriods, commonStudent: true }, async h => {
      h.attendance.forMonth[0] = 204;
      h.attendance.forWeek[0] = ['L', 102];
      h.attendance.manualSort = [3.25, 4, 5];
      h.transactions.id[2] = 11;
      await h.loaded();
      h.expandAll();
      const payments = h.paymentIds();
      const cash = plain(h.transactions);
      const fetchStart = h.calls.fetches.length;
      const gate = holdLessonWrites(h);
      try {
        assert(!h.payment(11).querySelector('[data-act="dup"]'));
        h.attendance.notes[0] = 'Freshly amended office hours';
        h.work(11).querySelector('[data-act="dup"]').click();
        assert.equal(h.work(11).nextElementSibling?.dataset.duplicateOf, '11');
        await waitFor(() => gate.started, 'outgoing Attendance copy');
        h.select(7);
        await tick();
        assert.equal(h.work(11).nextElementSibling?.dataset.duplicateOf, '11');
        assert.deepEqual(h.paymentIds(), payments);
      } finally { gate.release(); }
      await waitFor(() => h.work(14) && !h.doc.querySelector('[data-duplicate-of]'), 'reconciled Attendance copy');
      assert.equal(h.work(14).closest('.group'), h.work(11).closest('.group'));
      assert.equal(h.calls.creates.length, 1);
      assert.deepEqual(h.calls.creates[0].fields, {
        start: h.attendance.start[0], end: h.attendance.end[0], t: ['L', 7], notes: h.attendance.notes[0],
        wage: 100, sprint: 'Office', student: 41, forWeek: ['L', 102], forMonth: 204, manualSort: 3.25,
      });
      const reads = h.calls.fetches.slice(fetchStart);
      assert(!reads.includes('Transactions'), 'copying a class reloaded the payment ledger');
      assert(reads.filter(name => name === 'ALL_ATT').length <= 2, 'more than a source read and a reconciliation');
      assert.deepEqual(h.paymentIds(), payments);
      assert.deepEqual(h.transactions, cash);
      assert(h.doc.getElementById('btn-undo').disabled);
    });

  await test('a rejected duplicate can be retried without leaking its preview into the next teacher', {}, async h => {
    await h.loaded();
    const duplicate = () => h.work(11).querySelector('[data-act="dup"]').click();
    h.failWrites('Attendance copy denied by document rule');
    duplicate();
    await waitFor(() => h.doc.getElementById('toast').textContent.includes('Attendance copy denied by document rule')
      && !h.doc.querySelector('[data-duplicate-of]'), 'original Grist write error');
    assert.deepEqual(h.classIds(), [11, 12, 13]);
    assert.equal(h.calls.creates.length, 0);
    h.failWrites(null);
    const gate = holdLessonWrites(h);
    duplicate();
    await waitFor(() => gate.started);
    try {
      h.select(8);
      await waitFor(() => h.payment(1007) && h.status() === '1 payment', 'next teacher selection');
      assert(!h.doc.querySelector('[data-duplicate-of]'));
    } finally { gate.release(); }
    await waitFor(() => h.calls.creates.length === 1, 'acknowledged copy for original teacher');
    assert.deepEqual(h.calls.creates[0].fields.t, ['L', 7]);
    assert.deepEqual(h.classIds(), []);
    assert.deepEqual(h.paymentIds(), [1007]);
    h.select(7);
    await waitFor(() => h.work(14), 'saved copy visible again under original teacher');
    assert.equal(h.calls.creates.length, 1);
  });

  await test('three rapid footer clicks keep lessons in their week, reuse loaded payments and undo individually',
    { view: 'payroll', classPeriodTypes: classPeriods }, async h => {
      await h.loaded();
      h.expandAll();
      const week = () => h.leaf('payroll-week:102');
      const original = h.classIds();
      const paymentIds = h.paymentIds();
      const newIds = () => h.classIds().filter(id => id > 13);
      const fetchStart = h.calls.fetches.length;
      const gate = holdLessonWrites(h);
      const flashes = new Set();
      const observer = new h.win.MutationObserver(() => {
        if (!h.work(11) || !h.payment(1003)) flashes.add('existing rows disappeared');
        for (const id of newIds())
          if (h.work(id).closest('.group') !== week()) flashes.add('lesson appeared outside clicked week');
      });
      observer.observe(h.doc.getElementById('content'), { childList: true, subtree: true });
      try {
        for (let click = 0; click < 3; click++) {
          const button = week().querySelector('.group-add-row');
          assert(!button.disabled, 'the footer must accept another click before Grist replies');
          button.click();
          const pending = [...week().querySelectorAll('tr.pending-lesson')];
          assert.equal(pending.length, click + 1, 'each click immediately shows its own pending lesson');
          for (const row of pending) {
            assert(!row.hasAttribute('data-record-id'), 'pending lesson is exposed as an editable record');
            assert(week().querySelector('.group-add-row').compareDocumentPosition(row)
              & h.win.Node.DOCUMENT_POSITION_FOLLOWING, 'preview must appear below the next click target');
          }
        }
        await waitFor(() => gate.started, 'outgoing lesson writes');
        assert.equal(h.calls.creates.length, 0);
        gate.release();
        const undo = h.doc.getElementById('btn-undo');
        await waitFor(() => h.calls.creates.length === 3 && newIds().length === 3 && !undo.disabled,
          'all three acknowledged lessons');
        assert.deepEqual([...flashes], []);
        assert(!week().querySelector('.pending-lesson'));
        assert.deepEqual(h.paymentIds(), paymentIds);
        for (const id of newIds()) assert.equal(h.work(id).closest('.group'), week());
        const extraReads = h.calls.fetches.slice(fetchStart);
        assert(!extraReads.includes('Transactions'), 'adding lessons reloaded the entire payment ledger');
        assert(extraReads.filter(name => name === 'ALL_ATT').length <= 1, 'each click reread all Attendance');
        observer.disconnect();
        for (const id of [16, 15, 14]) {
          undo.click();
          await waitFor(() => !h.attendance.id.includes(id) && !h.work(id)
            && (id === 14 || !undo.disabled), `Undo lesson ${id}`);
          assert.deepEqual(newIds(), [14, 15, 16].filter(older => older < id));
        }
        assert.deepEqual(h.classIds(), original);
        assert.deepEqual(h.paymentIds(), paymentIds);
      } finally {
        observer.disconnect();
        gate.release();
        await tick();
      }
    });

  await test('a linked teacher refresh during creation keeps payments and reconciles concurrent class edits', {}, async h => {
    await h.loaded();
    const gate = holdLessonWrites(h);
    const month = () => h.calendarMonth('June 2026');
    month().querySelector('.group-add-row').click();
    await waitFor(() => gate.started);
    h.attendance.notes[0] = 'Edited by a colleague';
    h.select(7);
    try {
      assert(h.payment(1002), 'same-teacher refresh temporarily removed an existing payment');
      assert.equal(month().querySelectorAll('.pending-lesson').length, 1);
      await tick();
      assert(h.payment(1002));
      assert.equal(month().querySelectorAll('.pending-lesson').length, 1);
    } finally {
      gate.release();
      await tick();
    }
    await waitFor(() => h.work(14)?.closest('.group') === month()
      && h.work(11)?.textContent.includes('Edited by a colleague'), 'reconciled class snapshot');
    assert.deepEqual(h.classIds(), [11, 12, 13, 14]);
    assert.equal(h.calls.creates.length, 1);
  });

  await test('a delayed summary notification uses current group links after a lesson is saved', {}, async h => {
    await h.loaded();
    h.win.grist.selectedTable.getTableId = async () => 'ALL_ATT';
    h.selectRecords([{ id: 91, group: ['L', 11], t: ['L', 7] }]);
    await waitFor(() => h.classIds().join() === '11' && h.status() === '6 payments');
    let membershipReads = 0;
    h.win.grist.viewApi = { fetchSelectedTable: async options => {
      assert.deepEqual(plain(options), { cellFormat: 'typed', expandRefs: false, includeColumns: 'all' });
      membershipReads++;
      return { id: [91, 92], t: [['L', 7], ['L', 7]], group: [['L', 11, 14], ['L', 12, 13]] };
    } };
    h.calendarMonth('June 2026').querySelector('.group-add-row').click();
    await waitFor(() => h.work(14)?.closest('.group') === h.calendarMonth('June 2026'));
    assert.equal(membershipReads, 1);
    assert.deepEqual(h.classIds(), [11, 14], 'lessons outside the selected summary stay filtered');
  });

  await test('a rejected add preserves the next click in a payment-only month', { paymentOnly: true }, async h => {
    await h.loaded();
    const month = () => h.calendarMonth('June 2026');
    const gate = holdLessonWrites(h);
    month().querySelector('.group-add-row').click();
    await waitFor(() => gate.started, 'outgoing rejected lesson');
    gate.restore();
    const next = holdLessonWrites(h);
    month().querySelector('.group-add-row').click();
    gate.fail(new Error('Attendance creation denied by document rule'));
    await waitFor(() => h.doc.getElementById('toast').textContent.includes('Attendance creation denied by document rule'),
      'original Grist error');
    assert.deepEqual(h.classIds(), []);
    assert.deepEqual(h.paymentIds(), [1007]);
    assert.equal(month().querySelectorAll('.pending-lesson').length, 1, 'only the queued lesson remains');
    assert(h.doc.getElementById('btn-undo').disabled, 'failed write entered history');
    next.release();
    await waitFor(() => h.work(14)?.closest('.group') === month() && !h.doc.getElementById('btn-undo').disabled,
      'the next accepted click after the first write failed');
    assert.equal(h.calls.creates.length, 1);
    assert(!month().querySelector('.pending-lesson'));
  });

  await test('a lesson acknowledged after switching teachers stays with the teacher who clicked', {}, async h => {
    await h.loaded();
    const gate = holdLessonWrites(h);
    h.calendarMonth('June 2026').querySelector('.group-add-row').click();
    await waitFor(() => gate.started, 'outgoing lesson before switching teachers');
    h.calendarMonth('September 2026').querySelector('.group-add-row').click();
    h.select(8);
    await waitFor(() => h.status() === '1 payment' && h.payment(1007), 'new teacher selection');
    assert(!h.doc.querySelector('.pending-lesson'));
    gate.release();
    await waitFor(() => h.calls.creates.length === 2, 'old teacher write acknowledgements');
    for (const { fields } of h.calls.creates) assert.deepEqual(fields.t, ['L', 7]);
    assert.deepEqual(h.classIds(), []);
    assert.deepEqual(h.paymentIds(), [1007]);
    h.select(7);
    await waitFor(() => h.work(14)?.closest('.group').dataset.groupLabel === 'June 2026'
      && h.work(15)?.closest('.group').dataset.groupLabel === 'September 2026'
      && h.status() === '6 payments', 'created lesson after going back to original teacher');
    assert.equal(h.calls.creates.length, 2);
  });

  console.log(`Salaries payroll periods: ${passed} passed; ${failed} failed`);
  if (failed) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
