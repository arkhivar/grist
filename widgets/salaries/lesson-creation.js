// Teacher and period assignments are captured before Grist acknowledges the write.
const lessonSource = {
  get selection() { return salaryClassSelectionKey; },
  get view() { return salaryPeriodView; },
  receive: salaryReceiveClassSelection,
  capture(group, { fields }) {
    const preview = {};
    for (const [col, raw] of Object.entries(fields)) preview[col] = salaryDisplayClassCell(col, raw, preview);
    return { fields, preview };
  },
  beforeRender(entries) {
    // Monthly items can create a dated lesson in a previously collapsed week.
    if (!salaryPayrollActive()) return;
    for (const entry of entries) {
      if (!entry.duplicateOf && entry.view === salaryPeriodView && entry.groupKey.startsWith('payroll-monthly:'))
        salaryRevealClassPeriod(entry.id);
    }
  },
  reconcile: salaryLoadCreatedLessons,
  resume: salaryResumeFooterSelection,
  refreshAfterMissingIds() { salaryDeferredClassRefresh = true; },
};
