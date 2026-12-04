import {
  ErrorBoundary, LayoutOperationTypes, SlotOperation, WidgetOperationTypes,
} from '@openedx/frontend-base';

import {
  progressPanelWidgetId,
  progressSummaryWidgetId,
  progressTabCertificateStatusSidePanelSlotId,
  progressTabCourseCompletionSlotId,
  progressTabCourseGradeSlotId,
} from '@src/constants';
import { isReplacementPlacement } from '@src/data/placement';

import CompetencyProgressPanel, { CompetencyProgressPanelProps } from './CompetencyProgressPanel';
import CompetencyProgressSummary, { CompetencyProgressSummaryProps } from './CompetencyProgressSummary';
import ReplacementSlotLayout from './ReplacementSlotLayout';

// frontend-base does not wrap widgets in an error boundary, so each widget
// gets its own.  The fallback must be an element, not null: ErrorBoundary
// renders a full error page when its fallback is null or omitted.
const ContainedCompetencyProgressPanel = (props: CompetencyProgressPanelProps) => (
  <ErrorBoundary fallbackComponent={<></>}>
    <CompetencyProgressPanel {...props} />
  </ErrorBoundary>
);

const ContainedCompetencyProgressSummary = (props: CompetencyProgressSummaryProps) => (
  <ErrorBoundary fallbackComponent={<></>}>
    <CompetencyProgressSummary {...props} />
  </ErrorBoundary>
);

// PREPEND puts each widget ahead of the slot's default content, which stays.
const slots: SlotOperation[] = [
  {
    slotId: progressTabCourseCompletionSlotId,
    id: progressPanelWidgetId,
    op: WidgetOperationTypes.PREPEND,
    component: ContainedCompetencyProgressPanel,
  },
  {
    slotId: progressTabCertificateStatusSidePanelSlotId,
    id: progressSummaryWidgetId,
    op: WidgetOperationTypes.PREPEND,
    component: ContainedCompetencyProgressSummary,
  },
  // In the default Replacement placement, the two main column slots leave out their stock card
  // unless the course has no competency criteria.  The operators' "above" setting keeps it.
  ...[progressTabCourseCompletionSlotId, progressTabCourseGradeSlotId].map((slotId): SlotOperation => ({
    slotId,
    op: LayoutOperationTypes.REPLACE,
    component: ReplacementSlotLayout,
    condition: { callback: isReplacementPlacement },
  })),
];

export default slots;
