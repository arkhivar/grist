# Widget design system

Sprints and Salaries use the same compact spreadsheet interactions in small
linked panes. Keep data visible, make actions easy to repeat, and return focus
to the cell the user was working on. Filters shares the typography, controls
and feedback style for its search, conditions and recent-student chips.

## Layout and vocabulary

- **Toolbar** is the top row for view controls, status counts, and actions.
  Keep the counts beside **Sort groups** when space allows. Let the toolbar
  wrap in narrow panes and scroll away with the rows. Scrolling back to the
  top reveals it again.
- **Column strip** is the shared sticky header. Column names align left and
  the sort buttons sit right. Click a new column for ascending order and the
  same button to toggle direction. ↑ and ↓ show the active direction. ↕ marks
  other columns. Row sort works within each group, keeps blanks last and
  preserves ties. **Sort groups** controls the order of groups separately.
- **Group header** shows the expand/collapse caret, label, record count, and
  applicable totals. Align totals under their columns so they can be compared
  across groups without expanding them. The caret in the strip expands or
  collapses all groups. Use the group footer’s **+** to add a record in context.
- **Row grips** select whole records. Shift selects a span and Ctrl/Cmd adds
  or removes a row. Clicking the sole selected grip clears it. The bottom
  action bar acts on selected lessons. Payment grips select ledger rows
  independently of lesson drag, duplicate and delete.
- **Horizontal scrollbar** stays at the bottom of the widget. The strip,
  group tables, and totals share one horizontal position. A sideways trackpad
  gesture or Shift+wheel moves them together.

The **Columns** popover manages visibility and order, including hidden fields.
Its search matches the displayed name or field ID.
Drag a header label to reorder it and drag its edge to resize it. The sort
button is its own target. Keep grouping fields visible by default and honor
saved visibility. Keep at least one data column visible. Reset column layout
restores the default order, widths and visibility.

## Visual language

The shared palette uses light neutral surfaces, subtle borders, small radii,
and restrained shadows. IBM Plex Sans serves controls and prose. IBM Plex Mono
helps headers, dates, and figures scan in dense grids. Blue marks selection,
focus, and active controls. Pair state colors with an icon, text, or an
accessible label. See [shared/base.css](shared/base.css) for the tokens.

Right-align numeric cells, inline number editors, and column totals. Show
plain numbers without thousands separators and keep source precision for
editing and copying. Give dates and linked labels their own formatting.
References use light pills, one per linked record. Clip long values inside the
cell and keep the full text available in its editor or tooltip.

Keep routine feedback in the fixed bottom-right toast so a saved change or an
error leaves the grid and focus in place. Show the real Grist error and retain
the draft where the user can correct or retry it. Use motion to show where a
record moved or appeared and respect reduced-motion preferences.

## Editing and selection

A first click selects a lesson cell. Once selected, one ordinary click in
editable Text, Choice, or numeric content opens the in-cell editor and puts
the caret where the user clicked. Typing on a selected cell replaces its
value. Enter or clicking away saves. Preserve the draft, caret, and scroll
position when refreshing the same selection. Native text selection and
clipboard behavior belong inside the editor. The grid owns rectangular
selection by drag or Shift-click, clipboard blocks, and vertical fill from
the blue handle. Saving a change that moves the selected lesson reveals its
destination group.

Use anchored, non-blocking pickers for DateTime and linked records. In a
selected DateTime cell, clicking the date or time places the caret at that
character. The in-cell editor, Monday-first calendar and scrollable time list
share a draft. Derive the weekday from the date. **Enter**, **OK** or clicking
elsewhere saves a valid draft. Keep invalid input available for correction.
**Cancel** or **Escape** discards the draft. Display and edit DateTime in
Vladivostok time (VLAT), including the local weekday on the grid and clipboard.
Grist stores UTC values. Date-only fields use their UTC calendar date.
A single Reference choice saves on selection.
Reference Lists collect the selected pills and commit with **Save**. Keep a
picker anchored to its cell through refresh, scroll and resize. Close it if
the target disappears. Formula results are read-only.

In Salaries, the two period columns have the same position for lessons and
payments. Only their writable links offer editors on payment rows. Show the
registry code when available. In the picker, pair it with the month name or
week range so either part works as a search term. A week heading offers a
month picker when any of its rows inherit the week's default month.

Each click on an enabled footer **+** adds one lesson in the clicked group.
Show pending additions below the button so it stays under the pointer. Show
pending duplicates directly below the original. Keep pending rows read-only
and outside cell selection.

The row context menu acts on whole lessons covered by the cell range or grip
selection. Its Delete command takes one click. Inline and bottom-bar Delete
ask for a second click. Use Grist’s document history for duplication and
deletion. Widget Undo and Redo cover cell edits, period assignments, paste,
clear, fill and footer additions. A range operation is one history step and
each saved footer addition has its own step.

## Keyboard shortcuts

| Where | Keys | Action |
|---|---|---|
| Grid selection | Arrow keys | Move to the next visible cell |
| Grid selection | Shift + Arrow keys | Extend the rectangular selection |
| Selected cell with an editor | Enter or F2 | Open the editor with the current value |
| Selected Salaries checkbox | Space, Enter or F2 | Toggle a writable Boolean |
| Selected Text, Choice or number cell with an editor | Type | Start editing with a replacement value |
| Text, Choice or number editor | Enter or Ctrl/Cmd + Enter | Save the draft |
| Text, Choice or number editor | Tab / Shift + Tab | Save and move right / left |
| DateTime input | Enter | Save the date and time together |
| DateTime input | Tab | Move from the date to the time, then to the calendar |
| Text or Choice editor | Shift + Enter | Insert a line break |
| In-cell editor or picker | Escape | Discard the draft and close the editor |
| DateTime calendar | Arrow keys / Page Up or Down | Move by day or week / change month |
| Selected cell or range | Ctrl/Cmd + C or V | Copy or paste compatible data |
| Selected writable cell or range | Backspace | Clear contents in one Undo step |
| Focused payment period button | Backspace | Clear the link on that payment |
| Grid history | Ctrl/Cmd + Z | Undo the last widget operation |
| Grid history | Ctrl/Cmd + Y or Ctrl/Cmd + Shift + Z | Redo |
| Focused column header | Alt + Left / Right | Reorder the column |
| Focused resize edge | Left / Right, with Shift for a larger step | Resize the column |
| Focused resize edge | Home or Delete | Restore automatic width |
| Focused grip in **Columns** | Alt + Up / Down | Reorder the field, including hidden fields |
| Selected cell or row grip | Shift + F10 or the Context Menu key | Open the row actions menu |
| Filters name search | Escape | Clear the query or active recent-student choice |

For setup and field-specific editing steps, see [README.md](README.md).
For data access and saved option ownership, see [_ARCHITECTURE.md](_ARCHITECTURE.md).
