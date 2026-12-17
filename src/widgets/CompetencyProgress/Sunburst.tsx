import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { sunburstLitIds } from '@src/data/sunburstTooltip';
import type { SunburstNode, TaxonomySection } from '@src/data/types';
import messages from './messages';
import statusDisplay from './statusDisplay';
import { sunburstRadii } from './sunburstGeometry';
import type { SunburstSegment } from './sunburstGeometry';
import type { SunburstHover } from './useSunburstHover';
import './statusColors.scss';
import './Sunburst.scss';

// The caption is hidden below this diameter, where it no longer fits the hole. It is also hidden
// whenever its widest word is wider than the hole.
const MIN_CAPTION_DIAMETER = 320;

// The in-segment icon shows only on a segment whose arc, at its centroid, is at least this long.
const MIN_ICON_ARC_LENGTH = 22;

/** One taxonomy's tree and its laid-out segments, as `SunburstsInner` builds them. */
export interface SunburstChart {
  taxonomyId: number; nodes: SunburstNode[]; tagRingCount: number; segments: SunburstSegment[];
}

interface SunburstProps {
  section: TaxonomySection;
  chart: SunburstChart;
  diameter: number;
  showTaxonomyName: boolean;
  /** The id of this chart's active segment, or null. */
  activeSegmentId?: string | null;
  /** Whether the page's active segment is in another chart, which fades this whole chart. */
  isOtherChartActive?: boolean;
  /** Pointer handlers to spread on the `<svg>`. */
  svgHandlers?: ReturnType<SunburstHover['chartHandlers']>;
  /** Receives the chart's id and its anchor box element, or null when the box is gone. */
  onAnchor?: (chartId: number, element: HTMLElement | null) => void;
}

/**
 * A sunburst chart of one taxonomy's statuses: a ring for each depth of competency tags and an
 * outer ring of subsections, drawn from the laid-out `chart` in a square with sides of `diameter`
 * px. With `showTaxonomyName`, the taxonomy name shows above the chart and joins its text
 * alternative. No segment is focusable or labelled.
 *
 * A 22px anchor box is always mounted, and `onAnchor` hands it to the caller. While
 * `activeSegmentId` names a segment, the segments outside its branch (itself, its ancestors, and
 * everything under it) fade, and the box sits at its centroid, holding the segment's status icon
 * when its arc is long enough. With `isOtherChartActive`, the whole chart fades. The box and icon
 * are `aria-hidden`.
 */
const Sunburst = (
  {
    section, chart, diameter, showTaxonomyName, activeSegmentId = null, isOtherChartActive = false, svgHandlers, onAnchor,
  }: SunburstProps,
) => {
  const intl = useIntl();
  const { nodes, tagRingCount, segments } = chart;
  const activeSegment = segments.find(segment => segment.id === activeSegmentId);
  const litIds = activeSegmentId ? sunburstLitIds(nodes, activeSegmentId) : null;
  // Stable across renders, so React calls it only on mount and unmount, not on every render.
  const { taxonomyId } = section;
  const setAnchor = useCallback((element: HTMLElement | null) => onAnchor?.(taxonomyId, element), [onAnchor, taxonomyId]);
  const captionRef = useRef<HTMLDivElement>(null);
  const [captionFits, setCaptionFits] = useState(true);
  const caption = intl.formatMessage(messages.sunburstCaption);
  const showCaption = diameter >= MIN_CAPTION_DIAMETER;

  // The caption box is as wide as the hole, so a word wider than the hole overflows the box.
  useLayoutEffect(() => {
    const el = captionRef.current;
    if (el) {
      setCaptionFits(el.scrollWidth <= el.clientWidth);
    }
  }, [diameter, caption, showCaption]);

  const label = showTaxonomyName
    ? intl.formatMessage(messages.sunburstAltWithTaxonomy, { taxonomy: section.name })
    : intl.formatMessage(messages.sunburstAlt);

  return (
    <>
      {showTaxonomyName && (
        <div className="competency-sunburst-name text-center font-weight-bold" aria-hidden="true">{section.name}</div>
      )}
      <div className="competency-sunburst" style={{ width: diameter, height: diameter }}>
        <svg
          role="img"
          aria-label={label}
          width={diameter}
          height={diameter}
          viewBox={`${-diameter / 2} ${-diameter / 2} ${diameter} ${diameter}`}
          {...svgHandlers}
        >
          {segments.map(segment => (
            <path
              key={segment.id}
              d={segment.d}
              data-segment-id={segment.id}
              data-status={segment.status}
              data-ring={segment.kind === 'tag' ? segment.ring : 'subsection'}
              data-dimmed={isOtherChartActive || (litIds && !litIds.has(segment.id)) ? true : undefined}
            />
          ))}
        </svg>
        <div
          ref={setAnchor}
          className="competency-sunburst-anchor d-flex align-items-center justify-content-center position-absolute"
          style={{
            left: diameter / 2 + (activeSegment?.centroid.x ?? 0),
            top: diameter / 2 + (activeSegment?.centroid.y ?? 0),
          }}
          aria-hidden="true"
        >
          {activeSegment && activeSegment.midArcLength >= MIN_ICON_ARC_LENGTH && (
            <span className={`${statusDisplay[activeSegment.status].className} competency-status-icon`}>
              <Icon src={statusDisplay[activeSegment.status].icon} />
            </span>
          )}
        </div>
        {showCaption && (
          <div
            ref={captionRef}
            className="competency-sunburst-caption position-absolute d-flex justify-content-center text-uppercase micro font-weight-bold text-center"
            style={{
              width: 2 * sunburstRadii(diameter, tagRingCount).hole,
              visibility: captionFits ? undefined : 'hidden',
            }}
            aria-hidden="true"
          >
            {caption}
          </div>
        )}
      </div>
    </>
  );
};

export default Sunburst;
