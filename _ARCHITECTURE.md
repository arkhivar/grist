# Widget architecture

Grist hosts the document and its widget sections. GitHub Pages or another
static host serves the files. Each entry page runs inside a Grist iframe and
loads the Grist plugin bridge. There is no build step. Scripts share a global
lexical scope, so the HTML determines both the dependencies and their order.
The widget runs while its page is open. Work requiring private credentials or
background execution belongs outside the static widget.
[Grist custom widgets](https://support.getgrist.com/widget-custom/)

## Code map

| Entry or script | Responsibility |
|---|---|
| [sprints.html](sprints.html) | Loads the grouped grid, the student navigation bridge, and the Sprints lesson source. |
| [salaries.html](salaries.html) | Loads Salaries configuration and ledger adapters before the same grouped grid. |
| [filters.html](filters.html) | Loads date helpers, student navigation, and the standalone [Filters app](widgets/filters/app.js). It has its own DOM and shares the base stylesheet. |
| [shared/core.js](shared/core.js) | Holds the grouped grid's state, UI strings, formatting, and release version. [shared/dates.js](shared/dates.js) supplies date parsing and Vladivostok wall-clock conversion to all three widgets. |
| [widgets/sprints/app.js](widgets/sprints/app.js) | Implements grouping, rendering, column layout, row sorting, cell selection, editors, clipboard and session history for **both** grouped widgets. [actions.js](widgets/sprints/actions.js) handles row grips, dragging, context menus and bulk actions. |
| [shared/references.js](shared/references.js) | Resolves reference labels and choices, reads raw links and supplies the single- and multiple-record picker. |
| [shared/lesson-creation.js](shared/lesson-creation.js) | Queues footer additions and duplicates, renders pending rows, batches writes and reconciles returned IDs. The [Sprints](widgets/sprints/lesson-creation.js) and [Salaries](widgets/salaries/lesson-creation.js) lesson sources capture the selected student or teacher and the clicked group. |

## Reads and writes

All three entries request Full access. `onRecords` follows the section's
selected table, native filters and Select By links. It delivers display values.
Use typed, unexpanded `viewApi` reads or `docApi.fetchTable` for stored values
such as reference IDs. Join `_grist_Tables` and `_grist_Tables_column` by table
reference for the actual column IDs, types, formulas and reference targets.

`onOptions`, `onRecords` and metadata reads arrive independently. Apply saved
choices and resolve column aliases before setting defaults. In Sprints, a valid
saved grouping wins, followed by the `sprint` field and then the first single
Choice. Salaries derives its periods. Both grids default to descending start
time when options and schema allow it. `dateTimeStartColumn()` accepts
`datetime` and `start`, in that order, including case-insensitive matches.

Sprints edits the selected source table. The shared grid calls
`activeTableOps()` for table operations. In Salaries the Attendance adapter
redirects class writes to the resolved original table. Pass an array of IDs to
`destroy()`, including for a single record. Range edits and lesson creation
also use `docApi.applyUserActions` to send batches. Read fresh stored fields
when duplicating, copy writable values plus `manualSort`, and preserve raw
reference IDs for history. An AddRecord must supply its student or teacher
explicitly because Grist's Select By link only filters the view. Keep the real
API error visible when a read or write fails.

### Salaries ledger

The class source is configured as `All_att`. Look it up in metadata by exact
ID, then by a unique case-insensitive match (for example `ALL_ATT`). A missing
or ambiguous match blocks class operations. A selection can supply teachers
from the table referenced by the Attendance teacher field, summary rows whose
`group` holds original class IDs, or class rows directly. Class IDs belong to
Attendance. A teacher selection can still produce a ledger with only payments.
[Configuration](widgets/salaries/config.js) · [Attendance adapter](widgets/salaries/attendance.js)

`expenses.js` joins `Transactions` to those teachers. Resolve the teacher field
independently in each table (`performance`, `per`, `t` in priority order).
Match scalar or list references by raw teacher ID and count each transaction
once. Preserve its signed amount and cash date in `Transactions.datetime`.
Guard asynchronous loads against selection changes. When a required ledger or
registry read fails, leave payment totals unavailable. [Ledger loading](widgets/salaries/expenses.js)

Calendar uses a valid explicit month in preference to the scheduled or cash
month. Weekly places each row in one leaf and aggregates those leaves into month
totals. A row's explicit month overrides the week's shared month for that row.
The same week can therefore appear under two months. Month and week registry
ends are exclusive. Calendar reads registries on demand and Weekly uses both.
Refreshing payments invalidates the registry caches. [Period model](widgets/salaries/periods.js)

The `forMonth` and `forWeek` columns share one visual position per field.
A row edit or its history entry targets Attendance or Transactions according
to the row's source, even when their record IDs coincide. The separate month
control in a week heading writes `WeekRegistry.forMonth` for rows using that
default. Period writes check fresh metadata and stored assignments. Grist can
flag a new typed Attendance period column as a formula with an empty formula
string. Allow its first explicit assignment and omit untouched empty period
fields when copying or replaying creation. Populated formulas stay read-only.
[Row period edits](widgets/salaries/payment-periods.js) · [Week control](widgets/salaries/period-controls.js) · [Week writes and history](widgets/salaries/payroll.js)

### Filters and student navigation

Filters publishes source row IDs through `setSelectedRows` with
`allowSelectBy: true`. Its source matches the native selector's source, either
a student summary or ungrouped Attendance. The native selector takes its
selection from Filters, and Sprints takes its selection from the native
selector. Filters publishes every matching source ID (an empty array for no
matches). When the host reports an incoming link via `settings.linking.asTarget`,
it pauses publication to avoid feeding the selection back into its source.

Combine the expanded records with typed raw rows and metadata. Keep one active
data load and the latest waiting refresh. Wait for sibling reads to settle,
including after a failure. Publish a selection only once per table and sorted
matching ID set, and reject stale acknowledgements after a table or link change.
[Filter data flow](widgets/filters/app.js)

When a companion connects, Sprints reports the single student common to the
incoming lessons. Empty or mixed selections clear its cached visit. A
BroadcastChannel scoped to the hosting origin, embedding origin, document and
navigation group carries the identity to Filters. A reference identity includes
the target table and raw ID, so repeated display names remain distinct.
[Student navigation](shared/navigation.js)

## State ownership

| Owner | Data and lifetime |
|---|---|
| Grist tables | Source records, formulas, links and period registries. Successful document actions change records immediately. |
| Grist section options | `setOption` and `onOptions` carry view preferences per section. Grist may prompt the owner to save section configuration. |
| Browser storage | Filters keeps five recent student identities scoped to the navigation channel, source table and name field. If storage is blocked, recents last for the session. |
| Iframe memory | Cell and grip selections, open drafts, pending writes, widget Undo/Redo, ordinary group collapse, and Filters' current query or selected recent student. |

The grouped grid reads `rowSort` (column and direction), `sortMode` (group
order), `columnOrder`, `columnWidths`, `columnVisibility`, `editableColumns`,
`boolFmtKey`, `limitMaxH` and `maxGroupH`. Sprints also reads `groupBy`.
Hidden fields keep their positions in `columnOrder`. Salaries saves
`salaryPeriodView` and the Weekly collapse keys in `salaryPeriodCollapsed`.
Filters saves its name field, match mode and rules in `studentFilter`. Filters
and Sprints each save `navigationGroup` in their own section.
[Grist widget options API](https://support.getgrist.com/code/interfaces/grist_plugin_api.WidgetAPI/)

See [AGENTS.md](AGENTS.md) for release and test rules, [_DESIGN.md](_DESIGN.md)
for shared interactions and [README.md](README.md) for widget setup.
