import { Overlay, Tooltip } from '@openedx/paragon';
import {
  useCallback, useEffect, useId, useRef, useState,
} from 'react';

const HIDE_DELAY_MS = 200;

interface TruncatedNameProps {
  name: string;
}

/**
 * A name kept on one line and cut short with an ellipsis. Only a truncated name is a tab stop,
 * and it shows the full name in a tooltip on hover and on focus.
 *
 * The full name stays in the DOM, and the tooltip is hidden from assistive technology so the name
 * is not read twice. The tooltip stays while the name has focus or the pointer is over the name
 * or the tooltip, and can be dismissed with Escape (WCAG 1.4.13) or a click elsewhere.
 *
 * The name is a `flex-grow-1` item, meant to sit in a flex row owned by the caller.
 */
const TruncatedName = ({ name }: TruncatedNameProps) => {
  const tooltipId = useId();
  const nameRef = useRef<HTMLSpanElement>(null);
  const hasFocus = useRef(false);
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
    if (hasFocus.current) {
      return;
    }
    hideTimer.current = setTimeout(() => setIsShown(false), HIDE_DELAY_MS);
  }, [cancelHide]);
  const handleFocus = useCallback(() => {
    hasFocus.current = true;
    show();
  }, [show]);
  const handleBlur = useCallback(() => {
    hasFocus.current = false;
    hide();
  }, [hide]);

  return (
    <>
      <span
        ref={nameRef}
        className="text-truncate flex-grow-1"
        tabIndex={isTruncated ? 0 : undefined}
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={handleFocus}
        onBlur={handleBlur}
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
