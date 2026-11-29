# Roadmap

These proposals have no scheduled release. For the current widgets and their
setup, see the [README](README.md). Shipped changes are in the
[changelog](_CHANGELOG.md).

## Extending drag between Sprints groups

Sprints already moves lessons between writable Text and single-value Choice
groups. The following proposals concern other grouping types.

| Grouping type | Decision still open |
| --- | --- |
| Choice List | Should a drop replace the whole list, replace only the source tag, or add the destination tag alongside the existing tags? |
| Date or DateTime bucket | Which components should a move preserve, and what should happen if the result is invalid, such as moving February 29 into a non-leap year? |
| Exact Date or DateTime | Should a drop copy the destination group's exact stored value? |
| Reference | Should a drop assign the destination record's raw ID? |
| Numeric or Boolean | How would the owner opt in to changing a stored number or checkbox by dragging a row? |

## Longer-term school tools

| Proposal | Possible scope |
| --- | --- |
| Student profile | Combine attendance, sprint progress, homework and teacher notes in a linked Grist view with printable reports. |
| Teacher follow-up queue | Use Grist records and formulas to flag repeated absences or overdue feedback and track follow-up actions. |
| Curriculum and sprint planner | Sequence lessons, materials and assessments in Grist, with reusable templates and printable lesson packs. |
| Student portal and portfolio | Show assignments, feedback and approved work inside an authenticated Grist document. A separate portal would need its own authentication and scoped Grist access. |
| IELTS speaking lab | Link recordings, waveform annotations and rubrics to students. The proposal includes external media storage and transcription. |
| AI lesson and feedback drafts | Let teachers review and edit generated material in a widget. A server-side service would hold credentials and request drafts. |
| Notifications and integrations | Use automations, webhooks or a worker for scheduled messages and exchanges with calendars and school systems. |
