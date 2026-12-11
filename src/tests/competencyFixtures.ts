import type {
  CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, ProgressScoresResponse, RawCompetency, RawGroup,
  RawLineageEntry, RawTagStatus,
} from '@src/data/types';

/** Builds a criteria response; any list left out is empty. */
export const makeResponse = (parts: Partial<CourseCriteriaResponse>): CourseCriteriaResponse => ({
  taxonomies: [],
  competencies: [],
  groups: [],
  criteria: [],
  ...parts,
});

/**
 * Builds an outline with one section that lists the given usage keys, in insertion order. A usage key
 * named in `effectiveStarts` gets that `effective_start`.
 */
export const makeOutline = (
  titlesByUsageKey: Record<string, string>,
  effectiveStarts: Record<string, string | null> = {},
): CourseOutline => ({
  sections: [{ id: 'section-1', title: 'Section 1', sequence_ids: Object.keys(titlesByUsageKey) }],
  sequences: Object.fromEntries(
    Object.entries(titlesByUsageKey).map(([usageKey, title]) => [
      usageKey,
      usageKey in effectiveStarts ? { title, effective_start: effectiveStarts[usageKey] } : { title },
    ]),
  ),
});

/** Builds a tag status entry; the other course is null unless given. */
export const tagStatus = (
  tagId: number, status: string, course?: { course_key: string; title: string },
): RawTagStatus => ({ tag_id: tagId, status, demonstrated_in_course: course ?? null });

/**
 * Builds a statuses response with one stored criterion status for each given criterion id and the
 * given tag statuses.
 */
export const makeStatuses = (
  byCriterionId: Record<number, string>,
  tagStatuses: RawTagStatus[] = [],
): CompetencyStatusesResponse => ({
  student_competency_statuses: tagStatuses,
  student_competency_criteria_statuses: Object.entries(byCriterionId).map(
    ([criterionId, status]) => ({ criterion_id: Number(criterionId), status }),
  ),
});

/** Builds a progress response with every given subsection in one section; defaults are a score of 0, grades shown, correctness 'always'. */
export const makeProgress = (
  subsections: { block_key: string; percent_graded?: number; show_grades?: boolean; show_correctness?: string }[],
): ProgressScoresResponse => ({
  section_scores: [{
    subsections: subsections.map(({ block_key, percent_graded = 0, show_grades = true, show_correctness = 'always' }) => ({
      block_key, percent_graded, show_grades, show_correctness,
    })),
  }],
});

/** Builds the payload of a percent Grade rule. */
export const gradeRule = (op: string, value: number): Record<string, unknown> => ({ op, value, scale: 'percent' });

/**
 * The id a lineage built from names gives to the ancestor at the end of `names`. It depends only on
 * the names, so competencies that share an ancestor share its id.
 */
export const ancestorId = (...names: string[]): number => (
  1000 + [...names.join('/')].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 100000, 7)
);

/**
 * Builds a competency in the given taxonomy; its name is the last entry of its lineage.
 *
 * A lineage entry is either a tag name or a full `{ id, name }` entry. A name in the last position
 * takes the competency's id; a name above it takes `ancestorId` of its path. Pass entries to state
 * an ancestor's id.
 */
export const makeCompetency = (
  id: number,
  taxonomyId: number,
  lineage: (string | RawLineageEntry)[],
): RawCompetency => {
  const entries = lineage.map((entry, index) => {
    if (typeof entry !== 'string') {
      return entry;
    }
    return {
      id: index === lineage.length - 1 ? id : ancestorId(...lineage.slice(0, index + 1).map(e => (typeof e === 'string' ? e : e.name))),
      name: entry,
    };
  });
  return { id, name: entries[entries.length - 1]?.name ?? '', external_id: null, lineage: entries, taxonomy_id: taxonomyId };
};

/** The id `makeGroupChain` gives the bottom-tier group of the competency with this id. */
export const bottomTierGroupId = (tagId: number): number => tagId * 10 + 3;

/** Builds a root group, a course-level group, and one bottom-tier group for each given competency id. */
export const makeGroupChain = (competencyIds: number[]): RawGroup[] => competencyIds.flatMap(tagId => ([
  { id: tagId * 10 + 1, tag_id: tagId, parent_id: null, name: 'Root', logic_operator: null, ordering: 0 },
  { id: tagId * 10 + 2, tag_id: tagId, parent_id: tagId * 10 + 1, name: 'Course', logic_operator: null, ordering: 0 },
  { id: bottomTierGroupId(tagId), tag_id: tagId, parent_id: tagId * 10 + 2, name: 'Group', logic_operator: 'AND' as const, ordering: 0 },
]));
