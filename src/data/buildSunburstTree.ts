import type { CardNode, CompetencyStatuses, SunburstNode, SunburstTree, TaxonomySection } from './types';

/** A tag's own subsections: group by group, rule box by rule box, named ones then hidden ones. */
const ownCriteria = (card: CardNode): { criterionId: number; title: string | null }[] => (
  (card.groups?.groups ?? []).flatMap(group => group.ruleBoxes.flatMap(box => [
    ...box.subsections.map(subsection => ({ criterionId: subsection.criterionId, title: subsection.title })),
    ...box.hiddenCriterionIds.map(criterionId => ({ criterionId, title: null })),
  ]))
);

/**
 * Lays one taxonomy's cards out as sunburst nodes, in reading order: a tag, its subsections, then
 * each child row's subtree.
 *
 * Card headings share the full circle equally, in card order. A tag's children are its own
 * subsections, then its child rows, and each gets an equal share of the tag's angle. A status
 * missing from `statuses` is `Available`, and a hidden subsection is `Available` whatever
 * `statuses` holds. `tagRingCount` is the deepest tag ring plus one.
 */
export const buildSunburstTree = (section: TaxonomySection, statuses: CompetencyStatuses): SunburstTree => {
  const nodes: SunburstNode[] = [];
  let tagRingCount = 0;

  const addTag = (card: CardNode, startAngle: number, endAngle: number, ring: number, ancestorIds: string[]) => {
    const criteria = ownCriteria(card);
    const childCount = criteria.length + card.children.length;
    const share = (endAngle - startAngle) / childCount;
    tagRingCount = Math.max(tagRingCount, ring + 1);
    const id = `tag-${card.tagId}`;
    const entry = statuses.tags.get(card.tagId) ?? null;
    const childAncestorIds = [...ancestorIds, id];
    nodes.push({
      id,
      kind: 'tag',
      status: entry?.status ?? 'Available',
      card,
      entry,
      ancestorIds,
      ring,
      startAngle,
      endAngle,
      ownEndAngle: childCount === 0 ? endAngle : startAngle + criteria.length * share,
    });
    criteria.forEach(({ criterionId, title }, i) => {
      const start = startAngle + i * share;
      const criterionEntry = title === null ? null : (statuses.criteria.get(criterionId) ?? null);
      nodes.push({
        id: `criterion-${criterionId}`,
        kind: 'subsection',
        status: criterionEntry?.status ?? 'Available',
        title,
        entry: criterionEntry,
        ancestorIds: childAncestorIds,
        startAngle: start,
        endAngle: start + share,
      });
    });
    card.children.forEach((child, i) => {
      const start = startAngle + (criteria.length + i) * share;
      addTag(child, start, start + share, ring + 1, childAncestorIds);
    });
  };

  section.cards.forEach(({ heading }, i) => {
    const share = (2 * Math.PI) / section.cards.length;
    addTag(heading, i * share, (i + 1) * share, 0, []);
  });
  return { nodes, tagRingCount };
};
