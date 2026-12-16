import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';

/** The page's active segment: the chart and segment, and whether a hover or a tap made it active. */
export interface ActiveSegment {
  chartId: number; segmentId: string; via: 'hover' | 'tap';
}

/** What `useSunburstHover` returns: the active segment and the handlers that drive it. */
export interface SunburstHover {
  active: ActiveSegment | null;
  /** Closes the tooltip now and cancels any pending show or close. */
  dismiss: () => void;
  /** Spread on a chart's `<svg>`. */
  chartHandlers: (chartId: number) => {
    onPointerOver: (event: React.PointerEvent) => void;
    onPointerLeave: (event: React.PointerEvent) => void;
    onPointerUp: (event: React.PointerEvent) => void;
  };
  /** Spread on the floating card's wrapper or the panel. Touch pointers are ignored, as on the chart. */
  tooltipHandlers: {
    onPointerEnter: (event: React.PointerEvent) => void;
    onPointerLeave: (event: React.PointerEvent) => void;
  };
}

/** How long a mouse pointer must stay over the segments before the first tooltip shows. */
export const FIRST_SHOW_PAUSE_MS = 250;
/** How long after the pointer leaves the segments and the tooltip before an open tooltip closes. */
export const CLOSE_GRACE_MS = 150;

interface Target {
  chartId: number; segmentId: string;
}

const SEGMENT_SELECTOR = '[data-segment-id]';
const TOOLTIP_SELECTOR = '[data-sunburst-tooltip]';

const sameTarget = (a: Target | null, b: Target) => a !== null && a.chartId === b.chartId && a.segmentId === b.segmentId;

const segmentOf = (target: EventTarget | null) => (
  target instanceof Element ? target.closest(SEGMENT_SELECTOR)?.getAttribute('data-segment-id') ?? null : null
);

/**
 * Holds the page's single active sunburst segment, shown by a mouse or pen hovering it or by a touch tap.
 *
 * A mouse pointer waits `FIRST_SHOW_PAUSE_MS` over a segment before the first tooltip, switches segments at
 * once while one shows, and closes `CLOSE_GRACE_MS` after leaving the segments and the tooltip. A tap
 * activates a segment at once. While a tooltip is open, a press outside the segments and the tooltip, or
 * Escape, closes it; after Escape with the pointer on a segment, that segment stays closed until the pointer
 * enters another segment or leaves the chart. `dismiss` closes it from outside. Timers and document
 * listeners are removed on unmount.
 */
export const useSunburstHover = (): SunburstHover => {
  const [active, setActive] = useState<ActiveSegment | null>(null);
  const activeRef = useRef<ActiveSegment | null>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTarget = useRef<Target | null>(null);
  const escapeClosed = useRef<Target | null>(null);
  const isPointerOnSegment = useRef(false);

  const activate = useCallback((next: ActiveSegment | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const cancelPause = useCallback(() => {
    if (pauseTimer.current !== null) {
      clearTimeout(pauseTimer.current);
    }
    pauseTimer.current = null;
    pendingTarget.current = null;
  }, []);

  const cancelGrace = useCallback(() => {
    if (graceTimer.current !== null) {
      clearTimeout(graceTimer.current);
    }
    graceTimer.current = null;
  }, []);

  const enter = useCallback((target: Target) => {
    if (sameTarget(escapeClosed.current, target)) {
      return;
    }
    escapeClosed.current = null;
    cancelGrace();
    const current = activeRef.current;
    if (current) {
      if (!sameTarget(current, target)) {
        activate({ ...target, via: 'hover' });
      }
      return;
    }
    pendingTarget.current = target;
    if (pauseTimer.current === null) {
      pauseTimer.current = setTimeout(() => {
        const pending = pendingTarget.current;
        pauseTimer.current = null;
        pendingTarget.current = null;
        if (pending) {
          activate({ ...pending, via: 'hover' });
        }
      }, FIRST_SHOW_PAUSE_MS);
    }
  }, [activate, cancelGrace]);

  const leave = useCallback(() => {
    cancelPause();
    if (activeRef.current && graceTimer.current === null) {
      graceTimer.current = setTimeout(() => {
        graceTimer.current = null;
        activate(null);
      }, CLOSE_GRACE_MS);
    }
  }, [activate, cancelPause]);

  const chartHandlers = useCallback((chartId: number) => ({
    onPointerOver: (event: React.PointerEvent) => {
      if (event.pointerType === 'touch') {
        return;
      }
      const segmentId = segmentOf(event.target);
      isPointerOnSegment.current = segmentId !== null;
      if (segmentId === null) {
        leave();
      } else {
        enter({ chartId, segmentId });
      }
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType === 'touch') {
        return;
      }
      isPointerOnSegment.current = false;
      escapeClosed.current = null;
      leave();
    },
    onPointerUp: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') {
        return;
      }
      const segmentId = segmentOf(event.target);
      if (segmentId === null) {
        return;
      }
      const target = { chartId, segmentId };
      if (sameTarget(activeRef.current, target)) {
        return;
      }
      cancelPause();
      cancelGrace();
      escapeClosed.current = null;
      activate({ ...target, via: 'tap' });
    },
  }), [enter, leave, cancelPause, cancelGrace, activate]);

  const tooltipHandlers = useMemo(() => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') {
        cancelGrace();
      }
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') {
        leave();
      }
    },
  }), [cancelGrace, leave]);

  const dismiss = useCallback(() => {
    cancelPause();
    cancelGrace();
    activate(null);
  }, [cancelPause, cancelGrace, activate]);

  const isOpen = active !== null;
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onPointerDown = (event: PointerEvent) => {
      const { target } = event;
      if (target instanceof Element && target.closest(`${SEGMENT_SELECTOR}, ${TOOLTIP_SELECTOR}`)) {
        return;
      }
      dismiss();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      const current = activeRef.current;
      // Only a pointer resting on a segment would re-enter it at once, so only then is the segment remembered.
      escapeClosed.current = current && isPointerOnSegment.current
        ? { chartId: current.chartId, segmentId: current.segmentId }
        : null;
      dismiss();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, dismiss]);

  useEffect(() => () => {
    cancelPause();
    cancelGrace();
  }, [cancelPause, cancelGrace]);

  return { active, dismiss, chartHandlers, tooltipHandlers };
};
