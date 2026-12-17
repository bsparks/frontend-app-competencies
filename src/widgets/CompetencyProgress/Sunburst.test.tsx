import { IntlProvider } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import {
  ancestorId, bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { CompetencyStatuses, RawCriterion, TaxonomySection } from '@src/data/types';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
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

const chartFor = (chartSection: TaxonomySection, chartStatuses: CompetencyStatuses, diameter: number, rtl = false) => {
  const tree = buildSunburstTree(chartSection, chartStatuses);
  return {
    taxonomyId: chartSection.taxonomyId,
    ...tree,
    segments: layoutSunburst(tree.nodes, tree.tagRingCount, diameter, rtl),
  };
};

const renderChart = (diameter = 320, showTaxonomyName = false) => renderWithProviders(
  <Sunburst
    section={section}
    chart={chartFor(section, statuses, diameter)}
    diameter={diameter}
    showTaxonomyName={showTaxonomyName}
  />,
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
          <Sunburst section={section} chart={chartFor(section, statuses, diameter)} diameter={diameter} showTaxonomyName={false} />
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
          <Sunburst section={section} chart={chartFor(section, statuses, 320, true)} diameter={320} showTaxonomyName={false} />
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
    const { nodes } = buildSunburstTree(section, statuses);
    const chart = (props: Partial<React.ComponentProps<typeof Sunburst>>, diameter = 400) => (
      <IntlProvider locale="en">
        <Sunburst
          section={section}
          chart={chartFor(section, statuses, diameter)}
          diameter={diameter}
          showTaxonomyName={false}
          {...props}
        />
      </IntlProvider>
    );
    const dimmedIds = (container: HTMLElement) => Array.from(container.querySelectorAll('path[data-dimmed]'))
      .map(path => path.getAttribute('data-segment-id')).sort();
    const anchorOf = (container: HTMLElement) => container.querySelector('.competency-sunburst-anchor') as HTMLElement;

    it('fades every path outside the active branch', () => {
      const { container, rerender } = render(chart({ activeSegmentId: 'tag-1' }));
      expect(dimmedIds(container)).toEqual(['criterion-4', 'criterion-5', 'criterion-6', 'tag-2', 'tag-3']);
      rerender(chart({ activeSegmentId: null }));
      expect(dimmedIds(container)).toEqual([]);
    });

    it('fades the whole chart when the other chart is active', () => {
      const { container } = render(chart({ isOtherChartActive: true }));
      expect(dimmedIds(container)).toHaveLength(nodes.length);
    });

    it('mounts the anchor box from the start, hidden from screen readers, with no icon while inactive', () => {
      const { container } = render(chart({}));
      const anchor = anchorOf(container);
      expect(anchor).toBeInTheDocument();
      expect(anchor).toHaveAttribute('aria-hidden', 'true');
      expect(anchor).toBeEmptyDOMElement();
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
      const { container } = render(chart({
        section: crowded, chart: chartFor(crowded, statuses, 240), diameter: 240, activeSegmentId: 'criterion-1',
      }));
      const anchor = anchorOf(container);
      expect(anchor).toBeInTheDocument();
      expect(anchor.querySelector('.pgn__icon')).toBeNull();
    });

    it('adds nothing focusable', () => {
      const handlers = { onPointerOver: jest.fn(), onPointerLeave: jest.fn(), onPointerUp: jest.fn() };
      const { container } = render(chart({ activeSegmentId: 'tag-1', svgHandlers: handlers }));
      expect(anchorOf(container)).toBeInTheDocument();
      expect(container.querySelectorAll('[tabindex], a, button')).toHaveLength(0);
    });

    it('keeps one anchor element, moving it to the active segment\'s centroid and showing its icon', () => {
      // At 400px, tag-1 centers 97.9px right of and above the middle, and criterion-1 45.4px right and 169.5px above.
      const expectAnchorAt = (anchor: HTMLElement, left: number, top: number) => {
        expect(parseFloat(anchor.style.left)).toBeCloseTo(left, 1);
        expect(parseFloat(anchor.style.top)).toBeCloseTo(top, 1);
      };
      const { container, rerender } = render(chart({}));
      const anchor = anchorOf(container);
      expectAnchorAt(anchor, 200, 200);
      rerender(chart({ activeSegmentId: 'tag-1' }));
      expect(anchorOf(container)).toBe(anchor);
      expect(anchor).toHaveAttribute('aria-hidden', 'true');
      expect(anchor.querySelectorAll('.pgn__icon')).toHaveLength(1);
      expectAnchorAt(anchor, 297.9, 102.1);
      rerender(chart({ activeSegmentId: 'criterion-1' }));
      expect(anchorOf(container)).toBe(anchor);
      expectAnchorAt(anchor, 245.4, 30.5);
      rerender(chart({ activeSegmentId: null }));
      expect(anchorOf(container)).toBe(anchor);
      expect(anchor.querySelector('.pgn__icon')).toBeNull();
    });

    it('hands the anchor element to onAnchor on mount, and null on unmount', () => {
      const onAnchor = jest.fn();
      const { container, unmount } = render(chart({ onAnchor }));
      expect(onAnchor).toHaveBeenCalledTimes(1);
      expect(onAnchor).toHaveBeenLastCalledWith(section.taxonomyId, anchorOf(container));
      unmount();
      expect(onAnchor).toHaveBeenCalledTimes(2);
      expect(onAnchor).toHaveBeenLastCalledWith(section.taxonomyId, null);
    });

    it('does not call onAnchor again for a re-render with equal props, or a change of active segment', () => {
      const onAnchor = jest.fn();
      const { rerender } = render(chart({ onAnchor }));
      rerender(chart({ onAnchor }));
      rerender(chart({ onAnchor, activeSegmentId: 'tag-1' }));
      rerender(chart({ onAnchor, activeSegmentId: 'criterion-1' }));
      expect(onAnchor).toHaveBeenCalledTimes(1);
    });
  });
});
