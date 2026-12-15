import { initializeMockApp, IntlProvider } from '@openedx/frontend-base';
import { QueryClientProvider } from '@tanstack/react-query';
import { screen } from '@testing-library/react';

import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import type { CompetencyStatuses, RawCriterion, TaxonomySection } from '@src/data/types';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import {
  collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors, stubResizeObserver, stubResizeObserverWithWidth,
} from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';

import CompetencySunbursts, { sunburstLayout } from './CompetencySunbursts';

const criterion = (id: number, tagId: number, usageKey: string): RawCriterion => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
});

const [accounting, workplace] = buildCompetencyCards(
  makeResponse({
    taxonomies: [{ id: 1, name: 'Workplace Skills' }, { id: 2, name: 'Accounting Standards' }],
    competencies: [makeCompetency(1, 1, ['Communication']), makeCompetency(2, 2, ['Ledgers'])],
    groups: makeGroupChain([1, 2]),
    criteria: [criterion(1, 1, 'a'), criterion(2, 2, 'b')],
  }),
  makeOutline({ a: 'a', b: 'b' }),
);
const third: TaxonomySection = { ...workplace, taxonomyId: 3, name: 'Third' };
const statuses: CompetencyStatuses = { tags: new Map(), criteria: new Map() };

describe('sunburstLayout', () => {
  it.each([
    [1000, 1, 420, false],
    [300, 1, 300, false],
    [200, 1, 200, false],
    [1000, 2, 420, true],
    [600, 2, 280, true],
    [599, 2, 320, false],
    [250, 2, 250, false],
  ] as const)('sizes %i px for %i chart(s) at %i px, side by side %s', (width, count, diameter, sideBySide) => {
    expect(sunburstLayout(width, count)).toEqual({ diameter, sideBySide });
  });
});

describe('CompetencySunbursts', () => {
  let unexpectedErrors: unknown[][];
  let loggingService: { logError: jest.Mock };

  const renderSunbursts = (sections: TaxonomySection[], currentStatuses: CompetencyStatuses | null = statuses) => (
    renderWithProviders(<CompetencySunbursts sections={sections} statuses={currentStatuses} />)
  );

  beforeEach(() => {
    ({ loggingService } = initializeMockApp() as unknown as { loggingService: { logError: jest.Mock } });
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserverWithWidth(500);
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it.each([
    ['statuses are null', [workplace], null],
    ['there are three sections', [workplace, accounting, third], statuses],
    ['there are no sections', [], statuses],
  ] as const)('renders nothing when %s', (_name, sections, currentStatuses) => {
    const { container } = renderSunbursts([...sections], currentStatuses);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders no chart while its width is unknown', () => {
    stubResizeObserver();
    renderSunbursts([workplace]);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(document.querySelector('.competency-sunburst-legend')).not.toBeInTheDocument();
  });

  it('takes no space before its width is known', () => {
    stubResizeObserver();
    const { container } = renderSunbursts([workplace]);
    const measured = container.querySelector('.competency-sunbursts')!;
    expect(measured).toBeEmptyDOMElement();
    expect(measured.className).not.toMatch(/\b(m|p)[tbxyselr]?-\d/);
  });

  it('dispatches one window resize when the charts first draw', () => {
    const dispatch = jest.spyOn(window, 'dispatchEvent');
    const { rerender, queryClient } = renderSunbursts([workplace]);
    // Same provider tree as renderWithProviders, so the rerender updates the component rather than remounting it.
    rerender(
      <IntlProvider locale="en">
        <QueryClientProvider client={queryClient}>
          <CompetencySunbursts sections={[workplace]} statuses={statuses} />
        </QueryClientProvider>
      </IntlProvider>,
    );
    expect(dispatch.mock.calls.filter(([event]) => event.type === 'resize')).toHaveLength(1);
  });

  it('disconnects its ResizeObserver on unmount', () => {
    const { disconnect } = stubResizeObserverWithWidth(500);
    const { unmount } = renderSunbursts([workplace]);
    expect(disconnect).not.toHaveBeenCalled();
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it('renders one chart without a taxonomy name, followed by one legend', () => {
    const { container } = renderSunbursts([workplace]);
    const chart = screen.getByRole('img');
    expect(chart).toHaveAccessibleName(
      'Summary of your competency statuses. The cards below list every competency and its status.',
    );
    expect(container.querySelector('.competency-sunburst-name')).not.toBeInTheDocument();
    const legends = container.querySelectorAll('.competency-sunburst-legend');
    expect(legends).toHaveLength(1);
    expect(chart.compareDocumentPosition(legends[0])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('renders two named charts side by side in section order, followed by one legend', () => {
    stubResizeObserverWithWidth(1000);
    const { container } = renderSunbursts([workplace, accounting]);
    const charts = screen.getAllByRole('img');
    expect(charts).toHaveLength(2);
    expect(charts[0]).toHaveAccessibleName(/in Workplace Skills\./);
    expect(charts[1]).toHaveAccessibleName(/in Accounting Standards\./);
    const names = container.querySelectorAll('.competency-sunburst-name[aria-hidden="true"]');
    expect(names).toHaveLength(2);
    expect(container.querySelector('.competency-sunbursts-charts')).toHaveClass('competency-sunbursts-side-by-side');
    const legends = container.querySelectorAll('.competency-sunburst-legend');
    expect(legends).toHaveLength(1);
    expect(charts[1].compareDocumentPosition(legends[0])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('stacks two charts in a container too narrow for them side by side', () => {
    const { container } = renderSunbursts([workplace, accounting]);
    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(container.querySelector('.competency-sunbursts-charts')).not.toHaveClass('competency-sunbursts-side-by-side');
  });

  it('has nothing focusable inside', () => {
    const { container } = renderSunbursts([workplace, accounting]);
    expect(container.querySelectorAll('a, button, [tabindex]')).toHaveLength(0);
  });

  it('renders nothing and logs the error when a chart throws, leaving its siblings', () => {
    const broken: TaxonomySection = { ...workplace, cards: [null as never] };
    const { container } = renderWithProviders(
      <>
        <CompetencySunbursts sections={[broken]} statuses={statuses} />
        <p>Sibling</p>
      </>,
    );
    expect(screen.getByText('Sibling')).toBeInTheDocument();
    expect(container.querySelector('.competency-sunbursts')).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(loggingService.logError).toHaveBeenCalled();
    // React reports the caught error to the console; those calls are expected here.
    expect(unexpectedErrors.length).toBeGreaterThan(0);
    unexpectedErrors.length = 0;
  });
});
