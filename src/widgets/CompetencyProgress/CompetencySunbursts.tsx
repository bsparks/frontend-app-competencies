import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary, isRtl, useIntl } from '@openedx/frontend-base';
import { Card } from '@openedx/paragon';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import { buildSunburstTooltip } from '@src/data/sunburstTooltip';
import type { CompetencyStatuses, TaxonomySection } from '@src/data/types';
import Sunburst from './Sunburst';
import type { SunburstChart } from './Sunburst';
import SunburstHoverCard, { tooltipPlacement } from './SunburstHoverCard';
import { layoutSunburst } from './sunburstGeometry';
import SunburstLegend from './SunburstLegend';
import SunburstTooltip from './SunburstTooltip';
import { useSunburstHover } from './useSunburstHover';

const CHART_GAP = 40;

// Below this container width the tooltip is a panel in the flow, not a floating card.
const PANEL_MAX_WIDTH = 600;

/**
 * The diameter of each chart, whether two charts sit side by side, and whether a tooltip shows as
 * an in-flow panel (`isPanel`, under 600px) rather than a floating card, in a container `width` px
 * wide. One chart is the container width, capped at 420px. Two charts sit side by side at
 * (width - 40) / 2, capped at 420px, when that is at least 280px; otherwise they stack at the
 * width capped at 320px.
 */
export const sunburstLayout = (
  width: number, count: 1 | 2,
): { diameter: number; sideBySide: boolean; isPanel: boolean } => {
  const isPanel = width < PANEL_MAX_WIDTH;
  if (count === 1) {
    return { diameter: Math.min(width, 420), sideBySide: false, isPanel };
  }
  const shared = Math.min((width - CHART_GAP) / 2, 420);
  return shared >= 280
    ? { diameter: shared, sideBySide: true, isPanel }
    : { diameter: Math.min(width, 320), sideBySide: false, isPanel };
};

const SunburstsInner = ({ sections, statuses }: { sections: TaxonomySection[]; statuses: CompetencyStatuses | null }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // The container is empty, at height 0, until its width is known.
  const lastHeight = useRef(0);
  const isShown = statuses !== null && (sections.length === 1 || sections.length === 2);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver(entries => {
      const { width: observedWidth, height } = entries[0].contentRect;
      setWidth(observedWidth);
      // The grade bar's popovers sit below the charts and only reposition on a window resize.
      if (height !== lastHeight.current) {
        lastHeight.current = height;
        window.dispatchEvent(new Event('resize'));
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      // A container that mounts again starts empty, so its first observation must count as a change.
      lastHeight.current = 0;
    };
  }, [isShown]);

  const isDrawn = isShown && width > 0;
  const intl = useIntl();
  const rtl = isRtl(intl.locale);
  const {
    active, dismiss, chartHandlers, tooltipHandlers,
  } = useSunburstHover();

  const layout = isShown ? sunburstLayout(width, sections.length as 1 | 2) : null;
  const diameter = layout?.diameter ?? 0;
  const charts = useMemo<SunburstChart[]>(() => {
    if (!isDrawn || !statuses) {
      return [];
    }
    return sections.map(section => {
      const tree = buildSunburstTree(section, statuses);
      return {
        taxonomyId: section.taxonomyId,
        ...tree,
        segments: layoutSunburst(tree.nodes, tree.tagRingCount, diameter, rtl),
      };
    });
  }, [isDrawn, sections, statuses, diameter, rtl]);

  // The chart anchors, by chart id. A chart's anchor is null until it mounts.
  const [anchors, setAnchors] = useState<Record<number, HTMLElement | null>>({});
  const onAnchor = useCallback((chartId: number, element: HTMLElement | null) => {
    setAnchors(previous => (previous[chartId] === element ? previous : { ...previous, [chartId]: element }));
  }, []);

  // `shown` is `active` only while its segment is in the tree, so a segment that leaves the tree
  // drops the tooltip and the fades in the same render, before the effect resets the hook.
  const activeChart = charts.find(chart => chart.taxonomyId === active?.chartId);
  const activeSegment = activeChart?.segments.find(segment => segment.id === active?.segmentId);
  const shown = activeSegment ? active : null;
  useEffect(() => {
    if (active && !activeSegment) {
      dismiss();
    }
  });
  if (!isShown || !layout) {
    return null;
  }

  const { sideBySide, isPanel } = layout;
  const content = activeChart && activeSegment ? buildSunburstTooltip(activeSegment, activeChart.nodes) : null;
  const activeAnchor = activeChart ? anchors[activeChart.taxonomyId] ?? null : null;

  return (
    <div ref={containerRef} className="competency-sunbursts w-100">
      {isDrawn && (
        <>
          <div
            className={`competency-sunbursts-charts d-flex justify-content-center ${
              sideBySide ? 'competency-sunbursts-side-by-side flex-row align-items-end' : 'flex-column align-items-center'
            }`}
            style={{ gap: CHART_GAP }}
          >
            {sections.map((section, index) => (
              <div
                key={section.taxonomyId}
                className={isPanel ? 'w-100 d-flex flex-column align-items-center' : undefined}
              >
                <Sunburst
                  section={section}
                  chart={charts[index]}
                  diameter={diameter}
                  showTaxonomyName={sections.length === 2}
                  activeSegmentId={shown?.chartId === section.taxonomyId ? shown.segmentId : null}
                  isOtherChartActive={shown !== null && shown.chartId !== section.taxonomyId}
                  svgHandlers={chartHandlers(section.taxonomyId)}
                  onAnchor={onAnchor}
                />
                {isPanel && shown && content && shown.chartId === section.taxonomyId && (
                  <Card
                    data-sunburst-tooltip=""
                    className="competency-sunburst-panel border shadow-none w-100 mt-3 p-2.5"
                    {...tooltipHandlers}
                  >
                    <SunburstTooltip content={content} />
                  </Card>
                )}
              </div>
            ))}
          </div>
          {!isPanel && shown && activeSegment && content && activeAnchor && (
            <SunburstHoverCard
              anchor={activeAnchor}
              positionKey={`${shown.chartId}:${shown.segmentId}`}
              placement={tooltipPlacement(activeSegment.centroid.x, rtl)}
              content={content}
              hasBridge={shown.via === 'hover'}
              handlers={tooltipHandlers}
            />
          )}
          <div className="mt-3 mb-4"><SunburstLegend /></div>
        </>
      )}
    </div>
  );
};

/**
 * The summary charts above the competency cards, with one legend after them: one chart for one
 * taxonomy and two for two. It renders nothing for any other number of taxonomies, while
 * `statuses` is null, or until its own width is known. It makes no request. It dispatches a
 * window resize whenever its own height changes, as when the charts first draw or a panel opens,
 * closes, or changes size, so the grade bar's popovers below it reposition. Hovering or tapping a
 * segment fades the rest of the page's charts around it and shows its tooltip: a floating card at
 * 600px and wider, and below that a panel in the flow under the active chart. A failure while
 * drawing is logged and renders nothing, leaving the cards below.
 */
const CompetencySunbursts = ({ sections, statuses }: { sections: TaxonomySection[]; statuses: CompetencyStatuses | null }) => (
  // The fallback must be an element, not null, as in slots.tsx.
  <ErrorBoundary fallbackComponent={<></>}>
    <SunburstsInner sections={sections} statuses={statuses} />
  </ErrorBoundary>
);

export default CompetencySunbursts;
