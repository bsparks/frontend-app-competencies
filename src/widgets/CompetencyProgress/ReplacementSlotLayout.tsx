import { DefaultSlotLayout, ErrorBoundary, useSlotContext, useWidgets } from '@openedx/frontend-base';

import { useCompetencyCriteriaState } from '@src/data/apiHooks';

const defaultContentWidgetId = 'defaultContent';

const ReplacementWidgets = ({ courseId }: { courseId: string }) => {
  const widgets = useWidgets();
  const criteriaState = useCompetencyCriteriaState(courseId);

  return criteriaState === 'absent' ? widgets : widgets.withoutId(defaultContentWidgetId);
};

/**
 * Layout for a Learning Progress tab slot whose stock card the competency panel replaces.
 *
 * Renders every widget of the slot except the slot's own children, which are Learning's stock
 * card. The card shows only once the course is known to have no competency criteria or the
 * criteria request has failed, so it stays hidden while the criteria load. Other apps' widgets
 * render in every state.
 *
 * Reads `courseId` from the slot's props. If the layout throws, it falls back to frontend-base's
 * `DefaultSlotLayout`, which renders every widget of the slot, including the stock card. The
 * error boundary is keyed by course, so a crash stays in the course it happened in.
 */
const ReplacementSlotLayout = () => {
  const courseId = useSlotContext().courseId as string;

  return (
    <ErrorBoundary key={courseId} fallbackComponent={<DefaultSlotLayout />}>
      <ReplacementWidgets courseId={courseId} />
    </ErrorBoundary>
  );
};

export default ReplacementSlotLayout;
