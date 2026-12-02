import type { CourseCriteriaResponse, CourseOutline, RawCompetency, RawGroup } from '@src/data/types';

/** Builds a criteria response; any list left out is empty. */
export const makeResponse = (parts: Partial<CourseCriteriaResponse>): CourseCriteriaResponse => ({
  taxonomies: [],
  competencies: [],
  groups: [],
  criteria: [],
  ...parts,
});

/** Builds an outline with one section that lists the given usage keys, in insertion order. */
export const makeOutline = (titlesByUsageKey: Record<string, string>): CourseOutline => ({
  sections: [{ id: 'section-1', title: 'Section 1', sequence_ids: Object.keys(titlesByUsageKey) }],
  sequences: Object.fromEntries(
    Object.entries(titlesByUsageKey).map(([usageKey, title]) => [usageKey, { title }]),
  ),
});

/** Builds the payload of a percent Grade rule. */
export const gradeRule = (op: string, value: number): Record<string, unknown> => ({ op, value, scale: 'percent' });

/** Builds a competency in the given taxonomy; its name is the last entry of its lineage. */
export const makeCompetency = (id: number, taxonomyId: number, lineage: string[]): RawCompetency => ({
  id, name: lineage[lineage.length - 1] ?? '', external_id: null, lineage, taxonomy_id: taxonomyId,
});

/** Builds a root group, a course-level group, and one bottom-tier group for each given competency id. */
export const makeGroupChain = (competencyIds: number[]): RawGroup[] => competencyIds.flatMap(tagId => ([
  { id: tagId * 10 + 1, tag_id: tagId, parent_id: null, name: 'Root', logic_operator: null, ordering: 0 },
  { id: tagId * 10 + 2, tag_id: tagId, parent_id: tagId * 10 + 1, name: 'Course', logic_operator: null, ordering: 0 },
  { id: tagId * 10 + 3, tag_id: tagId, parent_id: tagId * 10 + 2, name: 'Group', logic_operator: 'AND' as const, ordering: 0 },
]));
