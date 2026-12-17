import { useLayoutEffect, useRef } from 'react';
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
  /**
   * Changes whenever the card should re-measure and re-position itself against `anchor`, for
   * example with the active segment. Popper does not notice an anchor that moves, or content that
   * changes size, on its own.
   */
  positionKey: string;
  placement: 'left' | 'right';
  content: SunburstTooltipContent;
  /**
   * Turns on the transparent bridge across the gap between the card and the anchor, so the pointer
   * can cross it. Off, the bridge stays mounted and lets the pointer through: Popper places an arrow
   * element only when the card is created or its placement changes.
   */
  hasBridge: boolean;
  handlers: SunburstHover['tooltipHandlers'];
}

/**
 * A card with a segment's tooltip content, floated beside `anchor` and flipped to the other side,
 * the top, or the bottom when it does not fit. The wrapper receives the pointer handlers, so the
 * pointer can move from the segment onto the card without closing it. The card stays mounted when
 * `positionKey` changes and `anchor` is the same element, moving to follow it.
 */
const SunburstHoverCard = ({
  anchor, positionKey, placement, content, hasBridge, handlers,
}: SunburstHoverCardProps) => {
  const popperRef = useRef<{ scheduleUpdate: () => void } | null>(null);
  // Runs after the Overlay has rendered with this key's content and the anchor has moved, so Popper
  // measures the final sizes and positions.
  useLayoutEffect(() => {
    popperRef.current?.scheduleUpdate();
  }, [positionKey]);

  return (
    <Overlay
      show
      target={anchor}
      placement={placement}
      flip
      transition={false}
      popperConfig={{
        modifiers: [
          // Sunburst.scss sizes the bridge from this 20px offset.
          { name: 'offset', options: { offset: [0, 20] } },
          { name: 'flip', options: { fallbackPlacements: [placement === 'right' ? 'left' : 'right', 'top', 'bottom'] } },
          { name: 'preventOverflow', options: { altAxis: true, padding: 16 } },
        ],
      }}
    >
      {({ ref, style, placement: finalPlacement, popper, arrowProps }) => {
        popperRef.current = popper;
        return (
          <div
            ref={ref}
            style={style}
            data-sunburst-tooltip=""
            data-placement={finalPlacement}
            className="competency-sunburst-card"
            {...handlers}
          >
            <div
              className={`competency-sunburst-card-bridge${hasBridge ? '' : ' competency-sunburst-card-bridge-off'}`}
              ref={arrowProps.ref}
              style={arrowProps.style}
            />
            <Card className="p-2.5">
              <SunburstTooltip content={content} />
            </Card>
          </div>
        );
      }}
    </Overlay>
  );
};

export default SunburstHoverCard;
