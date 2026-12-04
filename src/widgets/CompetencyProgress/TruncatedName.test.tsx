import { act, fireEvent, render, screen } from '@testing-library/react';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import TruncatedName from './TruncatedName';

const NAME = 'A very long competency name that does not fit';

let observerCallback: () => void;
let disconnect: jest.Mock;
let scrollWidth: number;
let clientWidth: number;
let unexpectedErrors: unknown[][];

const renderName = () => render(<TruncatedName name={NAME} />);
const getName = () => screen.getByText(NAME, { selector: '.text-truncate' });
const getTooltip = () => screen.getByText(NAME, { selector: '.tooltip-inner' }).closest('.tooltip') as HTMLElement;
const queryTooltip = () => document.querySelector('.tooltip');
// Popper positions the tooltip in a microtask, so each step runs inside an async act.
const interact = (action: () => unknown) => act(async () => {
  action();
});
const advance = (ms: number) => interact(() => jest.advanceTimersByTime(ms));
const truncate = () => {
  scrollWidth = 300;
  clientWidth = 100;
};

describe('TruncatedName', () => {
  beforeEach(() => {
    scrollWidth = 100;
    clientWidth = 100;
    unexpectedErrors = collectUnexpectedConsoleErrors();
    disconnect = jest.fn();
    global.ResizeObserver = jest.fn().mockImplementation((callback: () => void) => {
      observerCallback = callback;
      return { observe: jest.fn(), unobserve: jest.fn(), disconnect };
    });
    jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => scrollWidth);
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => clientWidth);
  });

  afterEach(() => {
    jest.useRealTimers();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  describe('when the name fits', () => {
    it('renders the name without a tab stop and shows no tooltip on hover or focus', async () => {
      renderName();
      const name = getName();
      expect(name).toHaveClass('text-truncate', 'flex-grow-1');
      expect(name).not.toHaveAttribute('tabindex');
      await interact(() => fireEvent.mouseEnter(name));
      await interact(() => fireEvent.focus(name));
      expect(queryTooltip()).not.toBeInTheDocument();
    });
  });

  describe('when the name is truncated', () => {
    beforeEach(truncate);

    it('adds a tab stop and keeps the full name as the text', () => {
      renderName();
      expect(getName()).toHaveAttribute('tabindex', '0');
      expect(getName()).toHaveTextContent(NAME);
      expect(queryTooltip()).not.toBeInTheDocument();
    });

    it('shows the tooltip on hover', async () => {
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      expect(getTooltip()).toBeInTheDocument();
    });

    it('shows the tooltip on focus and hides it on blur', async () => {
      renderName();
      await interact(() => fireEvent.focus(getName()));
      expect(getTooltip()).toBeInTheDocument();
      await interact(() => fireEvent.blur(getName()));
      expect(queryTooltip()).not.toBeInTheDocument();
    });

    it('hides the tooltip on Escape without moving focus', async () => {
      renderName();
      await interact(() => getName().focus());
      expect(getTooltip()).toBeInTheDocument();
      await interact(() => fireEvent.keyUp(getName(), { key: 'Escape', keyCode: 27 }));
      expect(queryTooltip()).not.toBeInTheDocument();
      expect(getName()).toHaveFocus();
    });

    it('hides the tooltip on a click elsewhere', async () => {
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      await interact(() => fireEvent.click(document.body));
      expect(queryTooltip()).not.toBeInTheDocument();
    });

    it('keeps the tooltip when the pointer moves from the name onto it within 200 ms', async () => {
      jest.useFakeTimers();
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      await interact(() => fireEvent.mouseLeave(getName()));
      await advance(199);
      await interact(() => fireEvent.mouseEnter(getTooltip()));
      await advance(1000);
      expect(getTooltip()).toBeInTheDocument();
    });

    it('hides the tooltip 200 ms after the pointer leaves both the name and the tooltip', async () => {
      jest.useFakeTimers();
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      await interact(() => fireEvent.mouseLeave(getName()));
      await interact(() => fireEvent.mouseEnter(getTooltip()));
      await interact(() => fireEvent.mouseLeave(getTooltip()));
      await advance(199);
      expect(getTooltip()).toBeInTheDocument();
      await advance(1);
      expect(queryTooltip()).not.toBeInTheDocument();
    });

    it('keeps the tooltip when the pointer returns to the name within 200 ms', async () => {
      jest.useFakeTimers();
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      await interact(() => fireEvent.mouseLeave(getName()));
      await interact(() => fireEvent.mouseEnter(getName()));
      await advance(1000);
      expect(getTooltip()).toBeInTheDocument();
    });

    it('keeps the tooltip while the name has focus after the pointer enters and leaves it', async () => {
      jest.useFakeTimers();
      renderName();
      await interact(() => getName().focus());
      await interact(() => fireEvent.mouseEnter(getName()));
      await interact(() => fireEvent.mouseLeave(getName()));
      await advance(300);
      expect(getTooltip()).toBeInTheDocument();
      expect(getName()).toHaveFocus();
      await interact(() => getName().blur());
      expect(queryTooltip()).not.toBeInTheDocument();
    });

    it('gives the tooltip no tooltip role and hides it from assistive technology', async () => {
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      const tooltip = getTooltip();
      expect(tooltip.id).not.toBe('');
      expect(tooltip).toHaveAttribute('role', 'none');
      expect(tooltip).toHaveAttribute('aria-hidden', 'true');
      expect(getName()).not.toHaveAttribute('aria-describedby');
    });

    it('stops being truncated, and drops the tooltip, when the observer reports a wider column', async () => {
      renderName();
      await interact(() => fireEvent.mouseEnter(getName()));
      expect(getTooltip()).toBeInTheDocument();
      scrollWidth = 100;
      await interact(() => observerCallback());
      expect(getName()).not.toHaveAttribute('tabindex');
      expect(queryTooltip()).not.toBeInTheDocument();
    });
  });

  it('does not show the tooltip again on its own when the name overflows again', async () => {
    truncate();
    renderName();
    await interact(() => fireEvent.focus(getName()));
    expect(getTooltip()).toBeInTheDocument();
    scrollWidth = 100;
    await interact(() => observerCallback());
    expect(queryTooltip()).not.toBeInTheDocument();
    truncate();
    await interact(() => observerCallback());
    expect(getName()).toHaveAttribute('tabindex', '0');
    expect(queryTooltip()).not.toBeInTheDocument();
    await interact(() => fireEvent.mouseEnter(getName()));
    expect(getTooltip()).toBeInTheDocument();
  });

  it('becomes truncated when the observer reports a narrower column', async () => {
    renderName();
    expect(getName()).not.toHaveAttribute('tabindex');
    truncate();
    await interact(() => observerCallback());
    expect(getName()).toHaveAttribute('tabindex', '0');
  });

  it('measures again when the name changes', () => {
    const { rerender } = render(<TruncatedName name="Short" />);
    expect(screen.getByText('Short')).not.toHaveAttribute('tabindex');
    truncate();
    rerender(<TruncatedName name={NAME} />);
    expect(getName()).toHaveAttribute('tabindex', '0');
  });

  it('disconnects the observer on unmount', () => {
    const { unmount } = renderName();
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it('clears a pending hide timer on unmount', async () => {
    jest.useFakeTimers();
    truncate();
    const { unmount } = renderName();
    await interact(() => fireEvent.mouseEnter(getName()));
    await interact(() => fireEvent.mouseLeave(getName()));
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
