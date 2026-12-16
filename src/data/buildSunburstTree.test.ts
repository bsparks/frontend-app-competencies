import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import {
  ancestorId, bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import type {
  CompetencyStatuses, CriterionStatus, DisplayStatus, RawCriterion, RawGroup, SunburstNode, SunburstTagNode, SunburstTree, TagStatus,
} from '@src/data/types';

const TAU = 2 * Math.PI;

const taxonomies = [{ id: 1, name: 'Workplace Skills' }];

const noStatuses: CompetencyStatuses = { criteria: new Map(), tags: new Map() };

const criterion = (id: number, tagId: number, usageKey: string, rulePayload = gradeRule('gte', 0.75)): RawCriterion => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: 'Grade', rule_payload: rulePayload,
});

/** Builds the tree of the only taxonomy; every usage key in `keys` is in the outline, in that order. */
const build = (
  competencies: ReturnType<typeof makeCompetency>[],
  { groups = [], criteria = [], keys = [], statuses = noStatuses }: {
    groups?: RawGroup[]; criteria?: RawCriterion[]; keys?: string[]; statuses?: CompetencyStatuses;
  } = {},
): SunburstTree => {
  const outline = makeOutline(Object.fromEntries(keys.map(key => [key, key])));
  const [section] = buildCompetencyCards(makeResponse({ taxonomies, competencies, groups, criteria }), outline);
  return buildSunburstTree(section, statuses);
};

const node = (tree: SunburstTree, id: string): SunburstNode => {
  const found = tree.nodes.find(candidate => candidate.id === id);
  expect(found).toBeDefined();
  return found!;
};

const tagNode = (tree: SunburstTree, id: string): SunburstTagNode => {
  const found = node(tree, id);
  expect(found.kind).toBe('tag');
  return found as SunburstTagNode;
};

const tagNodes = (tree: SunburstTree): SunburstTagNode[] => tree.nodes.filter(
  (candidate): candidate is SunburstTagNode => candidate.kind === 'tag',
);

const expectSpan = (found: SunburstNode, start: number, end: number) => {
  expect(found.startAngle).toBeCloseTo(start);
  expect(found.endAngle).toBeCloseTo(end);
};

const tagId = (...path: string[]) => `tag-${ancestorId(...path)}`;
const ids = (tree: SunburstTree, kind: SunburstNode['kind']) => tree.nodes.filter(n => n.kind === kind).map(n => n.id);

const criterionStatus = (status: DisplayStatus): CriterionStatus => ({ status, percentGraded: null });
const tagStatus = (status: TagStatus['status']): TagStatus => ({ status, demonstratedInCourse: null });

describe('buildSunburstTree', () => {
  it('gives each card heading an equal share in card order', () => {
    const tree = build([
      makeCompetency(1, 1, ['Communication']),
      makeCompetency(2, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(3, 1, ['Critical Thinking', 'Inference']),
      makeCompetency(4, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
    ]);
    const headings = tagNodes(tree).filter(n => n.ring === 0);
    expect(headings.map(n => n.id)).toEqual(['tag-1', tagId('Critical Thinking'), tagId('Problem Solving', 'Problem Definition')]);
    expectSpan(headings[0], 0, TAU / 3);
    expectSpan(headings[1], TAU / 3, (2 * TAU) / 3);
    expectSpan(headings[2], (2 * TAU) / 3, TAU);
    expect(tagNodes(tree).filter(n => n.ring === 1).map(n => n.id)).toEqual(['tag-2', 'tag-3', 'tag-4']);
    expect(tree.nodes.some(n => n.id === tagId('Problem Solving'))).toBe(false);
    expect(tree.tagRingCount).toBe(2);
  });

  it('extends a tag with no rows over its whole angle', () => {
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      { groups: makeGroupChain([1]), criteria: [criterion(1, 1, 'a')], keys: ['a'] },
    );
    const communication = tagNode(tree, 'tag-1');
    expect(communication.ownEndAngle).toBeCloseTo(communication.endAngle);
  });

  it('draws only the card\'s own levels of a deep taxonomy', () => {
    const tree = build([makeCompetency(6, 1, ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6'])]);
    expect(ids(tree, 'tag')).toEqual([tagId('Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'), 'tag-6']);
    expect(tagNodes(tree).map(n => n.ring)).toEqual([0, 1]);
    expectSpan(tree.nodes[0], 0, TAU);
  });

  it('draws a merged card\'s rows for tags without criteria', () => {
    const problemDefinition = tagId('Problem Solving', 'Problem Definition');
    const tree = build([
      makeCompetency(1, 1, ['Problem Solving', 'Strategy Selection']),
      makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
    ]);
    expect(tagNodes(tree).map(n => [n.id, n.ring])).toEqual([
      [tagId('Problem Solving'), 0], ['tag-1', 1], [problemDefinition, 1], ['tag-2', 2],
    ]);
    expectSpan(node(tree, 'tag-1'), 0, Math.PI);
    expectSpan(node(tree, problemDefinition), Math.PI, TAU);
    expectSpan(node(tree, 'tag-2'), Math.PI, TAU);
    const strategySelection = tagNode(tree, 'tag-1');
    expect(strategySelection.ownEndAngle).toBeCloseTo(Math.PI);
  });

  it('draws six tag rings without a cap', () => {
    const chain = ['Problem Solving', 'Problem Definition', 'Level 3', 'Level 4', 'Level 5'];
    const tree = build([
      makeCompetency(1, 1, ['Problem Solving', 'Strategy Selection']),
      makeCompetency(2, 1, [...chain, 'Level 6 A']),
      makeCompetency(3, 1, [...chain, 'Level 6 B']),
    ]);
    expect(tree.tagRingCount).toBe(6);
    expect(tagNodes(tree).map(n => n.ring)).toEqual([0, 1, 1, 2, 3, 4, 5, 5]);
    expectSpan(node(tree, tagId(...chain.slice(0, 3))), Math.PI, TAU);
    expectSpan(node(tree, tagId(...chain.slice(0, 4))), Math.PI, TAU);
    expectSpan(node(tree, tagId(...chain)), Math.PI, TAU);
    expectSpan(node(tree, 'tag-2'), Math.PI, 1.5 * Math.PI);
    expectSpan(node(tree, 'tag-3'), 1.5 * Math.PI, TAU);
  });

  it('splits a parent\'s angle equally among its children', () => {
    const tree = build(
      [
        makeCompetency(1, 1, ['Critical Thinking', 'Analysis']),
        makeCompetency(2, 1, ['Critical Thinking', 'Inference']),
        makeCompetency(3, 1, ['Communication']),
      ],
      {
        groups: makeGroupChain([1, 2, 3]),
        criteria: [
          criterion(1, 1, 'a'), criterion(2, 1, 'b'), criterion(3, 1, 'c'),
          criterion(4, 2, 'd'),
          criterion(5, 3, 'e'), criterion(6, 3, 'f'),
        ],
        keys: ['a', 'b', 'c', 'd', 'e', 'f'],
      },
    );
    expectSpan(node(tree, tagId('Critical Thinking')), 0, Math.PI);
    expectSpan(node(tree, 'tag-3'), Math.PI, TAU);
    expectSpan(node(tree, 'tag-1'), 0, Math.PI / 2);
    expectSpan(node(tree, 'tag-2'), Math.PI / 2, Math.PI);
    expectSpan(node(tree, 'criterion-1'), 0, Math.PI / 6);
    expectSpan(node(tree, 'criterion-2'), Math.PI / 6, Math.PI / 3);
    expectSpan(node(tree, 'criterion-3'), Math.PI / 3, Math.PI / 2);
    expectSpan(node(tree, 'criterion-4'), Math.PI / 2, Math.PI);
    expectSpan(node(tree, 'criterion-5'), Math.PI, 1.5 * Math.PI);
    expectSpan(node(tree, 'criterion-6'), 1.5 * Math.PI, TAU);
  });

  it('gives each of 40 subsections its own equal segment', () => {
    const numbers = Array.from({ length: 40 }, (_, i) => i + 1);
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: makeGroupChain([1]),
        criteria: numbers.map(n => criterion(n, 1, `k${n}`)),
        keys: numbers.map(n => `k${n}`),
      },
    );
    const subsections = tree.nodes.filter(n => n.kind === 'subsection');
    expect(subsections).toHaveLength(40);
    subsections.forEach((subsection, i) => expectSpan(subsection, (i * TAU) / 40, ((i + 1) * TAU) / 40));
  });

  it('orders a tag\'s subsections by group, rule box, named, then hidden', () => {
    const secondGroup: RawGroup = { id: 99, tag_id: 1, parent_id: 12, name: 'Group B', logic_operator: 'AND', ordering: 1 };
    const inSecondGroup = { ...criterion(14, 1, 'q3'), group_id: 99 };
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: [...makeGroupChain([1]), secondGroup],
        criteria: [
          criterion(10, 1, 'q2', gradeRule('gte', 0.5)),
          criterion(11, 1, 'gone-1', gradeRule('gte', 0.5)),
          criterion(12, 1, 'gone-2', gradeRule('gte', 0.9)),
          criterion(13, 1, 'q1', gradeRule('gte', 0.9)),
          inSecondGroup,
        ],
        keys: ['q1', 'q2', 'q3'],
      },
    );
    expect(ids(tree, 'subsection')).toEqual(['criterion-10', 'criterion-11', 'criterion-13', 'criterion-12', 'criterion-14']);
  });

  it('gives every hidden subsection an Available node with its own id', () => {
    const emptyGroup: RawGroup = { id: 98, tag_id: 1, parent_id: 12, name: 'Empty', logic_operator: 'AND', ordering: 1 };
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: [...makeGroupChain([1]), emptyGroup],
        criteria: [criterion(1, 1, 'gone-1'), criterion(2, 1, 'gone-2')],
      },
    );
    expect(tree.nodes.filter(n => n.kind === 'subsection').map(n => [n.id, n.status])).toEqual([
      ['criterion-1', 'Available'], ['criterion-2', 'Available'],
    ]);
    expectSpan(node(tree, 'criterion-2'), Math.PI, TAU);
  });

  it('draws a hidden subsection as Available whatever the statuses map holds', () => {
    const emptyGroup: RawGroup = { id: 98, tag_id: 1, parent_id: 12, name: 'Empty', logic_operator: 'AND', ordering: 1 };
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: [...makeGroupChain([1]), emptyGroup],
        criteria: [criterion(1, 1, 'gone-1')],
        statuses: { criteria: new Map([[1, criterionStatus('Demonstrated')]]), tags: new Map() },
      },
    );
    expect(node(tree, 'criterion-1').status).toBe('Available');
  });

  it('reads each node\'s status from the maps and defaults to Available', () => {
    const problemDefinition = tagId('Problem Solving', 'Problem Definition');
    const tree = build(
      [
        makeCompetency(1, 1, ['Problem Solving', 'Strategy Selection']),
        makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
      ],
      {
        groups: makeGroupChain([1]),
        criteria: [1, 2, 3, 4, 5].map(n => criterion(n, 1, `k${n}`)),
        keys: ['k1', 'k2', 'k3', 'k4', 'k5'],
        statuses: {
          criteria: new Map([
            [1, criterionStatus('Available')],
            [2, criterionStatus('PartiallyAttempted')],
            [3, criterionStatus('AttemptedNotDemonstrated')],
            [4, criterionStatus('Demonstrated')],
          ]),
          tags: new Map([[1, tagStatus('PartiallyAttempted')], [ancestorId('Problem Solving', 'Problem Definition'), tagStatus('Demonstrated')]]),
        },
      },
    );
    const statusOf = (id: string) => node(tree, id).status;
    expect(statusOf(tagId('Problem Solving'))).toBe('Available');
    expect(statusOf('tag-1')).toBe('PartiallyAttempted');
    expect(statusOf(problemDefinition)).toBe('Demonstrated');
    expect(['criterion-1', 'criterion-2', 'criterion-3', 'criterion-4', 'criterion-5'].map(statusOf)).toEqual([
      'Available', 'PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated', 'Available',
    ]);
  });

  it('gives a subsection under two competencies one node per criterion', () => {
    const tree = build(
      [makeCompetency(1, 1, ['Communication']), makeCompetency(2, 1, ['Writing'])],
      {
        groups: makeGroupChain([1, 2]),
        criteria: [criterion(1, 1, 'shared'), criterion(2, 2, 'shared')],
        keys: ['shared'],
        statuses: {
          criteria: new Map([[1, criterionStatus('Demonstrated')], [2, criterionStatus('AttemptedNotDemonstrated')]]),
          tags: new Map(),
        },
      },
    );
    expect(node(tree, 'criterion-1').status).toBe('Demonstrated');
    expect(node(tree, 'criterion-2').status).toBe('AttemptedNotDemonstrated');
  });

  it('places a heading\'s own subsections before its rows', () => {
    const problemDefinition = tagId('Problem Solving', 'Problem Definition');
    const tree = build(
      [
        makeCompetency(1, 1, ['Problem Solving']),
        makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
      ],
      {
        groups: makeGroupChain([1, 2]),
        criteria: [criterion(1, 1, 'a'), criterion(2, 1, 'b'), criterion(3, 2, 'c')],
        keys: ['a', 'b', 'c'],
      },
    );
    expect(tree.nodes.map(n => n.id)).toEqual([
      'tag-1', 'criterion-1', 'criterion-2', problemDefinition, 'tag-2', 'criterion-3',
    ]);
    const heading = tagNode(tree, 'tag-1');
    expect(heading.ownEndAngle).toBeCloseTo((2 * TAU) / 3);
    expectSpan(node(tree, problemDefinition), (2 * TAU) / 3, TAU);
  });

  it('gives each node its ancestors, outermost first', () => {
    const tree = build(
      [makeCompetency(1, 1, ['Critical Thinking', 'Analysis'])],
      { groups: makeGroupChain([1]), criteria: [criterion(1, 1, 'a')], keys: ['a'] },
    );
    const heading = tagId('Critical Thinking');
    expect(tagNode(tree, heading).ancestorIds).toEqual([]);
    expect(tagNode(tree, 'tag-1').ancestorIds).toEqual([heading]);
    expect(node(tree, 'criterion-1').ancestorIds).toEqual([heading, 'tag-1']);
  });

  it('attaches the card node and the tag status entry', () => {
    const analysis = tagStatus('Demonstrated');
    const tree = build(
      [makeCompetency(1, 1, ['Critical Thinking', 'Analysis'])],
      { statuses: { criteria: new Map(), tags: new Map([[1, analysis]]) } },
    );
    const withEntry = tagNode(tree, 'tag-1');
    expect(withEntry.card.name).toBe('Analysis');
    expect(withEntry.entry).toBe(analysis);
    const withoutEntry = tagNode(tree, tagId('Critical Thinking'));
    expect(withoutEntry.card.name).toBe('Critical Thinking');
    expect(withoutEntry.entry).toBeNull();
    expect(withoutEntry.status).toBe('Available');
  });

  it('attaches the title and criterion entry of a named subsection', () => {
    const entry = criterionStatus('PartiallyAttempted');
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: makeGroupChain([1]),
        criteria: [criterion(1, 1, 'a'), criterion(2, 1, 'b')],
        keys: ['a', 'b'],
        statuses: { criteria: new Map([[1, entry]]), tags: new Map() },
      },
    );
    expect(node(tree, 'criterion-1')).toMatchObject({ title: 'a', entry });
    expect(node(tree, 'criterion-2')).toMatchObject({ title: 'b', entry: null });
  });

  it('gives a hidden subsection no title and no entry', () => {
    const tree = build(
      [makeCompetency(1, 1, ['Communication'])],
      {
        groups: makeGroupChain([1]),
        criteria: [criterion(1, 1, 'gone')],
        statuses: { criteria: new Map([[1, criterionStatus('Demonstrated')]]), tags: new Map() },
      },
    );
    expect(node(tree, 'criterion-1')).toMatchObject({ title: null, entry: null });
  });

  it('treats a tag with criteria but no groups as a leaf', () => {
    const tree = build([makeCompetency(1, 1, ['Communication'])]);
    expect(tree.nodes.map(n => n.kind)).toEqual(['tag']);
    expect(tagNode(tree, 'tag-1').ownEndAngle).toBeCloseTo(TAU);
  });
});
