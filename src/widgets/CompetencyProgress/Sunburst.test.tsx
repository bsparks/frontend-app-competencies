import { IntlProvider } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import {
  ancestorId, bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { CompetencyStatuses, RawCriterion } from '@src/data/types';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import { sunburstLitIds } from '@src/data/sunburstTooltip';
import Sunburst from './Sunburst';
import { layoutSunburst } from './sunburstGeometry';

const criterion = (id: number, tagId: number, usageKey: string): RawCriterion => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
});

const [section] = buildCompetencyCards(
  makeResponse({
    taxonomies: [{ id: 1, name: 'Workplace Skills' }],
    competencies: [
      makeCompetency(1, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(2, 1, ['Critical Thinking', 'Inference']),
      makeCompetency(3, 1, ['Communication']),
    ],
    groups: makeGroupChain([1, 2, 3]),
    criteria: [
      criterion(1, 1, 'a'), criterion(2, 1, 'b'), criterion(3, 1, 'c'),
      criterion(4, 2, 'd'), criterion(5, 3, 'e'), criterion(6, 3, 'f'),
    ],
  }),
  makeOutline({ a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f' }),
);

const statuses: CompetencyStatuses = {
  tags: new Map([[3, { status: 'Demonstrated', demonstratedInCourse: null }]]),
  criteria: new Map([
    [1, { status: 'PartiallyAttempted', percentGraded: null }],
    [4, { status: 'AttemptedNotDemonstrated', percentGraded: null }],
  ]),
};

const renderChart = (diameter = 320, showTaxonomyName = false) => renderWithProviders(
  <Sunburst section={section} statuses={statuses} diameter={diameter} showTaxonomyName={showTaxonomyName} />,
);
const segment = (container: HTMLElement, id: string) => container.querySelector(`path[data-segment-id="${id}"]`);

describe('Sunburst', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it('draws one path for each tag ring and for the subsection ring', () => {
    const { container } = renderChart();
    expect(container.querySelectorAll('path[data-ring="0"]')).toHaveLength(2);
    expect(container.querySelectorAll('path[data-ring="1"]')).toHaveLength(2);
    expect(container.querySelectorAll('path[data-ring="subsection"]')).toHaveLength(6);
  });

  it('gives each segment its status, a missing one being Available', () => {
    const { container } = renderChart();
    expect(segment(container, 'tag-3')).toHaveAttribute('data-status', 'Demonstrated');
    expect(segment(container, 'tag-1')).toHaveAttribute('data-status', 'Available');
    expect(segment(container, 'criterion-1')).toHaveAttribute('data-status', 'PartiallyAttempted');
    expect(segment(container, 'criterion-4')).toHaveAttribute('data-status', 'AttemptedNotDemonstrated');
    expect(segment(container, 'criterion-2')).toHaveAttribute('data-status', 'Available');
    expect(segment(container, `tag-${ancestorId('Critical Thinking')}`)).toHaveAttribute('data-status', 'Available');
  });

  it('shows the taxonomy name above the chart', () => {
    const { container } = renderChart(320, true);
    expect(container.querySelector('.competency-sunburst-name')).toHaveTextContent('Workplace Skills');
  });

  it('shows the caption from 320px and hides it below', () => {
    const wide = renderChart(320);
    const caption = wide.container.querySelector('.competency-sunburst-caption');
    expect(caption).toHaveTextContent('Competencies demonstrated');
    expect(caption).toHaveAttribute('aria-hidden', 'true');
    expect(caption).toHaveClass('micro');
    wide.unmount();
    expect(renderChart(319).container.querySelector('.competency-sunburst-caption')).toBeNull();
  });

  describe('caption fit', () => {
    const originalClientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!;
    const originalScrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')!;
    // The hole is 2 * 0.46 * 0.32 = 0.2944 times the diameter: about 94px at 320px and 124px at 420px.
    const WORD_WIDTH = 110;

    const stubWidths = (scrollWidth: number) => {
      Object.defineProperty(Element.prototype, 'clientWidth', {
        configurable: true,
        get() {
          return parseFloat((this as HTMLElement).style.width) || 0;
        },
      });
      Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth });
    };

    afterEach(() => {
      Object.defineProperty(Element.prototype, 'clientWidth', originalClientWidth);
      Object.defineProperty(Element.prototype, 'scrollWidth', originalScrollWidth);
    });

    it('hides the caption when a word is wider than the hole', () => {
      stubWidths(WORD_WIDTH);
      const { container } = renderChart(320);
      const caption = container.querySelector('.competency-sunburst-caption') as HTMLElement;
      expect(caption).toBeInTheDocument();
      expect(caption).not.toBeVisible();
    });

    it('shows the caption again when the chart grows to fit it', () => {
      stubWidths(WORD_WIDTH);
      const chart = (diameter: number) => (
        <IntlProvider locale="en">
          <Sunburst section={section} statuses={statuses} diameter={diameter} showTaxonomyName={false} />
        </IntlProvider>
      );
      const { container, rerender } = render(chart(320));
      const caption = () => container.querySelector('.competency-sunburst-caption') as HTMLElement;
      expect(caption()).not.toBeVisible();
      rerender(chart(420));
      expect(caption()).toBeVisible();
    });
  });

  it('draws counterclockwise in a right-to-left locale', () => {
    const firstArcSweep = (container: HTMLElement) => container
      .querySelector('path[data-ring="0"]')!.getAttribute('d')!.split('A')[1].split(',')[4];
    const inEnglish = firstArcSweep(renderChart().container);
    const { container } = render(
      <IntlProvider locale="ar" onError={() => {}}>
        <QueryClientProvider client={new QueryClient()}>
          <Sunburst section={section} statuses={statuses} diameter={320} showTaxonomyName={false} />
        </QueryClientProvider>
      </IntlProvider>,
    );
    expect(firstArcSweep(container)).toBe(inEnglish === '1' ? '0' : '1');
  });

  it('sizes the wrapper to the diameter', () => {
    const { container } = renderChart(280);
    expect(container.querySelector('.competency-sunburst')).toHaveStyle({ width: '280px', height: '280px' });
  });

  it('has nothing focusable, linked, labelled, or titled inside', () => {
    const { container } = renderChart();
    const wrapper = container.querySelector('.competency-sunburst') as HTMLElement;
    expect(wrapper.querySelector('[tabindex], a, button')).toBeNull();
    container.querySelectorAll('path').forEach(path => {
      expect(path).not.toHaveAttribute('aria-label');
      expect(path.querySelector('title')).toBeNull();
    });
  });

  describe('active segment', () => {
    const { nodes, tagRingCount } = buildSunburstTree(section, statuses);
    const chart = (props: Partial<React.ComponentProps<typeof Sunburst>>, diameter = 400) => (
      <IntlProvider locale="en">
        <Sunburst section={section} statuses={statuses} diameter={diameter} showTaxonomyName={false} {...props} />
      </IntlProvider>
    );
    const dimmedIds = (container: HTMLElement) => Array.from(container.querySelectorAll('path[data-dimmed]'))
      .map(path => path.getAttribute('data-segment-id')).sort();

    it('fades every path outside the active branch', () => {
      const { container, rerender } = render(chart({ activeSegmentId: 'tag-1' }));
      const lit = sunburstLitIds(nodes, 'tag-1');
      expect(dimmedIds(container)).toEqual(nodes.filter(node => !lit.has(node.id)).map(node => node.id).sort());
      expect(dimmedIds(container).length).toBeGreaterThan(0);
      rerender(chart({ activeSegmentId: null }));
      expect(dimmedIds(container)).toEqual([]);
    });

    it('fades the whole chart when the other chart is active', () => {
      const { container } = render(chart({ isOtherChartActive: true }));
      expect(dimmedIds(container)).toHaveLength(nodes.length);
    });

    it('shows the status icon at the centroid of a long enough segment', () => {
      const { container } = render(chart({ activeSegmentId: 'tag-1' }, 400));
      const target = layoutSunburst(nodes, tagRingCount, 400, false).find(s => s.id === 'tag-1')!;
      const anchor = container.querySelector('.competency-sunburst-anchor') as HTMLElement;
      expect(anchor).toHaveAttribute('aria-hidden', 'true');
      expect(anchor.querySelectorAll('.pgn__icon')).toHaveLength(1);
      expect(anchor.style.left).toBe(`${200 + target.centroid.x}px`);
      expect(anchor.style.top).toBe(`${200 + target.centroid.y}px`);
    });

    it('keeps an empty anchor on a segment shorter than 22px', () => {
      const [crowded] = buildCompetencyCards(
        makeResponse({
          taxonomies: [{ id: 1, name: 'Crowded' }],
          competencies: [makeCompetency(1, 1, ['Only'])],
          groups: makeGroupChain([1]),
          criteria: Array.from({ length: 40 }, (_, i) => criterion(i + 1, 1, `u${i}`)),
        }),
        makeOutline(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`u${i}`, `u${i}`]))),
      );
      const { container } = render(chart({ section: crowded, activeSegmentId: 'criterion-1' }, 240));
      const anchor = container.querySelector('.competency-sunburst-anchor') as HTMLElement;
      expect(anchor).toBeInTheDocument();
      expect(anchor.querySelector('.pgn__icon')).toBeNull();
    });

    it('reports the anchor and clears it', () => {
      const onActive = jest.fn();
      const { container, rerender } = render(chart({ activeSegmentId: 'tag-1', onActive }));
      const anchor = container.querySelector('.competency-sunburst-anchor');
      expect(onActive).toHaveBeenCalledTimes(1);
      expect(onActive).toHaveBeenLastCalledWith(
        expect.objectContaining({ anchor, segment: expect.objectContaining({ id: 'tag-1' }), nodes }),
      );
      rerender(chart({ activeSegmentId: null, onActive }));
      expect(onActive).toHaveBeenCalledTimes(2);
      expect(onActive).toHaveBeenLastCalledWith(null);
    });

    it('reports the fresh segment when the statuses change under the same active segment', () => {
      const onActive = jest.fn();
      const { rerender } = render(chart({ activeSegmentId: 'tag-1', onActive }));
      expect(onActive).toHaveBeenCalledTimes(1);
      rerender(chart({ activeSegmentId: 'tag-1', onActive }));
      expect(onActive).toHaveBeenCalledTimes(1);
      const changed: CompetencyStatuses = { tags: new Map(), criteria: new Map() };
      rerender(chart({ activeSegmentId: 'tag-1', onActive, statuses: changed }));
      expect(onActive).toHaveBeenCalledTimes(2);
      const fresh = buildSunburstTree(section, changed);
      expect(onActive).toHaveBeenLastCalledWith(expect.objectContaining({
        segment: expect.objectContaining({ id: 'tag-1' }), nodes: fresh.nodes,
      }));
    });

    it('adds nothing focusable', () => {
      const handlers = { onPointerOver: jest.fn(), onPointerLeave: jest.fn(), onPointerUp: jest.fn() };
      const { container } = render(chart({ activeSegmentId: 'tag-1', svgHandlers: handlers }));
      expect(container.querySelector('.competency-sunburst-anchor')).toBeInTheDocument();
      expect(container.querySelectorAll('[tabindex], a, button')).toHaveLength(0);
    });

    it('keeps one anchor element across a switch of segment, moved to the new centroid', () => {
      const { container, rerender } = render(chart({ activeSegmentId: 'tag-1' }));
      const anchor = container.querySelector('.competency-sunburst-anchor') as HTMLElement;
      const target = layoutSunburst(nodes, tagRingCount, 400, false).find(s => s.id === 'criterion-1')!;
      rerender(chart({ activeSegmentId: 'criterion-1' }));
      expect(container.querySelector('.competency-sunburst-anchor')).toBe(anchor);
      expect(anchor.style.left).toBe(`${200 + target.centroid.x}px`);
      expect(anchor.style.top).toBe(`${200 + target.centroid.y}px`);
    });

    it('only reports a connected anchor placed at the reported segment\'s centroid', () => {
      const reports: { connected: boolean; left: string; top: string; id: string }[] = [];
      const onActive = jest.fn((info: Parameters<NonNullable<React.ComponentProps<typeof Sunburst>['onActive']>>[0]) => {
        if (info) {
          reports.push({
            connected: info.anchor.isConnected,
            left: info.anchor.style.left,
            top: info.anchor.style.top,
            id: info.segment.id,
          });
        }
      });
      const { rerender } = render(chart({ activeSegmentId: 'tag-1', onActive }));
      rerender(chart({ activeSegmentId: 'criterion-1', onActive }));
      rerender(chart({ activeSegmentId: 'tag-2', onActive }));
      const laidOut = layoutSunburst(nodes, tagRingCount, 400, false);
      expect(reports.map(report => report.id)).toEqual(['tag-1', 'criterion-1', 'tag-2']);
      reports.forEach(report => {
        const target = laidOut.find(s => s.id === report.id)!;
        expect(report.connected).toBe(true);
        expect(report.left).toBe(`${200 + target.centroid.x}px`);
        expect(report.top).toBe(`${200 + target.centroid.y}px`);
      });
    });

    it('reports null when a chart holding the active segment unmounts', () => {
      const onActive = jest.fn();
      const { unmount } = render(chart({ activeSegmentId: 'tag-1', onActive }));
      expect(onActive).toHaveBeenCalledTimes(1);
      unmount();
      expect(onActive).toHaveBeenCalledTimes(2);
      expect(onActive).toHaveBeenLastCalledWith(null);
    });

    it('reports nothing on unmount when nothing was active', () => {
      const onActive = jest.fn();
      const { unmount } = render(chart({ onActive }));
      unmount();
      expect(onActive).not.toHaveBeenCalled();
    });
  });
});
