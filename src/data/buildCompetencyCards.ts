import { logError } from '@openedx/frontend-base';

import { buildTagGroups } from './buildTagGroups';
import type {
  CardNode, CompetencyCardData, CourseCriteriaResponse, CourseOutline, RawCompetency, TaxonomySection,
} from './types';

/**
 * Whether a competency's lineage lets it be laid out; `buildCompetencyCards` lists the
 * conditions under "Left out".
 */
export const hasUsableLineage = ({ id, lineage }: RawCompetency) => (
  Array.isArray(lineage)
  && lineage.length > 0
  && lineage.every(entry => typeof entry?.id === 'number' && typeof entry?.name === 'string')
  && lineage[lineage.length - 1].id === id
);

/** A competency in the taxonomy being laid out, with its position in the response's `competencies`. */
interface CriteriaTag {
  competency: RawCompetency; index: number;
}

const pathKey = (path: string[]) => JSON.stringify(path);

const startsWith = (path: string[], prefix: string[]) => prefix.every((name, i) => path[i] === name);

const isProperPrefix = (prefix: string[], path: string[]) => prefix.length < path.length && startsWith(path, prefix);

/** Lays out one taxonomy's tags with criteria as cards. */
const buildCards = (
  tags: CriteriaTag[],
  groupsByTag: ReturnType<typeof buildTagGroups>,
): CompetencyCardData[] => {
  const lineages = tags.map(tag => tag.competency.lineage.map(entry => entry.name));

  const heads = lineages.map(lineage => (
    lineage.length === 1 || lineages.some(other => isProperPrefix(lineage, other))
      ? lineage
      : lineage.slice(0, -1)
  ));
  const roots = new Map<string, string[]>();
  heads.forEach(head => {
    if (!heads.some(other => isProperPrefix(other, head))) {
      roots.set(pathKey(head), head);
    }
  });

  const buildCard = (root: string[]): { card: CompetencyCardData; firstIndex: number } => {
    const members = tags.filter(tag => startsWith(tag.competency.lineage.map(entry => entry.name), root));
    const nodes = new Map<string, { node: CardNode; firstIndex: number }>();

    const nodeAt = (path: string[], tagId: number): { node: CardNode; firstIndex: number } => {
      const key = pathKey(path);
      let entry = nodes.get(key);
      if (!entry) {
        entry = {
          node: { path, name: path[path.length - 1], tagId, hasCriteria: false, groups: null, children: [] },
          firstIndex: Infinity,
        };
        nodes.set(key, entry);
      }
      return entry;
    };

    const rootEntry = nodeAt(root, members[0].competency.lineage[root.length - 1].id);
    members.forEach(({ competency, index }) => {
      const lineage = competency.lineage;
      const names = lineage.map(entry => entry.name);
      for (let depth = root.length; depth <= lineage.length; depth++) {
        const entry = nodeAt(names.slice(0, depth), lineage[depth - 1].id);
        entry.firstIndex = Math.min(entry.firstIndex, index);
        if (depth > root.length) {
          const parent = nodeAt(names.slice(0, depth - 1), lineage[depth - 2].id).node;
          if (!parent.children.includes(entry.node)) {
            parent.children.push(entry.node);
          }
        }
      }
      const own = nodeAt(names, competency.id).node;
      if (!own.hasCriteria) {
        own.hasCriteria = true;
        own.groups = groupsByTag.get(competency.id) ?? null;
      }
    });

    return { card: { breadcrumb: root.slice(0, -1), heading: rootEntry.node }, firstIndex: rootEntry.firstIndex };
  };

  return [...roots.values()]
    .map(buildCard)
    .sort((a, b) => a.firstIndex - b.firstIndex)
    .map(({ card }) => card);
};

/**
 * Lays the response's competencies out as cards grouped by taxonomy.
 *
 * - Heading: a tag with criteria heads its own card when it is top-level or has another tag
 *   with criteria below it; otherwise its parent heads the card. A card whose heading sits
 *   below another card's heading merges into that card.
 * - Card: a tree of tags rooted at its heading, holding the tags on the path to each tag with
 *   criteria. The breadcrumb is the heading's ancestors.
 * - Nodes: see `CardNode`.
 * - Order: siblings and cards are ordered by the lowest position in `competencies` of a tag
 *   with criteria at or below them. Sections are sorted by taxonomy name.
 * - Left out: competencies whose lineage is empty, has an entry without a numeric id or a
 *   string name, or does not end with the competency itself, reported together in one
 *   `logError` call with their count and ids; competencies of an unknown taxonomy; and
 *   taxonomies without cards.
 */
export const buildCompetencyCards = (
  response: CourseCriteriaResponse,
  outline: CourseOutline,
): TaxonomySection[] => {
  const groupsByTag = buildTagGroups(response, outline);
  const usable = response.competencies
    .map((competency, index) => ({ competency, index }))
    .filter(({ competency }) => hasUsableLineage(competency));
  if (usable.length < response.competencies.length) {
    const dropped = response.competencies.filter(competency => !hasUsableLineage(competency));
    logError(
      `Left out ${dropped.length} of ${response.competencies.length} competencies with an unusable lineage; ids: ${dropped.map(c => c.id).join(', ')}`,
    );
  }
  return response.taxonomies
    .map(taxonomy => ({
      taxonomyId: taxonomy.id,
      name: taxonomy.name,
      cards: buildCards(
        usable.filter(({ competency }) => competency.taxonomy_id === taxonomy.id),
        groupsByTag,
      ),
    }))
    .filter(section => section.cards.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
};
