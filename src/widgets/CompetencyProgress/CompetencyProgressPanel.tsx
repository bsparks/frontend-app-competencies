import { Fragment, useEffect } from 'react';

import { useCompetencyCards, useCompetencyStatuses } from '@src/data/apiHooks';

import CompetencyCard from './CompetencyCard';

export interface CompetencyProgressPanelProps {
  courseId: string;
  targetUserId?: string;
}

/**
 * `courseId` is a prop the Learning app passes to every widget in the slot. Learning passes
 * `targetUserId` only from frontend-app-learning PR 2291 on; without it the panel shows the
 * requesting user's statuses. With a `targetUserId`, the ovals show that learner's statuses instead.
 * The cards do not wait for the statuses, and a failed request leaves them without ovals.
 */
const CompetencyProgressPanel = ({ courseId, targetUserId }: CompetencyProgressPanelProps) => {
  const { sections, isReady } = useCompetencyCards(courseId);
  const { statuses } = useCompetencyStatuses(courseId, targetUserId);

  useEffect(() => {
    window.dispatchEvent(new Event('resize'));
  }, [sections]);

  if (!isReady) {
    return null;
  }

  return (
    <>
      {sections.map(section => (
        <Fragment key={section.taxonomyId}>
          <h2>{section.name}</h2>
          {section.cards.map(card => <CompetencyCard key={card.heading.tagId} card={card} statuses={statuses?.criteria} />)}
        </Fragment>
      ))}
    </>
  );
};

export default CompetencyProgressPanel;
