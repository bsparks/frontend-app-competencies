import { Fragment, useEffect } from 'react';

import { useCompetencyCards, useCompetencyStatuses } from '@src/data/apiHooks';

import CompetencyCard from './CompetencyCard';

export interface CompetencyProgressPanelProps {
  courseId: string;
  targetUserId?: string;
}

/**
 * Learning passes `courseId` to every widget in the slot, and `targetUserId` only from
 * frontend-app-learning PR 2291 on. With a `targetUserId`, the subsection ovals, the card heading
 * ovals, and the tag row pills show that learner's statuses; without one, the requesting user's.
 * The cards do not wait for the statuses, and a failed request leaves them without ovals,
 * tag pills' statuses, or the other-course line.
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
          {section.cards.map(card => (
            <CompetencyCard
              key={card.heading.tagId}
              card={card}
              statuses={statuses?.criteria}
              tagStatuses={statuses?.tags}
            />
          ))}
        </Fragment>
      ))}
    </>
  );
};

export default CompetencyProgressPanel;
