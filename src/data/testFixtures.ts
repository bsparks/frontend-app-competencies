import type { CourseCriteriaResponse, CourseOutline } from '@src/data/types';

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
