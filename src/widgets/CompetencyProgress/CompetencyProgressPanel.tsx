import { Card } from '@openedx/paragon';

import useTargetUserId from '@src/data/useTargetUserId';

export interface CompetencyProgressPanelProps {
  courseId: string;
}

/**
 * Placeholder for the competency progress panel in the main column of the
 * Progress tab.
 *
 * `courseId` is a prop the Learning app passes to every widget in the slot.
 * The learner's ID is not a slot prop: `useTargetUserId` reads it from
 * Learning's route.
 */
const CompetencyProgressPanel = ({ courseId }: CompetencyProgressPanelProps) => {
  const targetUserId = useTargetUserId();

  return (
    <Card className="mb-4">
      <Card.Section>
        <p>Competency progress will appear here.</p>
        <p className="mb-0 text-break">{`Course: ${courseId}`}</p>
        {targetUserId !== undefined && <p className="mb-0 text-break">{`Learner: ${targetUserId}`}</p>}
      </Card.Section>
    </Card>
  );
};

export default CompetencyProgressPanel;
