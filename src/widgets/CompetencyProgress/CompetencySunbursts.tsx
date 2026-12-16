import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary, isRtl, useIntl } from '@openedx/frontend-base';
import { Card } from '@openedx/paragon';
import { buildSunburstTooltip } from '@src/data/sunburstTooltip';
import type { CompetencyStatuses, TaxonomySection } from '@src/data/types';
import Sunburst from './Sunburst';
import type { SunburstActiveInfo } from './Sunburst';
import SunburstHoverCard, { tooltipPlacement } from './SunburstHoverCard';
import SunburstLegend from './SunburstLegend';
import SunburstTooltip from './SunburstTooltip';
import { useSunburstHover } from './useSunburstHover';

const CHART_GAP = 40;

// Below this container width the tooltip is a panel in the flow, not a floating card.
const PANEL_MAX_WIDTH = 600;

// The `onActive` info of the chart that reported it.
type ReportedInfo = SunburstActiveInfo & { chartId: number };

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
  const isShown = statuses !== null && (sections.length === 1 || sections.length === 2);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [isShown]);

  const isDrawn = isShown && width > 0;
  const intl = useIntl();
  const { active, chartHandlers, tooltipHandlers } = useSunburstHover();
  const [info, setInfo] = useState<ReportedInfo | null>(null);
  // One stable callback per chart, so a chart's reporting effect does not see a new `onActive` each render.
  const reporters = useRef(new Map<number, (next: SunburstActiveInfo | null) => void>());
  const reporterFor = useCallback((chartId: number) => {
    let report = reporters.current.get(chartId);
    if (!report) {
      report = (next: SunburstActiveInfo | null) => setInfo(previous => {
        if (next) {
          return { ...next, chartId };
        }
        return previous?.chartId === chartId ? null : previous;
      });
      reporters.current.set(chartId, report);
    }
    return report;
  }, []);

  // The charts push the cards down, so the stock grade bar's popovers need to reposition.
  useEffect(() => {
    if (isDrawn) {
      window.dispatchEvent(new Event('resize'));
    }
  }, [isDrawn]);

  const layout = isShown ? sunburstLayout(width, sections.length as 1 | 2) : null;
  const shown = active && info && info.chartId === active.chartId && info.segment.id === active.segmentId ? info : null;
  const hasPanel = isDrawn && !!layout?.isPanel && shown !== null;

  // The panel pushes what follows it, so the stock grade bar's popovers need to reposition.
  const hadPanel = useRef(false);
  useEffect(() => {
    if (hasPanel !== hadPanel.current) {
      hadPanel.current = hasPanel;
      window.dispatchEvent(new Event('resize'));
    }
  }, [hasPanel]);

  if (!isShown || !layout) {
    return null;
  }

  const { diameter, sideBySide, isPanel } = layout;
  const content = shown ? buildSunburstTooltip(shown.segment, shown.nodes) : null;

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
            {sections.map(section => (
              <Fragment key={section.taxonomyId}>
                <div>
                  <Sunburst
                    section={section}
                    statuses={statuses}
                    diameter={diameter}
                    showTaxonomyName={sections.length === 2}
                    activeSegmentId={active?.chartId === section.taxonomyId ? active.segmentId : null}
                    isOtherChartActive={active !== null && active.chartId !== section.taxonomyId}
                    svgHandlers={chartHandlers(section.taxonomyId)}
                    onActive={reporterFor(section.taxonomyId)}
                  />
                </div>
                {isPanel && shown && content && shown.chartId === section.taxonomyId && (
                  <Card
                    data-sunburst-tooltip=""
                    className="competency-sunburst-panel w-100 p-3"
                    {...tooltipHandlers}
                  >
                    <SunburstTooltip content={content} />
                  </Card>
                )}
              </Fragment>
            ))}
          </div>
          {!isPanel && shown && content && (
            <SunburstHoverCard
              anchor={shown.anchor}
              placement={tooltipPlacement(shown.segment.centroid.x, isRtl(intl.locale))}
              content={content}
              hasStrip={active?.via === 'hover'}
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
 * window resize once the charts show. Hovering or tapping a segment fades the rest of the page's
 * charts around it and shows its tooltip: a floating card at 600px and wider, and below that a
 * panel in the flow under the active chart, which also dispatches a window resize as it opens and
 * closes. A failure while drawing is logged and renders nothing,
 * leaving the cards below.
 */
const CompetencySunbursts = ({ sections, statuses }: { sections: TaxonomySection[]; statuses: CompetencyStatuses | null }) => (
  // The fallback must be an element, not null, as in slots.tsx.
  <ErrorBoundary fallbackComponent={<></>}>
    <SunburstsInner sections={sections} statuses={statuses} />
  </ErrorBoundary>
);

export default CompetencySunbursts;
