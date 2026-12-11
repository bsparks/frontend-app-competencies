import { logError } from '@openedx/frontend-base';

import { hasUsableLineage } from './buildCompetencyCards';
import { indexOutline } from './buildTagGroups';
import type {
  CompetencyStatuses, CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, CriterionStatus,
  DisplayStatus, ProgressScoresResponse, RawTagStatus, TagStatus,
} from './types';

const STORED_STATUSES: readonly string[] = ['PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated'];

/**
 * The `show_correctness` value that hides a subsection's individual results but not its grade. The
 * platform's Progress API already leaves such subsections out; this check keeps them hidden if it stops.
 */
const NEVER_BUT_INCLUDE_GRADE = 'never_but_include_grade';

/**
 * Joins the criteria, the outline, the recorded statuses, and the Progress API scores into the
 * status each named subsection row shows, keyed by criterion id.
 *
 * Only a criterion whose subsection is in `outline` gets an entry. The entry reads "Available"
 * with no score, whatever the recorded status, when the subsection has not started at `now`, is
 * missing from `progress`, has `show_grades` false, or has `show_correctness`
 * `never_but_include_grade`. Otherwise the recorded status is used, and only Demonstrated carries
 * a score; an unknown recorded status gives no entry, and the distinct unknown values are
 * reported once with `logError`. When `progress` lists subsections and none matches a released
 * named row, one error is reported as well.
 *
 * `tags` has one entry for each id in the lineage of each competency with a usable lineage. A tag
 * with no recorded status reads "Available". A recorded PartiallyAttempted or Demonstrated is used
 * as it is. Only a Demonstrated entry with a complete `demonstrated_in_course` (a non-empty
 * `course_key` and `title`) carries `demonstratedInCourse`. Any other recorded value, including
 * AttemptedNotDemonstrated, gives no entry, and the distinct such values are reported once with
 * `logError`. When a tag has two recorded entries, the last wins; a recorded status for a tag in
 * no lineage is ignored.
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

  const storedTags = new Map<number, RawTagStatus>();
  statuses.student_competency_statuses.forEach(entry => storedTags.set(entry.tag_id, entry));

  const result = new Map<number, CriterionStatus>();
  const unknownStatuses = new Set<string>();
  let namedRows = 0;
  let matchedRows = 0;

  const { competencies } = criteria;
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

  const tags = new Map<number, TagStatus>();
  const unknownTagStatuses = new Set<string>();
  competencies.filter(hasUsableLineage).forEach(competency => {
    competency.lineage.forEach(({ id }) => {
      if (tags.has(id)) {
        return;
      }
      const recorded = storedTags.get(id);
      if (!recorded) {
        tags.set(id, { status: 'Available', demonstratedInCourse: null });
      } else if (recorded.status === 'Demonstrated') {
        const other = recorded.demonstrated_in_course;
        tags.set(id, {
          status: 'Demonstrated',
          demonstratedInCourse: other?.course_key && other.title
            ? { courseKey: other.course_key, title: other.title }
            : null,
        });
      } else if (recorded.status === 'PartiallyAttempted') {
        tags.set(id, { status: 'PartiallyAttempted', demonstratedInCourse: null });
      } else {
        unknownTagStatuses.add(recorded.status);
      }
    });
  });
  if (unknownTagStatuses.size > 0) {
    logError(`Unknown competency status: ${[...unknownTagStatuses].sort().join(', ')}`);
  }
  return { criteria: result, tags };
};
