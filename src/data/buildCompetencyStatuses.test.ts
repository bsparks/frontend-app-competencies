import { initializeMockApp } from '@openedx/frontend-base';

import { buildCompetencyStatuses } from '@src/data/buildCompetencyStatuses';
import { makeOutline, makeProgress, makeResponse, makeStatuses } from '@src/tests/competencyFixtures';
import type { ProgressScoresResponse, RawCriterion } from '@src/data/types';

const NOW = new Date('2026-12-10T12:00:00Z');

const criterion = (id: number, usageKey = 'usageKey'): RawCriterion => ({
  id, group_id: 3, object_id: usageKey, rule_type: 'Grade', rule_payload: { op: 'gte', value: 0.75, scale: 'percent' },
});

const AVAILABLE = { status: 'Available', percentGraded: null, masked: false };
const MASKED = { status: 'Available', percentGraded: null, masked: true };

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
  }: {
    criteria?: RawCriterion[];
    titles?: Record<string, string>;
    effectiveStarts?: Record<string, string | null>;
    statuses?: Record<number, string>;
    progress?: ProgressScoresResponse;
  } = {}) => buildCompetencyStatuses(
    makeResponse({ criteria }), makeOutline(titles, effectiveStarts), makeStatuses(statuses), progress, NOW,
  );

  it('shows Available when no status is stored', () => {
    expect(build().criteria.get(1)).toEqual(AVAILABLE);
  });

  it('shows Not Demonstrated without a score', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.6 }]);
    expect(build({ statuses: { 1: 'AttemptedNotDemonstrated' }, progress }).criteria.get(1))
      .toEqual({ status: 'AttemptedNotDemonstrated', percentGraded: null, masked: false });
  });

  it('shows Partially Attempted without a score', () => {
    expect(build({ statuses: { 1: 'PartiallyAttempted' } }).criteria.get(1))
      .toEqual({ status: 'PartiallyAttempted', percentGraded: null, masked: false });
  });

  it('carries the score on Demonstrated', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.95 }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1))
      .toEqual({ status: 'Demonstrated', percentGraded: 0.95, masked: false });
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
      .toEqual({ status: 'Demonstrated', percentGraded: null, masked: false });
  });

  it('masks a result the course hides', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.9, show_grades: false }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1)).toEqual(MASKED);
  });

  it('reads Available with no score when the course shows only the overall grade', () => {
    const progress = makeProgress([{
      block_key: 'usageKey', percent_graded: 0.95, show_grades: true, show_correctness: 'never_but_include_grade',
    }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1))
      .toEqual(MASKED);
  });

  it('masks a subsection missing from progress', () => {
    const progress = makeProgress([{ block_key: 'other' }]);
    expect(build({ statuses: { 1: 'Demonstrated' }, progress }).criteria.get(1)).toEqual(MASKED);
  });

  it('shows an unreleased subsection as Available and not masked', () => {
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
    expect(result.criteria.get(1)).toEqual({ status: 'Demonstrated', percentGraded: 0.95, masked: false });
  });

  it.each([null, 'not a date'])('treats a start of %p as released', start => {
    const result = build({ effectiveStarts: { usageKey: start }, statuses: { 1: 'Demonstrated' }, progress: makeProgress([]) });
    expect(result.criteria.get(1)).toEqual(MASKED);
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

  it('masks an unknown status on a hidden subsection without logging it', () => {
    const progress = makeProgress([{ block_key: 'usageKey', show_grades: false }]);
    expect(build({ statuses: { 1: 'Mastered' }, progress }).criteria.get(1)).toEqual(MASKED);
    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('gives each criterion on one subsection its own status', () => {
    const progress = makeProgress([{ block_key: 'usageKey', percent_graded: 0.85 }]);
    const result = build({
      criteria: [criterion(1), criterion(2)],
      statuses: { 1: 'Demonstrated', 2: 'AttemptedNotDemonstrated' },
      progress,
    });
    expect(result.criteria.get(1)).toEqual({ status: 'Demonstrated', percentGraded: 0.85, masked: false });
    expect(result.criteria.get(2)).toEqual({ status: 'AttemptedNotDemonstrated', percentGraded: null, masked: false });
  });

  it('uses the last of duplicate status entries', () => {
    const statuses = {
      student_competency_statuses: [],
      student_competency_criteria_statuses: [
        { criterion_id: 1, status: 'AttemptedNotDemonstrated' },
        { criterion_id: 1, status: 'Demonstrated' },
      ],
    };
    const result = buildCompetencyStatuses(
      makeResponse({ criteria: [criterion(1)] }),
      makeOutline({ usageKey: 'Quiz' }),
      statuses,
      makeProgress([{ block_key: 'usageKey', percent_graded: 0.5 }]),
      NOW,
    );
    expect(result.criteria.get(1)?.status).toBe('Demonstrated');
  });

  it('uses the last of duplicate status entries, even when it is lower', () => {
    const statuses = {
      student_competency_statuses: [],
      student_competency_criteria_statuses: [
        { criterion_id: 1, status: 'Demonstrated' },
        { criterion_id: 1, status: 'AttemptedNotDemonstrated' },
      ],
    };
    const result = buildCompetencyStatuses(
      makeResponse({ criteria: [criterion(1)] }),
      makeOutline({ usageKey: 'Quiz' }),
      statuses,
      makeProgress([{ block_key: 'usageKey', percent_graded: 0.5 }]),
      NOW,
    );
    expect(result.criteria.get(1)).toEqual({ status: 'AttemptedNotDemonstrated', percentGraded: null, masked: false });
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
});
