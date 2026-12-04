export const appId = 'org.openedx.frontend.app.competencies';

// Slots the Learning app offers on its Progress tab.  The IDs are kept here so
// this package does not need Learning as a dependency.
export const progressTabCourseCompletionSlotId = 'org.openedx.frontend.slot.learning.progressTabCourseCompletion.v1';
export const progressTabCertificateStatusSidePanelSlotId = 'org.openedx.frontend.slot.learning.progressTabCertificateStatusSidePanel.v1';

export const progressPanelWidgetId = 'org.openedx.frontend.widget.competencies.progressPanel.v1';
export const progressSummaryWidgetId = 'org.openedx.frontend.widget.competencies.progressSummary.v1';

export const progressTabCourseGradeSlotId = 'org.openedx.frontend.slot.learning.progressTabCourseGrade.v1';

// Operator setting that decides whether the competency panel replaces Learning's
// stock progress cards or sits above them.
export const progressPanelPlacementConfigKey = 'PROGRESS_PANEL_PLACEMENT';
export const placementReplacement = 'replacement';
export const placementAbove = 'above';
