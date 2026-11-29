# Grist custom widgets

| Widget | Use it to | Custom widget URL |
| --- | --- | --- |
| **Sprints** | Group and edit lessons for a selected student. | [sprints.html](https://arkhivar.github.io/grist/sprints.html) |
| **Salaries** | Reconcile classes, wages and payments for a selected teacher by month or payroll week. | [salaries.html](https://arkhivar.github.io/grist/salaries.html) |
| **Filters** | Narrow a linked student or attendance table by name, conditions or a recent student. | [filters.html](https://arkhivar.github.io/grist/filters.html) |

## Setup

In Grist, add a **Custom** widget, choose its source table, paste the URL from the table above and grant **Full access**. Sprints and Salaries use it for record edits. Filters uses it to read metadata and underlying student IDs, and changes only the linked selection and its own section options.

Grouping, sorting and layout preferences belong to each widget section. If you replace a widget or change its URL, set its access, **Select By** link and preferences again.

### Sprints setup

Choose the ungrouped Attendance table as the data source. To show one student’s lessons, set **⋮ → Edit data selection → Select By** to the native student summary. To browse all records, leave the link empty.

With no saved grouping, Sprints picks the `sprint` column, including a Text field, then falls back to the first single-value Choice column if needed. Use **Group by** to choose another field. Date-like fields offer day, month and year groups. DateTime groups follow Vladivostok time (VLAT), while Date and detected ISO-text groups follow UTC.

Click a group heading to fold or unfold it. The caret at the top of the grip column controls all groups. Headers show record counts and sums for visible Numeric and Int columns, including numeric formulas. **Sort groups** orders groups by value or count. The sort button beside a column name orders the rows within each group. With a start field and no saved sort, both grouped widgets show newest first.

Use **+** in a group footer to add a lesson. In a sprint, the new lesson inherits the sprint and the student shared by the linked lessons. A writable start defaults to the first day of the month containing the sprint’s earliest dated lesson, or the current Vladivostok month for an undated sprint. Repeated clicks add one row each. Pending lessons appear beneath the button while Grist saves.

### Salaries setup

Choose the table referenced by the Attendance teacher field (typically `PERFORMANCE`) and set **Select By** to your teacher list. Salaries also accepts Attendance rows directly or summary rows whose `group` field links to the original class rows.

| Data source | Fields used |
| --- | --- |
| Attendance (table ID `All_att`, also recognized as `ALL_ATT`) | The teacher field, `start` (legacy `datetime`), `wage` and `count`. Edits apply to the original class rows. |
| `Transactions` | The teacher field, `datetime` and `amount`. Optional `notes` appear on payment rows. |
| Teacher link | Each table independently uses the first available ID in the order `performance`, `per`, `t`. Match teachers by their record IDs. Transactions supports Reference Lists, single References and legacy numeric IDs. |

The teacher column is labeled **per**. A payment appears when any of its teachers matches the selection, including for teachers with no classes. Each transaction counts once and retains its sign, cash date and full teacher list. Month headers sum class **wage** and **count**, and payment amounts under **paid**. Use **Refresh payments** after changing Transactions or a period registry in Grist.

### Weekly payroll and monthly bonuses

In **View → Calendar months**, a class uses its VLAT start month and a payment uses its VLAT cash month. A valid `forMonth` on either row overrides that month. For example, a payment made in November and assigned to October contributes to October’s **paid** total and keeps its November date. An invalid month link falls back to the date and raises a toolbar warning.

For **Weekly**, configure `MonthRegistry` with Date fields `monthStart` and `monthEnd` (first of month to first of next month). Configure `WeekRegistry` with Date fields `weekStart` and `weekEnd` (Monday to next Monday) and a writable `forMonth` Reference to `MonthRegistry`. End dates are exclusive. Transactions needs `forMonth` and `forWeek` links to the corresponding registries. Add the same links to Attendance to assign individual lessons.

| In Weekly view | Placement |
| --- | --- |
| Class | Uses its assigned week or the registry week matching its scheduled start. An explicit month overrides the week’s default month. |
| Payment with both links | Uses its assigned week under its own assigned month. The same week may appear under two months. |
| Row with a week and no explicit month | Uses the week’s default month. A blank default places it under **Unassigned month**. |
| Row with an assigned month and no assigned or matching week | Appears under **Monthly items**, suitable for a monthly salary or bonus. |
| Invalid assignment or no usable period | Appears under **Needs review**. |

Edit a row’s **forMonth** or **forWeek** cell to move that class or payment. The picker accepts part of a registry code (`displayNum`), month name, ISO week or displayed date range. Select a period or choose **Clear**. Use the month button beneath a week heading to change the **shared week default** for all teachers whose rows rely on it. Both kinds of change support widget Undo.

With one teacher selected, **+** in a dated month creates an Attendance lesson, even in a month containing only payments. Its start is the first of that month (midnight VLAT for DateTime). In Weekly, writable class period links preserve the clicked week and month when needed. A lesson added under **Monthly items** may appear in the week containing its new start date.

### Calendar start and end fields

Both grouped widgets support `start` and the older `datetime` field. To give lessons a one-hour default, configure an editable `end` DateTime field in Grist. Its trigger formula should fill an empty end one hour after the start and preserve any existing end. Grist applies that default to lessons created from either the widget or the native table.

### Student filter setup

1. Give Filters the same source as your native student table, usually an Attendance summary grouped by student. Leave Filters’ own **Select By** empty.
2. Set the native student table’s **Select By** to Filters. Keep Sprints linked to that native table. The chain is **Filters → native student summary → Sprints**. Native Grist filters further narrow the results.
3. For ungrouped attendance, give Filters and the native table the same ungrouped Attendance source instead. The counter always counts matching source rows.

Type part of a name, or several fragments in any order. Search ignores case and accents. Under **Filter**, add conditions for text, links, numbers, Booleans or dates, and choose whether **all** or **any** must match. Clear search to return to the rows matching the saved conditions. Choose **Settings → Name column** if the automatic choice is unsuitable.

To use the five recent students, serve Filters and Sprints from the same origin in the same document. Use the same navigation group on both (default `students`). Sprints reports visits when its linked classes identify one student. A recent chip selects that student by ID and pauses conditions, even if another student has the same name. Typing, clearing search or editing a condition resumes normal filtering. Conditions and field choices are section settings. Recent history is personal to this browser and can be cleared in Filter settings.

## Editing fields

Sprints and Salaries share the same cell controls. Click a lesson cell to select it. For editable Text, Choice, number or DateTime fields, click again at the character you want to edit. The caret follows the pointer, with no double-click timing requirement.

| Action | Control |
| --- | --- |
| Replace a selected text or number value | Start typing. |
| Edit the existing value | Press **Enter** or **F2**. |
| Save a text or number edit | Press **Enter**, click elsewhere, or use **Tab / Shift+Tab** to save and move. **Shift+Enter** inserts a newline in text. |
| Discard a draft | Press **Escape**. |
| Clear a writable selection | Press **Backspace**. A rectangle clears in one Undo step. Backspace on a focused payment period clears that one link. |

- **Text and numbers.** In Sprints, choose writable Text fields under **Display settings → Editable fields**. Writable `notes` and legacy `C` start enabled. A visible writable Text or Choice grouping field is editable automatically. Saving a new group value moves the row, and clearing it sends the row to **(empty)**. Salaries enables writable class Text and Choice fields automatically and can toggle a class checkbox on its second click. Int fields require whole numbers.
- **Dates.** In a writable DateTime cell such as `start` or `end`, click once to select the cell, then click the date or time where you want the caret. To change `2026-10-10 15:00 (Sat)` to `15:07` that day, edit the minutes or press **Ctrl/Cmd+A** in the time field and type `15:07`. The weekday updates when you edit the date. Clicking a calendar day selects the time field so you can type an exact time immediately. You can also choose a time from the scrollable list.

  Press **Enter**, click **OK**, or click elsewhere to save the whole edit in one Undo step. An invalid time such as `25:70` stays open for correction. **Escape** or **Cancel** discards the draft. If the edit moves the selected lesson to another date group, that group opens. DateTime values display and copy in Vladivostok time and save in UTC. Date-only values use their UTC calendar date.

- **References.** Search for a linked record by its display name. A single Reference saves on selection. For a Reference List, select the records and click **Save**. Calculated fields are read-only. Fresh Attendance period references with an empty formula can take their first explicit assignment. Payment rows have editors only for their writable period links.

### Cell selection, copy/paste, and fill

Use the arrows to move, and **Shift+click**, **Shift+arrows** or dragging to extend a rectangle. Copy and paste with **Ctrl/Cmd+C / V**. Start a paste at its top-left destination, or select a rectangle that is a whole multiple of the copied block. Add any required rows first. Each destination must be writable. Drag a cell’s lower-right handle vertically to fill visible lessons.

Text, Choice, Bool, Int, Numeric, Date, DateTime, Reference and Reference List fields support typed paste. Link pastes accept matching names or `#ID` from the same target table. For ambiguous names, use `#ID`. Quote a comma-containing name in a pasted list, or supply a JSON array of names. Payment rows stay outside lesson ranges.

Use the toolbar arrows or **Ctrl/Cmd+Z** and **Ctrl/Cmd+Shift+Z** (also **Ctrl/Cmd+Y** for redo). The widget remembers the latest 50 operations in the session, including edits, range clears, pastes, fills, period assignments and individual lessons added with **+**. Grist’s document history covers duplicates, deletions and grip moves.

### Row actions (duplicate / delete)

Click a six-dot grip to select a row. **Ctrl/Cmd+click** toggles individual rows, **Shift+click** selects a range, and clicking the sole selected grip clears it. Use the bottom bar for bulk actions. A duplicated lesson copies its writable values and shows a pending copy below the source.

**Delete** on a row or in the bottom bar takes two clicks. Right-clicking a cell range or selected grip opens a whole-row menu where **Delete rows** executes in one click. Payment grips support selection only. In Sprints, drag a lesson grip or a selected set to an existing group when the grouping field is writable Text or single Choice and contains non-date values. Dropping on **(empty)** clears the grouping field.

### Column layout

Open **Columns** to search field names or IDs, show or hide fields, and drag visible or hidden fields into order. In the sticky header strip, drag a label to reorder or an edge to resize. Double-click an edge to reset that width. **Display settings → Reset column layout** restores the default order, widths and visibility. A single scrollbar at the bottom moves the entire grid horizontally. **Limit group height** in settings gives tall groups their own vertical scroll area.

The default Salaries order starts with **start, per, student, notes, wage, paid, count, forMonth, forWeek, sprint, attach_payment**. Other fields follow. **per** starts at 48 px, and **wage**, **paid** and **count** start at 64 px each.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| All lessons appear after replacing the widget | Restore the appropriate source table and **Select By** under **⋮ → Edit data selection**. |
| Filters shows **Check linking** | Clear the incoming **Select By** on Filters. The native table selects by Filters. |
| A field or action is unavailable | Check the field’s type, formula and access in Grist. Hover a disabled control for its reason. For failed writes, read the actual error in the widget and inspect **Display settings → Diagnostics** in a grouped widget. |
| A salary total is unavailable | Check the reported Transactions or registry error. After correcting the data or permissions, click **Refresh payments**. Reload the widget after changing the source schema. |

## Hosting

GitHub Pages serves the three entry pages from the repository root. To self-host, serve the root HTML pages together with `shared/` and `widgets/` from a static HTTP server. Use the hosted entry page’s URL in Grist. The widgets run without a build step. [Widget gallery](https://arkhivar.github.io/grist/)

## Development / Testing

Install the locked development dependencies and run the tests with Node.js 20 or newer.

```sh
npm ci
npm test
```

The runner discovers every `tests/*.test.js` suite. GitHub Actions runs the suites on pushes and pull requests. See the [architecture](_ARCHITECTURE.md), [interaction design and keyboard shortcuts](_DESIGN.md), [contributor guidance](AGENTS.md), [changelog](_CHANGELOG.md) and [roadmap](_ROADMAP.md).

## Credits

The original grouped view was created by Maxime Lacoste. [Original widget](https://github.com/maximelacoste/grist-widget-grouped-view) · [Grist community discussion](https://community.getgrist.com/t/collapsible-grouped-view-based-on-column-values-custom-widget/13789)

## License

[MIT](LICENSE)
