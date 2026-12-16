import { act, fireEvent, screen } from '@testing-library/react';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { SunburstTooltipContent } from '@src/data/types';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import SunburstHoverCard, { tooltipPlacement } from './SunburstHoverCard';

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
        <SunburstHoverCard anchor={anchor} placement="right" content={content} hasStrip handlers={handlers} {...overrides} />,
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

  it('adds the strip only for a hover', async () => {
    const { unmount } = await renderCard();
    const withStrip = document.querySelector('[data-sunburst-tooltip]');
    expect(withStrip).toHaveClass('competency-sunburst-card-strip');
    expect(withStrip).toHaveAttribute('data-placement');
    unmount();
    await renderCard({ hasStrip: false });
    expect(document.querySelector('[data-sunburst-tooltip]')).not.toHaveClass('competency-sunburst-card-strip');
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
