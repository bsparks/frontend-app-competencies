import { Card } from '@openedx/paragon';

import useTargetUserId from '@src/data/useTargetUserId';

export interface CompetencyProgressSummaryProps {
  courseId: string;
}

/**
 * Placeholder for the competency summary at the top of the Progress tab's
 * right column.
 *
 * `courseId` is a prop the Learning app passes to every widget in the slot.
 * The learner's ID is not a slot prop: `useTargetUserId` reads it from
 * Learning's route.
 */
const CompetencyProgressSummary = ({ courseId }: CompetencyProgressSummaryProps) => {
  const targetUserId = useTargetUserId();

  return (
    <Card className="mb-4">
      <Card.Section>
        <p>A competency summary will appear here.</p>
        <p className="mb-0 text-break">{`Course: ${courseId}`}</p>
        {targetUserId !== undefined && <p className="mb-0 text-break">{`Learner: ${targetUserId}`}</p>}
      </Card.Section>
    </Card>
  );
};

export default CompetencyProgressSummary;
