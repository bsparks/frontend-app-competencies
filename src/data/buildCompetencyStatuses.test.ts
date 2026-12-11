import { initializeMockApp } from '@openedx/frontend-base';

import { buildCompetencyStatuses } from '@src/data/buildCompetencyStatuses';
import {
  ancestorId, makeCompetency, makeOutline, makeProgress, makeResponse, makeStatuses, tagStatus,
} from '@src/tests/competencyFixtures';
import type { ProgressScoresResponse, RawCompetency, RawCriterion, RawGroup, RawTagStatus } from '@src/data/types';

const NOW = new Date('2026-12-10T12:00:00Z');

const criterion = (id: number, usageKey = 'usageKey'): RawCriterion => ({
  id, group_id: 3, object_id: usageKey, rule_type: 'Grade', rule_payload: { op: 'gte', value: 0.75, scale: 'percent' },
});

const course = { course_key: 'course-v1:OpenedX+CT101+2026', title: 'Foundations of Critical Thinking' };

const AVAILABLE = { status: 'Available', percentGraded: null };

describe('buildCompetencyStatuses', () => {
  let loggingService: { logError: jest.Mock };

  beforeEach(() => {
    ({ loggingService } = initializeMockApp());
  });

  const build = ({
    criteria = [criterion(1)],
    titles = { usageKey: 'Quiz' },
    effectiveStarts = {},
    statuses = {},
    progress = makeProgress([{ block_key: 'usageKey' }]),
    competencies = [],
    groups = [],
    tagStatuses = [],
  }: {
    criteria?: RawCriterion[];
    titles?: Record<string, string>;
    effectiveStarts?: Record<string, string | null>;
    statuses?: Record<number, string>;
    progress?: ProgressScoresResponse;
    competencies?: RawCompetency[];
    groups?: RawGroup[];
    tagStatuses?: RawTagStatus[];
  } = {}) => buildCompetencyStatuses(
    makeResponse({ criteria, competencies, groups }), makeOutline(titles, effectiveStarts),
    makeStatuses(statuses, tagStatuses), progress, NOW,
  );

  it('shows Available when no status is stored', () => {
    expect(build().criteria.get(1)).toEqual(AVAILABLE);
  });

  it('shows Not Demonstrated without a score', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.6 }]);
    expect(build({ statuses: { 1: 'AttemptedNotDemonstrated' }, progress }).criteria.get(1))
      .toEqual({ status: 'AttemptedNotDemonstrated', percentGraded: null });
  });

  it('shows Partially Attempted without a score', () => {
    expect(build({ statuses: { 1: 'PartiallyAttempted' } }).criteria.get(1))
      .toEqual({ status: 'PartiallyAttempted', percentGraded: null });
  });

  it('carries the score on Demonstrated', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.95 }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1))
      .toEqual({ status: 'Demonstrated', percentGraded: 0.95 });
  });

  it('keeps a zero score on Demonstrated', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0 }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1)?.percentGraded).toBe(0);
  });

  it.each([undefined, null, NaN])('gives Demonstrated no score when percent_graded is %s', value => {
    // makeProgress defaults an undefined score to 0, so set the value directly.
    const progress = makeProgress([{ block_key: 'usageKey' }]);
    progress.section_scores[0].subsections[0].percent_graded = value as unknown as number;
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1))
      .toEqual({ status: 'Demonstrated', percentGraded: null });
  });

  it('reads a result the course hides as Available', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.9, show_grades: false }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1)).toEqual(AVAILABLE);
  });

  it('reads Available with no score when the course shows only the overall grade', () => {
    const progress = makeProgress([{
      block_key: 'usageKey', percent_graded: 0.95, show_grades: true, show_correctness: 'never_but_include_grade',
    }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1))
      .toEqual(AVAILABLE);
  });

  it('reads a subsection missing from progress as Available', () => {
    const progress = makeProgress([{ block_key: 'other' }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1)).toEqual(AVAILABLE);
  });

  it('shows an unreleased subsection as Available', () => {
    const result = build({
      effectiveStarts: { usageKey: '2027-01-01T00:00:00Z' },
      statuses: { 1: 'Demonstrated' },
      progress: makeProgress([]),
    });
    expect(result.criteria.get(1)).toEqual(AVAILABLE);
  });

  it('treats a start in the past as released', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.95 }]);
    const result = build({ effectiveStarts: { usageKey: '2026-01-01T00:00:00Z' }, statuses: { 1: 'Demonstrated' }, progress });
    expect(result.criteria.get(1)).toEqual({ status: 'Demonstrated', percentGraded: 0.95 });
  });

  it.each([null, 'not a date'])('treats a start of %p as released', start => {
    const result = build({ effectiveStarts: { usageKey: start }, statuses: { 1: 'Demonstrated' }, progress: makeProgress([]) });
    expect(result.criteria.get(1)).toEqual(AVAILABLE);
  });

  it('gives a placeholder row no entry', () => {
    expect(build({ criteria: [criterion(1, 'not-in-outline')] }).criteria.has(1)).toBe(false);
  });

  it('gives an unknown status no entry and logs it', () => {
    const result = build({ statuses: { 1: 'Mastered' } });
    expect(result.criteria.has(1)).toBe(false);
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    expect(loggingService.logError).toHaveBeenCalledWith(expect.stringContaining('Mastered'), undefined);
  });

  it('logs distinct unknown statuses once in one call', () => {
    build({
      criteria: [criterion(1), criterion(2), criterion(3)],
      statuses: { 1: 'Mastered', 2: 'Mastered', 3: 'Other' },
    });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    const message: string = loggingService.logError.mock.calls[0][0];
    expect(message.match(/Mastered/g)).toHaveLength(1);
    expect(message.match(/Other/g)).toHaveLength(1);
  });

  it('shows an unknown status on a hidden subsection as Available without logging it', () => {
    const progress = makeProgress([{ block_key: 'usageKey', show_grades: false }]);
    expect(build({ statuses: { 1: 'Mastered' }, progress }).criteria.get(1)).toEqual(AVAILABLE);
    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('gives each criterion on one subsection its own status', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.85 }]);
    const result = build({
      criteria: [criterion(1), criterion(2)],
      statuses: { 1: 'Demonstrated', 2: 'AttemptedNotDemonstrated' },
      progress,
    });
    expect(result.criteria.get(1)).toEqual({ status: 'Demonstrated', percentGraded: 0.85 });
    expect(result.criteria.get(2)).toEqual({ status: 'AttemptedNotDemonstrated', percentGraded: null });
  });

  it.each([
    ['AttemptedNotDemonstrated', 'Demonstrated', { status: 'Demonstrated', percentGraded: 0.5 }],
    ['Demonstrated', 'AttemptedNotDemonstrated', { status: 'AttemptedNotDemonstrated', percentGraded: null }],
  ])('uses the last of duplicate status entries, %s then %s', (first, last, expected) => {
    const statuses = {
      student_competency_statuses: [],
      student_competency_criteria_statuses: [
        { criterion_id: 1, status: first },
        { criterion_id: 1, status: last },
      ],
    };
    const result = buildCompetencyStatuses(
      makeResponse({ criteria: [criterion(1)] }),
      makeOutline({ usageKey: 'Quiz' }),
      statuses,
      makeProgress([{ block_key: 'usageKey', percent_graded: 0.5 }]),
      NOW,
    );
    expect(result.criteria.get(1)).toEqual(expected);
  });

  it('logs when no named row matches any progress block_key', () => {
    build({ progress: makeProgress([{ block_key: 'other' }]) });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    expect(loggingService.logError).toHaveBeenCalledWith(expect.stringContaining('block_key'), undefined);
  });

  it('logs once when the only released named row is missing from progress, beside an unreleased one', () => {
    build({
      criteria: [criterion(1), criterion(2, 'second')],
      titles: { usageKey: 'Quiz', second: 'Exam' },
      effectiveStarts: { second: '2026-12-20T00:00:00Z' },
      progress: makeProgress([{ block_key: 'other' }]),
    });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    expect(loggingService.logError).toHaveBeenCalledWith(expect.stringContaining('block_key'), undefined);
  });

  describe('join guard stays quiet', () => {
    it('when every named row is unreleased and progress lists another subsection', () => {
      build({
        effectiveStarts: { usageKey: '2026-12-20T00:00:00Z' },
        progress: makeProgress([{ block_key: 'other' }]),
      });
      expect(loggingService.logError).not.toHaveBeenCalled();
    });

    it('when progress is empty', () => {
      build({ progress: makeProgress([]) });
      expect(loggingService.logError).not.toHaveBeenCalled();
    });

    it('when there are no named rows', () => {
      build({ criteria: [criterion(1, 'not-in-outline')], progress: makeProgress([{ block_key: 'other' }]) });
      expect(loggingService.logError).not.toHaveBeenCalled();
    });

    it('when one of two named rows matches', () => {
      build({
        criteria: [criterion(1), criterion(2, 'second')],
        titles: { usageKey: 'Quiz', second: 'Exam' },
        progress: makeProgress([{ block_key: 'usageKey' }]),
      });
      expect(loggingService.logError).not.toHaveBeenCalled();
    });
  });

  describe('tag statuses', () => {
    const rca = makeCompetency(41, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']);
    const PS = ancestorId('Problem Solving');
    const PD = ancestorId('Problem Solving', 'Problem Definition');
    const NONE = { status: 'Available', demonstratedInCourse: null };

    it('gives every tag in a lineage an entry, Available when nothing is recorded', () => {
      const { tags } = build({ competencies: [rca] });
      expect([...tags.keys()].sort()).toEqual([41, PD, PS].sort());
      expect(tags.get(PS)).toEqual(NONE);
    });

    it.each(['PartiallyAttempted', 'Demonstrated'])('shows a recorded %s', status => {
      const { tags } = build({ competencies: [rca], tagStatuses: [tagStatus(PD, status)] });
      expect(tags.get(PD)).toEqual({ status, demonstratedInCourse: null });
    });

    it('carries the other course on a Demonstrated tag', () => {
      const { tags } = build({ competencies: [rca], tagStatuses: [tagStatus(41, 'Demonstrated', course)] });
      expect(tags.get(41)).toEqual({
        status: 'Demonstrated',
        demonstratedInCourse: { courseKey: 'course-v1:OpenedX+CT101+2026', title: 'Foundations of Critical Thinking' },
      });
    });

    it('ignores the other course on a status that is not Demonstrated', () => {
      const { tags } = build({ competencies: [rca], tagStatuses: [tagStatus(41, 'PartiallyAttempted', course)] });
      expect(tags.get(41)).toEqual({ status: 'PartiallyAttempted', demonstratedInCourse: null });
    });

    it.each([{ course_key: '', title: 'T' }, { course_key: 'k', title: '' }, { title: 'T' }, {}])(
      'treats an incomplete other course %p as none', broken => {
        const { tags } = build({ competencies: [rca], tagStatuses: [tagStatus(41, 'Demonstrated', broken as never)] });
        expect(tags.get(41)).toEqual({ status: 'Demonstrated', demonstratedInCourse: null });
      },
    );

    it.each(['AttemptedNotDemonstrated', 'Mastered'])('leaves out a tag whose status is %s and logs it once', status => {
      const { tags } = build({ competencies: [rca], tagStatuses: [tagStatus(41, status), tagStatus(PD, status)] });
      expect(tags.has(41)).toBe(false);
      expect(tags.has(PD)).toBe(false);
      expect(loggingService.logError).toHaveBeenCalledTimes(1);
      expect(loggingService.logError).toHaveBeenCalledWith(`Unknown competency status: ${status}`, undefined);
    });

    it('lets the last of two entries for one tag win', () => {
      const { tags } = build({
        competencies: [rca],
        tagStatuses: [tagStatus(41, 'PartiallyAttempted'), tagStatus(41, 'Demonstrated')],
      });
      expect(tags.get(41)?.status).toBe('Demonstrated');
    });

    it('ignores a status for a tag in no lineage', () => {
      expect(build({ competencies: [rca], tagStatuses: [tagStatus(999, 'Demonstrated')] }).tags.has(999)).toBe(false);
    });

    it('leaves out the tags of a competency with an unusable lineage', () => {
      const broken = { ...rca, id: 77, lineage: [] };
      expect(build({ competencies: [broken] }).tags.size).toBe(0);
    });

    it('keeps same-named tags of two taxonomies apart', () => {
      const a = makeCompetency(1, 1, ['Communication']);
      const b = makeCompetency(2, 2, ['Communication']);
      const { tags } = build({ competencies: [a, b], tagStatuses: [tagStatus(1, 'Demonstrated')] });
      expect(tags.get(1)?.status).toBe('Demonstrated');
      expect(tags.get(2)).toEqual(NONE);
    });
  });
});
