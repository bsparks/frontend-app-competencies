// react-bootstrap 1.x, which Paragon's Overlay wraps, still uses defaultProps on a function component.
const KNOWN_LIBRARY_WARNING = 'Support for defaultProps will be removed from function components';

/**
 * Spies on `console.error`, swallowing the one known react-bootstrap `defaultProps` warning,
 * and returns the list that collects the arguments of every other call. Call it in `beforeEach`,
 * assert the list is empty in `afterEach`, and restore mocks there even if that assertion fails.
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

/** Replaces the global `ResizeObserver`, which jsdom lacks, with one that never reports a resize. */
export const stubResizeObserver = () => {
  global.ResizeObserver = jest.fn().mockImplementation(() => (
    { observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }
  ));
};
