# grist — Grist custom widgets

> Grist custom widget — collapsible grouped view, inspired by Airtable and SeaTable. Groups records by any column with fold/unfold, group sorting, automatic numeric sums, in-cell editing, DateTime picking, and persisted options via `grist.setOption()`.

Fork of [maximelacoste/grist-widget-grouped-view](https://github.com/maximelacoste/grist-widget-grouped-view). Since v5.0 the interface is **English-only**.

---

## Features

- **Automatic first grouping** — when no valid grouping is saved, the widget
  picks `sprint` (including a plain Text field), or the first single-value Grist
  Choice column if `sprint` is absent. A saved grouping takes priority; the
  toolbar still lets you switch to any other column.
- **Date-aware grouping** — Date/DateTime columns (epoch seconds **or** ISO 8601 text) can be grouped **by day, month or year**, with chronological sorting; DateTime buckets use Vladivostok calendar dates
- **Fold / unfold** each group by clicking its header; **expand all / collapse all** in one click
- **Group sort**: Z→A by default, or A→Z / record count ascending or descending
- **Independent row sort**: Click any column’s right-hand sort button to order
  rows within each group. Click the same button to toggle between ascending (↑)
  and descending (↓). The active column shows its direction and other columns
  show ↕. With no saved sort, `start` (legacy `datetime`) defaults to newest
  first. Empty values stay last, and equal values retain their original order.
  Preferences persist per widget section; sorting never rewrites record data.
- **Row actions** — duplicate ⧉ and delete ✕ any record inline, always visible (two-step delete, requires **Full access**, see below)
- **Group-footer row creation** — click **+** below any group to create a
  blank record already assigned to that group
- **In-cell text editing** — enable writable Text columns in Settings, then
  select a cell and click again to edit notes and emoji content at the pointer
- **DateTime editor** — select a writable DateTime cell and click it
  again to choose its Vladivostok (VLAT) date and time
- **In-cell number editing** — type to replace a selected Int/Numeric value,
  or click again to place the caret; validation, Enter/Tab-to-save, and session Undo/Redo
- **Spreadsheet-style cells** — click once to select, click again to edit,
  use arrow keys to move, Ctrl/Cmd+C and Ctrl/Cmd+V to copy/paste compatible
  typed values, drag the blue fill handle vertically, or undo/redo widget cell
  changes from the toolbar and keyboard
- **Unified grip controls** — click a row's six-dot grip to select it, use
  Ctrl/Cmd or Shift for multi-selection, or drag a grip to move records
- **Drag between groups** — move one record or a selected set between existing
  groups when grouped by a writable Text or single Choice field
- **Multi-select bulk actions** — use the grip controls to select records, then
  duplicate / delete the whole selection from the bottom action bar
- **Right-click row menu** — duplicate or delete the rows covered by a blue
  cell range or grip selection, with an explicit row count and one-click deletion
- **Automatic sums** — every Grist Numeric/Int column shows its group total
  in the group header in both collapsed and expanded states, aligned with its
  column, including numeric formula columns
- **Shared adjustable columns** — every group uses the same widths. Drag a
  column edge in the strip to resize it everywhere
- **Column reordering** — drag a header label left or right to reorder the column
- **Purposeful motion** — added and duplicated rows enter with a brief
  highlight, and sorted groups visibly move into their new positions
- **Row count beside every group name**
- **Null values** collected in an *(empty)* group, sorted last
- **Cell formatting**: booleans ✓/✗ (several display styles), plain numbers (no thousand separators — `-1425`, not `-1,425`), ISO dates, arrays
- **Unlimited group height by default** — uncollapsed groups show all their rows and the page scrolls; an optional per-group height cap can be enabled in settings (see below)
- **Persisted options** via `grist.setOption()` — grouping column, sort order,
  column widths/order, editable columns, and height cap survive page reload
- **English-only UI** — as of v5.0 the interface is English only (the old EN/FR auto-localization was removed)
- **⚙ Diagnostics section** — the settings panel ends with a diagnostics list showing the widget version, per-column type detection (value type, date-like yes/no) and the first raw value of each column via `JSON.stringify`, so invisible characters appear as `\uXXXX` escapes

## Setup

1. In your Grist document, add a widget → **Custom**
2. Set the custom URL to:
   ```
   https://arkhivar.github.io/grist/sprints.html
   ```
3. Select access level **Full access** — required for row actions, field
   editing, and cross-group moves. With a lower level the view still works but
   write actions fail.
4. Sprints automatically groups by `sprint`, including when it is a plain
   **Text** column. If that column is absent, it uses the first single-value
   **Choice** column. A valid saved grouping takes priority on reload.
   Use the toolbar to choose a different grouping whenever needed.

### Salaries setup

Use `https://arkhivar.github.io/grist/salaries.html` with **Full access**.
For the selected-teacher workflow, choose `PERFORMANCE` as the widget's source
table and link **Select By** to a teacher list using that same table. Salaries
reads the selected teacher IDs, finds matching `Attendance.t` links (or legacy
`per` / `performance`),
and shows classes and salary payments in monthly groups. `Attendance` is the
display name of the class table, now ID `ALL_ATT`. Salaries resolves the
configured `All_att` ID from metadata: an exact match wins, followed by a
unique match ignoring capitalization. Class reads and writes use the resolved
ID, so changing capitalization does not require renaming it back.
Teacher initials follow the Reference's configured display column, currently
`PERFORMANCE.name`. Existing summary `group` links and direct Attendance selections
remain supported.

Salary payments come from `Transactions.per`, `datetime`, and `amount`.
`performance` and `t` are also accepted for the teacher field. Attendance, summaries, and
Transactions resolve their teacher column independently, so a rename in one
table does not require renaming the others. Reload after changing field IDs.
The teacher field must contain the same `PERFORMANCE` row IDs as Attendance.
It currently uses a **Reference List to PERFORMANCE**; single References and
legacy Int IDs also work. A transaction is included when any of its teacher
IDs matches the selection, and counted once even if several selected teachers
match it. Every teacher-tagged transaction counts as salary received, including
`transfer_out` records in the combined ledger.
Use **Refresh payments** after editing the ledger in Grist.
Payment rows show `Transactions.notes` in the shared notes column even when
Attendance notes use checkboxes. Long notes are clipped to the column width;
hover to read the complete text. The visible `start` (legacy `datetime`) column
shows the transaction date on payment rows.
The default column order is `start` (legacy `datetime`), `per`, `student`, `notes`, `wage`,
`paid`, `count`, `forMonth`, `forWeek`, `sprint`, `attach_payment`,
followed by other available fields. Older documents
with `students` use the same position. `per` labels the current `t` or legacy
`per` / `performance` field; `paid`
displays Transactions' `amount`. Month headers sum class `wage` and `count`
and transaction payments. `per` defaults to 48px; `wage`, `paid`, and `count`
default to 64px. Saved layouts and widths take priority; preferences under
the previous teacher field ID follow its replacement when only one of these
teacher fields remains. Explicit settings for the new field win; coexisting
fields retain independent settings.
**Reset column layout** restores these defaults.
Double-click a column's resize border to restore only that column's default width.
Payment-only teachers are shown too, with zero classes. DateTime uses VLAT;
monthly groups are derived from `start` (legacy `datetime`), so no helper `date` column is needed.

### Weekly payroll and monthly bonuses

Salaries starts in **View → Calendar months**. A class uses its Vladivostok
`start` month unless `ALL_ATT.forMonth` assigns it to another month. The
class’s wage and count follow that assignment. Payments use their transaction
month unless `Transactions.forMonth` assigns them to another month.

A payment made in November with `forMonth` set to October appears once in
October and contributes to October’s **paid** subtotal. The row still shows
its November transaction date. A blank `forMonth` uses the transaction date,
including for payments that only have `forWeek`. An invalid assignment uses
the transaction date and is flagged in the toolbar. If the month registry
cannot be loaded, the widget shows the error and leaves payment totals
unavailable. **Refresh payments** reloads both payments and needed registry data.

Choose **Weekly** for payroll periods grouped into months and weeks. Both
views show `wage` and `count` for classes and office hours and the read-only
`paid` column for payments.
Classes and payments share the same two period columns, `forMonth` and
`forWeek`. Editing a class updates Attendance. Editing a payment updates
Transactions. Configure `forMonth` as a Reference
to `MonthRegistry` and `forWeek` as a Reference to `WeekRegistry` in each
source table. Use **Columns** to hide or reorder them. Both columns display
the linked registry row's `displayNum`, such as `26-11(N)` or `26-40w`.
With an empty or missing `displayNum`, a valid period shows its month name
or ISO week.

Click a period cell to select it, then click again or press **Enter** or **F2**.
The picker shows the code beside the full month name or a short week range,
such as `26-40w   (Sep 28 - Oct 4)`. You can also search by ISO week or date.
Typing `novemb` finds **November 2026** just as typing `26-11` finds its code.
Choose a period to assign it, or use **Clear** to remove the link. The widget saves the
assignment to that record and updates its group and subtotals.
Newly created Attendance period references can receive their first assignment
directly in the widget, including by pasting a month or week into a lesson cell.
Use **Undo** or **Redo** to reverse or reapply the change. If a registry label
is unavailable, the cell shows the linked ID.
Office work can be logged in Attendance with `start`, `end`, the staff member
in `t`, and a wage, just like lessons.

In **Weekly**, each payment appears once according to its links in Transactions.

| Payment links | Where the payment appears |
| --- | --- |
| Both `forWeek` and `forMonth` | In the linked week under the payment’s own month, even if the week has a different default month or none. |
| Only `forWeek` | In the linked week under its `WeekRegistry.forMonth`. A blank week month puts it under **Unassigned month**. |
| Only `forMonth` | Under **Monthly items** in the linked month. Use this for a monthly salary or bonus. |
| Neither link, or an invalid period assignment | Under **Needs review**. |

For example, a July payment linked to `2026-W27` and June appears under
**June 2026 → 2026-W27** and contributes to June’s **paid** subtotal. The row
keeps its July transaction date. Other payments for that week can belong to July.

In **Weekly**, classes use their scheduled Vladivostok week unless you choose
another `forWeek`. They use that week’s default payroll month unless
you choose a `forMonth` for the lesson. For example, a July 1 lesson assigned to
`2026-W27` and June appears under **June 2026 → 2026-W27**, with July 1
still shown in `start`. With only a month assignment and no matching scheduled
week, the class appears under **Monthly items**. Invalid class links appear
under **Needs review** in Weekly. In Calendar, an invalid month uses the
scheduled month and shows a toolbar warning.

The month button under a week heading edits `WeekRegistry.forMonth` for
everyone using that default. To move one class or payment, edit the period
cell on that row.

Weeks use `weekStart` and `weekEnd` Date columns, from Monday up to the next
Monday (exclusive). Months use `monthStart` and `monthEnd` Date columns, from
the first day up to the next month’s first day (exclusive). Use **Refresh
payments** after editing either registry. A registry read failure displays the
error and leaves payment totals unavailable.

Grouping is computed in the widget from cached registry reads, without adding
native summary tables or making a request per week. Weeks start collapsed;
closed periods do not build their row DOM. View and collapse settings persist
per widget section.

With one teacher selected, click **+** in a dated month to add a blank
Attendance lesson, even if the month contains only payments. The teacher is
prefilled and `start` defaults to midnight Vladivostok time on the month's
first day. Student, notes and wage are left to the document's normal defaults.
Click **+** repeatedly to add several lessons. Each click shows a pending row
below the button while Grist saves it. Confirmed lessons follow the current
row sort, and each has its own Undo.
In Weekly, adding from a week uses its displayed payroll month and keeps the
lesson in that week when the class period fields are writable. Adding from
**Monthly items** uses the first of the displayed month, so the lesson can appear in
that date's week under the month.

### Calendar start and end fields

Attendance uses `start` (formerly `datetime`) and an editable `end`, both
DateTime fields in Vladivostok time. Existing dated records start with
`end = start + 1 hour`; undated records keep an empty end. Grist supplies the
same default for new records, or when an empty end first receives a start:

```python
import datetime
return value or ($start + datetime.timedelta(hours=1) if $start else None)
```

This is a trigger formula on a data column, applied to new records and changes
to `start`. A custom end remains editable and is preserved; later start edits
do not automatically shift an already populated end.

Both grouped widgets accept `start` and legacy `datetime`, including newest-first
sorting, grouping, date pickers, and clipboard editing. Saved date column
preferences follow the renamed field; explicit settings for `start` win.
Filters also preserves saved date conditions. Reload after the schema rename.
Transactions keeps its own `datetime`; Salaries displays those payments under
Attendance's visible `start` field. When both field IDs exist, the legacy
`datetime` remains the primary field until explicitly changed in the view.

The document's person and teacher history formulas use indexed Attendance
lookups rather than scanning every class for each person. Teacher/group
overlaps are counted once. When renaming source fields, check dependent
formulas too: Grist can miss row attributes accessed through Python
containers or summary Reference Lists.

### Student filter setup

Use `https://arkhivar.github.io/grist/filters.html` for the compact companion
above the student table. It progressively narrows names as you type and recalls
five recently viewed students. It reads data and updates view selection; it
never edits or caches class records.

1. Add a **Custom** widget using the same `All_att` summary grouped by
   `students` as the existing student table. Keep the filter's **Select By**
   unset so it receives the complete student list.
2. Set its URL to the address above and grant **Full access**. This read-only
   widget needs metadata and raw Reference IDs to distinguish duplicate names.
3. In the native student table's **Edit data selection**, set **Select By** to
   the new filter widget. Keep Sprints' **Select By** linked to the native
   student table. The chain is **Filters → student summary → Sprints**.
4. Reload the existing Sprints widget to load the current version; keep its
   current URL, Full access, and linking settings. Serve both widgets from
   the same origin.

For an ungrouped attendance view, use ungrouped `All_att` as the filter's
source and set the native attendance table's **Select By** to the filter.
Keep the filter's own **Select By** empty and grant the new instance Full
access. Searching `students` then selects every matching attendance row;
the counter counts records rather than distinct students. A standalone native
table does not report visits to the recent-student bridge.

Refreshes keep one active data load and only the newest waiting update. The
same matching row set is not republished merely because Grist reorders it.
On hosts that provide link information, an incoming Select By link pauses
publication with **Check linking**; clear the filter's own Select By to resume.
Older hosts retain normal filtering without this link check.

Grist's **Still working...** notification tracks pending document requests.
These safeguards do not cancel a native duplicate or a stalled server request.
If it returns after reloading and appears on pages without Filters, check
Grist's pending request or server logs before repeating Duplicate; a write can
complete even while its response is pending.

The name field defaults to `students` (also recognizes `student`,
`student_name`, and `students_name`). Choose another field in Filter settings
when needed. Name search ignores case and accents, accepts partial words, and
matches all space-separated fragments. Clear search or press Escape inside it
to restore the list allowed by the saved conditions and native Grist filters.
Zero matches leaves the linked list empty; it never falls back to all students.

**Filter** opens a compact, non-blocking condition editor with **Match all**
or **Match any**. Text/Reference labels, numbers, Booleans, and Date/DateTime
columns have type-appropriate conditions. `lastClass` is the first suggested
field. Dates compare calendar days; DateTime uses VLAT while Date stays UTC.
Incomplete conditions wait for a value. Give the filter section enough height
to use the scrolling condition/settings popover comfortably (about 180–240 px
when editing conditions); search and recent chips fit a single compact row.

Name-field choice, conditions, match mode, and navigation group persist per
widget section. Search text and the active recent chip are temporary. Sprints
reports the single student whose linked classes are currently shown, so initial
and automatically selected search results can also appear in recent history.
Five distinct student identities are remembered in this browser for the
document, name field, and navigation group, without writing browsing history
to the shared document. Names come from current records. Deleted or currently
unavailable students are hidden. If browser storage is blocked, history lasts
for the current session.

Click a recent chip to show that exact student, even if names repeat. Saved
conditions pause while a recent chip is active; the Filter button marks this.
Typing, clearing search, or changing a condition resumes normal filtering.
**Clear recent students** is in Filter settings. When a document has several
independent student lists, set the same distinct **Navigation group** in each
filter/Sprints pair (Sprints: Settings → Recent students). The default
`students` works for one pair. Recent history requires a browser supporting
BroadcastChannel; filtering itself remains available without it.

## Row actions (duplicate / delete)

Every record row has a trailing actions cell with always-visible buttons
(dimmed at rest, full opacity on hover/focus):

- **⧉ Duplicate** — shows a pending copy directly below the lesson. Click
  again to make another copy while Grist saves. Each copy inherits the
  source’s writable fields and `manualSort` position and receives its own ID.
- **✕ Delete** — **two-step**: the first click arms the button (red, `?`,
  auto-disarms after ~4 s); the second click executes
  `grist.selectedTable.destroy([id])`.
- **+ Add row** — the plus button in a group's footer creates a blank record
  with that group's value prefilled. It supports writable Text, Choice, Bool,
  Int, Numeric, Date, and DateTime grouping columns; unsupported or read-only
  groupings show the button disabled with the reason in its tooltip.
  Creation sends the grouping value with an explicit Grist `AddRecord` action
  and checks the stored assignment before reporting success.
  In Sprints, click **+** repeatedly to add a lesson per click for the selected
  student in that sprint. Each pending lesson appears below the button. Each
  saved lesson has its own Undo. Student references use their stored IDs.
  The widget recognizes `student`, `students`, `student_name`, or `students_name`
  (case-insensitive) when exactly one is visible and writable.
  A writable `start` (legacy `datetime`) defaults to the first of the month
  containing the earliest dated lesson in the sprint. An entirely undated
  sprint uses the current month in Vladivostok. DateTime starts at local
  midnight. Sorting by start descending puts the new lessons near the footer.

### Multi-select bulk actions

Right-click inside a blue cell range or on a selected row grip for **Duplicate
rows** / **Delete rows**. Each covered row is included once, even when several
columns are selected. Right-clicking outside either selection targets only that
row. These actions operate on **whole rows**, not just the selected cells.
Menu deletion executes on one click; inline and bottom-bar delete buttons
still require confirmation. The menu
also opens with **Shift+F10**; use arrows to navigate and Escape to close.
Right-button dragging still selects cells without opening the menu.

The menu uses the same row actions as the inline buttons. A multi-row
Duplicate reads the originals together and sends one batch of writes to
Grist. Grist’s document history covers duplication and deletion.

Each row starts with a six-dot grip. A plain click selects that row and clears
the previous selection. Use **Ctrl-click** (or **Cmd-click** on macOS) to toggle
individual rows, and **Shift-click** to select a contiguous range from the last
selection anchor. **Ctrl/Cmd+Shift-click** adds a range to the current
selection. As soon as at least one record is selected, an action bar appears at
the bottom of the widget showing the selection count and three buttons:

- **Duplicate selected** — copies the selected lessons in one batch.
- **Delete selected** — same two-step arm/confirm pattern as per-row delete,
  then destroys every selected record.
- **Clear** — empties the selection.

The selection survives collapsing/expanding groups, and is pruned automatically
when records disappear (e.g. after a delete or a filter change).

### Drag records between groups

Press and move a row grip beyond a small threshold to start dragging. A drag
does not toggle selection accidentally:

- Drag an unselected row to select and move only that record. Hold Ctrl/Cmd
  while starting the drag to add it to the existing selection.
- Drag a selected row to move the complete current selection.
- Valid destination groups receive an accent outline; collapsed groups work as
  destinations too. Hover near the top or bottom edge to scroll.
- Drop on `(empty)` to clear the grouping value. Drop back into the current
  group is ignored, and **Escape** cancels.

Moves are deliberately enabled only when the active grouping column is a
writable, non-formula, non-date Grist **Text** or single **Choice** column. The
widget writes the destination group's exact underlying value—not its visible
label—and waits for Grist to confirm the update before rendering the move.
Choice List, Date/DateTime buckets, references, numeric fields, and formulas
remain guarded. See [_ROADMAP.md](_ROADMAP.md) for the deferred rules.

These are **write operations**: the widget must be configured with **Full
access** in Grist (step 3 above). If access is insufficient, the operation is
rejected and a transient error toast is shown at the bottom right of the widget. After a
successful move, the widget renders the confirmed destination immediately and
then accepts Grist's fresh `onRecords` state.

## Editing fields

### Shared cell interaction standard

This is the standard interaction for editable Text/Choice and Numeric/Int
cells throughout the widget family, including Sprints and Salaries:
**point → click to select → aim at the text → click again to place the caret
and edit immediately inside the cell**. The second click is an ordinary click,
with no double-click timing requirement or extra activation click. The caret
lands where you aimed, so you can edit the middle of a value immediately.
New widgets and editing features should reuse this shared behavior.

In Sprints, **Editable fields** in Settings lets you choose visible, writable
Text columns. Writable `notes` and legacy `C` are enabled by default in new
sections. Salaries enables writable Text and Choice fields automatically.
DateTime editing is available on supported writable columns.

Click an enabled Text or Choice cell once to select it and a second time to
place the caret and edit **inside the cell**, in both Sprints and Salaries.
Typing in a selected cell replaces its value; **Enter** or **F2** starts editing
the existing value. **Enter**, **Ctrl/Cmd+Enter**, or clicking elsewhere saves;
**Tab/Shift+Tab** saves and moves to the next/previous cell; **Escape** cancels.
The compact textarea preserves emoji, whitespace, and multiline notes.
**Shift+Enter** inserts a line break. Native text selection, clipboard, and
arrow navigation work inside the editor, which scrolls without growing the row.
Drafts and caret positions survive view refreshes; switching the linked teacher
in Salaries closes the previous selection's draft.

The **Sprint** column is visible by default, as are other grouping fields;
an explicitly saved hidden state is still respected. A visible writable
Text/Choice grouping field uses this editor automatically. Saving moves the
record into the matching group; a new value creates a group, and clearing moves it to
**(empty)**. Counts and totals update, and groups disappear when their last
record leaves. The moved cell stays selected and its destination opens if it
was collapsed. Undo/Redo restores the value and group; paste and fill work too.
Regrouping clears an extended cell range so it cannot select unrelated rows.
Ordinary Text editing preferences remain unchanged.

Select a writable DateTime cell and click it again to open its compact calendar
popover. **Enter** and **F2** open it from the selected cell too. The popover
fits above or below the cell and saves when you click elsewhere, including
empty table space. Use the arrow buttons to change months, choose
a day from the Monday-first calendar, choose a half-hour slot from the
scrollable time rail, or use the left-aligned Today/Clear footer actions;
Cancel/OK remain together on the right with matching neutral styles. OK also
saves; Cancel or Escape discards the draft. Arrow keys, Home/End, and Page Up/Page
Down are also supported. DateTime values are displayed and edited in
**Asia/Vladivostok (VLAT)**, independently of the browser's timezone, and
converted back to UTC epoch seconds for Grist storage. Cells include the local
weekday, for example `2026-10-10 15:00 (Sat)`, without a helper column.
Copy exports the same VLAT text with its weekday;
timezone-free DateTime pastes use VLAT, while explicit ISO offsets are honored.
Date-only columns are not shifted. Formula columns remain read-only. Sprints
keeps grouped DateTime fields read-only; Salaries supports editing class dates
in its monthly view.
Saving uses the active table's update API (original `All_att` rows for Salaries).
An open DateTime picker keeps its selected date and time through record or view
refreshes and follows its current cell when scrolling or resizing. Removing its
row or hiding its column closes the picker without saving the draft.
Text and number failures retain the draft with a red outline and report the
real error in the toast and Diagnostics; calendar errors stay in its popover.

Writable **Int** and **Numeric** cells are enabled automatically: select a cell,
then type to replace its value directly in the cell, with no popover. A second
click places the caret in the existing number; Enter/F2 also starts editing.
Enter or clicking elsewhere saves; Tab/Shift+Tab saves and moves across cells,
and Escape discards changes. Invalid input stays editable with a red outline
and an error toast. Int fields require whole numbers; Numeric fields
accept decimals, and clearing either saves an empty value. These edits use the
same session Undo/Redo as other cell edits. Formula numbers have a read-only
tooltip: edit their source fields or formula in Grist rather than overwriting
the calculated value.

Numeric cells, number editors, and group totals are right-aligned in both
widgets. Header labels are left-aligned, with the sort button on the right.
Cells and totals use the same plain number format (`1000`, `1425.5`) without
thousands separators. Editing and copying use the original value.

## Cell selection, copy/paste, and fill

Every visible data cell can be selected with one click; arrow keys move the
blue selection border through the visible rows and columns. **Enter** or **F2**
opens the editor when that field supports direct editing. Copy/paste uses the
underlying typed value for scalar fields when the copy originated in this
widget. Linked cells copy the record names, keeping each list item separate.

Press **Backspace** to clear a selected cell. For a rectangle, every cell must
be writable, and **Ctrl/Cmd+Z** restores the whole selection's values in one
step. In Salaries, Backspace also clears a focused payment month or week.
Inside a text editor, Backspace deletes text at the caret as usual.

**Shift-click** extends the selection to a rectangle. **Shift+Arrow keys** or
dragging across cells (left or right mouse button) also extends the blue border.
Cell text no longer receives the browser's text-selection highlight; text in
the editor remains selectable. Copy ranges with **Ctrl/Cmd+C**, then select the
first destination cell and use **Ctrl/Cmd+V**. A selected destination range must
match the copied block or be a whole multiple of it; copying one cell can fill
an entire selected rectangle. Only visible rows participate.

Clipboard blocks use spreadsheet-compatible tabs and line breaks, including
quoted multiline cells. All destination cells are checked before a block is
written, and a range paste is one undoable operation. Pasting beyond the current
visible rows is rejected; add the required rows first.

Pasting is allowed into writable Text, Choice, Bool, Int, Numeric, Date,
DateTime, Reference, and Reference List fields. Incompatible typed pastes
are rejected with an explanation. External clipboard text is parsed according
to the destination type. Linked names resolve to existing records; ambiguous
names require `#ID` or the picker. Reference Lists also accept comma-separated
names (quote a name containing commas) or a JSON array of names. Copied links
cannot be pasted into a Reference to a different table. Link paste and fill
write raw IDs and support Undo/Redo. Formula and payment cells are excluded
from range paste and fill.
Drag the small blue handle at the selected cell's
bottom-right corner vertically to copy its value through the visible range;
the fill is sent to Grist as one batched update.

The toolbar's back/forward arrow buttons undo and redo cell edits, paste
operations, complete fill ranges, and rows created with the footer **+**.
Undoing creation removes that row; redoing it restores its ID and saved fields,
including student and sprint. The matching shortcuts are
**Ctrl/Cmd+Z** for undo and **Ctrl/Cmd+Y** or **Ctrl/Cmd+Shift+Z** for redo.
History is deliberately lightweight and session-local: it keeps the latest 50
widget operations in memory and resets when the widget reloads. It does
not attempt to replace Grist's document-wide history for external edits,
record duplication/deletion, or moving rows between groups.

## Group height

By default, uncollapsed groups have **no height limit**: all rows are visible
and the widget page scrolls. To restore the old capped behavior, open the
settings panel (⚙) and tick **Limit group height** — the slider (80–600 px)
then becomes active and each group body scrolls internally at that height.
Both the checkbox (`limitMaxH`) and the slider value (`maxGroupH`) are
persisted. Older widgets that only have a saved `maxGroupH` migrate to the
unlimited default (checkbox unticked).

## Automatic numeric sums

Every visible Grist **Numeric** or **Int** column automatically shows the sum
of that group's rows in the group header, visible when collapsed or expanded
and horizontally aligned with its column. Column names are in the sticky strip.
Formula columns are included when their declared Grist result type is
numeric. Each compact total contains only the number—there is no `Σ` or
function name.

Null and empty cells are skipped. Totals are recomputed on every data update
and rendered without thousands separators (`-14250`, not `-14,250`). The old
configurable Aggregates settings and saved rules are ignored as of v6.0.

## Column layout

The toolbar scrolls with the rows. The column strip sticks at the top of the
widget once reached. All groups share one column layout so values and totals
stay aligned across groups.

- Use the toolbar's **Columns** control to show or hide a field. Search by its
  label or field ID to narrow the list. Grouping fields are visible by
  default. Visibility choices persist per section.
  **Reset column layout** restores default visibility, widths, and order.
- Drag a column edge in the strip to resize it in every group. Double-click
  the edge to restore its automatic width.
- Drag a header label left or right to reorder the column across every group.
- Focus a column header and use **Alt+Left/Right** to reorder it. Focus its
  resize edge and use **Left/Right** to resize. Hold **Shift** for larger steps.
- Wider layouts scroll horizontally. Scrolling one group synchronizes the
  others, keeping the strip and automatic sums aligned.
- Widths and order are saved automatically in this Grist widget section's
  options. Layout writes are serialized and awaited, so rapid adjustments
  cannot silently race each other. If Grist highlights the section-options
  icon in green, click **Save** there once to publish the current layout as the
  document's shared default. Open settings and use **Reset widths & order** to
  restore the original layout.

## Motion and feedback

- Notifications appear in a compact bottom-right toast without shifting rows
  or taking focus. They allow clicks through, stay above the selection bar,
  and fade away after four seconds; new messages replace the previous one.
- A row added or duplicated from this widget fades/slides into place and
  receives a short accent highlight after Grist returns it through
  `onRecords`. The returned record ID ensures unrelated additions do not
  animate.
- Changing the toolbar's **Sort** mode uses a FLIP transition: each group card,
  together with all of its records, visibly moves from its old position to its
  new one.
- Motion effects automatically turn off when the operating system or browser
  requests reduced motion.

## Date-aware grouping

Grist delivers **Date** and **DateTime** column values to custom widgets as Unix
epoch seconds (UTC). When a column's non-empty values are all numbers in the
plausible epoch range (1980-01-01 → 2100-01-01 UTC), the widget treats it as
date-like. **Text columns storing ISO 8601 dates** (e.g.
`2026-07-15T00:00:00.000Z` or `2026-07-15 14:30`) are detected the same way:
every non-empty value must match the ISO pattern, parse successfully, and fall
in the 1980 → 2100 range. Values without a timezone designator are interpreted
as UTC (`YYYY-MM-DD HH:mm` is normalized to `YYYY-MM-DDTHH:mmZ` before parsing).

In Sprints, date-like columns (numeric or ISO text) get three extra
granularities in the **Group by** dropdown, in addition to the plain exact-value option:

- `Column — by day` → one group per calendar day (label e.g. *7 Apr 2025*)
- `Column — by month` → one group per month (label e.g. *April 2025*)
- `Column — by year` → one group per year (label e.g. *2025*)

Details:

- **DateTime buckets use Vladivostok calendar dates**; Date and detected
  ISO-text columns keep UTC-based buckets. Neither follows the viewer's timezone.
- With a date granularity active, **A→Z / Z→A sort chronologically** by bucket
  start (not by label string); count sorts are unchanged and the *(empty)*
  group stays last.
- The selection is persisted as `Column::day|month|year` via
  `grist.setOption('groupBy', …)` and restored on reload; plain column names
  (no suffix) keep working exactly as before.
- Declared DateTime values render as `YYYY-MM-DD HH:mm` in VLAT, including
  midnight. Other numeric values in date-like columns render as `YYYY-MM-DD` at midnight UTC
  or `YYYY-MM-DD HH:mm` otherwise, instead of raw epoch seconds.
- ISO-text values render as `YYYY-MM-DD` when the time part is 00:00:00,
  otherwise as `YYYY-MM-DD HH:mm` (UTC). This cell rendering is **per value**:
  any string matching the ISO pattern is formatted even if the column as a
  whole is not date-like. The parser is **tolerant of import artifacts**:
  invisible/format characters (zero-width spaces, LRM/RLM, bidi controls,
  soft hyphen, BOM…) are stripped and whitespace runs (including
  non-breaking spaces) are normalized before matching, so strings copied
  from exports still parse. ISO values exposed by Grist through object wrappers
  are normalized through the same strict parser.
- Duplicate actions fetch raw cell values and copy only writable columns;
  formula/helper fields are left for Grist to calculate. Delete actions use
  array operations for consistent single- and multi-row behavior. If an action
  fails, the widget shows the actual Grist API error and granted access level.
- Reference cells are fetched in Grist's typed, unexpanded format before
  duplication so Ref/RefList values remain valid IDs rather than decoded
  `RecordStub` objects. Diagnostics also records recent action payload types,
  outcomes, record IDs, table/access context, and complete API errors.
- Before creating the copy, the widget normalizes typed Ref/RefList and
  Date/DateTime cells to the stored values for Grist’s `AddRecord` action.
  The source record's `manualSort` position is copied so the duplicate remains
  beside it rather than moving to the bottom of the group.
  Group-color markers and their settings have been removed; each group header
  shows its row count beside the group name instead.

## Troubleshooting

- **Dates show as raw ISO text** (`2026-07-16T00:00:00.000Z`): the widget
  files are versioned (`?v=N` in the HTML) to defeat browser caching — reload
  the Grist document, or hard-refresh (Ctrl/Cmd+Shift+R). If a specific value
  still renders raw, it contains a character outside the tolerated set —
  open ⚙ → **Diagnostics** and check the column's `first:` value for
  `\uXXXX` escapes.
- **Widget shows all records / ignores the linked selection**: removing and
  re-adding a custom widget **resets its data selection**. Restore it via the
  widget's ⋮ menu → *Edit data selection*: source table **ungrouped**, and
  **Select By** = the linking summary widget.
- **Grouping or display settings disappeared after re-adding the widget**:
  those options are persisted per widget instance. Choose the grouping and
  display preferences again in the toolbar and ⚙ settings. Numeric sums are
  automatic for visible Numeric/Int columns; group-color settings no longer
  exist.
- **Duplicate / delete fails with an error toast**: the widget's access level
  must be **Full access** (set in the widget's data-selection panel).
- **Rows cannot be dragged**: the current grouping column must be a writable
  Text or single Choice field and must not contain date-like values. Open
  ⚙ → **Diagnostics** and check the `drag move:` line. Attempting to drag a
  selection-only grip also shows the exact disabled reason in a toast.

## Hosting

The widget is a set of small static files — no npm, no build step.

- **GitHub Pages**: enabled on this repo (source: `main` branch, root). Widget URL: `https://arkhivar.github.io/grist/sprints.html`
- **Any static HTTP server** works too — including the VPS that hosts a
  self-hosted Grist: point the web server at a checkout of this repo and use
  `https://<your-host>/sprints.html` as the custom-widget URL (that creates a
  fresh widget instance: re-set Full access and Select By linking).

## Files

The widget is split into small files (easier to review and maintain). All of
them must be deployed together — GitHub Pages serves them side by side from
the same repo, so no extra hosting steps are needed:

| File | Description |
|---|---|
| `sprints.html` | Page shell of the grouped-view ("sprints") widget — loads the shared CSS/scripts and its per-widget scripts |
| `index.html` | Widget gallery — one card per widget in the repo |
| `salaries.html` | Teacher salary counter combining Attendance classes and Transactions payments |
| `filters.html` | Compact student search, conditions, and recent-student navigation |
| `AGENTS.md` | Guidance for AI coding agents working in this repo |
| [_DESIGN.md](_DESIGN.md) | Design principles, shared interactions, and keyboard shortcuts |
| `shared/base.css` | Design system (styles) shared by every widget |
| `shared/core.js` | English UI strings, version, grouped-table state, and Grist helpers |
| `shared/dates.js` | Shared tolerant date parsing and VLAT formatting, independent of grouped-table DOM |
| `shared/navigation.js` | Document-scoped personal recent-student communication between Filters and Sprints |
| `widgets/sprints/app.js` | Settings panel, footer sums/add-row actions, diagnostics, Grist wiring, grouping, rendering, row actions |
| `widgets/sprints/actions.js` | Unified grip selection, cross-group dragging, action bar, and bulk actions |
| `widgets/filters/app.js` | Student matching, typed conditions, outgoing Grist selection, and personal history |
| `widgets/filters/filter.css` | Compact filter controls and non-blocking popovers using shared design tokens |
| `tests/sprints.test.js` | Test suite for the sprints widget (Node + jsdom, no test framework) |
| `tests/filters.test.js` | Progressive filtering, dates, persistence, request races, history, and input focus |
| `tests/navigation.test.js` | Scoped companion messages, raw student identity, and the Sprints bridge |
| `_ARCHITECTURE.md` | GitHub Pages/Grist responsibilities, persistence lifecycle, data access, and backend boundaries |
| `_ROADMAP.md` | Deferred drag semantics for dates, Choice Lists, references, and other types |

## Repo layout (widget family)

This repo hosts a family of Grist custom widgets, not just one. Conventions:

- **Entry pages** are English nouns at the repo root — `<name>.html` gives a
  clean GitHub Pages URL (`…/sprints.html`). `index.html` is a small gallery
  linking to every widget.
- **`shared/`** holds code every widget reuses: `core.js` (UI strings, state,
  date helpers, Grist helpers) and `base.css` (the design system).
- **`widgets/<name>/`** holds per-widget code (e.g. `widgets/sprints/app.js`
  and `widgets/sprints/actions.js`).
- **`tests/`** has one suite per widget (`tests/<name>.test.js`); `npm test`
  discovers them all, and CI runs them on every push and pull request.

## Development / Testing

The widgets need no build step, but the repo carries committed automated test
suites (Node + jsdom, no test framework) and a GitHub Actions workflow
(`.github/workflows/test.yml`) that runs every suite on each push and pull
request.

```sh
npm ci        # installs the locked dev dependencies
npm test      # discovers and runs every tests/*.test.js suite
```

The suite builds a JSDOM from `sprints.html`, mocks the `grist` plugin API
(`ready`, `onRecords`, `onOptions`, `setOption`, `selectedTable`), then drives
real scenarios and asserts on the rendered DOM: date rendering (ISO strings,
object-wrapped ISO values, epoch seconds, invisible-character pollution),
grip-based selection (plain / Ctrl-click / clear), row actions (duplicate
payload, two-step delete), automatic group sums, and the diagnostics panel.

One implementation detail worth knowing: the widget is made of classic scripts
that share the global lexical scope, and top-level `const`/`let` do **not**
leak between separate `window.eval()` calls. The test therefore concatenates
`shared/core.js`, `widgets/sprints/app.js`, and `widgets/sprints/actions.js` into a **single**
`window.eval()` so they share scope exactly like the three `<script>` tags do
in the browser.

## Credits

Original widget by [Maxime Lacoste](https://github.com/maximelacoste/grist-widget-grouped-view), shared on the [Grist community forum](https://community.getgrist.com/t/collapsible-grouped-view-based-on-column-values-custom-widget/13789).

## License

MIT
