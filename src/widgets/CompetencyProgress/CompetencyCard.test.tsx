import { IntlProvider } from '@openedx/frontend-base';
import {
  act, fireEvent, render, screen, within,
} from '@testing-library/react';
import type { CardNode, CompetencyCardData, TagGroups } from '@src/data/types';
import { collectUnexpectedConsoleErrors, stubResizeObserver } from '@src/tests/libraryTestNoise';
import CompetencyCard from './CompetencyCard';

let unexpectedErrors: unknown[][];

const groups = (rule = 0.8, title = 'Quiz 1'): TagGroups => ({
  separator: 'AND',
  groups: [{
    id: 1,
    requires: 'all',
    ruleBoxes: [{
      key: 'a',
      rule: { ruleType: 'Grade', rulePayload: { op: 'gte', value: rule, scale: 'percent' } },
      subsections: [{ criterionId: 1, usageKey: 'block-1', title }],
      hiddenCount: 0,
    }],
  }],
});
const GROUP_LINE_80 = 'Complete all of the following at 80% or better';
const GROUP_LINE_90 = 'Complete all of the following at 90% or better';

const node = (path: string[], overrides: Partial<CardNode> = {}): CardNode => ({
  path, name: path[path.length - 1], tagId: 100, hasCriteria: false, groups: null, children: [], ...overrides,
});

const renderCard = (card: CompetencyCardData) => render(
  <IntlProvider locale="en"><CompetencyCard card={card} /></IntlProvider>,
);

const follows = (first: HTMLElement, second: HTMLElement) => (
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
);

describe('CompetencyCard', () => {
  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserver();
  });

  afterEach(() => {
    try {
      expect(unexpectedErrors).toEqual([]);
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('shows a top-level tag with criteria as a level 3 heading with its icon label and group line', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['Communication'], { tagId: 1, hasCriteria: true, groups: groups() }),
    });
    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading).toHaveTextContent('Competency');
    expect(heading).toHaveTextContent('Communication');
    expect(within(heading).getByText('Competency')).toHaveClass('sr-only');
    expect(heading.textContent?.indexOf('Competency')).toBeLessThan(heading.textContent?.indexOf('Communication') as number);
    expect(screen.getByRole('heading', { name: 'Competency Communication' })).toBe(heading);
    expect(screen.getByText(GROUP_LINE_80)).toBeInTheDocument();
    expect(follows(heading, screen.getByText(GROUP_LINE_80))).toBe(true);
    expect(screen.getAllByText('Competency')).toHaveLength(1);
  });

  it('shows a heading with a tag id but no criteria with no icon label and one row per child', () => {
    renderCard({
      breadcrumb: ['Skills'],
      heading: node(['Skills', 'Communication'], {
        tagId: 7,
        hasCriteria: false,
        children: [
          node(['Skills', 'Communication', 'Writing'], { tagId: 2, hasCriteria: true, groups: groups(0.8) }),
          node(['Skills', 'Communication', 'Speaking'], { tagId: 3, hasCriteria: true, groups: groups(0.9) }),
        ],
      }),
    });
    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading).toHaveTextContent('Communication');
    expect(within(heading).queryByText('Competency')).not.toBeInTheDocument();
    const rows = screen.getAllByRole('heading', { level: 4 });
    expect(rows.map(row => row.textContent)).toEqual(['CompetencyWriting', 'CompetencySpeaking']);
    rows.forEach(row => expect(within(row).getByText('Competency')).toHaveClass('sr-only'));
    expect(screen.getAllByText('Competency')).toHaveLength(2);
    expect(follows(rows[0], screen.getByText(GROUP_LINE_80))).toBe(true);
    expect(follows(screen.getByText(GROUP_LINE_80), rows[1])).toBe(true);
    expect(follows(rows[1], screen.getByText(GROUP_LINE_90))).toBe(true);
  });

  it('shows the breadcrumb entries in order before the heading, with no tag name as a link', () => {
    renderCard({
      breadcrumb: ['Level 1', 'Level 2', 'Level 3', 'Level 4'],
      heading: node(['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Leaf'], { tagId: 1, hasCriteria: true, groups: groups() }),
    });
    const entries = ['Level 1', 'Level 2', 'Level 3', 'Level 4'].map(text => screen.getByText(text));
    const heading = screen.getByRole('heading', { level: 3 });
    entries.forEach(entry => expect(entry).toHaveClass('text-break'));
    expect(follows(entries[0], entries[1])).toBe(true);
    expect(follows(entries[1], entries[2])).toBe(true);
    expect(follows(entries[2], entries[3])).toBe(true);
    expect(follows(entries[3], heading)).toBe(true);
  });

  it('shows the breadcrumb on one line with separators hidden from assistive technology', () => {
    renderCard({
      breadcrumb: ['Level 1', 'Level 2', 'Level 3'],
      heading: node(['Level 1', 'Level 2', 'Level 3', 'Leaf'], { tagId: 1, hasCriteria: true, groups: groups() }),
    });
    const entries = ['Level 1', 'Level 2', 'Level 3'].map(text => screen.getByText(text));
    const line = entries[0].parentElement as HTMLElement;
    entries.forEach(entry => expect(entry.parentElement).toBe(line));
    const separators = Array.from(line.querySelectorAll('[aria-hidden="true"]'));
    expect(separators.map(separator => separator.textContent)).toEqual(['/', '/']);
    // The spaces around each separator stay outside the hidden elements, so a screen reader still pauses between entries.
    expect(line.textContent).toBe('Level 1 / Level 2 / Level 3');
  });

  it('puts the breadcrumb and the heading together in a header band above the group line', () => {
    renderCard({
      breadcrumb: ['Skills'],
      heading: node(['Skills', 'Communication'], { tagId: 1, hasCriteria: true, groups: groups() }),
    });
    const heading = screen.getByRole('heading', { level: 3 });
    const band = heading.parentElement as HTMLElement;
    expect(band).toHaveClass('border-bottom');
    expect(band).toContainElement(screen.getByText('Skills'));
    expect(band).not.toContainElement(screen.getByText(GROUP_LINE_80));
  });

  it('shows no breadcrumb line when the heading has no ancestors', () => {
    renderCard({ breadcrumb: [], heading: node(['Communication'], { tagId: 1, hasCriteria: true }) });
    const band = screen.getByRole('heading', { level: 3 }).parentElement as HTMLElement;
    expect(band.children).toHaveLength(1);
  });

  it('draws each row name as a pill that holds the icon and the name, with the label hidden visually', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], { children: [node(['A', 'Row'], { tagId: 2, hasCriteria: true })] }),
    });
    const heading = screen.getByRole('heading', { level: 4 });
    const pill = screen.getByText('Row').parentElement as HTMLElement;
    expect(pill).toHaveClass('rounded-pill');
    expect(heading).toContainElement(pill);
    expect(within(pill).getByText('Competency')).toHaveClass('sr-only');
    expect(pill.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('separates each row from the one above with a line, but not the first row from the header band', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], {
        children: [
          node(['A', 'First'], { tagId: 2, hasCriteria: true }),
          node(['A', 'Second'], { tagId: 3, hasCriteria: true, groups: groups() }),
        ],
      }),
    });
    const section = (name: string) => screen.getByRole('heading', { name: `Competency ${name}` }).parentElement;
    expect(section('First')).not.toHaveClass('border-top');
    expect(section('Second')).toHaveClass('border-top');
  });

  it('draws no line under a row without groups before its first nested row, but one before the next nested rows', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], {
        children: [node(['A', 'Parent'], {
          tagId: 2, hasCriteria: true,
          children: [
            node(['A', 'Parent', 'Nested 1'], { tagId: 3, hasCriteria: true }),
            node(['A', 'Parent', 'Nested 2'], { tagId: 4, hasCriteria: true }),
          ],
        })],
      }),
    });
    const section = (name: string) => screen.getByRole('heading', { name: `Competency ${name}` }).parentElement;
    expect(section('Nested 1')).not.toHaveClass('border-top');
    expect(section('Nested 2')).toHaveClass('border-top');
  });

  it('draws a line before the first nested row when its parent row has groups of its own', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], {
        children: [node(['A', 'Parent'], {
          tagId: 2, hasCriteria: true,
          groups: groups(),
          children: [node(['A', 'Parent', 'Nested'], { tagId: 3, hasCriteria: true })],
        })],
      }),
    });
    expect(screen.getByRole('heading', { name: 'Competency Nested' }).parentElement).toHaveClass('border-top');
  });

  it('separates the first row from the heading group line above it', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], { tagId: 1, hasCriteria: true, groups: groups(), children: [node(['A', 'First'], { tagId: 2, hasCriteria: true })] }),
    });
    expect(screen.getByRole('heading', { name: 'Competency First' }).parentElement).toHaveClass('border-top');
  });

  it('places the heading group line before a row without criteria, which holds a nested row', () => {
    const problem = node(['Critical Thinking', 'Problem Definition'], {
      children: [node(['Critical Thinking', 'Problem Definition', 'Root Cause Analysis'], {
        tagId: 3, hasCriteria: true, groups: groups(0.9, 'Quiz 2'),
      })],
    });
    renderCard({
      breadcrumb: [],
      heading: node(['Critical Thinking'], { tagId: 1, hasCriteria: true, groups: groups(), children: [problem] }),
    });
    const headingLine = screen.getByText(GROUP_LINE_80);
    const problemHeading = screen.getByRole('heading', { level: 4, name: 'Competency Problem Definition' });
    const rootCauseHeading = screen.getByRole('heading', { level: 5, name: 'Competency Root Cause Analysis' });
    expect(follows(headingLine, problemHeading)).toBe(true);
    expect(screen.getAllByText(/^Complete all of the following/)).toHaveLength(2);
    // Problem Definition has no group line of its own: the only group line after it is Root Cause Analysis's.
    expect(follows(problemHeading, rootCauseHeading)).toBe(true);
    expect(follows(problemHeading, screen.getByText(GROUP_LINE_90))).toBe(true);
    expect(follows(rootCauseHeading, screen.getByText(GROUP_LINE_90))).toBe(true);
    const indented = rootCauseHeading.closest('.pl-4') as HTMLElement;
    expect(indented).not.toBeNull();
    expect(indented).not.toContainElement(problemHeading);
    expect(indented.parentElement).toContainElement(problemHeading);
  });

  it('shows a row whose subsections are all hidden beside a row with a named subsection', () => {
    const hidden: TagGroups = {
      separator: 'AND',
      groups: [{
        id: 2,
        requires: 'all',
        ruleBoxes: [{
          key: 'h',
          rule: { ruleType: 'Grade', rulePayload: { op: 'gte', value: 0.9, scale: 'percent' } },
          subsections: [],
          hiddenCount: 1,
        }],
      }],
    };
    renderCard({
      breadcrumb: [],
      heading: node(['Critical Thinking'], {
        children: [
          node(['Critical Thinking', 'Analysis'], { tagId: 2, hasCriteria: true, groups: groups(0.8, 'Quiz 1') }),
          node(['Critical Thinking', 'Inference'], { tagId: 3, hasCriteria: true, groups: hidden }),
        ],
      }),
    });
    const analysis = screen.getByRole('heading', { level: 4, name: 'Competency Analysis' });
    const inference = screen.getByRole('heading', { level: 4, name: 'Competency Inference' });
    expect(follows(analysis, screen.getByText(GROUP_LINE_80))).toBe(true);
    expect(follows(screen.getByText('Quiz 1'), inference)).toBe(true);
    const inferenceLine = screen.getByText(GROUP_LINE_90);
    expect(follows(inference, inferenceLine)).toBe(true);
    const items = within(inferenceLine.parentElement as HTMLElement).getAllByRole('listitem');
    expect(items.map(li => li.textContent)).toEqual(['1 more subsection that isn\'t visible to you']);
  });

  it('keeps the deepest rows at level 6', () => {
    const names = ['r1', 'r2', 'r3', 'r4', 'r5'];
    const chain = names.reduceRight<CardNode | null>((child, _name, index) => node(
      ['A', ...names.slice(0, index + 1)],
      { children: child ? [child] : [] },
    ), null) as CardNode;
    renderCard({ breadcrumb: [], heading: node(['A'], { children: [chain] }) });
    const levels = names.map(name => Number(screen.getByRole('heading', { name: `Competency ${name}` }).tagName.slice(1)));
    expect(levels).toEqual([4, 5, 6, 6, 6]);
  });

  it('wraps row names rather than truncating them', () => {
    renderCard({
      breadcrumb: [],
      heading: node(['A'], { children: [node(['A', 'Row'], { tagId: 2, hasCriteria: true })] }),
    });
    expect(screen.getByText('Row')).toHaveClass('text-break');
  });

  it('truncates the heading name in a flex row that lets it shrink', () => {
    renderCard({ breadcrumb: [], heading: node(['Communication'], { tagId: 1, hasCriteria: true }) });
    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading).toHaveClass('d-flex');
    const name = screen.getByText('Communication');
    expect(name).toHaveClass('text-truncate', 'flex-grow-1');
    expect(heading).toContainElement(name);
  });

  it('gives each card a unique, valid HTML tooltip id even for awkward or repeated names', async () => {
    jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
    const heading = node(['Tags & "quotes" <b>', 'a b/c: 1.2'], { tagId: 1, hasCriteria: true });
    renderCard({ breadcrumb: [], heading });
    renderCard({ breadcrumb: [], heading });
    const names = screen.getAllByText('a b/c: 1.2');
    const ids: string[] = [];
    for (const name of names) {
      // Popper positions the tooltip in a microtask, so each hover runs inside an async act.
      await act(async () => {
        fireEvent.mouseEnter(name);
      });
      ids.push((document.querySelector('.tooltip') as HTMLElement).id);
      await act(async () => {
        fireEvent.mouseLeave(name);
        fireEvent.blur(name);
      });
    }
    expect(ids).toHaveLength(2);
    ids.forEach(id => expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/));
    expect(new Set(ids).size).toBe(2);
  });

  it('shows no link', () => {
    renderCard({
      breadcrumb: ['Skills'],
      heading: node(['Skills', 'Communication'], {
        tagId: 1, hasCriteria: true,
        groups: groups(),
        children: [node(['Skills', 'Communication', 'Writing'], { tagId: 2, hasCriteria: true, groups: groups(0.9) })],
      }),
    });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
