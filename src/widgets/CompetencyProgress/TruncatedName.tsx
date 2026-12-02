import { Overlay, Tooltip } from '@openedx/paragon';
import {
  useCallback, useEffect, useRef, useState,
} from 'react';

const HIDE_DELAY_MS = 200;

interface TruncatedNameProps {
  name: string;
  tooltipId: string;
}

/**
 * A name kept on one line and cut short with an ellipsis. Only while it is cut short does the
 * name become a tab stop and show a tooltip with the full name, on hover and on focus.
 *
 * The full name stays in the DOM, so a screen reader reads it whole, and the tooltip is hidden from
 * assistive technology so the name is not read a second time. The tooltip hides on blur, on Escape
 * or a click elsewhere, and 200 ms after the pointer leaves the name or the tooltip, unless the
 * pointer enters either one first, so the pointer can reach the tooltip (WCAG 1.4.13).
 *
 * The name is a `flex-grow-1` item, meant to sit in a flex row owned by the caller.
 */
const TruncatedName = ({ name, tooltipId }: TruncatedNameProps) => {
  const nameRef = useRef<HTMLSpanElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();
  const [isTruncated, setIsTruncated] = useState(false);
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const element = nameRef.current;
    if (!element) {
      return undefined;
    }
    const measure = () => {
      const overflows = element.scrollWidth > element.clientWidth;
      setIsTruncated(overflows);
      if (!overflows) {
        setIsShown(false);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const cancelHide = useCallback(() => clearTimeout(hideTimer.current), []);
  const show = useCallback(() => {
    cancelHide();
    setIsShown(true);
  }, [cancelHide]);
  const hide = useCallback(() => {
    cancelHide();
    setIsShown(false);
  }, [cancelHide]);
  const hideSoon = useCallback(() => {
    cancelHide();
    hideTimer.current = setTimeout(() => setIsShown(false), HIDE_DELAY_MS);
  }, [cancelHide]);

  return (
    <>
      <span
        ref={nameRef}
        className="text-truncate flex-grow-1"
        tabIndex={isTruncated ? 0 : undefined}
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={show}
        onBlur={hide}
      >
        {name}
      </span>
      <Overlay
        target={nameRef.current}
        show={isTruncated && isShown}
        placement="top"
        rootClose
        transition={false}
        onHide={hide}
      >
        <Tooltip id={tooltipId} role="none" aria-hidden="true" onMouseEnter={show} onMouseLeave={hideSoon}>
          {name}
        </Tooltip>
      </Overlay>
    </>
  );
};

export default TruncatedName;
