import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

/**
 * What a chart reports for its active segment: the anchor box, the segment, and the chart's nodes.
 * The anchor is mounted and sits at the segment's centroid.
 */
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
   * icon box mounts, and again whenever that segment or the nodes change while it stays active
   * (a new `activeSegmentId`, `statuses`, `section`, or `diameter`). The box is one element for as
   * long as this chart has an active segment: it moves to a new segment's centroid and never
   * remounts, so the box and segment of a call always belong together. Called with null when no
   * segment is active here any more or the chart unmounts. It is not called again by a re-render
   * with unchanged props.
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
  const rtl = isRtl(intl.locale);
  const { nodes, tagRingCount, segments } = useMemo(() => {
    const tree = buildSunburstTree(section, statuses);
    return { ...tree, segments: layoutSunburst(tree.nodes, tree.tagRingCount, diameter, rtl) };
  }, [section, statuses, diameter, rtl]);
  const activeSegment = segments.find(segment => segment.id === activeSegmentId);
  const litIds = activeSegmentId ? sunburstLitIds(nodes, activeSegmentId) : null;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const latestOnActive = useRef(onActive);
  latestOnActive.current = onActive;
  const hasReported = useRef(false);
  // Runs whenever the anchor box, the active segment, or the tree changes, so the caller's info
  // never goes stale. The segment and nodes are memoized, so a re-render alone does not run it.
  useEffect(() => {
    if (anchor && activeSegment) {
      hasReported.current = true;
      latestOnActive.current?.({ anchor, segment: activeSegment, nodes });
    } else if (hasReported.current) {
      hasReported.current = false;
      latestOnActive.current?.(null);
    }
  }, [anchor, activeSegment, nodes]);
  useEffect(() => () => {
    if (hasReported.current) {
      latestOnActive.current?.(null);
    }
  }, []);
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
            ref={setAnchor}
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
