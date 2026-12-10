import { logError } from '@openedx/frontend-base';

import { indexOutline } from './buildTagGroups';
import type {
  CompetencyStatuses, CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, CriterionStatus,
  DisplayStatus, ProgressScoresResponse,
} from './types';

const STORED_STATUSES: readonly string[] = ['PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated'];

/** The `show_correctness` value of a subsection whose individual results are hidden but whose grade is not. */
const NEVER_BUT_INCLUDE_GRADE = 'never_but_include_grade';

/**
 * Joins the criteria, the outline, the recorded statuses, and the Progress API scores into the
 * status each named subsection row shows, keyed by criterion id.
 *
 * Only a criterion whose subsection is in `outline` gets an entry. A subsection that has not
 * started at `now` reads "Available". A subsection that is missing from `progress`, whose
 * `show_grades` is false, or whose `show_correctness` is `never_but_include_grade` (individual
 * results hidden, overall grade shown) also reads "Available" with no score, whatever the
 * recorded status.
 * Otherwise the recorded status is used, and only Demonstrated carries a score. A criterion with
 * an unknown recorded status gets no entry only when its row is released, listed in `progress`,
 * and not hidden; the distinct unknown values of such rows are reported once with `logError`.
 * When `progress` lists subsections and none matches a released named row, one error is reported
 * as well.
 */
export const buildCompetencyStatuses = (
  criteria: CourseCriteriaResponse,
  outline: CourseOutline,
  statuses: CompetencyStatusesResponse,
  progress: ProgressScoresResponse,
  now: Date,
): CompetencyStatuses => {
  const index = indexOutline(outline);
  const scores = new Map<string, { percent_graded: number; show_grades: boolean; show_correctness: string }>();
  progress.section_scores.forEach(section => {
    section.subsections.forEach(subsection => scores.set(subsection.block_key, subsection));
  });
  const stored = new Map<number, string>();
  statuses.student_competency_criteria_statuses.forEach(entry => stored.set(entry.criterion_id, entry.status));

  const result = new Map<number, CriterionStatus>();
  const unknownStatuses = new Set<string>();
  let namedRows = 0;
  let matchedRows = 0;

  criteria.criteria.forEach(criterion => {
    const usageKey = criterion.object_id;
    if (!index.has(usageKey)) {
      return;
    }
    const score = scores.get(usageKey);

    const start = outline.sequences[usageKey]?.effective_start;
    if (start && new Date(start) > now) {
      result.set(criterion.id, { status: 'Available', percentGraded: null });
      return;
    }
    namedRows += 1;
    if (score) {
      matchedRows += 1;
    }
    if (!score || !score.show_grades || score.show_correctness === NEVER_BUT_INCLUDE_GRADE) {
      result.set(criterion.id, { status: 'Available', percentGraded: null });
      return;
    }
    const status = stored.get(criterion.id);
    if (status === undefined) {
      result.set(criterion.id, { status: 'Available', percentGraded: null });
      return;
    }
    if (STORED_STATUSES.includes(status)) {
      const hasScore = status === 'Demonstrated' && typeof score.percent_graded === 'number'
        && Number.isFinite(score.percent_graded);
      result.set(criterion.id, {
        status: status as DisplayStatus,
        percentGraded: hasScore ? score.percent_graded : null,
      });
      return;
    }
    unknownStatuses.add(status);
  });

  if (unknownStatuses.size > 0) {
    logError(`Unknown competency criterion status: ${[...unknownStatuses].sort().join(', ')}`);
  }
  if (scores.size > 0 && namedRows > 0 && matchedRows === 0) {
    logError('No competency criterion object_id matches a block_key in the Progress API response');
  }
  return { criteria: result };
};
