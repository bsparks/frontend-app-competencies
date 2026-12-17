import { IntlProvider } from '@openedx/frontend-base';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { SunburstTooltipContent } from '@src/data/types';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import SunburstHoverCard, { tooltipPlacement } from './SunburstHoverCard';

// Records the props of every Overlay render, so a test can read the Popper configuration.
const mockOverlayProps: Record<string, unknown>[] = [];
jest.mock('@openedx/paragon', () => {
  const actual = jest.requireActual('@openedx/paragon');
  const Overlay = (props: Record<string, unknown>) => {
    mockOverlayProps.push(props);
    return <actual.Overlay {...props} />;
  };
  return { ...actual, Overlay };
});

const content: SunburstTooltipContent = {
  kind: 'competency', name: 'Communication', status: 'PartiallyAttempted', count: 4, rule: null, iconStatuses: null,
};

describe('tooltipPlacement', () => {
  it.each([
    [50, false, 'right'],
    [-50, false, 'left'],
    [0, false, 'right'],
    [0.5, false, 'right'],
    [50, true, 'right'],
    [-50, true, 'left'],
    [0, true, 'left'],
    [-0.5, true, 'left'],
  ] as const)('places a segment at x=%s (rtl %s) to the %s', (x, isRtl, expected) => {
    expect(tooltipPlacement(x, isRtl)).toBe(expected);
  });
});

describe('SunburstHoverCard', () => {
  let unexpectedErrors: unknown[][];
  let anchor: HTMLElement;

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
    anchor = document.createElement('div');
    const parent = document.createElement('div');
    parent.appendChild(anchor);
    document.body.appendChild(parent);
  });

  afterEach(() => {
    anchor.parentElement?.remove();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  // Popper updates its position asynchronously, so each render waits for that update inside `act`.
  const renderCard = async (overrides: Partial<React.ComponentProps<typeof SunburstHoverCard>> = {}) => {
    const handlers = { onPointerEnter: jest.fn(), onPointerLeave: jest.fn() };
    let result!: ReturnType<typeof renderWithProviders>;
    await act(async () => {
      result = renderWithProviders(
        <SunburstHoverCard anchor={anchor} positionKey="1:tag-1" placement="right" content={content} hasBridge handlers={handlers} {...overrides} />,
      );
    });
    return { handlers, ...result };
  };

  it('renders the content in a tooltip wrapper outside the anchor', async () => {
    await renderCard();
    const wrappers = document.querySelectorAll('[data-sunburst-tooltip]');
    expect(wrappers).toHaveLength(1);
    expect(wrappers[0]).toHaveTextContent('Communication');
    expect(anchor.parentElement?.contains(wrappers[0])).toBe(false);
  });

  it('turns Popper\'s flip on, as react-overlays leaves it off without the prop', async () => {
    await renderCard({ placement: 'left' });
    const props = mockOverlayProps[mockOverlayProps.length - 1] as {
      flip?: boolean; popperConfig: { modifiers: { name: string; options?: Record<string, unknown> }[] };
    };
    expect(props.flip).toBe(true);
    const flip = props.popperConfig.modifiers.find(modifier => modifier.name === 'flip');
    expect(flip?.options).toEqual({ fallbackPlacements: ['right', 'top', 'bottom'] });
  });

  it('keeps the card 20px from the anchor and 16px inside the viewport edge, shifting along either axis', async () => {
    await renderCard();
    const props = mockOverlayProps[mockOverlayProps.length - 1] as {
      popperConfig: { modifiers: { name: string; options?: Record<string, unknown> }[] };
    };
    const options = (name: string) => props.popperConfig.modifiers.find(modifier => modifier.name === name)?.options;
    expect(options('offset')).toEqual({ offset: [0, 20] });
    expect(options('preventOverflow')).toEqual({ altAxis: true, padding: 16 });
  });

  it('follows an anchor that moved when the position key changes, keeping the same card element', async () => {
    const rectAt = (x: number, y: number) => ({
      x, y, left: x, top: y, right: x + 22, bottom: y + 22, width: 22, height: 22, toJSON: () => ({}),
    }) as DOMRect;
    jest.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rectAt(100, 100));
    const { rerender, queryClient } = await renderCard();
    const card = document.querySelector('[data-sunburst-tooltip]') as HTMLElement;
    const before = card.style.transform;
    expect(before).not.toBe('');
    (anchor.getBoundingClientRect as jest.Mock).mockReturnValue(rectAt(300, 300));
    await act(async () => {
      // Same provider tree as renderWithProviders, so the rerender updates the card rather than remounting it.
      rerender(
        <IntlProvider locale="en">
          <QueryClientProvider client={queryClient}>
            <SunburstHoverCard
              anchor={anchor}
              positionKey="1:tag-2"
              placement="right"
              content={{ ...content, name: 'Inference' }}
              hasBridge
              handlers={{ onPointerEnter: jest.fn(), onPointerLeave: jest.fn() }}
            />
          </QueryClientProvider>
        </IntlProvider>,
      );
    });
    expect(document.querySelector('[data-sunburst-tooltip]')).toBe(card);
    expect(card).toHaveTextContent('Inference');
    expect(card.style.transform).not.toBe(before);
  });

  it('keeps the bridge mounted, placed by Popper\'s arrow modifier, and turns it off for a tap-opened card', async () => {
    const { unmount } = await renderCard();
    const wrapper = document.querySelector('[data-sunburst-tooltip]') as HTMLElement;
    expect(wrapper).toHaveAttribute('data-placement');
    const bridge = wrapper.querySelector('.competency-sunburst-card-bridge');
    expect(bridge).toBeInTheDocument();
    expect(bridge).not.toHaveClass('competency-sunburst-card-bridge-off');
    // Popper writes this style only for an arrow element it has been handed.
    expect(bridge).toHaveStyle({ position: 'absolute' });
    unmount();
    await renderCard({ hasBridge: false });
    const offBridge = document.querySelector('.competency-sunburst-card-bridge');
    expect(offBridge).toHaveClass('competency-sunburst-card-bridge-off');
    expect(offBridge).toHaveStyle({ position: 'absolute' });
  });

  it('keeps the same bridge element, and Popper\'s style on it, when a card switches from tap to hover', async () => {
    const { rerender, queryClient } = await renderCard({ hasBridge: false });
    const bridge = document.querySelector('.competency-sunburst-card-bridge') as HTMLElement;
    expect(bridge).toHaveClass('competency-sunburst-card-bridge-off');
    await act(async () => {
      rerender(
        <IntlProvider locale="en">
          <QueryClientProvider client={queryClient}>
            <SunburstHoverCard
              anchor={anchor}
              positionKey="1:tag-2"
              placement="right"
              content={content}
              hasBridge
              handlers={{ onPointerEnter: jest.fn(), onPointerLeave: jest.fn() }}
            />
          </QueryClientProvider>
        </IntlProvider>,
      );
    });
    expect(document.querySelector('.competency-sunburst-card-bridge')).toBe(bridge);
    expect(bridge).not.toHaveClass('competency-sunburst-card-bridge-off');
    expect(bridge).toHaveStyle({ position: 'absolute' });
  });

  it('feeds pointer enter and leave to the handlers', async () => {
    const { handlers } = await renderCard();
    expect(screen.getByText('Communication')).toBeInTheDocument();
    const wrapper = document.querySelector('[data-sunburst-tooltip]') as HTMLElement;
    fireEvent.pointerEnter(wrapper);
    expect(handlers.onPointerEnter).toHaveBeenCalledTimes(1);
    fireEvent.pointerLeave(wrapper);
    expect(handlers.onPointerLeave).toHaveBeenCalledTimes(1);
  });
});
