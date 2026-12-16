import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { isRtl, useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import { sunburstLitIds } from '@src/data/sunburstTooltip';
import type { CompetencyStatuses, SunburstNode, TaxonomySection } from '@src/data/types';
import messages from './messages';
import statusDisplay from './statusDisplay';
import { layoutSunburst, sunburstRadii } from './sunburstGeometry';
import type { SunburstSegment } from './sunburstGeometry';
import type { SunburstHover } from './useSunburstHover';
import './statusColors.scss';
import './Sunburst.scss';

// The caption is hidden below this diameter, where it no longer fits the hole. It is also hidden
// whenever its widest word is wider than the hole.
const MIN_CAPTION_DIAMETER = 320;

// The in-segment icon shows only on a segment whose arc, at its centroid, is at least this long.
const MIN_ICON_ARC_LENGTH = 22;

export interface SunburstActiveInfo {
  anchor: HTMLElement; segment: SunburstSegment; nodes: SunburstNode[];
}

interface SunburstProps {
  section: TaxonomySection;
  statuses: CompetencyStatuses;
  diameter: number;
  showTaxonomyName: boolean;
  /** The id of this chart's active segment, or null. */
  activeSegmentId?: string | null;
  /** Whether the page's active segment is in another chart, which fades this whole chart. */
  isOtherChartActive?: boolean;
  /** Pointer handlers to spread on the `<svg>`. */
  svgHandlers?: ReturnType<SunburstHover['chartHandlers']>;
  /**
   * Called with the icon box, the active segment, and the chart's nodes once the active segment's
   * icon box mounts, and with null when it unmounts. It is not called again while the same
   * segment stays active.
   */
  onActive?: (info: SunburstActiveInfo | null) => void;
}

/**
 * A static sunburst chart of one taxonomy's statuses: a ring for each depth of competency tags and
 * an outer ring of subsections. It reads statuses from `statuses`, treating a missing entry as
 * Available, and is square with sides of `diameter` px. With `showTaxonomyName`, the taxonomy name
 * shows above the chart and joins its text alternative. No segment is focusable or labelled.
 *
 * While `activeSegmentId` names a segment, the segments outside its branch (itself, its ancestors,
 * and everything under it) fade, and a 22px box sits at its centroid, holding the segment's status
 * icon when its arc is long enough. `onActive` hands that box to the caller as a tooltip anchor.
 * With `isOtherChartActive`, the whole chart fades. The box and icon are `aria-hidden`.
 */
const Sunburst = (
  {
    section, statuses, diameter, showTaxonomyName, activeSegmentId = null, isOtherChartActive = false, svgHandlers, onActive,
  }: SunburstProps,
) => {
  const intl = useIntl();
  const { nodes, tagRingCount } = buildSunburstTree(section, statuses);
  const segments = layoutSunburst(nodes, tagRingCount, diameter, isRtl(intl.locale));
  const activeSegment = segments.find(segment => segment.id === activeSegmentId);
  const litIds = activeSegmentId ? sunburstLitIds(nodes, activeSegmentId) : null;
  const latest = useRef({ segments, nodes, onActive });
  latest.current = { segments, nodes, onActive };
  // Keyed on the id alone, so a re-render that keeps the segment active does not call `onActive`.
  const anchorRef = useCallback((anchor: HTMLElement | null) => {
    const { segments: chartSegments, nodes: chartNodes, onActive: report } = latest.current;
    const segment = chartSegments.find(candidate => candidate.id === activeSegmentId);
    if (!anchor || !segment) {
      report?.(null);
    } else {
      report?.({ anchor, segment, nodes: chartNodes });
    }
  }, [activeSegmentId]);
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
        {activeSegment && (
          <div
            key={activeSegment.id}
            ref={anchorRef}
            data-testid="sunburst-anchor"
            className="competency-sunburst-anchor d-flex align-items-center justify-content-center position-absolute"
            style={{ left: diameter / 2 + activeSegment.centroid.x, top: diameter / 2 + activeSegment.centroid.y }}
            aria-hidden="true"
          >
            {activeSegment.midArcLength >= MIN_ICON_ARC_LENGTH && (
              <span className={statusDisplay[activeSegment.status].className}>
                <Icon src={statusDisplay[activeSegment.status].icon} />
              </span>
            )}
          </div>
        )}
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
