#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const sec = value => Date.parse(value) / 1000;

async function waitFor(check, description) {
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  throw new Error('Timed out waiting for ' + description);
}

function columns(rows) {
  return Object.fromEntries(Object.keys(rows[0] || { id: 0 }).map(col => [col, rows.map(row => row[col])]));
}

async function fixture({ sameName = false, dateOnly = false, sprintRefs = false, visible = () => true } = {}) {
  const html = read('sprints.html');
  const { window: win } = new JSDOM(html, { url: 'https://example.test/sprints.html',
    runScripts: 'outside-only', pretendToBeVisual: true });
  const doc = win.document;
  const names = new Map([[41, 'Robyn'], [42, sameName ? 'Robyn' : 'Jules']]);
  const rows = [
    { id: 11, student: ['L', 41], sprint: 'Sprint A', start: sec('2026-09-30T16:15Z'), notes: 'October in VLAT' },
    { id: 12, student: ['L', 41], sprint: 'Sprint A', start: sec('2026-11-05T02:00Z'), notes: 'Later lesson' },
    { id: 13, student: ['L', 41], sprint: 'Sprint B', start: sec('2026-08-20T02:00Z'), notes: 'Earlier sprint' },
    { id: 14, student: ['L', 42], sprint: 'Sprint A', start: sec('2026-12-05T02:00Z'), notes: 'Other student' },
  ];
  const sprintLabels = new Map([[5, 'Sprint A'], [9, 'Sprint B']]);
  if (sprintRefs) rows.forEach(row => { row.sprint = row.sprint === 'Sprint A' ? 5 : 9; });
  const calls = { creates: [], addRequests: 0, reads: [], removes: [] };
  let onRecords, onOptions, nextGate, selected = 41, nextId = 100;
  function selectedRows() {
    return rows.filter(row => (selected == null || row.student.includes(selected)) && visible(row));
  }
  function viewRow(row, options = {}) {
    const ids = row.student.slice(1);
    const raw = options.expandRefs === false || options.cellFormat === 'typed';
    const sprint = sprintRefs ? raw ? ['R', 'SPRINTS', row.sprint] : sprintLabels.get(row.sprint) : row.sprint;
    return { ...row, sprint, student: raw ? ['r', 'FOLKS', ids] : ids.map(id => names.get(id)) };
  }
  function publish() { onRecords(selectedRows().map(row => viewRow(row))); }
  function holdNextAdd() {
    let release, fail;
    const promise = new Promise((resolve, reject) => { release = resolve; fail = reject; });
    nextGate = promise;
    return { release, fail };
  }
  win.grist = {
    ready(options) { assert.equal(options.requiredAccess, 'full'); },
    onRecords(cb) { onRecords = cb; }, onOptions(cb) { onOptions = cb; }, setOption() {},
    selectedTable: { getTableId: async () => 'ALL_ATT' },
    viewApi: {
      async fetchSelectedRecord(id, options) {
        const row = selectedRows().find(record => record.id === id);
        return row && viewRow(row, options);
      },
      async fetchSelectedTable(options = {}) {
        const result = selectedRows().map(row => viewRow(row, options));
        return options.format === 'rows' ? result : columns(result);
      },
    },
    docApi: {
      async fetchTable(name) {
        calls.reads.push(name);
        if (name === '_grist_Tables') return { id: [1, 2, 3], tableId: ['ALL_ATT', 'FOLKS', 'SPRINTS'] };
        if (name === '_grist_Tables_column') return { id: [10, 11, 12, 13, 20],
          parentId: [1, 1, 1, 1, 2], colId: ['student', 'sprint', 'start', 'notes', 'name'],
          type: ['RefList:FOLKS', sprintRefs ? 'Ref:SPRINTS' : 'Text', dateOnly ? 'Date' : 'DateTime:Asia/Vladivostok', 'Text', 'Text'],
          isFormula: [false, false, false, false, false], visibleCol: [20, 0, 0, 0, 0] };
        if (name === 'FOLKS') return { id: [...names.keys()], name: [...names.values()] };
        if (name === 'ALL_ATT') return columns(rows);
        throw Error('Unexpected table ' + name);
      },
      async applyUserActions(actions, options) {
        if (actions[0][0] === 'AddRecord') {
          calls.addRequests++;
          const gate = nextGate;
          nextGate = null;
          if (gate) await gate;
        }
        const retValues = [];
        for (const [kind, table, id, fields] of actions) {
          assert.equal(table, 'ALL_ATT');
          if (kind === 'RemoveRecord') {
            const index = rows.findIndex(row => row.id === id);
            assert(index >= 0);
            rows.splice(index, 1);
            calls.removes.push(id);
            retValues.push(null);
          } else {
            assert.equal(kind, 'AddRecord');
            assert.equal(options.parseStrings, false);
            const row = { id: id ?? nextId++, student: ['L'], notes: '', ...plain(fields) };
            rows.push(row);
            calls.creates.push({ id: row.id, fields: plain(fields) });
            retValues.push(row.id);
          }
        }
        // Grist may deliver expanded records before acknowledging this write.
        publish();
        return { retValues };
      },
    },
  };
  const scripts = [...doc.querySelectorAll('script[src]')]
    .map(script => script.getAttribute('src')).filter(src => !/^https?:/.test(src));
  win.eval(scripts.map(src => read(src.split('?')[0])).join('\n;\n'));
  onOptions({ groupBy: 'sprint', rowSort: { column: 'start', direction: 'desc' } }, { accessLevel: 'full' });
  publish();
  const group = label => [...doc.querySelectorAll('.group')].find(el => el.dataset.groupLabel === label);
  const add = (label = 'Sprint A') => group(label)?.querySelector('.group-add-row');
  const ids = (label = 'Sprint A') => [...group(label).querySelectorAll('tbody tr[data-record-id]')]
    .map(tr => Number(tr.dataset.recordId));
  const previews = (label = 'Sprint A') => [...group(label).querySelectorAll('tfoot tr')].slice(1);
  await waitFor(() => add() && !add().disabled, 'writable sprint footer');
  return { win, doc, rows, calls, add, ids, previews, holdNextAdd, publish,
    select(id) { selected = id; publish(); },
    undo: doc.getElementById('btn-undo'), redo: doc.getElementById('btn-redo') };
}

async function check(description, run, options) {
  const h = await fixture(options);
  try {
    await run(h);
    console.log('PASS Sprints lesson creation: ' + description);
  } finally { h.win.close(); }
}

async function main() {
  await check('three duplicate clicks show adjacent copies immediately and share a fresh typed read', async h => {
    const source = h.doc.querySelector('tr[data-record-id="11"]');
    const button = source.querySelector('[data-act="dup"]');
    const api = h.win.grist.viewApi;
    const fetch = api.fetchSelectedRecord;
    let release;
    const blocked = new Promise(resolve => { release = resolve; });
    let reads = 0;
    api.fetchSelectedRecord = async (id, options) => {
      assert.equal(id, 11);
      assert.equal(options.cellFormat, 'typed');
      assert.equal(options.expandRefs, false);
      assert.equal(options.includeColumns, 'all');
      reads++;
      await blocked;
      const raw = await fetch(id, options);
      return { ...raw, start: ['D', raw.start, 'Asia/Vladivostok'], totalFormula: 123 };
    };
    h.rows[0].manualSort = 7.5;
    h.rows[0].notes = 'Updated in Grist before the click';
    const pending = () => [...h.doc.querySelectorAll('tbody tr[data-duplicate-of="11"]')];
    for (let n = 1; n <= 3; n++) {
      assert(button.isConnected && !button.disabled, 'source button cannot accept the next click');
      button.click();
      assert.equal(pending().length, n, 'one immediate preview for each requested copy');
      let next = source;
      for (let i = 0; i < n; i++) {
        next = next.nextElementSibling;
        assert.equal(next?.dataset.duplicateOf, '11');
        assert(!next.hasAttribute('data-record-id') && !next.querySelector('button,input,[contenteditable=true]'));
      }
    }
    await waitFor(() => reads > 0, 'fresh source read');
    assert.equal(reads, 1, 'concurrent copies of the same lesson reread its source');
    assert.equal(h.calls.addRequests, 0);
    release();
    await waitFor(() => h.calls.creates.length === 3 && h.ids().includes(102) && !pending().length, 'saved copies');
    for (const { fields } of h.calls.creates) assert.deepEqual(fields, {
      student: ['L', 41], sprint: 'Sprint A', start: h.rows[0].start,
      notes: 'Updated in Grist before the click', manualSort: 7.5,
    });
    assert(h.undo.disabled, 'duplicates unexpectedly entered cell history');
  });

  await check('selection-bar duplication copies the selected rows with one raw read and one write', async h => {
    const api = h.win.grist.viewApi;
    const fetch = api.fetchSelectedTable;
    let rawReads = 0;
    api.fetchSelectedTable = async options => {
      if (options.cellFormat === 'typed') {
        rawReads++;
        assert.equal(options.expandRefs, false);
        assert.equal(options.includeColumns, 'all');
      }
      return fetch(options);
    };
    h.doc.querySelector('.row-grip[data-id="11"]').click();
    h.doc.querySelector('.row-grip[data-id="13"]').dispatchEvent(
      new h.win.MouseEvent('click', { bubbles: true, ctrlKey: true }));
    h.doc.getElementById('btn-sel-dup').click();
    for (const id of [11, 13])
      assert.equal(h.doc.querySelector(`tr[data-record-id="${id}"]`).nextElementSibling?.dataset.duplicateOf, String(id));
    await waitFor(() => h.calls.creates.length === 2 && !h.doc.querySelector('[data-duplicate-of]'), 'bulk copies');
    assert.equal(rawReads, 1);
    assert.equal(h.calls.addRequests, 1);
    assert.deepEqual(h.calls.creates.map(r => r.fields.notes).sort(), [h.rows[0].notes, h.rows[2].notes].sort());
    assert.equal(h.ids('Sprint A').length, 3);
    assert.equal(h.ids('Sprint B').length, 2);
  });

  await check('a missing bulk source cancels the gesture and a later single copy can succeed', async h => {
    const fetch = h.win.grist.viewApi.fetchSelectedTable;
    h.win.grist.viewApi.fetchSelectedTable = async options => {
      const raw = await fetch(options);
      if (options.cellFormat !== 'typed') return raw;
      const missing = raw.id.indexOf(12);
      return Object.fromEntries(Object.entries(raw).map(([col, values]) =>
        [col, values.filter((_, index) => index !== missing)]));
    };
    h.doc.querySelector('.row-grip[data-id="11"]').click();
    h.doc.querySelector('.row-grip[data-id="12"]').dispatchEvent(
      new h.win.MouseEvent('click', { bubbles: true, ctrlKey: true }));
    h.doc.getElementById('btn-sel-dup').click();
    assert.equal(h.doc.querySelectorAll('tbody tr[data-duplicate-of]').length, 2);
    await waitFor(() => !h.doc.querySelector('[data-duplicate-of]') && h.doc.getElementById('toast').textContent,
      'missing source error');
    assert.equal(h.calls.addRequests, 0, 'a missing selected source allowed a partial bulk copy');
    assert.match(h.doc.getElementById('toast').textContent, /12/);
    h.doc.querySelector('button[data-act="dup"][data-id="11"]').click();
    await waitFor(() => h.calls.creates.length === 1 && h.ids().includes(100), 'independent duplicate');
  });

  await check('a deleted lesson echoed by ID and undefined fields creates no blank copy', async h => {
    const api = h.win.grist.viewApi;
    const fetch = api.fetchSelectedRecord;
    api.fetchSelectedRecord = async id => ({ id, notes: undefined, manualSort: undefined });
    const duplicate = () => h.doc.querySelector('button[data-act="dup"][data-id="11"]').click();
    duplicate();
    assert(h.doc.querySelector('[data-duplicate-of="11"]'));
    await waitFor(() => !h.doc.querySelector('[data-duplicate-of]') && h.doc.getElementById('toast').textContent,
      'deleted source feedback');
    assert.match(h.doc.getElementById('toast').textContent, /11/);
    assert.equal(h.calls.addRequests, 0);
    api.fetchSelectedRecord = fetch;
    duplicate();
    await waitFor(() => h.ids().includes(100) && !h.doc.querySelector('[data-duplicate-of]'), 'fresh source on retry');
    assert.equal(h.calls.creates.length, 1);
    assert.deepEqual(h.calls.creates[0].fields.student, ['L', 41]);
  });

  await check('an incomplete write acknowledgement refreshes the selection without sending the duplicate twice', async h => {
    const api = h.win.grist.docApi;
    const apply = api.applyUserActions;
    api.applyUserActions = async (actions, options) => {
      await apply(actions, options);
      return { retValues: [] };
    };
    h.doc.querySelector('button[data-act="dup"][data-id="11"]').click();
    await waitFor(() => h.ids().includes(100) && !h.doc.querySelector('[data-duplicate-of]'), 'refreshed copy');
    assert.equal(h.calls.addRequests, 1);
    assert.equal(h.calls.creates.length, 1);
    assert.match(h.doc.getElementById('toast').textContent, /incomplete/i);
    assert(h.undo.disabled);
  });

  await check('rapid additions capture the student, sprint and first local day and retain individual history', async h => {
    const gate = h.holdNextAdd();
    const button = h.add();
    const readStart = h.calls.reads.length;
    for (let i = 1; i <= 3; i++) {
      assert.equal(h.add(), button, 'the active button was replaced before the next click');
      assert.equal(button.disabled, false);
      button.click();
      const pending = h.previews();
      assert.equal(pending.length, i, 'each click must immediately show its own preview below the footer');
      assert(pending.every(row => !row.hasAttribute('data-record-id') && !row.querySelector('button,input')));
    }
    await waitFor(() => h.calls.addRequests === 1, 'the first write');
    assert.deepEqual(h.ids(), [12, 11], 'existing lessons moved during the pending write');
    assert.equal(h.calls.creates.length, 0);
    h.rows[0].notes = 'Changed in Grist';
    h.publish();
    assert.equal(h.previews().length, 3, 'a same-student callback removed the previews');
    gate.release();
    await waitFor(() => h.ids().includes(102) && h.previews().length === 0 && !h.undo.disabled, 'saved lessons');
    assert.deepEqual(h.ids(), [12, 11, 100, 101, 102], 'new lessons should sort next to the footer');
    assert.match(h.doc.querySelector('tr[data-record-id="11"]').textContent, /Changed in Grist/);
    for (const { fields } of h.calls.creates) {
      assert.deepEqual(fields, { student: ['L', 41], sprint: 'Sprint A', start: sec('2026-09-30T14:00Z') });
    }
    assert(h.calls.reads.slice(readStart).filter(name => name === 'ALL_ATT').length <= 1,
      'a burst should share its verification read');
    for (const id of [102, 101, 100]) {
      h.undo.click();
      await waitFor(() => !h.ids().includes(id) && !h.redo.disabled, 'Undo ' + id);
      assert.equal(h.calls.removes.at(-1), id);
    }
    assert.deepEqual(h.ids(), [12, 11]);
    h.redo.click();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'Redo');
    assert.deepEqual(h.rows.find(r => r.id === 100).student, ['L', 41]);
  });

  await check('changing students leaves queued clicks in their original sprints and selections', async h => {
    const gate = h.holdNextAdd();
    h.add().click();
    await waitFor(() => h.calls.addRequests === 1, 'pending write');
    h.add('Sprint B').click();
    h.select(42);
    await waitFor(() => h.ids().join() === '14', 'new student');
    assert.equal(h.previews().length, 0);
    gate.release();
    await waitFor(() => h.calls.creates.length === 2 && !h.undo.disabled, 'both writes');
    assert.deepEqual(h.calls.creates.map(row => row.fields.student), [['L', 41], ['L', 41]]);
    assert.deepEqual(h.calls.creates.map(row => row.fields.sprint), ['Sprint A', 'Sprint B']);
    assert.deepEqual(h.calls.creates.map(row => row.fields.start), [sec('2026-09-30T14:00Z'), sec('2026-07-31T14:00Z')]);
    assert.deepEqual(h.ids(), [14]);
    h.select(41);
    await waitFor(() => h.ids().includes(100) && h.ids('Sprint B').includes(101), 'original selection');
  });

  await check('a rejected write removes only the failed preview and allows the next click', async h => {
    const first = h.holdNextAdd();
    h.add().click();
    await waitFor(() => h.calls.addRequests === 1, 'first write');
    const second = h.holdNextAdd();
    h.add().click();
    first.fail(new Error('Grist denied creating the first lesson'));
    await waitFor(() => h.doc.getElementById('toast').textContent.includes('Grist denied creating the first lesson'),
      'original Grist error');
    assert.equal(h.previews().length, 1);
    assert.equal(h.calls.creates.length, 0);
    second.release();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'next accepted lesson');
    assert.equal(h.calls.creates.length, 1);
    assert.equal(h.previews().length, 0);
  });

  await check('equal display names for different students never assign a lesson to either student', async h => {
    h.select(null);
    h.add().click();
    await waitFor(() => h.previews().length === 0 && /student/i.test(h.doc.getElementById('toast').textContent),
      'ambiguous student feedback');
    assert.equal(h.calls.addRequests, 0);
  }, { sameName: true });

  await check('a filtered-out lesson stays out of the view after the save', async h => {
    h.add().click();
    await waitFor(() => h.calls.creates.length === 1 && h.previews().length === 0 && !h.undo.disabled,
      'verification under a native filter');
    assert.deepEqual(h.ids(), [12, 11], 'widget bypassed the active Grist filter');
  }, { visible: row => Boolean(row.notes) });

  await check('a shared class supplies only the student common to the linked view', async h => {
    h.rows[0].student.push(42);
    h.publish();
    h.add().click();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'shared class assignment');
    assert.deepEqual(h.calls.creates[0].fields.student, ['L', 41]);
  });

  await check('Date columns use their UTC calendar day', async h => {
    h.rows[0].start = sec('2026-09-30');
    h.publish();
    h.add().click();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'Date-only lesson');
    assert.equal(h.calls.creates[0].fields.start, sec('2026-09-01'));
  }, { dateOnly: true });

  await check('a Reference sprint stores the raw group ID', async h => {
    h.add().click();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'linked sprint');
    assert.equal(h.calls.creates[0].fields.sprint, 5);
  }, { sprintRefs: true });

  await check('an undated sprint uses the current month in Vladivostok', async h => {
    h.win.Date.now = () => Date.parse('2026-12-31T15:15:00Z');
    for (const row of h.rows.filter(row => row.sprint === 'Sprint A')) row.start = null;
    h.publish();
    h.add().click();
    await waitFor(() => h.ids().includes(100) && !h.undo.disabled, 'undated sprint');
    assert.equal(h.calls.creates[0].fields.start, sec('2026-12-31T14:00:00Z'));
  });
}

main().catch(error => { console.error(error); process.exitCode = 1; });
