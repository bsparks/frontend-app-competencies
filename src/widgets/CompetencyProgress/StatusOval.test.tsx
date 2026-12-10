import { IntlProvider } from '@openedx/frontend-base';
import { render, screen } from '@testing-library/react';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { DisplayStatus } from '@src/data/types';
import StatusOval from './StatusOval';
import statusDisplay from './statusDisplay';

const STATUSES: DisplayStatus[] = ['Available', 'PartiallyAttempted', 'AttemptedNotDemonstrated', 'Demonstrated'];
const getOval = (container: HTMLElement) => container.querySelector('.badge') as HTMLElement;

describe('StatusOval', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it('shows Available without a score', () => {
    const { container } = renderWithProviders(<StatusOval status="Available" />);
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(getOval(container).textContent).not.toContain('%');
  });

  it('shows Not Demonstrated', () => {
    renderWithProviders(<StatusOval status="AttemptedNotDemonstrated" />);
    expect(screen.getByText('Not Demonstrated')).toBeInTheDocument();
  });

  it('shows Partially Attempted', () => {
    renderWithProviders(<StatusOval status="PartiallyAttempted" />);
    expect(screen.getByText('Partially Attempted')).toBeInTheDocument();
  });

  it('shows a Demonstrated score with the status as screen reader text', () => {
    const { container } = renderWithProviders(<StatusOval status="Demonstrated" percentGraded={0.95} />);
    expect(screen.getByText('95%')).toBeInTheDocument();
    expect(container.querySelector('.sr-only')).toHaveTextContent('Demonstrated');
    expect(getOval(container).textContent).toMatch(/Demonstrated.*95%/);
  });

  it.each([
    [0, '0%'],
    [0.29, '29.00%'],
    [0.6667, '66.67%'],
    [0.825, '82.50%'],
  ])('formats a score of %s as %s', (score, text) => {
    renderWithProviders(<StatusOval status="Demonstrated" percentGraded={score} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each([null, undefined, NaN])('shows only the label when the score is %s', (score) => {
    const { container } = renderWithProviders(<StatusOval status="Demonstrated" percentGraded={score} />);
    expect(screen.getByText('Demonstrated')).toBeInTheDocument();
    expect(getOval(container).textContent).not.toContain('%');
    expect(getOval(container).textContent).not.toContain('NaN');
  });

  it('ignores a score on a status other than Demonstrated', () => {
    const { container } = renderWithProviders(<StatusOval status="AttemptedNotDemonstrated" percentGraded={0.6} />);
    expect(getOval(container).textContent).not.toContain('%');
  });

  it.each(STATUSES)('renders one hidden icon and no image role or label for %s', (status) => {
    const { container } = renderWithProviders(<StatusOval status={status} percentGraded={0.5} />);
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(1);
    expect(svgs[0].closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-label]')).toBeNull();
  });

  it.each(STATUSES)('puts the %s class on the badge', (status) => {
    const { container } = renderWithProviders(<StatusOval status={status} />);
    expect(getOval(container)).toHaveClass(statusDisplay[status].className);
  });

  it('puts a right-to-left mark before the percent sign in a right-to-left locale', () => {
    render(
      <IntlProvider locale="ar" onError={() => {}}>
        <StatusOval status="Demonstrated" percentGraded={0.95} />
      </IntlProvider>,
    );
    expect(document.querySelector('.badge')?.textContent).toContain('‏%');
  });
});
