import { DefaultSlotLayout, ErrorBoundary, useSlotContext, useWidgets } from '@openedx/frontend-base';

import { useCompetencyCriteriaState } from '@src/data/apiHooks';

const defaultContentWidgetId = 'defaultContent';

const ReplacementWidgets = () => {
  const courseId = useSlotContext().courseId as string;
  const widgets = useWidgets();
  const criteriaState = useCompetencyCriteriaState(courseId);

  return criteriaState === 'absent' ? widgets : widgets.withoutId(defaultContentWidgetId);
};

/**
 * Layout for a Learning Progress tab slot whose stock card the competency panel replaces.
 *
 * Renders every widget of the slot except the slot's own children, Learning's stock card,
 * until the course is known to have no competency criteria. The card stays hidden while the
 * criteria load, and it shows when the criteria request fails, so a learner is never left
 * without progress. Other apps' widgets render in every state.
 *
 * Reads `courseId` from the slot's props. If the layout throws, it falls back to the slot's
 * default layout, which shows the stock card.
 */
const ReplacementSlotLayout = () => (
  <ErrorBoundary fallbackComponent={<DefaultSlotLayout />}>
    <ReplacementWidgets />
  </ErrorBoundary>
);

export default ReplacementSlotLayout;
