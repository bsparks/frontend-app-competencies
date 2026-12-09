import { Card } from '@openedx/paragon';

export interface CompetencyProgressSummaryProps {
  courseId: string;
  targetUserId?: string;
}

/**
 * Placeholder for the competency summary at the top of the Progress tab's
 * right column.
 *
 * The Learning app passes `courseId` and `targetUserId` to the slot as props.
 * `targetUserId` is absent when a learner views their own progress.
 */
const CompetencyProgressSummary = ({ courseId, targetUserId }: CompetencyProgressSummaryProps) => (
  <Card className="mb-4">
    <Card.Section>
      <p>A competency summary will appear here.</p>
      <p className="mb-0 text-break">{`Course: ${courseId}`}</p>
      {targetUserId !== undefined && <p className="mb-0 text-break">{`Learner: ${targetUserId}`}</p>}
    </Card.Section>
  </Card>
);

export default CompetencyProgressSummary;
