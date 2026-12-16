import { screen } from '@testing-library/react';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { DisplayStatus, SunburstTooltipContent } from '@src/data/types';
import SunburstTooltip from './SunburstTooltip';

type CompetencyContent = Extract<SunburstTooltipContent, { kind: 'competency' }>;

const gte80 = { ruleType: 'Grade', rulePayload: { op: 'gte', value: 0.8, scale: 'percent' } };
const competency = (overrides: Partial<CompetencyContent> = {}): SunburstTooltipContent => ({
  kind: 'competency',
  name: 'Communication',
  status: 'PartiallyAttempted',
  count: 4,
  rule: null,
  iconStatuses: null,
  ...overrides,
});

describe('SunburstTooltip', () => {
  it('shows a competency top to bottom', () => {
    const iconStatuses: DisplayStatus[] = ['Demonstrated', 'Available', 'PartiallyAttempted', 'AttemptedNotDemonstrated'];
    const { container } = renderWithProviders(<SunburstTooltip content={competency({ iconStatuses })} />);
    expect(container.textContent).toMatch(/Communication.*Partially Attempted.*4 assignments.*Multiple requirements/);
    const icons = container.querySelectorAll('[data-icon-status]');
    expect(Array.from(icons).map(icon => icon.getAttribute('data-icon-status'))).toEqual(iconStatuses);
    expect(icons[0].closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it.each([['all'], ['any']] as const)('states a single rule that requires %s', requires => {
    renderWithProviders(<SunburstTooltip content={competency({ rule: { requires, rule: gte80 } })} />);
    expect(screen.getByText(`Complete ${requires} at 80% or better`)).toBeInTheDocument();
  });

  it('reads one assignment in the singular', () => {
    renderWithProviders(<SunburstTooltip content={competency({ count: 1 })} />);
    expect(screen.getByText('1 assignment')).toBeInTheDocument();
  });

  it.each([[null], [[]]])('omits the icon row when the statuses are %j', iconStatuses => {
    const { container } = renderWithProviders(<SunburstTooltip content={competency({ iconStatuses })} />);
    expect(container.querySelector('[data-icon-status]')).toBeNull();
  });

  it.each([
    ['competency', competency({ status: null })],
    ['subsection', { kind: 'subsection', name: 'Quiz 1', status: null }],
  ] as [string, SunburstTooltipContent][])('shows no oval for a %s without a status', (_kind, content) => {
    const { container } = renderWithProviders(<SunburstTooltip content={content} />);
    expect(container.querySelector('.badge')).toBeNull();
  });

  it('shows a subsection\'s score in its oval', () => {
    const { container } = renderWithProviders(
      <SunburstTooltip content={{ kind: 'subsection', name: 'Quiz 1', status: { status: 'Demonstrated', percentGraded: 0.95 } }} />,
    );
    expect(screen.getByText('95%')).toBeVisible();
    expect(container.textContent).not.toMatch(/assignment|requirement/i);
  });

  it('says a hidden subsection is not visible', () => {
    const { container } = renderWithProviders(<SunburstTooltip content={{ kind: 'hidden' }} />);
    expect(screen.getByText('A subsection that isn\'t visible to you')).toBeInTheDocument();
    expect(container.querySelector('.badge')).toBeNull();
  });

  it('wraps a long name', () => {
    renderWithProviders(<SunburstTooltip content={competency({ name: 'A very long competency name' })} />);
    expect(screen.getByText('A very long competency name')).toHaveClass('text-break');
  });
});
