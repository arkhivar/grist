# Changelog

Release notes for Sprints, Salaries and Filters. Older entries describe the
controls, filenames and schemas in use at the time. For current setup and
shortcuts, see the [README](README.md).

## v7.84 — 2026-11-29

- Sprints and Salaries let you edit a lesson's date or exact time directly
  in the cell. Typing, choosing a calendar day and picking a time all update
  the same draft. A refresh of the same selection preserves the text and caret.

## v7.83 — 2026-11-29

- Backspace clears a selected writable cell or a wholly writable range in
  Sprints and Salaries. One Undo restores the values. On a focused Salaries
  payment period button, Backspace clears the corresponding Transactions link.

## v7.79–7.82 — 2026-11-29

- Both lesson footers began accepting repeated clicks while Grist saves,
  showing pending lessons below the button with a separate Undo for each
  saved lesson.
- Salaries changed the default lesson date to the first of the displayed
  month. Sprints began dating new lessons on the first of the earliest dated
  lesson’s month, or the first of the current Vladivostok month for an undated
  sprint. Each click captured the student and sprint.
- Duplicating began showing a pending copy below each source. Bulk duplication
  gained a shared source read and one batch of writes.

## v7.70–7.78 — 2026-11-27 to 2026-11-29

- Salaries Calendar gained explicit month assignments for classes and payments.
  Weekly began accepting a row’s explicit month and week together, allowing a
  week under multiple months while preserving the lesson or transaction date.
- Classes and payments gained shared editable `forMonth` and `forWeek` columns.
  The picker supported writes and Undo/Redo on the row’s source table,
  including the first assignment to an empty Attendance period reference.
  Registry display codes and compact week ranges made periods easier to identify.
- Added a lesson footer for a single selected teacher in dated payroll and
  calendar groups, including groups containing only payments.

## v7.64–7.69 — 2026-10-19 to 2026-11-27

- Added the Salaries weekly payroll view with registry-backed weeks, editable
  default months for weeks, monthly items and a review group for unresolved
  assignments. Sections gained saved view and collapse preferences.
- Removed the Salaries date grouping selector. Both grouped widgets gained
  column-header sorting, toolbar record counts and a column strip that stays
  visible as the toolbar scrolls away.

## v7.55–7.63 — 2026-10-09 to 2026-10-18

- Salaries began resolving the Attendance table ID from metadata, handling
  renamed teacher fields and counting multi-teacher payments once. The ledger gained
  transaction notes, revised default column order and widths, and signed
  class-count totals.
- Both grouped widgets gained linked-cell copy, paste and fill with raw IDs
  for history, and right-aligned numeric values and totals.
- The widgets recognized Attendance’s renamed `start` field and migrated
  saved date settings. The document gained an editable `end` and updated
  its dependent history formulas. [Attendance migration record](https://github.com/arkhivar/grist/commit/fdfc64f102f36a9d8d7de739c053ed09fc898daa).

## v7.53–7.54 — 2026-10-06 to 2026-10-07

- Launched Filters with student-name search, typed conditions and five
  personal recent students from linked Sprints selections. Filters published
  matching summary or Attendance row IDs through Select By, detected incoming
  links on supported hosts and coalesced refreshes.

## v7.48–7.52 — 2026-10-01 to 2026-10-06

- Salaries joined selected teachers to Attendance and Transactions by raw ID,
  including teachers with payments only. Payments used the VLAT month of
  `Transactions.datetime`.
- Both grouped widgets defaulted to newest-first DateTime sorting. DateTime
  pickers kept drafts through refreshes and saved on click-away. Cell and
  clipboard text gained the Vladivostok weekday.

## v7.44–7.47 — 2026-09-29 to 2026-09-30

- Writable Text and Choice cells gained in-cell editing. Updating a grouping
  value moved the row and revealed its destination.
- Sprints began showing grouping columns by default and choosing `sprint`
  for new sections, with a single-value Choice column as its fallback.

## v7.21–7.43 — 2026-09-23 to 2026-09-27

- Launched Salaries with monthly class and payment rows, payment selection
  grips and editing of the underlying Attendance records linked by a summary.
- Both grouped widgets gained a sticky column strip, a shared bottom
  scrollbar, toolbar column controls, an expand/collapse-all button and
  linked-record pills. Sprints gained the shared reference pickers and
  enabled writable notes by default for new sections.

## v7.03–7.20 — 2026-09-21 to 2026-09-23

- Sprints gained a DateTime picker, Vladivostok clock display and grouping,
  in-cell numeric editing, and section-level row sorting.
- Added rectangular selection, clipboard and fill, session Undo/Redo,
  group footer row creation with student inheritance, row context menus
  and fixed corner notifications.

## v7.0–7.02 — 2026-09-05

- Renamed the repository from `arkhivar/grist-sprints` to `arkhivar/grist`.
  The grouped widget became `sprints.html`. A gallery, shared assets and
  per-widget directories established the layout for additional widgets.
- Removed the old `groups.html` and `widget_groupes.html` redirects. The test
  runner began discovering widget suites automatically.

## v6.0–6.72 — 2026-07-31 to 2026-08-15

- Group headers gained automatic numeric sums and groups shared a resizable,
  reorderable column layout. Row grips enabled selection and dragging records
  between writable Text or single-value Choice groups.
- Added automatic Choice grouping, reduced-motion support, jsdom regression
  tests and GitHub Actions CI.

## v1–5.9 — 2026-07-28 to 2026-07-30

- The original grouped-view fork added date buckets, aggregate chips and
  localization. It later adopted English UI, a version badge and Diagnostics.
- Added row duplication and deletion, bulk selection, writable Text and
  DateTime editors, and date parsing for ISO strings and wrapped Grist values.
  Duplicates preserved stored references and the source row’s sort position.

The original individual entries are available in the [archived changelog](https://github.com/arkhivar/grist/blob/69876d5e74459a325edfe5b8fc498cca41052b21/_CHANGELOG.md).
