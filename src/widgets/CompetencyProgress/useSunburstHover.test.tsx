import { act, fireEvent, render, screen } from '@testing-library/react';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import { useSunburstHover } from './useSunburstHover';

const Harness = () => {
  const { active, chartHandlers, tooltipHandlers, dismiss } = useSunburstHover();
  return (
    <div>
      <svg data-testid="chart-1" {...chartHandlers(1)}>
        <path data-testid="a" data-segment-id="a" />
        <path data-testid="b" data-segment-id="b" />
        <circle data-testid="hole-1" />
      </svg>
      <svg data-testid="chart-2" {...chartHandlers(2)}>
        <path data-testid="c" data-segment-id="c" />
      </svg>
      {active && <div data-testid="tooltip" data-sunburst-tooltip="" {...tooltipHandlers}><span data-testid="tooltip-text">x</span></div>}
      <button type="button">outside</button>
      <button type="button" onClick={dismiss}>dismiss</button>
      <output data-testid="active">{JSON.stringify(active)}</output>
    </div>
  );
};

const activeValue = () => JSON.parse(screen.getByTestId('active').textContent as string);
const advance = (ms: number) => act(() => {
  jest.advanceTimersByTime(ms);
});
const touch = { pointerType: 'touch' };

// jsdom's pointer events may drop pointerType, so define it on the event itself.
const firePointer = (type: string, element: Element, init: { pointerType?: string } = {}) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  if (init.pointerType !== undefined) {
    Object.defineProperty(event, 'pointerType', { value: init.pointerType });
  }
  fireEvent(element, event);
};
const over = (id: string, init?: { pointerType?: string }) => firePointer('pointerover', screen.getByTestId(id), init);
const up = (id: string, init?: { pointerType?: string }) => firePointer('pointerup', screen.getByTestId(id), init);
const leaveChart = (id = 'chart-1') => fireEvent.pointerLeave(screen.getByTestId(id));

describe('useSunburstHover', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    jest.useFakeTimers();
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => {
    jest.useRealTimers();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  const showA = () => {
    over('a');
    advance(250);
    expect(activeValue()).toEqual({ chartId: 1, segmentId: 'a', via: 'hover' });
  };

  it('waits 250ms before the first tooltip', () => {
    render(<Harness />);
    over('a');
    advance(249);
    expect(activeValue()).toBeNull();
    advance(1);
    expect(activeValue()).toEqual({ chartId: 1, segmentId: 'a', via: 'hover' });
  });

  it('retargets the pause without restarting it', () => {
    render(<Harness />);
    over('a');
    advance(200);
    over('b');
    advance(50);
    expect(activeValue()).toEqual({ chartId: 1, segmentId: 'b', via: 'hover' });
  });

  it('shows nothing for a quick pass', () => {
    render(<Harness />);
    over('a');
    advance(100);
    leaveChart();
    advance(1000);
    expect(activeValue()).toBeNull();
  });

  it('shows nothing when the pointer moves onto a non-segment during the pause', () => {
    render(<Harness />);
    over('a');
    advance(100);
    over('hole-1');
    advance(1000);
    expect(activeValue()).toBeNull();
  });

  it('switches at once while showing', () => {
    render(<Harness />);
    showA();
    over('b');
    expect(activeValue()).toEqual({ chartId: 1, segmentId: 'b', via: 'hover' });
    over('c');
    expect(activeValue()).toEqual({ chartId: 2, segmentId: 'c', via: 'hover' });
  });

  it('keeps the tooltip through the grace delay onto the card', () => {
    render(<Harness />);
    showA();
    leaveChart();
    advance(100);
    fireEvent.pointerEnter(screen.getByTestId('tooltip'));
    advance(1000);
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
    fireEvent.pointerLeave(screen.getByTestId('tooltip'));
    advance(150);
    expect(activeValue()).toBeNull();
  });

  it('keeps the active segment when it is entered again during the grace delay', () => {
    render(<Harness />);
    showA();
    over('hole-1');
    advance(100);
    over('a');
    advance(1000);
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
  });

  it('closes 150ms after leaving for neither a segment nor the tooltip', () => {
    render(<Harness />);
    showA();
    over('hole-1');
    advance(149);
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
    advance(1);
    expect(activeValue()).toBeNull();
    over('b');
    advance(249);
    expect(activeValue()).toBeNull();
    advance(1);
    expect(activeValue()).toMatchObject({ segmentId: 'b' });
  });

  it('does not extend the grace delay on repeated non-segment movement', () => {
    render(<Harness />);
    showA();
    over('hole-1');
    advance(100);
    over('hole-1');
    advance(50);
    expect(activeValue()).toBeNull();
  });

  it('closes on Escape and stays closed on that segment', () => {
    render(<Harness />);
    showA();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(activeValue()).toBeNull();
    over('a');
    advance(1000);
    expect(activeValue()).toBeNull();
    over('b');
    advance(250);
    expect(activeValue()).toMatchObject({ segmentId: 'b' });
  });

  it('reopens the Escape-closed segment after the pointer leaves the chart', () => {
    render(<Harness />);
    showA();
    fireEvent.keyDown(document, { key: 'Escape' });
    leaveChart();
    over('a');
    advance(250);
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
  });

  it('does not remember an Escape that closed the tooltip while the pointer was on the card', () => {
    render(<Harness />);
    showA();
    leaveChart();
    fireEvent.pointerEnter(screen.getByTestId('tooltip'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(activeValue()).toBeNull();
    over('a');
    advance(250);
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
  });

  it('dismisses an open tooltip at once, and cancels a pending close', () => {
    render(<Harness />);
    showA();
    leaveChart();
    fireEvent.click(screen.getByText('dismiss'));
    expect(activeValue()).toBeNull();
    advance(1000);
    expect(activeValue()).toBeNull();
  });

  it('dismisses a pending first show', () => {
    render(<Harness />);
    over('a');
    fireEvent.click(screen.getByText('dismiss'));
    advance(1000);
    expect(activeValue()).toBeNull();
  });

  it('removes its document listeners after a dismiss', () => {
    const remove = jest.spyOn(document, 'removeEventListener');
    render(<Harness />);
    showA();
    fireEvent.click(screen.getByText('dismiss'));
    expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function));
    remove.mockRestore();
  });

  it('ignores other keys', () => {
    render(<Harness />);
    showA();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
  });

  it('closes at once on a mouse press outside the chart and the tooltip', () => {
    render(<Harness />);
    showA();
    fireEvent.pointerDown(screen.getByTestId('tooltip-text'));
    expect(activeValue()).toMatchObject({ segmentId: 'a' });
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(activeValue()).toBeNull();
  });

  describe('touch', () => {
    it('activates on pointerup over a segment and ignores a repeat', () => {
      render(<Harness />);
      up('a', touch);
      expect(activeValue()).toEqual({ chartId: 1, segmentId: 'a', via: 'tap' });
      up('a', touch);
      expect(activeValue()).toEqual({ chartId: 1, segmentId: 'a', via: 'tap' });
      up('b', touch);
      expect(activeValue()).toEqual({ chartId: 1, segmentId: 'b', via: 'tap' });
    });

    it('closes on a press outside and keeps the tooltip on a press inside it', () => {
      render(<Harness />);
      up('a', touch);
      fireEvent.pointerDown(screen.getByTestId('tooltip-text'));
      expect(activeValue()).toMatchObject({ segmentId: 'a' });
      fireEvent.pointerDown(screen.getByText('outside'));
      expect(activeValue()).toBeNull();
    });

    it('ignores pointerover, and pointerleave after a tap', () => {
      render(<Harness />);
      over('a', touch);
      advance(1000);
      expect(activeValue()).toBeNull();
      up('a', touch);
      over('hole-1', touch);
      firePointer('pointerout', screen.getByTestId('chart-1'), touch);
      advance(1000);
      expect(activeValue()).toMatchObject({ segmentId: 'a', via: 'tap' });
    });

    it('stays open when a touch leaves the tooltip after a tap', () => {
      render(<Harness />);
      up('a', touch);
      firePointer('pointerover', screen.getByTestId('tooltip-text'), touch);
      firePointer('pointerup', screen.getByTestId('tooltip-text'), touch);
      firePointer('pointerout', screen.getByTestId('tooltip'), touch);
      advance(1000);
      expect(activeValue()).toMatchObject({ segmentId: 'a', via: 'tap' });
    });

    it('does nothing for a touch pointerup on a non-segment', () => {
      render(<Harness />);
      up('hole-1', touch);
      expect(activeValue()).toBeNull();
    });

    it('opens nothing when a touch is cancelled', () => {
      render(<Harness />);
      fireEvent.pointerDown(screen.getByTestId('a'), touch);
      fireEvent.pointerCancel(screen.getByTestId('a'), touch);
      expect(activeValue()).toBeNull();
    });
  });

  it('treats a pen as a mouse', () => {
    render(<Harness />);
    over('a', { pointerType: 'pen' });
    advance(249);
    expect(activeValue()).toBeNull();
    advance(1);
    expect(activeValue()).toEqual({ chartId: 1, segmentId: 'a', via: 'hover' });
  });

  it('sets no state after unmount', () => {
    const { unmount } = render(<Harness />);
    over('a');
    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
    advance(1000);
    expect(unexpectedErrors).toEqual([]);
  });

  it('removes its document listeners on unmount', () => {
    const remove = jest.spyOn(document, 'removeEventListener');
    try {
      const { unmount } = render(<Harness />);
      showA();
      unmount();
      expect(remove.mock.calls.map(call => call[0])).toEqual(expect.arrayContaining(['pointerdown', 'keydown']));
    } finally {
      remove.mockRestore();
    }
  });
});
