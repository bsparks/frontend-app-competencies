import type { CardNode, CompetencyStatuses, SunburstNode, SunburstTree, TaxonomySection } from './types';

/** The criterion ids of a tag's own subsections: group by group, rule box by rule box, named ones then hidden ones. */
const ownCriterionIds = (card: CardNode): number[] => (
  (card.groups?.groups ?? []).flatMap(group => group.ruleBoxes.flatMap(box => [
    ...box.subsections.map(subsection => subsection.criterionId),
    ...box.hiddenCriterionIds,
  ]))
);

/**
 * Lays one taxonomy's cards out as sunburst nodes.
 *
 * Card headings share the full circle equally, in card order. A tag's children are its own
 * subsections, then its child rows, and each gets an equal share of the tag's angle. A tag with
 * no subsections and no child rows has an own span equal to its whole span. A status missing
 * from `statuses` is `Available`. A hidden subsection takes the status found in
 * `statuses.criteria`, and is `Available` only because the statuses builder never writes an
 * entry for one. Nodes come in reading order: a tag, its subsections, then each child row's
 * subtree. `tagRingCount` is the deepest tag ring plus one.
 */
export const buildSunburstTree = (section: TaxonomySection, statuses: CompetencyStatuses): SunburstTree => {
  const nodes: SunburstNode[] = [];
  let tagRingCount = 0;

  const addTag = (card: CardNode, startAngle: number, endAngle: number, ring: number) => {
    const criterionIds = ownCriterionIds(card);
    const childCount = criterionIds.length + card.children.length;
    const share = (endAngle - startAngle) / childCount;
    tagRingCount = Math.max(tagRingCount, ring + 1);
    nodes.push({
      id: `tag-${card.tagId}`,
      kind: 'tag',
      status: statuses.tags.get(card.tagId)?.status ?? 'Available',
      ring,
      startAngle,
      endAngle,
      ownStartAngle: startAngle,
      ownEndAngle: childCount === 0 ? endAngle : startAngle + criterionIds.length * share,
    });
    criterionIds.forEach((criterionId, i) => {
      const start = startAngle + i * share;
      nodes.push({
        id: `criterion-${criterionId}`,
        kind: 'subsection',
        status: statuses.criteria.get(criterionId)?.status ?? 'Available',
        ring: -1,
        startAngle: start,
        endAngle: start + share,
        ownStartAngle: start,
        ownEndAngle: start + share,
      });
    });
    card.children.forEach((child, i) => {
      const start = startAngle + (criterionIds.length + i) * share;
      addTag(child, start, start + share, ring + 1);
    });
  };

  section.cards.forEach(({ heading }, i) => {
    const share = (2 * Math.PI) / section.cards.length;
    addTag(heading, i * share, (i + 1) * share, 0);
  });
  return { nodes, tagRingCount };
};
