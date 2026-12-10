import { logError } from '@openedx/frontend-base';

import { indexOutline } from './buildTagGroups';
import type {
  CompetencyStatuses, CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, CriterionStatus,
  DisplayStatus, ProgressScoresResponse,
} from './types';

const STORED_STATUSES: readonly string[] = ['PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated'];

/**
 * Joins the criteria, the outline, the stored statuses, and the Progress API scores into the
 * status each named subsection row shows, keyed by criterion id.
 *
 * Only a criterion whose subsection is in `outline` gets an entry. A subsection that has not
 * started at `now` reads "Available". A subsection that is missing from `progress` or whose
 * results the course hides reads "Available" with `masked: true`, whatever the stored status.
 * Otherwise the stored status is used, and only Demonstrated carries a score. A criterion with
 * an unknown stored status gets no entry, and the distinct unknown values are reported once
 * with `logError`. When `progress` lists subsections and none matches a released named row, one error is
 * reported as well.
 */
export const buildCompetencyStatuses = (
  criteria: CourseCriteriaResponse,
  outline: CourseOutline,
  statuses: CompetencyStatusesResponse,
  progress: ProgressScoresResponse,
  now: Date,
): CompetencyStatuses => {
  const index = indexOutline(outline);
  const scores = new Map<string, { percent_graded: number; show_grades: boolean }>();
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
      result.set(criterion.id, { status: 'Available', percentGraded: null, masked: false });
      return;
    }
    namedRows += 1;
    if (score) {
      matchedRows += 1;
    }
    if (!score || !score.show_grades) {
      result.set(criterion.id, { status: 'Available', percentGraded: null, masked: true });
      return;
    }
    const status = stored.get(criterion.id);
    if (status === undefined) {
      result.set(criterion.id, { status: 'Available', percentGraded: null, masked: false });
      return;
    }
    if (STORED_STATUSES.includes(status)) {
      const hasScore = status === 'Demonstrated' && typeof score.percent_graded === 'number'
        && Number.isFinite(score.percent_graded);
      result.set(criterion.id, {
        status: status as DisplayStatus,
        percentGraded: hasScore ? score.percent_graded : null,
        masked: false,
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
