import { initializeMockApp, IntlProvider } from '@openedx/frontend-base';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react';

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
    [1000, 1, 420, false, false],
    [600, 1, 420, false, false],
    [599, 1, 420, false, true],
    [300, 1, 300, false, true],
    [200, 1, 200, false, true],
    [1000, 2, 420, true, false],
    [600, 2, 280, true, false],
    [599, 2, 320, false, true],
    [250, 2, 250, false, true],
  ] as const)('sizes %i px for %i chart(s) at %i px, side by side %s, panel %s', (width, count, diameter, sideBySide, isPanel) => {
    expect(sunburstLayout(width, count)).toEqual({ diameter, sideBySide, isPanel });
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

  describe('tooltips', () => {
    const tooltips = () => document.querySelectorAll('[data-sunburst-tooltip]');
    const chartsOf = () => screen.getAllByRole('img');
    const segmentIn = (chart: Element) => chart.querySelector('path[data-segment-id^="tag-"]') as SVGPathElement;
    const dimmedPaths = (chart: Element) => chart.querySelectorAll('path[data-dimmed]');
    const firePointer = (type: string, element: Element, pointerType?: string) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true });
      if (pointerType !== undefined) {
        Object.defineProperty(event, 'pointerType', { value: pointerType });
      }
      fireEvent(element, event);
    };
    // Popper updates its position asynchronously, so each step waits for that update inside `act`.
    const renderAndSettle = async (sections: TaxonomySection[]) => {
      let result!: ReturnType<typeof renderSunbursts>;
      await act(async () => {
        result = renderSunbursts(sections);
      });
      return result;
    };
    const hoverFor250ms = async (segment: Element) => {
      await act(async () => {
        firePointer('pointerover', segment);
        jest.advanceTimersByTime(250);
      });
    };
    const tap = async (segment: Element) => {
      await act(async () => {
        firePointer('pointerup', segment, 'touch');
      });
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('shows one floating card for the hovered segment at 1000px', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      expect(tooltips()).toHaveLength(1);
      expect(tooltips()[0]).toHaveClass('competency-sunburst-card');
      expect(tooltips()[0]).toHaveTextContent('Ledgers');
      expect(document.querySelector('.competency-sunburst-panel')).not.toBeInTheDocument();
    });

    it('fades the other chart and never the legend', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      const second = chartsOf()[1];
      expect(dimmedPaths(second)).toHaveLength(second.querySelectorAll('path').length);
      expect(document.querySelector('.competency-sunburst-legend [data-dimmed]')).not.toBeInTheDocument();
      expect(document.querySelector('.competency-sunburst-legend')).not.toHaveAttribute('data-dimmed');
    });

    it('moves the single tooltip to the other chart', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      await act(async () => {
        firePointer('pointerover', segmentIn(chartsOf()[1]));
      });
      expect(tooltips()).toHaveLength(1);
      expect(tooltips()[0]).toHaveTextContent('Communication');
      const first = chartsOf()[0];
      expect(dimmedPaths(first)).toHaveLength(first.querySelectorAll('path').length);
    });

    it('keeps the same floating card, now showing the new name, when the hover moves within a chart', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      const card = tooltips()[0];
      expect(card).toHaveTextContent('Ledgers');
      await act(async () => {
        firePointer('pointerover', chartsOf()[0].querySelector('path[data-segment-id^="criterion-"]')!);
      });
      expect(tooltips()).toHaveLength(1);
      expect(tooltips()[0]).toBe(card);
      expect(card).not.toHaveTextContent('Ledgers');
    });

    it('shows the panel under the tapped chart below 600px', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      const firstWrapper = chartsOf()[0].closest('.competency-sunburst')!.parentElement!;
      const secondWrapper = chartsOf()[1].closest('.competency-sunburst')!.parentElement!;
      await tap(segmentIn(chartsOf()[0]));
      const panels = document.querySelectorAll('.competency-sunburst-panel');
      expect(panels).toHaveLength(1);
      expect(panels[0]).toHaveAttribute('data-sunburst-tooltip');
      expect(panels[0]).toHaveTextContent('Ledgers');
      // Inside the tapped chart's own wrapper, after the chart and before the next chart's wrapper.
      expect(panels[0].parentElement).toBe(firstWrapper);
      expect(firstWrapper.lastElementChild).toBe(panels[0]);
      expect(chartsOf()[0].closest('.competency-sunburst')!.compareDocumentPosition(panels[0]))
        .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(firstWrapper.compareDocumentPosition(secondWrapper)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(firstWrapper.contains(chartsOf()[1])).toBe(false);
      expect(document.querySelector('.competency-sunburst-card')).not.toBeInTheDocument();
    });

    it('frames the panel with a border and no shadow, 16px under its chart', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[0]));
      const panel = document.querySelector('.competency-sunburst-panel')!;
      expect(panel).toHaveClass('border', 'shadow-none', 'mt-3', 'w-100');
    });

    it('keeps the same panel, and fires no resize, when the tap moves to another segment of the chart', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[0]));
      const panel = document.querySelector('.competency-sunburst-panel');
      expect(panel).toHaveTextContent('Ledgers');
      const onResize = jest.fn();
      window.addEventListener('resize', onResize);
      try {
        await tap(chartsOf()[0].querySelector('path[data-segment-id^="criterion-"]')!);
        expect(document.querySelector('.competency-sunburst-panel')).toBe(panel);
        expect(panel).not.toHaveTextContent('Ledgers');
        expect(onResize).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener('resize', onResize);
      }
    });

    it('moves the panel under the other chart on a cross-chart tap, as the only panel and with no resize', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[0]));
      const onResize = jest.fn();
      window.addEventListener('resize', onResize);
      try {
        await tap(segmentIn(chartsOf()[1]));
        const panels = document.querySelectorAll('.competency-sunburst-panel');
        expect(panels).toHaveLength(1);
        expect(panels[0]).toHaveTextContent('Communication');
        expect(chartsOf()[1].closest('.competency-sunburst')!.parentElement).toBe(panels[0].parentElement);
        expect(onResize).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener('resize', onResize);
      }
    });

    it('dispatches a resize when the panel opens and closes', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      const onResize = jest.fn();
      window.addEventListener('resize', onResize);
      try {
        await tap(segmentIn(chartsOf()[0]));
        expect(onResize).toHaveBeenCalledTimes(1);
        await act(async () => {
          fireEvent.pointerDown(document.body);
        });
        expect(document.querySelector('.competency-sunburst-panel')).not.toBeInTheDocument();
        expect(onResize).toHaveBeenCalledTimes(2);
      } finally {
        window.removeEventListener('resize', onResize);
      }
    });

    it('keeps one tooltip when the width crosses 600px', async () => {
      let setObservedWidth!: (width: number) => void;
      global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
        observe: jest.fn(() => {
          setObservedWidth = (width: number) => callback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
          setObservedWidth(1000);
        }),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      }));
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      expect(tooltips()[0]).toHaveClass('competency-sunburst-card');
      await act(async () => {
        setObservedWidth(400);
      });
      expect(tooltips()).toHaveLength(1);
      expect(tooltips()[0]).toHaveClass('competency-sunburst-panel');
    });

    it('drops the tooltip when the active segment leaves the tree', async () => {
      stubResizeObserverWithWidth(1000);
      const { rerender, queryClient } = await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      expect(tooltips()).toHaveLength(1);
      await act(async () => {
        rerender(
          <IntlProvider locale="en">
            <QueryClientProvider client={queryClient}>
              <CompetencySunbursts sections={[{ ...accounting, cards: [] }, workplace]} statuses={statuses} />
            </QueryClientProvider>
          </IntlProvider>,
        );
      });
      expect(tooltips()).toHaveLength(0);
    });

    it('clears every fade and listener when the active segment leaves the tree', async () => {
      stubResizeObserverWithWidth(1000);
      const { rerender, queryClient } = await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      expect(dimmedPaths(chartsOf()[1]).length).toBeGreaterThan(0);
      const remove = jest.spyOn(document, 'removeEventListener');
      await act(async () => {
        rerender(
          <IntlProvider locale="en">
            <QueryClientProvider client={queryClient}>
              <CompetencySunbursts sections={[{ ...accounting, cards: [] }, workplace]} statuses={statuses} />
            </QueryClientProvider>
          </IntlProvider>,
        );
      });
      expect(tooltips()).toHaveLength(0);
      expect(document.querySelectorAll('[data-dimmed]')).toHaveLength(0);
      expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
      remove.mockRestore();
    });

    it('clears the other chart\'s fade when the chart holding the active segment unmounts', async () => {
      stubResizeObserverWithWidth(1000);
      const { rerender, queryClient } = await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      await act(async () => {
        rerender(
          <IntlProvider locale="en">
            <QueryClientProvider client={queryClient}>
              <CompetencySunbursts sections={[workplace]} statuses={statuses} />
            </QueryClientProvider>
          </IntlProvider>,
        );
      });
      expect(tooltips()).toHaveLength(0);
      expect(document.querySelectorAll('[data-dimmed]')).toHaveLength(0);
    });
  });
});
