import { Fragment, useEffect } from 'react';

import { useCompetencyCards } from '@src/data/apiHooks';

import CompetencyCard from './CompetencyCard';

export interface CompetencyProgressPanelProps {
  courseId: string;
}

/**
 * The competency criteria panel in the main column of the Progress tab: for each taxonomy
 * of the course, a level 2 heading with its name followed by that taxonomy's cards.
 *
 * Renders nothing until the criteria and the course outline have loaded, for a course
 * without criteria, when either request fails, and when the response yields no card.
 *
 * Whenever its content changes, it dispatches a window `resize` event. The host's always-open
 * overlays below it, such as the Grades card's score labels, are positioned by Popper, which
 * moves them only on a resize or a scroll.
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
