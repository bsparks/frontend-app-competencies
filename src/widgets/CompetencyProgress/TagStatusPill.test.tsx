import { screen, within } from '@testing-library/react';
import type { TagDisplayStatus } from '@src/data/types';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import TagStatusPill from './TagStatusPill';

const renderPill = (props: { name: string; status?: TagDisplayStatus }) => renderWithProviders(<TagStatusPill {...props} />);

describe('TagStatusPill', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it.each([
    ['Available', 'Available', 'competency-tag-pill-available'],
    ['PartiallyAttempted', 'Partially Attempted', 'competency-tag-pill-partially-attempted'],
    ['Demonstrated', 'Demonstrated', 'competency-tag-pill-demonstrated'],
  ] as const)('shows the icon label, name, pipe and label for %s in one tinted pill', (status, label, className) => {
    const { container } = renderPill({ name: 'Analysis', status });
    const pill = container.querySelector('.competency-tag-pill') as HTMLElement;
    expect(pill).toHaveClass(className);
    expect(pill).toHaveTextContent(`CompetencyAnalysis|${label}`);
    expect(within(pill).getByText('|')).toHaveAttribute('aria-hidden', 'true');
    expect(within(pill).getAllByText(label)).toHaveLength(1);
  });

  it('shows only the icon label and name without a status', () => {
    const { container } = renderPill({ name: 'Analysis' });
    const pill = container.querySelector('.competency-tag-pill') as HTMLElement;
    expect(pill).toHaveTextContent(/^CompetencyAnalysis$/);
    expect(pill.className).not.toMatch(/competency-tag-pill-(available|partially|demonstrated)/);
  });

  it.each([
    [undefined, true],
    ['Demonstrated', false],
  ] as const)('with status %s, carries the border utility: %s', (status, hasBorder) => {
    const { container } = renderPill({ name: 'Analysis', status });
    const pill = container.querySelector('.competency-tag-pill') as HTMLElement;
    expect(pill.classList.contains('border')).toBe(hasBorder);
  });

  it('lets a long name wrap rather than truncate', () => {
    renderPill({ name: 'A'.repeat(200), status: 'Demonstrated' });
    expect(screen.getByText('A'.repeat(200))).toHaveClass('text-break');
  });

  it('wraps the status group whole onto the next line rather than breaking it', () => {
    const { container } = renderPill({ name: 'Analysis', status: 'Demonstrated' });
    const pill = container.querySelector('.competency-tag-pill') as HTMLElement;
    expect(pill).toHaveClass('flex-wrap');
    const label = within(pill).getByText('Demonstrated');
    const pipe = within(pill).getByText('|');
    expect(label.parentElement).toBe(pipe.parentElement);
    const group = label.parentElement as HTMLElement;
    expect(group).toHaveClass('text-nowrap');
    expect(group).not.toContainElement(within(pill).getByText('Analysis'));
    expect(label).not.toHaveClass('text-break');
    expect(within(pill).getByText('Analysis')).toHaveClass('text-break');
  });
});
