import { logError } from '@openedx/frontend-base';

import { hasUsableLineage } from './buildCompetencyCards';
import { indexOutline } from './buildTagGroups';
import type {
  CompetencyStatuses, CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, CriterionStatus,
  DisplayStatus, ProgressScoresResponse, RawCompetency, RawCriterion, RawGroup, RawTagStatus, TagStatus,
} from './types';

/** The other course of a tag, or null when it is missing or lacks a course key or title. */
const completeCourse = (course: RawTagStatus['demonstrated_in_course'] | undefined) => (
  course?.course_key && course.title ? { courseKey: course.course_key, title: course.title } : null
);

/** The `tag_id` of the root of a group, or undefined when a group on the way is missing or the parents loop. */
const rootTagIdOf = (groupId: number, groupsById: Map<number, RawGroup>): number | undefined => {
  const seen = new Set<number>();
  let group = groupsById.get(groupId);
  while (group && !seen.has(group.id)) {
    if (group.parent_id === null) {
      return group.tag_id;
    }
    seen.add(group.id);
    group = groupsById.get(group.parent_id);
  }
  return undefined;
};

const STORED_STATUSES: readonly string[] = ['PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated'];

/**
 * The `show_correctness` value that hides a subsection's individual results but not its grade. The
 * platform's Progress API already leaves such subsections out; this check keeps them hidden if it stops.
 */
const NEVER_BUT_INCLUDE_GRADE = 'never_but_include_grade';

/**
 * Joins the criteria, the outline, the recorded statuses, and the Progress API scores into two
 * maps: `criteria`, the status each named subsection row shows, keyed by criterion id, and `tags`,
 * the status of each competency tag, keyed by tag id.
 *
 * Only a criterion whose subsection is in `outline` gets an entry. The entry reads "Available"
 * with no score, whatever the recorded status, when the subsection has not started at `now`, is
 * missing from `progress`, has `show_grades` false, or has `show_correctness`
 * `never_but_include_grade`. Otherwise the recorded status is used, and only Demonstrated carries
 * a score; an unknown recorded status gives no entry, and the distinct unknown values are
 * reported once with `logError`. When `progress` lists subsections and none matches a released
 * named row, one error is reported as well.
 *
 * `tags` has one entry for each tag in the lineage of a competency with a usable lineage, except a
 * tag whose recorded status is unknown (rule 5 below). A tag is masked when a criterion of a
 * competency whose lineage includes it has a result the learner may not see:
 *
 * - a started named row with `show_grades` false or `show_correctness` `never_but_include_grade`;
 * - a started named row missing from `progress`, except on the staff route;
 * - a placeholder row (not in `outline`) that `progress` lists with such a hidden result.
 *
 * A placeholder row missing from `progress` masks nothing, because staff-only subsections and
 * subsections in another content group are missing too. That includes a subsection hidden from the
 * outline and set to `never_but_include_grade`, which the Progress API always leaves out, so its
 * hidden result does not mask.
 *
 * Each tag reads the first of these that applies:
 *
 * 1. Demonstrated with `demonstratedInCourse` set, when its recorded status is Demonstrated and
 *    its `demonstrated_in_course` has a non-empty `course_key` and `title`. The mask does not
 *    apply.
 * 2. "Available", when it is masked, whatever is recorded.
 * 3. "Available", when nothing is recorded.
 * 4. The recorded PartiallyAttempted or Demonstrated.
 * 5. No entry, for any other recorded value, including AttemptedNotDemonstrated. The distinct
 *    such values are reported once with `logError`.
 *
 * When a tag has two recorded entries, the last wins. A recorded status for a tag in no lineage
 * is ignored.
 *
 * `isStaffRoute` (default false) is true when the page shows another user's progress.
 *
 * @throws {TypeError} when `statuses.student_competency_statuses` is not an array or an entry has
 * no numeric `tag_id`.
 */
export const buildCompetencyStatuses = (
  criteria: CourseCriteriaResponse,
  outline: CourseOutline,
  statuses: CompetencyStatusesResponse,
  progress: ProgressScoresResponse,
  now: Date,
  { isStaffRoute = false }: { isStaffRoute?: boolean } = {},
): CompetencyStatuses => {
  if (!Array.isArray(statuses.student_competency_statuses)
    || statuses.student_competency_statuses.some(entry => typeof entry?.tag_id !== 'number')) {
    throw new TypeError('Competency statuses response has a malformed student_competency_statuses');
  }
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

  const maskingCriteria: RawCriterion[] = [];
  criteria.criteria.forEach(criterion => {
    const usageKey = criterion.object_id;
    const score = scores.get(usageKey);
    const hidesResult = !!score && (!score.show_grades || score.show_correctness === NEVER_BUT_INCLUDE_GRADE);
    if (!index.has(usageKey)) {
      if (hidesResult) {
        maskingCriteria.push(criterion);
      }
      return;
    }

    const start = outline.sequences[usageKey]?.effective_start;
    if (start && new Date(start) > now) {
      result.set(criterion.id, { status: 'Available', percentGraded: null });
      return;
    }
    namedRows += 1;
    if (score) {
      matchedRows += 1;
    }
    if (!score || hidesResult) {
      if (hidesResult || !isStaffRoute) {
        maskingCriteria.push(criterion);
      }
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

  const usableCompetencies = new Map<number, RawCompetency>();
  criteria.competencies.filter(hasUsableLineage).forEach(competency => usableCompetencies.set(competency.id, competency));
  const groupsById = new Map<number, RawGroup>(criteria.groups.map(group => [group.id, group]));
  const maskedTagIds = new Set<number>();
  maskingCriteria.forEach(({ group_id: groupId }) => {
    const rootTagId = rootTagIdOf(groupId, groupsById);
    const competency = rootTagId === undefined ? undefined : usableCompetencies.get(rootTagId);
    competency?.lineage.forEach(({ id }) => maskedTagIds.add(id));
  });

  const tags = new Map<number, TagStatus>();
  const unknownTagStatuses = new Set<string>();
  usableCompetencies.forEach(competency => {
    competency.lineage.forEach(({ id }) => {
      if (tags.has(id)) {
        return;
      }
      const recorded = storedTags.get(id);
      const otherCourse = recorded?.status === 'Demonstrated' ? completeCourse(recorded.demonstrated_in_course) : null;
      if (otherCourse) {
        tags.set(id, { status: 'Demonstrated', demonstratedInCourse: otherCourse });
      } else if (maskedTagIds.has(id) || !recorded) {
        tags.set(id, { status: 'Available', demonstratedInCourse: null });
      } else if (recorded.status === 'Demonstrated') {
        tags.set(id, { status: 'Demonstrated', demonstratedInCourse: null });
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
