import { Fragment, useEffect } from 'react';

import { useCompetencyCards } from '@src/data/apiHooks';

import CompetencyCard from './CompetencyCard';

export interface CompetencyProgressPanelProps {
  courseId: string;
}

/**
 * `courseId` is a prop the Learning app passes to every widget in the slot.
 * The learner's ID is not a slot prop: `useTargetUserId` reads it from
 * Learning's route.
 */
const CompetencyProgressPanel = ({ courseId }: CompetencyProgressPanelProps) => {
  const { sections, isReady } = useCompetencyCards(courseId);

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
          {section.cards.map(card => <CompetencyCard key={card.heading.tagId} card={card} />)}
        </Fragment>
      ))}
    </>
  );
};

export default CompetencyProgressPanel;
