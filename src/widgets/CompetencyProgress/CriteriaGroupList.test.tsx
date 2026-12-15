import { IntlProvider } from '@openedx/frontend-base';
import { render, screen, within } from '@testing-library/react';
import type { CriteriaGroup, CriterionStatus, RuleBox, Subsection, TagGroups } from '@src/data/types';
import CriteriaGroupList from './CriteriaGroupList';

const grade = (value: number) => ({ ruleType: 'Grade', rulePayload: { op: 'gte', value, scale: 'percent' } });
const sub = (criterionId: number, title: string, usageKey = `block-${criterionId}`): Subsection => (
  { criterionId, usageKey, title }
);
const box = (key: string, value: number, subsections: Subsection[], hiddenCount = 0): RuleBox => (
  { key, rule: grade(value), subsections, hiddenCount, hiddenCriterionIds: Array.from({ length: hiddenCount }, (_, i) => i + 1) }
);
const group = (id: number, requires: 'all' | 'any', ruleBoxes: RuleBox[]): CriteriaGroup => ({ id, requires, ruleBoxes });

const renderList = (tagGroups: TagGroups, statuses?: Map<number, CriterionStatus>) => render(
  <IntlProvider locale="en"><CriteriaGroupList tagGroups={tagGroups} statuses={statuses} /></IntlProvider>,
);

const status = (value: CriterionStatus['status'], percentGraded: number | null = null): CriterionStatus => (
  { status: value, percentGraded }
);

describe('CriteriaGroupList', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows an all-of group with its single rule on the group line', () => {
    renderList({ separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])])] });
    const line = screen.getByText('Complete all of the following at 80% or better');
    expect(line).toHaveClass('text-uppercase');
    expect(screen.queryByText('at 80% or better')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('listitem')).toHaveTextContent('Quiz 1');
  });

  it('puts a decorative icon before the group line but not before a rule line', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [box('a', 0.75, [sub(1, 'Quiz 1')]), box('b', 0.9, [sub(2, 'Final Project')])])],
    });
    const groupLine = screen.getByText('Complete all of the following');
    expect(groupLine.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('at 75% or better').querySelector('svg')).toBeNull();
    expect(screen.getByText('at 90% or better').querySelector('svg')).toBeNull();
    expect(screen.getAllByRole('img', { hidden: true })).toHaveLength(1);
  });

  it('leaves the last subsection of the last list without a bottom border, and keeps the others', () => {
    renderList({
      separator: 'AND',
      groups: [
        group(1, 'all', [box('a', 0.75, [sub(1, 'Quiz 1'), sub(2, 'Quiz 2')]), box('b', 0.9, [sub(3, 'Quiz 3')])]),
        group(2, 'all', [box('c', 0.8, [sub(4, 'Quiz 4'), sub(5, 'Quiz 5')])]),
      ],
    });
    ['Quiz 1', 'Quiz 2', 'Quiz 3', 'Quiz 4'].forEach(title => expect(screen.getByText(title).closest('li')).toHaveClass('border-bottom'));
    expect(screen.getByText('Quiz 5').closest('li')).not.toHaveClass('border-bottom');
  });

  it('leaves the hidden-subsections note, when it ends the last list, without a bottom border', () => {
    renderList({ separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')], 2)])] });
    expect(screen.getByText('Quiz 1').closest('li')).toHaveClass('border-bottom');
    expect(screen.getByText('2 more subsections that aren\'t visible to you')).not.toHaveClass('border-bottom');
  });

  it('keeps list semantics on each subsection list for Safari with VoiceOver', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [box('a', 0.75, [sub(1, 'Quiz 1')]), box('b', 0.9, [sub(2, 'Final Project')])])],
    });
    const lists = screen.getAllByRole('list');
    expect(lists).toHaveLength(2);
    // Paragon's `list-unstyled` sets `list-style: none`, which makes Safari drop the implicit list role.
    lists.forEach(list => expect(list).toHaveAttribute('role', 'list'));
  });

  it('shows an any-of group with its single rule on the group line', () => {
    renderList({ separator: 'AND', groups: [group(1, 'any', [box('a', 0.8, [sub(1, 'Quiz 1')])])] });
    expect(screen.getByText('Complete any of the following at 80% or better')).toBeInTheDocument();
  });

  it('gives each of several rule boxes its own rule line and subsections', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [
        box('a', 0.75, [sub(1, 'Quiz 1'), sub(2, 'Quiz 2')]),
        box('b', 0.9, [sub(3, 'Final Project')]),
      ])],
    });
    expect(screen.getByText('Complete all of the following')).toHaveClass('text-uppercase');
    const rule75 = screen.getByText('at 75% or better');
    const rule90 = screen.getByText('at 90% or better');
    expect(rule75).toHaveClass('text-uppercase');
    const list75 = within(rule75.parentElement as HTMLElement).getAllByRole('listitem');
    expect(list75.map(li => li.textContent)).toEqual(['Quiz 1', 'Quiz 2']);
    const list90 = within(rule90.parentElement as HTMLElement).getAllByRole('listitem');
    expect(list90.map(li => li.textContent)).toEqual(['Final Project']);
    expect(screen.queryByText('And')).not.toBeInTheDocument();
    expect(screen.queryByText('Or')).not.toBeInTheDocument();
  });

  it('heads an unrecognized rule in a multi-box group with an "Other requirements" line', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [
        box('a', 0.75, [sub(1, 'Quiz 1')]),
        { key: 'b', rule: { ruleType: 'Other', rulePayload: {} }, subsections: [sub(2, 'Final Project')], hiddenCount: 0, hiddenCriterionIds: [] },
      ])],
    });
    const rule75 = screen.getByText('at 75% or better');
    const other = screen.getByText('Other requirements');
    expect(other).toHaveClass('text-uppercase');
    const quizItem = screen.getByText('Quiz 1');
    const projectItem = screen.getByText('Final Project');
    // The line sits after Quiz 1's list and before Final Project's list.
    expect(rule75.compareDocumentPosition(quizItem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(quizItem.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(other.compareDocumentPosition(projectItem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(other.parentElement as HTMLElement).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['Final Project']);
  });

  it('shows just the group line for an unrecognized rule that is the only box', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [
        { key: 'a', rule: { ruleType: 'Other', rulePayload: {} }, subsections: [sub(1, 'Quiz 1')], hiddenCount: 0, hiddenCriterionIds: [] },
      ])],
    });
    expect(screen.getByText('Complete all of the following')).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('Quiz 1');
  });

  it('shows only the group line for a group without rule boxes', () => {
    renderList({ separator: 'AND', groups: [group(1, 'any', [])] });
    expect(screen.getByText('Complete any of the following')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  describe('separator', () => {
    const three = (separator: 'AND' | 'OR'): TagGroups => ({
      separator,
      groups: [1, 2, 3].map(id => group(id, 'all', [box(`k${id}`, 0.8, [sub(id, `Quiz ${id}`)])])),
    });

    it('puts "And" between groups', () => {
      renderList(three('AND'));
      expect(screen.getAllByText('And')).toHaveLength(2);
      expect(screen.queryByText('Or')).not.toBeInTheDocument();
    });

    it('puts "Or" between groups', () => {
      renderList(three('OR'));
      expect(screen.getAllByText('Or')).toHaveLength(2);
      expect(screen.queryByText('And')).not.toBeInTheDocument();
    });

    it('shows no separator for a single group', () => {
      renderList({ separator: 'OR', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])])] });
      expect(screen.queryByText('And')).not.toBeInTheDocument();
      expect(screen.queryByText('Or')).not.toBeInTheDocument();
    });
  });

  describe('hidden subsections', () => {
    it('notes how many more subsections are hidden after the visible ones', () => {
      renderList({ separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')], 3)])] });
      const items = screen.getAllByRole('listitem');
      expect(items).toHaveLength(2);
      expect(items[0]).toHaveTextContent('Quiz 1');
      expect(items[1]).toHaveTextContent('3 more subsections that aren\'t visible to you');
    });

    it('uses the singular for one hidden subsection when none are visible', () => {
      renderList({ separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [], 1)])] });
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByRole('listitem')).toHaveTextContent('1 more subsection that isn\'t visible to you');
    });
  });

  it('keeps the rule line of a hidden subsection, with only the note under it', () => {
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [box('a', 0.75, [sub(1, 'Quiz 1')]), box('b', 0.9, [], 1)])],
    });
    expect(screen.getByText('Complete all of the following')).toBeInTheDocument();
    const rule75 = screen.getByText('at 75% or better');
    expect(within(rule75.parentElement as HTMLElement).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['Quiz 1']);
    const rule90 = screen.getByText('at 90% or better');
    expect(within(rule90.parentElement as HTMLElement).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['1 more subsection that isn\'t visible to you']);
  });

  it('keeps a group whose subsections are all hidden between its neighbours', () => {
    renderList({
      separator: 'AND',
      groups: [
        group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])]),
        group(2, 'all', [box('b', 0.8, [], 2)]),
        group(3, 'all', [box('c', 0.8, [sub(3, 'Quiz 3')])]),
      ],
    });
    const lines = screen.getAllByText('Complete all of the following at 80% or better');
    expect(lines).toHaveLength(3);
    expect(screen.getAllByText('And')).toHaveLength(2);
    const items = within(lines[1].parentElement as HTMLElement).getAllByRole('listitem');
    expect(items.map(li => li.textContent)).toEqual(['2 more subsections that aren\'t visible to you']);
  });

  it('renders two criteria on the same subsection as two rows without key warnings', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    renderList({
      separator: 'AND',
      groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1', 'same-key'), sub(2, 'Quiz 1', 'same-key')])])],
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('breaks long text and renders no links', () => {
    renderList({
      separator: 'OR',
      groups: [
        group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')], 2)]),
        group(2, 'all', [box('b', 0.7, [sub(2, 'Quiz 2')]), box('c', 0.6, [sub(3, 'Quiz 3')])]),
      ],
    });
    [
      'Quiz 1',
      '2 more subsections that aren\'t visible to you',
      'Complete all of the following at 80% or better',
      'Or',
      'Complete all of the following',
      'at 70% or better',
    ].forEach(text => expect(screen.getByText(text)).toHaveClass('text-break'));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  describe('status ovals', () => {
    it('shows no oval when no statuses are passed', () => {
      renderList({ separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])])] });
      expect(screen.getByRole('listitem').textContent).toBe('Quiz 1');
    });

    it('shows the oval after the title in the row of its criterion', () => {
      renderList(
        { separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])])] },
        new Map([[1, status('PartiallyAttempted')]]),
      );
      const item = screen.getByRole('listitem');
      expect(item).toHaveTextContent('Quiz 1');
      expect(within(item).getByText('Partially Attempted')).toBeInTheDocument();
      const text = item.textContent as string;
      expect(text.indexOf('Quiz 1')).toBeLessThan(text.indexOf('Partially Attempted'));
    });

    it('shows the score of a Demonstrated row', () => {
      renderList(
        { separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')])])] },
        new Map([[1, status('Demonstrated', 0.95)]]),
      );
      expect(screen.getByRole('listitem').textContent).toMatch(/Quiz 1.*Demonstrated.*95%/);
    });

    it('shows no oval on a row without an entry while others have one', () => {
      renderList(
        { separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1'), sub(2, 'Quiz 2')])])] },
        new Map([[1, status('Available')]]),
      );
      const [first, second] = screen.getAllByRole('listitem');
      expect(first).toHaveTextContent('Available');
      expect(second.textContent).toBe('Quiz 2');
    });

    it('shows no oval on the placeholder row', () => {
      renderList(
        { separator: 'AND', groups: [group(1, 'all', [box('a', 0.8, [sub(1, 'Quiz 1')], 2)])] },
        new Map([[1, status('Available')]]),
      );
      const [, placeholder] = screen.getAllByRole('listitem');
      expect(placeholder.textContent).toBe('2 more subsections that aren\'t visible to you');
    });

    it('shows each row its own criterion status when one subsection sits under two rule boxes', () => {
      renderList(
        {
          separator: 'AND',
          groups: [group(1, 'all', [
            box('a', 0.8, [sub(1, 'Quiz 1', 'same-key')]),
            box('b', 0.9, [sub(2, 'Quiz 1', 'same-key')]),
          ])],
        },
        new Map([[1, status('Demonstrated', 0.9)], [2, status('AttemptedNotDemonstrated')]]),
      );
      const [first, second] = screen.getAllByRole('listitem');
      expect(first.textContent).toMatch(/Quiz 1.*Demonstrated.*90%/);
      expect(second.textContent).toMatch(/Quiz 1.*Not Demonstrated/);
      expect(second.textContent).not.toMatch(/Demonstrated.*Demonstrated/);
    });
  });
});
