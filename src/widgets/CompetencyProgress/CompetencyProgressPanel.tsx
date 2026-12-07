import { Card } from '@openedx/paragon';

export interface CompetencyProgressPanelProps {
  courseId: string;
  targetUserId?: string;
}

/**
 * Placeholder for the competency progress panel in the main column of the
 * Progress tab.
 *
 * The Learning app passes `courseId` and `targetUserId` to the slot as props.
 * `targetUserId` is absent when a learner views their own progress.
 */
const CompetencyProgressPanel = ({ courseId, targetUserId }: CompetencyProgressPanelProps) => (
  <Card className="mb-4">
    <Card.Section>
      <p>Competency progress will appear here.</p>
      <p className="mb-0 text-break">{`Course: ${courseId}`}</p>
      {targetUserId !== undefined && <p className="mb-0 text-break">{`Learner: ${targetUserId}`}</p>}
    </Card.Section>
  </Card>
);

export default CompetencyProgressPanel;
