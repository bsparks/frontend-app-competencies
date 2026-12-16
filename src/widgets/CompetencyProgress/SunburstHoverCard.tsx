import { Card, Overlay } from '@openedx/paragon';
import type { SunburstTooltipContent } from '@src/data/types';
import type { SunburstHover } from './useSunburstHover';
import SunburstTooltip from './SunburstTooltip';
import './Sunburst.scss';

/**
 * The side of a segment's anchor the card opens on, from the segment's centroid x measured from
 * the chart's center. A segment clearly off-center opens away from the center; one near the center
 * opens toward the reading direction's end.
 */
export const tooltipPlacement = (centroidX: number, isRtl: boolean): 'left' | 'right' => {
  if (centroidX > 1) {
    return 'right';
  }
  if (centroidX < -1) {
    return 'left';
  }
  return isRtl ? 'left' : 'right';
};

interface SunburstHoverCardProps {
  anchor: HTMLElement;
  placement: 'left' | 'right';
  content: SunburstTooltipContent;
  /** Adds a transparent strip between the card and the anchor, so the pointer can cross the gap. */
  hasStrip: boolean;
  handlers: SunburstHover['tooltipHandlers'];
}

/**
 * A card with a segment's tooltip content, floated beside `anchor` and flipped to the other side,
 * the top, or the bottom when it does not fit. The wrapper receives the pointer handlers, so the
 * pointer can move from the segment onto the card without closing it.
 */
const SunburstHoverCard = ({
  anchor, placement, content, hasStrip, handlers,
}: SunburstHoverCardProps) => (
  <Overlay
    show
    target={anchor}
    placement={placement}
    flip
    transition={false}
    popperConfig={{
      modifiers: [
        { name: 'offset', options: { offset: [0, 20] } },
        { name: 'flip', options: { fallbackPlacements: [placement === 'right' ? 'left' : 'right', 'top', 'bottom'] } },
        { name: 'preventOverflow', options: { altAxis: true, padding: 16 } },
      ],
    }}
  >
    {({ ref, style, placement: finalPlacement }) => (
      <div
        ref={ref}
        style={style}
        data-sunburst-tooltip=""
        data-placement={finalPlacement}
        className={`competency-sunburst-card${hasStrip ? ' competency-sunburst-card-strip' : ''}`}
        {...handlers}
      >
        <Card className="p-3">
          <SunburstTooltip content={content} />
        </Card>
      </div>
    )}
  </Overlay>
);

export default SunburstHoverCard;
