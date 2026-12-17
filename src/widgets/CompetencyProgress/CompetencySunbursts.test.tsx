import { initializeMockApp, IntlProvider } from '@openedx/frontend-base';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';

import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import { buildCompetencyStatuses } from '@src/data/buildCompetencyStatuses';
import type { CompetencyStatuses, RawCriterion, TaxonomySection } from '@src/data/types';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeProgress, makeResponse, makeStatuses, tagStatus,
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

  describe('window resize', () => {
    // A ResizeObserver whose size the test sets; `observe` reports the latest size, at first a 500px-wide, empty container.
    const stubObserverWithSize = () => {
      let latest = { width: 500, height: 0 };
      let report!: (size: { width: number; height: number }) => void;
      global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
        observe: jest.fn(() => {
          report = size => callback([{ contentRect: size } as ResizeObserverEntry], {} as ResizeObserver);
          report(latest);
        }),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      }));
      return (size: { width: number; height: number }) => {
        latest = size;
        return act(() => report(size));
      };
    };
    const countResizes = () => {
      const onResize = jest.fn();
      window.addEventListener('resize', onResize);
      return { onResize, stop: () => window.removeEventListener('resize', onResize) };
    };

    it('dispatches one window resize for each change of the container height, and none for an unchanged one', async () => {
      const setSize = stubObserverWithSize();
      const { onResize, stop } = countResizes();
      try {
        renderSunbursts([workplace]);
        expect(onResize).not.toHaveBeenCalled();
        await setSize({ width: 500, height: 700 });
        expect(onResize).toHaveBeenCalledTimes(1);
        await setSize({ width: 500, height: 700 });
        await setSize({ width: 420, height: 700 });
        expect(onResize).toHaveBeenCalledTimes(1);
        await setSize({ width: 420, height: 640 });
        expect(onResize).toHaveBeenCalledTimes(2);
      } finally {
        stop();
      }
    });

    it('dispatches one resize when the charts show again at the same height after being hidden', async () => {
      const setSize = stubObserverWithSize();
      const { onResize, stop } = countResizes();
      try {
        const { rerender, queryClient } = renderSunbursts([workplace]);
        const withStatuses = (currentStatuses: CompetencyStatuses | null) => (
          <IntlProvider locale="en">
            <QueryClientProvider client={queryClient}>
              <CompetencySunbursts sections={[workplace]} statuses={currentStatuses} />
            </QueryClientProvider>
          </IntlProvider>
        );
        await setSize({ width: 500, height: 700 });
        expect(onResize).toHaveBeenCalledTimes(1);
        await act(async () => {
          rerender(withStatuses(null));
        });
        expect(onResize).toHaveBeenCalledTimes(1);
        await act(async () => {
          rerender(withStatuses(statuses));
        });
        expect(onResize).toHaveBeenCalledTimes(2);
      } finally {
        stop();
      }
    });

    it('dispatches no resize when a panel opens, and one for each later change of height', async () => {
      const setSize = stubObserverWithSize();
      renderSunbursts([accounting, workplace]);
      await setSize({ width: 400, height: 900 });
      const { onResize, stop } = countResizes();
      try {
        const event = new MouseEvent('pointerup', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'pointerType', { value: 'touch' });
        await act(async () => {
          fireEvent(screen.getAllByRole('img')[0].querySelector('path[data-segment-id^="tag-"]')!, event);
        });
        expect(document.querySelector('.competency-sunburst-panel')).toBeInTheDocument();
        expect(onResize).not.toHaveBeenCalled();
        // The panel pushes the page down, then a shorter panel pulls it up: each is one resize.
        await setSize({ width: 400, height: 1010 });
        await setSize({ width: 400, height: 960 });
        expect(onResize).toHaveBeenCalledTimes(2);
      } finally {
        stop();
      }
    });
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

    it('turns the bridge on for a hover-opened card and off for a tap-opened one, keeping one element', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      const bridgeOf = () => tooltips()[0].querySelector('.competency-sunburst-card-bridge');
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      expect(bridgeOf()).toBeInTheDocument();
      expect(bridgeOf()).not.toHaveClass('competency-sunburst-card-bridge-off');
      await act(async () => {
        fireEvent.pointerDown(document.body);
      });
      expect(tooltips()).toHaveLength(0);
      await tap(segmentIn(chartsOf()[0]));
      expect(tooltips()).toHaveLength(1);
      expect(tooltips()[0]).toHaveClass('competency-sunburst-card');
      const bridge = bridgeOf();
      expect(bridge).toHaveClass('competency-sunburst-card-bridge-off');
      // A mouse hover onto another segment of the same chart switches the open card to hover.
      await act(async () => {
        firePointer('pointerover', chartsOf()[0].querySelector('path[data-segment-id^="criterion-"]')!);
      });
      expect(bridgeOf()).toBe(bridge);
      expect(bridge).not.toHaveClass('competency-sunburst-card-bridge-off');
      expect(bridge).toHaveStyle({ position: 'absolute' });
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

    it('keeps one floating card node as the hover moves between the charts, in both directions', async () => {
      stubResizeObserverWithWidth(1000);
      await renderAndSettle([accounting, workplace]);
      await hoverFor250ms(segmentIn(chartsOf()[0]));
      const card = tooltips()[0];
      expect(card).toHaveTextContent('Ledgers');
      const moveTo = async (chartIndex: number, text: string) => {
        await act(async () => {
          firePointer('pointerover', segmentIn(chartsOf()[chartIndex]));
        });
        expect(tooltips()).toHaveLength(1);
        expect(tooltips()[0]).toBe(card);
        expect(card).toHaveTextContent(text);
      };
      await moveTo(1, 'Communication');
      await moveTo(0, 'Ledgers');
      await moveTo(1, 'Communication');
      await moveTo(0, 'Ledgers');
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

    it('keeps the same panel when the tap moves to another segment of the chart', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[0]));
      const panel = document.querySelector('.competency-sunburst-panel');
      expect(panel).toHaveTextContent('Ledgers');
      await tap(chartsOf()[0].querySelector('path[data-segment-id^="criterion-"]')!);
      expect(document.querySelector('.competency-sunburst-panel')).toBe(panel);
      expect(panel).not.toHaveTextContent('Ledgers');
    });

    it('moves the panel under the other chart on a cross-chart tap, as the only panel', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[0]));
      await tap(segmentIn(chartsOf()[1]));
      const panels = document.querySelectorAll('.competency-sunburst-panel');
      expect(panels).toHaveLength(1);
      expect(panels[0]).toHaveTextContent('Communication');
      expect(chartsOf()[1].closest('.competency-sunburst')!.parentElement).toBe(panels[0].parentElement);
    });

    it('moves the panel back under the first chart on a tap in the reverse direction', async () => {
      stubResizeObserverWithWidth(400);
      await renderAndSettle([accounting, workplace]);
      await tap(segmentIn(chartsOf()[1]));
      expect(document.querySelectorAll('.competency-sunburst-panel')).toHaveLength(1);
      await tap(segmentIn(chartsOf()[0]));
      const panels = document.querySelectorAll('.competency-sunburst-panel');
      expect(panels).toHaveLength(1);
      expect(panels[0]).toHaveTextContent('Ledgers');
      expect(chartsOf()[0].closest('.competency-sunburst')!.parentElement).toBe(panels[0].parentElement);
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

    describe('wiring at the call site', () => {
      const [pair] = buildCompetencyCards(
        makeResponse({
          taxonomies: [{ id: 1, name: 'Workplace Skills' }],
          competencies: [makeCompetency(1, 1, ['Communication']), makeCompetency(2, 1, ['Ledgers'])],
          groups: makeGroupChain([1, 2]),
          criteria: [criterion(1, 1, 'a'), criterion(2, 2, 'b')],
        }),
        makeOutline({ a: 'a', b: 'b' }),
      );
      const ringZero = (index: number) => chartsOf()[0].querySelectorAll('path[data-ring="0"]')[index];

      it('opens the card on the side away from the center, whichever side the segment is on', async () => {
        stubResizeObserverWithWidth(1000);
        await renderAndSettle([pair]);
        await hoverFor250ms(ringZero(0));
        expect(tooltips()[0]).toHaveAttribute('data-placement', 'right');
        // Closed in between: Popper in development warns when a card's placement changes while it stays open.
        await act(async () => {
          fireEvent.pointerDown(document.body);
        });
        await hoverFor250ms(ringZero(1));
        expect(tooltips()[0]).toHaveAttribute('data-placement', 'left');
      });

      it('opens nothing over the center caption or the legend', async () => {
        stubResizeObserverWithWidth(1000);
        await renderAndSettle([pair]);
        await act(async () => {
          firePointer('pointerover', document.querySelector('.competency-sunburst-caption')!);
          firePointer('pointerover', document.querySelector('.competency-sunburst-legend')!);
          jest.advanceTimersByTime(1000);
        });
        expect(tooltips()).toHaveLength(0);
      });

      it('closes an open tooltip after the grace delay when the pointer moves onto the legend', async () => {
        stubResizeObserverWithWidth(1000);
        await renderAndSettle([pair]);
        await hoverFor250ms(ringZero(0));
        expect(tooltips()).toHaveLength(1);
        await act(async () => {
          fireEvent.pointerOut(ringZero(0), { relatedTarget: document.querySelector('.competency-sunburst-legend') });
          jest.advanceTimersByTime(149);
        });
        expect(tooltips()).toHaveLength(1);
        await act(async () => {
          jest.advanceTimersByTime(1);
        });
        expect(tooltips()).toHaveLength(0);
      });

      it.each([[400, 'panel'], [1000, 'card']])('closes a tap-opened tooltip on a touch press on the chart\'s center at %ipx (%s)', async width => {
        stubResizeObserverWithWidth(width);
        await renderAndSettle([pair]);
        await tap(ringZero(0));
        expect(tooltips()).toHaveLength(1);
        await act(async () => {
          firePointer('pointerdown', chartsOf()[0], 'touch');
        });
        expect(tooltips()).toHaveLength(0);
      });
    });

    describe('the tooltip oval, fed by buildCompetencyStatuses', () => {
      const NOW = new Date('2026-12-10T12:00:00Z');
      const response = makeResponse({
        taxonomies: [{ id: 1, name: 'Workplace Skills' }],
        competencies: [makeCompetency(1, 1, ['Communication']), makeCompetency(2, 1, ['Ledgers'])],
        groups: makeGroupChain([1, 2]),
        criteria: [criterion(1, 1, 'a'), criterion(2, 2, 'b')],
      });
      const outline = makeOutline({ a: 'Quiz A', b: 'Quiz B' });
      const [fixtureSection] = buildCompetencyCards(response, outline);
      const ovalOf = () => tooltips()[0].querySelector('.badge');
      const statusesFor = (...args: Parameters<typeof makeStatuses>) => (progress: ReturnType<typeof makeProgress>) => (
        buildCompetencyStatuses(response, outline, makeStatuses(...args), progress, NOW)
      );
      const showOval = async (currentStatuses: CompetencyStatuses, segmentId: string) => {
        stubResizeObserverWithWidth(1000);
        await act(async () => {
          renderSunbursts([fixtureSection], currentStatuses);
        });
        await hoverFor250ms(chartsOf()[0].querySelector(`path[data-segment-id="${segmentId}"]`)!);
        expect(tooltips()).toHaveLength(1);
      };

      it('shows Demonstrated from another course above the local results, even when one is hidden', async () => {
        const otherCourseResponse = makeResponse({
          taxonomies: [{ id: 1, name: 'Workplace Skills' }],
          competencies: [makeCompetency(1, 1, ['Communication'])],
          groups: makeGroupChain([1]),
          criteria: [criterion(1, 1, 'a'), criterion(2, 1, 'b')],
        });
        const [otherCourseSection] = buildCompetencyCards(otherCourseResponse, outline);
        const built = buildCompetencyStatuses(
          otherCourseResponse,
          outline,
          makeStatuses(
            { 1: 'AttemptedNotDemonstrated', 2: 'AttemptedNotDemonstrated' },
            [tagStatus(1, 'Demonstrated', { course_key: 'course-v1:Other+X+1', title: 'Other course' })],
          ),
          makeProgress([{ block_key: 'a' }, { block_key: 'b', show_grades: false }]),
          NOW,
        );
        stubResizeObserverWithWidth(1000);
        await act(async () => {
          renderSunbursts([otherCourseSection], built);
        });
        await hoverFor250ms(segmentIn(chartsOf()[0]));
        const oval = ovalOf()!;
        expect(oval).toHaveTextContent('Demonstrated');
        const icons = Array.from(tooltips()[0].querySelectorAll('[data-icon-status]'));
        expect(icons.map(icon => icon.getAttribute('data-icon-status'))).toEqual(['AttemptedNotDemonstrated', 'Available']);
        expect(oval.compareDocumentPosition(icons[0])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      });

      it.each([
        ['a competency with no recorded status', 'tag-1'],
        ['a subsection with no recorded status', 'criterion-1'],
      ])('shows Available for %s', async (_name, segmentId) => {
        const built = statusesFor({})(makeProgress([{ block_key: 'a' }, { block_key: 'b' }]));
        await showOval(built, segmentId);
        expect(ovalOf()).toHaveTextContent('Available');
      });

      it.each([
        ['competency', 'tag-2', 'Demonstrated'],
        ['subsection', 'criterion-2', 'Demonstrated'],
      ])('shows a %s result the course hides as Available, as the cards do', async (_name, segmentId, shownWhenVisible) => {
        const recorded = statusesFor({ 2: 'Demonstrated' }, [tagStatus(2, 'Demonstrated')]);
        const visible = recorded(makeProgress([{ block_key: 'a' }, { block_key: 'b' }]));
        await showOval(visible, segmentId);
        expect(ovalOf()).toHaveTextContent(shownWhenVisible);
        cleanup();
        const hidden = recorded(makeProgress([{ block_key: 'a' }, { block_key: 'b', show_grades: false }]));
        await showOval(hidden, segmentId);
        expect(ovalOf()).toHaveTextContent('Available');
        expect(ovalOf()).not.toHaveTextContent('Demonstrated');
      });
    });
  });
});
