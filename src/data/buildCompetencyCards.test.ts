import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import { makeCompetency, makeGroupChain, makeOutline, makeResponse } from '@src/tests/competencyFixtures';
import type { CardNode, RawCompetency, RawTaxonomy } from '@src/data/types';

const outline = makeOutline({});
const taxonomy: RawTaxonomy = { id: 1, name: 'Skills' };

/** Builds sections from competencies; each competency gets groups unless `withoutGroups` names its id. */
const build = (competencies: RawCompetency[], taxonomies: RawTaxonomy[] = [taxonomy], withoutGroups: number[] = []) => (
  buildCompetencyCards(
    makeResponse({
      taxonomies,
      competencies,
      groups: makeGroupChain(competencies.map(c => c.id).filter(id => !withoutGroups.includes(id))),
    }),
    outline,
  )
);

/** A node reduced to its name, nesting, and whether it carries a tag id and groups. */
const shape = (node: CardNode): unknown => ({
  name: node.name,
  tagId: node.tagId,
  hasGroups: node.groups !== null,
  ...(node.children.length ? { children: node.children.map(shape) } : {}),
});

const only = (competencies: RawCompetency[], taxonomies?: RawTaxonomy[]) => {
  const sections = build(competencies, taxonomies);
  expect(sections).toHaveLength(1);
  return sections[0];
};

describe('buildCompetencyCards', () => {
  it('returns no sections for an empty response', () => {
    expect(buildCompetencyCards(makeResponse({}), outline)).toEqual([]);
  });

  it('makes a card for a top-level tag, with groups, no breadcrumb, and no rows', () => {
    const { cards } = only([makeCompetency(1, 1, ['Communication'])]);
    expect(cards).toHaveLength(1);
    expect(cards[0].breadcrumb).toEqual([]);
    expect(cards[0].heading.path).toEqual(['Communication']);
    expect(shape(cards[0].heading)).toEqual({ name: 'Communication', tagId: 1, hasGroups: true });
  });

  it('heads a card with the parent of a second-level tag and lists only tags with criteria', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(2, 1, ['Critical Thinking', 'Inference']),
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].breadcrumb).toEqual([]);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Critical Thinking',
      tagId: null,
      hasGroups: false,
      children: [
        { name: 'Analysis', tagId: 1, hasGroups: true },
        { name: 'Inference', tagId: 2, hasGroups: true },
      ],
    });
  });

  it('puts the ancestors of the heading in the breadcrumb', () => {
    const { cards } = only([makeCompetency(1, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis'])]);
    expect(cards).toHaveLength(1);
    expect(cards[0].breadcrumb).toEqual(['Problem Solving']);
    expect(cards[0].heading.path).toEqual(['Problem Solving', 'Problem Definition']);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Problem Definition',
      tagId: null,
      hasGroups: false,
      children: [{ name: 'Root Cause Analysis', tagId: 1, hasGroups: true }],
    });
  });

  it('heads the card of a level 6 tag with level 5 and breadcrumbs levels 1 to 4', () => {
    const lineage = ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6'];
    const { cards } = only([makeCompetency(1, 1, lineage)]);
    expect(cards[0].breadcrumb).toEqual(['Level 1', 'Level 2', 'Level 3', 'Level 4']);
    expect(cards[0].heading.name).toBe('Level 5');
    expect(cards[0].heading.children.map(c => c.name)).toEqual(['Level 6']);
  });

  it('lays out the description example as three cards in order of their first tag', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
      makeCompetency(3, 1, ['Communication']),
      makeCompetency(4, 1, ['Critical Thinking', 'Inference']),
    ]);
    expect(cards.map(c => c.heading.name)).toEqual(['Critical Thinking', 'Problem Definition', 'Communication']);
    expect(cards.map(c => c.breadcrumb)).toEqual([[], ['Problem Solving'], []]);
    expect(cards[0].heading.children.map(c => c.name)).toEqual(['Analysis', 'Inference']);
    expect(cards[1].heading.children.map(c => c.name)).toEqual(['Root Cause Analysis']);
    expect(cards[2].heading.children).toEqual([]);
  });

  it('orders rows and cards by the lowest competency index at or below them', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['B', 'B2']),
      makeCompetency(2, 1, ['A', 'A2']),
      makeCompetency(3, 1, ['B', 'B1']),
    ]);
    expect(cards.map(c => c.heading.name)).toEqual(['B', 'A']);
    expect(cards[0].heading.children.map(c => c.name)).toEqual(['B2', 'B1']);
  });

  it('merges a second-level tag and a deeper tag under the shared parent (Ref 2)', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Problem Solving', 'Strategy Selection']),
      makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].breadcrumb).toEqual([]);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Problem Solving',
      tagId: null,
      hasGroups: false,
      children: [
        { name: 'Strategy Selection', tagId: 1, hasGroups: true },
        {
          name: 'Problem Definition',
          tagId: null,
          hasGroups: false,
          children: [{ name: 'Root Cause Analysis', tagId: 2, hasGroups: true }],
        },
      ],
    });
  });

  it('keeps a tag with criteria as the heading when its child also has criteria', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Critical Thinking']),
      makeCompetency(2, 1, ['Critical Thinking', 'Analysis']),
    ]);
    expect(cards).toHaveLength(1);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Critical Thinking',
      tagId: 1,
      hasGroups: true,
      children: [{ name: 'Analysis', tagId: 2, hasGroups: true }],
    });
  });

  it('nests a deep tag under a top-level heading with criteria (Ref 1)', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Problem Solving']),
      makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
    ]);
    expect(cards).toHaveLength(1);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Problem Solving',
      tagId: 1,
      hasGroups: true,
      children: [{
        name: 'Problem Definition',
        tagId: null,
        hasGroups: false,
        children: [{ name: 'Root Cause Analysis', tagId: 2, hasGroups: true }],
      }],
    });
  });

  it('makes a tag with criteria that has a criteria child head its own card', () => {
    const { cards } = only([
      makeCompetency(1, 1, ['Problem Solving', 'Problem Definition']),
      makeCompetency(2, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].breadcrumb).toEqual(['Problem Solving']);
    expect(shape(cards[0].heading)).toEqual({
      name: 'Problem Definition',
      tagId: 1,
      hasGroups: true,
      children: [{ name: 'Root Cause Analysis', tagId: 2, hasGroups: true }],
    });
  });

  it('gives a tag without groups groups: null while keeping its tag id', () => {
    const [section] = build([makeCompetency(1, 1, ['Communication'])], [taxonomy], [1]);
    expect(section.cards[0].heading.tagId).toBe(1);
    expect(section.cards[0].heading.groups).toBeNull();
  });

  it('sorts sections by taxonomy name', () => {
    const sections = build(
      [makeCompetency(1, 1, ['Teamwork']), makeCompetency(2, 2, ['Ledgers'])],
      [{ id: 1, name: 'Workplace Skills' }, { id: 2, name: 'Accounting Standards' }],
    );
    expect(sections.map(s => s.name)).toEqual(['Accounting Standards', 'Workplace Skills']);
    expect(sections.map(s => s.taxonomyId)).toEqual([2, 1]);
  });

  it('carries the taxonomy name on a lone section', () => {
    const section = only([makeCompetency(1, 1, ['Communication'])]);
    expect(section.name).toBe('Skills');
    expect(section.taxonomyId).toBe(1);
  });

  it('makes one card per taxonomy for a same-named top-level tag, each with its own groups', () => {
    const sections = build(
      [makeCompetency(1, 1, ['Communication']), makeCompetency(2, 2, ['Communication'])],
      [{ id: 1, name: 'A' }, { id: 2, name: 'B' }],
    );
    expect(sections.map(s => s.cards.length)).toEqual([1, 1]);
    expect(sections.map(s => s.cards[0].heading.tagId)).toEqual([1, 2]);
    expect(sections[0].cards[0].heading.groups).not.toBe(sections[1].cards[0].heading.groups);
  });

  it('leaves out a competency with an empty lineage or an unknown taxonomy', () => {
    const { cards } = only([
      makeCompetency(1, 1, []),
      makeCompetency(2, 99, ['Orphan']),
      makeCompetency(3, 1, ['Communication']),
    ]);
    expect(cards.map(c => c.heading.name)).toEqual(['Communication']);
  });

  it('returns no section for a taxonomy without cards', () => {
    const sections = build([makeCompetency(1, 1, ['Communication'])], [taxonomy, { id: 2, name: 'Empty' }]);
    expect(sections.map(s => s.name)).toEqual(['Skills']);
  });
});
