import { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '@openedx/frontend-base';
import type { CompetencyStatuses, TaxonomySection } from '@src/data/types';
import Sunburst from './Sunburst';
import SunburstLegend from './SunburstLegend';

const CHART_GAP = 40;

/**
 * The diameter of each chart, and whether two charts sit side by side, in a container `width` px
 * wide. One chart is the width clamped to 240-420px, and never wider than the container. Two charts
 * sit side by side at (width - 40) / 2, capped at 420px, when that is at least 280px; otherwise
 * they stack at the width capped at 320px.
 */
export const sunburstLayout = (width: number, count: 1 | 2): { diameter: number; sideBySide: boolean } => {
  if (count === 1) {
    return { diameter: Math.min(width, Math.min(Math.max(width, 240), 420)), sideBySide: false };
  }
  const shared = Math.min((width - CHART_GAP) / 2, 420);
  return shared >= 280
    ? { diameter: shared, sideBySide: true }
    : { diameter: Math.min(width, 320), sideBySide: false };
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

  // The charts push the cards down, so the stock grade bar's popovers need to reposition.
  useEffect(() => {
    if (isDrawn) {
      window.dispatchEvent(new Event('resize'));
    }
  }, [isDrawn]);

  if (!isShown) {
    return null;
  }

  const { diameter, sideBySide } = sunburstLayout(width, sections.length as 1 | 2);

  return (
    <div ref={containerRef} className="competency-sunbursts">
      {isDrawn && (
        <>
          <div
            className={`competency-sunbursts-charts d-flex justify-content-center align-items-center ${
              sideBySide ? 'competency-sunbursts-side-by-side flex-row' : 'flex-column'
            }`}
            style={{ gap: CHART_GAP }}
          >
            {sections.map(section => (
              <div key={section.taxonomyId}>
                <Sunburst
                  section={section}
                  statuses={statuses}
                  diameter={diameter}
                  showTaxonomyName={sections.length === 2}
                />
              </div>
            ))}
          </div>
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
 * window resize once the charts show. A failure while drawing is logged and renders nothing,
 * leaving the cards below.
 */
const CompetencySunbursts = ({ sections, statuses }: { sections: TaxonomySection[]; statuses: CompetencyStatuses | null }) => (
  // The fallback must be an element, not null, as in slots.tsx.
  <ErrorBoundary fallbackComponent={<></>}>
    <SunburstsInner sections={sections} statuses={statuses} />
  </ErrorBoundary>
);

export default CompetencySunbursts;
