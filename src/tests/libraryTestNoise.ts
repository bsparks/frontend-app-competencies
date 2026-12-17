// react-bootstrap 1.x, which Paragon's Overlay wraps, still uses defaultProps on a function component.
const KNOWN_LIBRARY_WARNING = 'Support for defaultProps will be removed from function components';

/**
 * Spies on `console.error`, swallowing the one known react-bootstrap `defaultProps` warning,
 * and returns the list that collects the arguments of every other call. Call it in `beforeEach`,
 * and pass the list to `expectNoUnexpectedConsoleErrors` in `afterEach`.
 */
export const collectUnexpectedConsoleErrors = (): unknown[][] => {
  const unexpectedErrors: unknown[][] = [];
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes(KNOWN_LIBRARY_WARNING)) {
      unexpectedErrors.push(args);
    }
  });
  return unexpectedErrors;
};

/** Asserts that `collectUnexpectedConsoleErrors` collected nothing, and restores mocks even if it did. */
export const expectNoUnexpectedConsoleErrors = (unexpectedErrors: unknown[][]) => {
  try {
    expect(unexpectedErrors).toEqual([]);
  } finally {
    jest.restoreAllMocks();
  }
};

/** Replaces the global `ResizeObserver`, which jsdom lacks, with one that never reports a resize. */
export const stubResizeObserver = () => {
  global.ResizeObserver = jest.fn().mockImplementation(() => (
    { observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }
  ));
};

/** Replaces the global `ResizeObserver` with one that reports `width` and `height` once, when `observe`
 * is called. Returns the `disconnect` mock shared by every observer it creates. */
export const stubResizeObserverWithWidth = (width: number, height = 0) => {
  const disconnect = jest.fn();
  global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
    observe: jest.fn(() => callback([{ contentRect: { width, height } } as ResizeObserverEntry], {} as ResizeObserver)),
    unobserve: jest.fn(),
    disconnect,
  }));
  return { disconnect };
};
