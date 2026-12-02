import { ErrorBoundary, SlotOperation, WidgetOperationTypes } from '@openedx/frontend-base';

import {
  progressPanelWidgetId,
  progressSummaryWidgetId,
  progressTabCertificateStatusSidePanelSlotId,
  progressTabCourseCompletionSlotId,
} from '@src/constants';

import CompetencyProgressPanel, { CompetencyProgressPanelProps } from './CompetencyProgressPanel';
import CompetencyProgressSummary, { CompetencyProgressSummaryProps } from './CompetencyProgressSummary';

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
];

export default slots;
