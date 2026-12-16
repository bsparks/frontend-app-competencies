import { initializeMockApp } from '@openedx/frontend-base';

import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import { buildSunburstTooltip, sunburstLitIds } from '@src/data/sunburstTooltip';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import type {
  CompetencyStatuses, CriterionStatus, RawCriterion, RawGroup, SunburstNode, SunburstTree, TagStatus,
} from '@src/data/types';

const taxonomies = [{ id: 1, name: 'Workplace Skills' }];

const noStatuses: CompetencyStatuses = { criteria: new Map(), tags: new Map() };

const criterion = (
  id: number, tagId: number, usageKey: string, rulePayload = gradeRule('gte', 0.8), ruleType = 'Grade',
): RawCriterion => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: ruleType, rule_payload: rulePayload,
});

/** Builds the tree of the only taxonomy; every usage key in `keys` is in the outline, in that order. */
const build = (
  competencies: ReturnType<typeof makeCompetency>[],
  { groups = [], criteria = [], keys = [], statuses = noStatuses }: {
    groups?: RawGroup[]; criteria?: RawCriterion[]; keys?: string[]; statuses?: CompetencyStatuses;
  } = {},
): SunburstTree => {
  const outline = makeOutline(Object.fromEntries(keys.map(key => [key, `Title ${key}`])));
  const [section] = buildCompetencyCards(makeResponse({ taxonomies, competencies, groups, criteria }), outline);
  return buildSunburstTree(section, statuses);
};

const node = (tree: SunburstTree, id: string): SunburstNode => {
  const found = tree.nodes.find(candidate => candidate.id === id);
  expect(found).toBeDefined();
  return found!;
};

const tooltip = (tree: SunburstTree, id: string) => buildSunburstTooltip(node(tree, id), tree.nodes);

/** The bottom-tier group of competency `tagId` with its logic operator replaced. */
const withOperator = (tagId: number, operator: 'AND' | 'OR' | null): RawGroup[] => makeGroupChain([tagId]).map(
  group => (group.id === bottomTierGroupId(tagId) ? { ...group, logic_operator: operator } : group),
);

const criterionStatus = (status: CriterionStatus['status']): CriterionStatus => ({ status, percentGraded: null });
const tagStatus = (status: TagStatus['status']): TagStatus => ({ status, demonstratedInCourse: null });

describe('sunburstLitIds', () => {
  // Critical Thinking (1) has Analysis (2: criteria 1, 3) and Inference (3: criterion 4); Communication (4) has criterion 5.
  const tree = build(
    [
      makeCompetency(2, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(3, 1, ['Critical Thinking', 'Inference']),
      makeCompetency(4, 1, ['Communication']),
    ],
    {
      groups: makeGroupChain([2, 3, 4]),
      criteria: [criterion(1, 2, 'quiz-1'), criterion(3, 2, 'quiz-3'), criterion(4, 3, 'quiz-3'), criterion(5, 4, 'quiz-2')],
      keys: ['quiz-1', 'quiz-2', 'quiz-3'],
    },
  );
  const heading = tree.nodes.find(n => n.kind === 'tag' && n.card.name === 'Critical Thinking')!.id;
  const lit = (id: string) => [...sunburstLitIds(tree.nodes, id)].sort();

  it('lights a heading and everything under it', () => {
    expect(lit(heading)).toEqual([heading, 'tag-2', 'tag-3', 'criterion-1', 'criterion-3', 'criterion-4'].sort());
  });

  it('lights a tag, its ancestors, and its own subsections', () => {
    expect(lit('tag-2')).toEqual([heading, 'tag-2', 'criterion-1', 'criterion-3'].sort());
  });

  it('lights a subsection and its ancestors only', () => {
    expect(lit('criterion-3')).toEqual([heading, 'tag-2', 'criterion-3'].sort());
  });

  it('lights only an id that is not in the nodes', () => {
    expect(lit('tag-999')).toEqual(['tag-999']);
  });
});

describe('buildSunburstTooltip', () => {
  beforeEach(() => {
    initializeMockApp();
  });

  describe('for a competency', () => {
    it('names the competency and reads its status from the entry', () => {
      const statuses = { criteria: new Map(), tags: new Map([[1, tagStatus('PartiallyAttempted')]]) };
      const tree = build([makeCompetency(1, 1, ['Communication'])], { statuses });
      expect(tooltip(tree, 'tag-1')).toMatchObject({ kind: 'competency', name: 'Communication', status: 'PartiallyAttempted' });
    });

    it('has a null status without an entry', () => {
      const tree = build([makeCompetency(1, 1, ['Communication'])]);
      expect(tooltip(tree, 'tag-1')).toMatchObject({ status: null });
    });

    it('counts hidden subsections and lists their statuses as Available, in node order', () => {
      const statuses = {
        criteria: new Map([[1, criterionStatus('Demonstrated')], [4, criterionStatus('PartiallyAttempted')]]),
        tags: new Map(),
      };
      const tree = build(
        [makeCompetency(1, 1, ['Communication'])],
        {
          groups: makeGroupChain([1]),
          criteria: [criterion(1, 1, 'a'), criterion(2, 1, 'x'), criterion(3, 1, 'y'), criterion(4, 1, 'b')],
          keys: ['a', 'b'],
          statuses,
        },
      );
      expect(tooltip(tree, 'tag-1')).toMatchObject({
        count: 4, iconStatuses: ['Demonstrated', 'PartiallyAttempted', 'Available', 'Available'],
      });
    });

    it.each([[12, 12], [13, null]])('with %i subsections lists %s icon statuses', (total, listed) => {
      const ids = Array.from({ length: total }, (_, i) => i + 1);
      const tree = build(
        [makeCompetency(1, 1, ['Communication'])],
        {
          groups: makeGroupChain([1]),
          criteria: ids.map(i => criterion(i, 1, `k${i}`)),
          keys: ids.map(i => `k${i}`),
        },
      );
      const content = tooltip(tree, 'tag-1');
      expect(content).toMatchObject({ count: total });
      expect(content.kind === 'competency' && content.iconStatuses?.length).toEqual(listed ?? undefined);
      expect(content.kind === 'competency' && content.iconStatuses === null).toBe(listed === null);
    });

    it('reads zero assignments for a tag with no groups and no rows', () => {
      const tree = build([makeCompetency(1, 1, ['Communication'])]);
      expect(tooltip(tree, 'tag-1')).toMatchObject({ count: 0, rule: null, iconStatuses: [] });
    });

    describe('rule', () => {
      const gte = gradeRule('gte', 0.8);
      const rule = (payload: Record<string, unknown>, ruleType = 'Grade') => ({ ruleType, rulePayload: payload });
      const oneTag = [makeCompetency(1, 1, ['Communication'])];
      const twoCriteria = (second: RawCriterion) => [criterion(1, 1, 'a'), second];
      const parentWithRows = [
        makeCompetency(1, 1, ['Parent']),
        makeCompetency(2, 1, ['Parent', 'Child']),
      ];

      it.each([
        ['one any-group at gte 0.8', oneTag, withOperator(1, 'OR'), [criterion(1, 1, 'a'), criterion(2, 1, 'b')], { requires: 'any', rule: rule(gte) }],
        ['one all-group at gte 0.8', oneTag, withOperator(1, 'AND'), [criterion(1, 1, 'a'), criterion(2, 1, 'b')], { requires: 'all', rule: rule(gte) }],
        ['a single criterion in an any-group', oneTag, withOperator(1, null), [criterion(1, 1, 'a')], { requires: 'any', rule: rule(gte) }],
        ['all at lte 0.4', oneTag, withOperator(1, 'AND'), [criterion(1, 1, 'a', gradeRule('lte', 0.4))], { requires: 'all', rule: rule(gradeRule('lte', 0.4)) }],
        ['all at eq 1', oneTag, withOperator(1, 'AND'), [criterion(1, 1, 'a', gradeRule('eq', 1))], { requires: 'all', rule: rule(gradeRule('eq', 1)) }],
        ['one group with two different rules', oneTag, withOperator(1, 'AND'), twoCriteria(criterion(2, 1, 'b', gradeRule('lte', 0.4))), null],
        [
          'two groups',
          oneTag,
          [
            ...makeGroupChain([1]),
            { id: 14, tag_id: 1, parent_id: 12, name: 'Group 2', logic_operator: 'AND' as const, ordering: 1 },
          ],
          [criterion(1, 1, 'a'), { ...criterion(2, 1, 'b'), group_id: 14 }],
          null,
        ],
        ['one unrecognized rule', oneTag, withOperator(1, 'AND'), [criterion(1, 1, 'a', { kind: 'x' }, 'Other')], null],
        [
          'child rows',
          parentWithRows,
          makeGroupChain([2]),
          [criterion(1, 2, 'a')],
          null,
        ],
        [
          'child rows and its own single-rule group',
          parentWithRows,
          makeGroupChain([1, 2]),
          [criterion(1, 1, 'a'), criterion(2, 2, 'b')],
          null,
        ],
      ])('is correct for %s', (_name, competencies, groups, criteria, expected) => {
        const tree = build(competencies, { groups, criteria, keys: ['a', 'b'] });
        const content = tooltip(tree, 'tag-1');
        expect(content.kind === 'competency' && content.rule).toEqual(expected);
      });
    });
  });

  describe('for a subsection', () => {
    const tree = (statuses: CompetencyStatuses) => build(
      [makeCompetency(1, 1, ['Communication'])],
      { groups: makeGroupChain([1]), criteria: [criterion(1, 1, 'a'), criterion(2, 1, 'hidden')], keys: ['a'], statuses },
    );

    it('gives its title and entry', () => {
      const entry = { status: 'Demonstrated' as const, percentGraded: 90 };
      expect(tooltip(tree({ criteria: new Map([[1, entry]]), tags: new Map() }), 'criterion-1'))
        .toEqual({ kind: 'subsection', name: 'Title a', status: entry });
    });

    it('has a null status without an entry', () => {
      expect(tooltip(tree(noStatuses), 'criterion-1')).toEqual({ kind: 'subsection', name: 'Title a', status: null });
    });

    it('reveals nothing for a hidden subsection', () => {
      expect(tooltip(tree(noStatuses), 'criterion-2')).toEqual({ kind: 'hidden' });
    });
  });
});
