# Repository guide for coding agents

This repository hosts three static Grist custom widgets. Sprints and Salaries
share the grouped-table implementation. Filters publishes a student selection
to a native Grist section. Each HTML entry loads classic scripts into one
global lexical scope. Preserve script order and unique top-level names. Use
classic scripts throughout, without ES modules or IIFEs.

## Before changing a widget

- Start with the [user guide](README.md) for setup, [_DESIGN.md](_DESIGN.md)
  for cell interactions and shortcuts, and [_ARCHITECTURE.md](_ARCHITECTURE.md)
  for data flow, write targets and saved state.
- Name new widget entry pages with English nouns, as in `sprints.html`.
  Follow the entry HTML to find the scripts for a widget. The shared grouped
  app is in `widgets/sprints/app.js` and `actions.js`. Put behavior common to
  both grids in that implementation or in `shared/`. Keep payroll code in
  `widgets/salaries/`. Filters uses the shared date and navigation helpers
  independently of the grouped-table DOM.
- Keep current user workflows in the README, design rules in the design
  guide, release history in [_CHANGELOG.md](_CHANGELOG.md), and deferred
  ideas in [_ROADMAP.md](_ROADMAP.md). Keep comments and UI strings in English.
  Markdown filenames use a leading underscore and uppercase words separated
  by underscores. Preserve the conventional names `AGENTS.md` and `README.md`.

## Testing and release

1. Install the locked development dependencies with `npm ci`. Run `npm test`
   before **every commit**. The runner discovers `tests/*.test.js` and runs
   each suite in its own Node process. Call out any changed behavior jsdom
   cannot test, such as drag geometry, in the commit message.
2. For a widget release, update `WIDGET_VERSION` in `shared/core.js`, every
   local asset's `?v=` in **all three widget entry pages**, and the
   `data-widget-version` marker in `filters.html` together. Keep two decimal
   digits (for example, `7.83`).
3. GitHub `main` is the source of truth. The owner's workflow is to make
   focused commits and push directly to `main` after tests pass. CI runs
   `npm ci` and `npm test` for pushes and pull requests. GitHub Pages serves
   the static files directly.

## Grist integration constraints

- `onRecords`, `onOptions` and metadata resolve independently. Wait for all
  required inputs before selecting or saving defaults. Reject stale async
  results when the source, linked selection or view changes. Keep same-selection
  drafts, caret and cell ranges across a refresh.
- Options belong to the Grist widget section. Preserve explicit choices,
  including hidden columns and legacy manual row order. Keep unresolved
  column-order slots until metadata is ready. A replacement widget may need
  Full access and its **Select By** link configured again.
- Writes require `grist.ready({requiredAccess: 'full'})`. Check source table
  and column metadata, preserve raw values for history, and surface the actual
  Grist error. Pass an **array of IDs** to `selectedTable.destroy()`, even
  for one record. Keep notifications in the fixed live region.
- Grist sends dates as epoch seconds, ISO strings, string-convertible
  objects, and typed values. Normalize typed cells, then use the helpers in
  `shared/dates.js`. Preserve tolerant paste parsing, including invisible
  characters. Use Vladivostok wall time for DateTime display, editing and
  buckets. Date-only values use their UTC calendar date.
- Keep `start` and legacy `datetime` compatible across widgets and saved
  preferences. `dateTimeStartColumn()` checks `datetime` first when both
  exist. Read metadata for the actual type and writability of `end`.
  After a native column rename, check dependent formulas, especially record
  attributes accessed through containers or summary RefLists.
- References display one pill per record and write raw IDs. Read fresh
  choices for edits and preserve labels containing commas. Reject ambiguous
  names and cross-table links during paste. A record's identity includes its
  source table when classes and payments share a grid.
- Keep first-click selection and second-click editing in both grids. Preserve
  native text editing, clipboard ranges, fill, plain Backspace clear, session
  Undo/Redo, and non-blocking DateTime and Reference pickers. Editing a
  grouping field must reveal the selected row in its new group. See the
  [editing workflow](README.md#editing-fields) and [shared shortcuts](_DESIGN.md).
- Footer creation captures the selection and clicked group before async reads.
  Grist's link filter does not fill in the selected student or teacher on a
  custom AddRecord. Put pending lessons below the add button, batch rapid
  writes and retain one Undo step per saved lesson. Duplicates use fresh
  writable source values plus `manualSort`. Show pending copies below their
  originals, outside cell selection and widget Undo. Verify writes against
  the original IDs and preserve the active view if the user switches records.

## Widget-specific constraints

**Sprints.** Honor a valid saved grouping. For a new section, prefer
`sprint` (exact ID, then case-insensitive), then the first single Choice.
A writable Text or single Choice grouping cell allows in-place edits. Keep
grip dragging restricted to supported, non-date-like groupings.
Use typed, unexpanded source records for raw student and sprint links.
Sprints publishes the common student to a connected Filters companion only.

**Salaries.** Resolve configured class table ID `All_att` from metadata by
exact match, then a unique match ignoring case (such as `ALL_ATT`). Fail
explicitly on a missing or ambiguous match. A linked teacher, summary
`group` RefList or direct class selection identifies source rows. Select and
write classes by original IDs. Resolve teacher fields independently in each
table using `salaryTeacherColumn()` (`performance`, `per`, `t` in that
order). Count each matching Transactions row once, including payments for
teachers with no classes. The linked teacher's display label comes from
its configured visible column. Keep real cash dates and signed amounts.

Calendar months and Weekly have different period fallback rules, documented
in the [user guide](README.md). Keep raw period IDs separate from display
labels. Classes and payments share one column for `forMonth` and one for `forWeek`.
Route edits, clears and history to the originating table. The week header's
month picker writes the shared `WeekRegistry.forMonth` default. A row's
individual period assignment must never overwrite it. Reject stale
assignments and conflicting history writes. In Weekly, compute totals from
the model and build row DOM only for expanded periods. Preserve the separate
saved payroll collapse state across startup and refreshes.

- On payment rows only writable period links have editors. Keep payment
  grips out of class range writes, dragging, duplication and deletion.
- An Attendance period reference marked as a formula with an **empty formula
  string** can receive its first explicit assignment. Keep populated formulas
  protected and omit untouched empty period fields from duplicates and
  creation replay.
- Reuse registry reads across rows, await sibling reads on failure, and
  invalidate on **Refresh payments**. Distinguish unavailable payment totals
  from zero. Preserve alias migrations and saved section layouts when changing
  defaults. Schema and payment integration tests are in `tests/salaries*.test.js`.

**Filters.** Keep the link chain Filters → native table → Sprints. Publish
matching *source row IDs* through `setSelectedRows`. Keep one active load
and the newest waiting refresh, and reject stale selection acknowledgements.
Pause publication on an incoming link when the host exposes `linking.asTarget`.
Scope the navigation channel to the document, embedding origin and navigation
group. Keep recent students in browser storage and saved filter rules in
section options. Salaries does not participate in this channel.
