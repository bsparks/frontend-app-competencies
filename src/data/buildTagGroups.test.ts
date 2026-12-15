import { initializeMockApp } from '@openedx/frontend-base';

import { buildTagGroups } from '@src/data/buildTagGroups';
import { gradeRule, makeOutline, makeResponse } from '@src/tests/competencyFixtures';
import type { RawCriterion, RawGroup } from '@src/data/types';

const competency = { id: 1, name: 'Root Cause Analysis', external_id: null, lineage: [{ id: 1, name: 'Root Cause Analysis' }], taxonomy_id: 1 };

const group = (id: number, parentId: number | null, extra: Partial<RawGroup> = {}): RawGroup => ({
  id, tag_id: 1, parent_id: parentId, name: `Group ${id}`, logic_operator: null, ordering: 0, ...extra,
});

const criterion = (id: number, groupId: number, usageKey: string, rulePayload = gradeRule('gte', 0.75), ruleType = 'Grade'): RawCriterion => ({
  id, group_id: groupId, object_id: usageKey, rule_type: ruleType, rule_payload: rulePayload,
});

// Root 1 -> course-level 2 -> bottom-tier group 3 (plus whatever a test adds).
const base = [group(1, null), group(2, 1), group(3, 2)];

const build = (groups: RawGroup[], criteria: RawCriterion[], titles: Record<string, string>) => (
  buildTagGroups(makeResponse({ competencies: [competency], groups, criteria }), makeOutline(titles))
);

describe('buildTagGroups', () => {
  let loggingService: { logError: jest.Mock };

  beforeEach(() => {
    ({ loggingService } = initializeMockApp());
  });

  it('keys the result by competency id', () => {
    const result = build(base, [], {});
    expect([...result.keys()]).toEqual([1]);
  });

  it('orders visible subsections by outline position, not criterion order', () => {
    const criteria = [criterion(1, 3, 'b'), criterion(2, 3, 'a')];
    const box = build(base, criteria, { a: 'Quiz A', b: 'Quiz B' }).get(1)!.groups[0].ruleBoxes[0];
    expect(box.subsections.map(s => s.title)).toEqual(['Quiz A', 'Quiz B']);
  });

  it('walks sections in order, then each section\'s sequence ids', () => {
    const outline = {
      sections: [
        { id: 's1', title: 'S1', sequence_ids: ['c'] },
        { id: 's2', title: 'S2', sequence_ids: ['a', 'b'] },
      ],
      sequences: { a: { title: 'A' }, b: { title: 'B' }, c: { title: 'C' } },
    };
    const criteria = [criterion(1, 3, 'a'), criterion(2, 3, 'b'), criterion(3, 3, 'c')];
    const result = buildTagGroups(makeResponse({ competencies: [competency], groups: base, criteria }), outline);
    expect(result.get(1)!.groups[0].ruleBoxes[0].subsections.map(s => s.usageKey)).toEqual(['c', 'a', 'b']);
  });

  it('finds the course-level group as the root\'s first child by ordering, then id', () => {
    const groups = [
      group(1, null),
      group(2, 1, { ordering: 1 }),
      group(4, 1, { ordering: 0 }),
      group(3, 2),
      group(5, 4),
    ];
    const result = build(groups, [], {}).get(1)!;
    expect(result.groups.map(g => g.id)).toEqual([5]);
  });

  it('breaks an ordering tie between course-level groups by id', () => {
    const groups = [group(1, null), group(9, 1), group(2, 1), group(3, 2), group(10, 9)];
    expect(build(groups, [], {}).get(1)!.groups.map(g => g.id)).toEqual([3]);
  });

  it('gives three bottom-tier groups under an AND course-level group in ordering order', () => {
    const groups = [
      group(1, null),
      group(2, 1, { logic_operator: 'AND' }),
      group(3, 2, { ordering: 2 }),
      group(4, 2, { ordering: 0 }),
      group(5, 2, { ordering: 1 }),
    ];
    const result = build(groups, [], {}).get(1)!;
    expect(result.separator).toBe('AND');
    expect(result.groups.map(g => g.id)).toEqual([4, 5, 3]);
  });

  it('reads a null course-level logic operator as OR', () => {
    expect(build(base, [], {}).get(1)!.separator).toBe('OR');
  });

  it('reads an OR course-level logic operator as OR', () => {
    const groups = [group(1, null), group(2, 1, { logic_operator: 'OR' }), group(3, 2)];
    expect(build(groups, [], {}).get(1)!.separator).toBe('OR');
  });

  it.each([
    ['AND', 'all'],
    ['OR', 'any'],
    [null, 'any'],
  ] as const)('reads a bottom-tier %s logic operator as requires %s', (operator, requires) => {
    const groups = [group(1, null), group(2, 1), group(3, 2, { logic_operator: operator })];
    expect(build(groups, [], {}).get(1)!.groups[0].requires).toBe(requires);
  });

  it('puts criteria with the same rule in one box, and orders boxes by lowest criterion id', () => {
    const criteria = [
      criterion(3, 3, 'q2'),
      criterion(1, 3, 'final', gradeRule('gte', 0.9)),
      criterion(2, 3, 'q1'),
    ];
    const boxes = build(base, criteria, { q1: 'Quiz 1', q2: 'Quiz 2', final: 'Final Project' }).get(1)!.groups[0].ruleBoxes;
    expect(boxes.map(b => b.subsections.map(s => s.title))).toEqual([['Final Project'], ['Quiz 1', 'Quiz 2']]);
    expect(boxes[1].rule).toEqual({ ruleType: 'Grade', rulePayload: gradeRule('gte', 0.75) });
  });

  it('counts the criteria whose subsection is not in the outline as hidden', () => {
    const criteria = [1, 2, 3, 4].map(id => criterion(id, 3, id === 1 ? 'q1' : `gone-${id}`, gradeRule('gte', 0.8)));
    const boxes = build(base, criteria, { q1: 'Quiz 1' }).get(1)!.groups[0].ruleBoxes;
    expect(boxes).toHaveLength(1);
    expect(boxes[0].subsections).toHaveLength(1);
    expect(boxes[0].hiddenCriterionIds).toEqual([2, 3, 4]);
  });

  it('lists the ids of a rule box\'s hidden criteria in id order', () => {
    const criteria = [criterion(7, 3, 'gone-7'), criterion(5, 3, 'gone-5'), criterion(6, 3, 'q6')];
    const boxes = build(base, criteria, { q6: 'Quiz 6' }).get(1)!.groups[0].ruleBoxes;
    expect(boxes[0].hiddenCriterionIds).toEqual([5, 7]);
    expect(boxes[0].subsections.map(s => s.title)).toEqual(['Quiz 6']);
    const visible = build(base, [criterion(1, 3, 'q1')], { q1: 'Quiz 1' }).get(1)!.groups[0].ruleBoxes;
    expect(visible[0].hiddenCriterionIds).toEqual([]);
  });

  it('keeps a group whose criteria are all hidden, with no subsections', () => {
    const criteria = [criterion(1, 3, 'gone')];
    const result = build(base, criteria, {}).get(1)!;
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].ruleBoxes).toHaveLength(1);
    expect(result.groups[0].ruleBoxes[0].subsections).toEqual([]);
    expect(result.groups[0].ruleBoxes[0].hiddenCriterionIds).toEqual([1]);
  });

  it('keeps the rule box of a hidden subsection beside the box of a visible one', () => {
    const groups = [group(1, null), group(2, 1), group(3, 2, { logic_operator: 'AND' })];
    const criteria = [criterion(1, 3, 'q1', gradeRule('gte', 0.75)), criterion(2, 3, 'gone', gradeRule('gte', 0.9))];
    const result = build(groups, criteria, { q1: 'Quiz 1' }).get(1)!;
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].requires).toBe('all');
    const boxes = result.groups[0].ruleBoxes;
    expect(boxes).toHaveLength(2);
    expect(boxes[0].rule.rulePayload.value).toBe(0.75);
    expect(boxes[0].subsections.map(s => s.title)).toEqual(['Quiz 1']);
    expect(boxes[0].hiddenCriterionIds).toEqual([]);
    expect(boxes[1].rule.rulePayload.value).toBe(0.9);
    expect(boxes[1].subsections).toEqual([]);
    expect(boxes[1].hiddenCriterionIds).toEqual([2]);
  });

  it('leaves out a criterion whose group is not in the response, without throwing', () => {
    const criteria = [criterion(1, 99, 'q1'), criterion(2, 3, 'q1')];
    const boxes = build(base, criteria, { q1: 'Quiz 1' }).get(1)!.groups[0].ruleBoxes;
    expect(boxes.map(b => b.subsections.map(s => s.criterionId))).toEqual([[2]]);
  });

  it('leaves out a bottom-tier group whose parent is not in the response, without throwing', () => {
    const groups = [...base, group(4, 99)];
    const result = build(groups, [criterion(1, 4, 'q1')], { q1: 'Quiz 1' }).get(1)!;
    expect(result.groups.map(g => g.id)).toEqual([3]);
  });

  it('hides a criterion whose usage key a section lists but sequences lacks', () => {
    const outline = {
      sections: [{ id: 's1', title: 'S1', sequence_ids: ['missing', 'q1'] }],
      sequences: { q1: { title: 'Quiz 1' } },
    };
    const criteria = [criterion(1, 3, 'missing'), criterion(2, 3, 'q1')];
    const result = buildTagGroups(makeResponse({ competencies: [competency], groups: base, criteria }), outline);
    const box = result.get(1)!.groups[0].ruleBoxes[0];
    expect(box.subsections.map(s => s.usageKey)).toEqual(['q1']);
    expect(box.hiddenCriterionIds).toEqual([1]);
  });

  it('lists two criteria on one usage key with the same rule as two subsections', () => {
    const criteria = [criterion(1, 3, 'q1'), criterion(2, 3, 'q1')];
    const box = build(base, criteria, { q1: 'Quiz 1' }).get(1)!.groups[0].ruleBoxes[0];
    expect(box.subsections.map(s => s.criterionId)).toEqual([1, 2]);
    expect(box.subsections.map(s => s.usageKey)).toEqual(['q1', 'q1']);
  });

  it('shows an unrecognized rule as a box and logs it once for two criteria sharing it', () => {
    const payload = { op: 'between', value: 0.5, scale: 'percent' };
    const criteria = [criterion(1, 3, 'q1', payload), criterion(2, 3, 'q2', payload)];
    const boxes = build(base, criteria, { q1: 'Quiz 1', q2: 'Quiz 2' }).get(1)!.groups[0].ruleBoxes;
    expect(boxes).toHaveLength(1);
    expect(boxes[0].subsections).toHaveLength(2);
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('logs an unrecognized rule once when it sits in two bottom-tier groups', () => {
    const payload = { op: 'between', value: 0.5, scale: 'percent' };
    const groups = [...base, group(4, 2)];
    build(groups, [criterion(1, 3, 'q1', payload), criterion(2, 4, 'q1', payload)], { q1: 'Quiz 1' });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('logs each distinct unrecognized rule, and nothing for a recognized one', () => {
    const criteria = [
      criterion(1, 3, 'q1', { op: 'between', value: 0.5, scale: 'percent' }),
      criterion(2, 3, 'q1', { op: 'gte', value: 5, scale: 'points' }),
      criterion(3, 3, 'q1'),
    ];
    build(base, criteria, { q1: 'Quiz 1' });
    expect(loggingService.logError).toHaveBeenCalledTimes(2);
  });

  it('logs an unrecognized rule again on a later call', () => {
    const criteria = [criterion(1, 3, 'q1', { op: 'between', value: 0.5, scale: 'percent' })];
    build(base, criteria, { q1: 'Quiz 1' });
    build(base, criteria, { q1: 'Quiz 1' });
    expect(loggingService.logError).toHaveBeenCalledTimes(2);
  });
});
