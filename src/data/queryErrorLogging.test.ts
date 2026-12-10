import { shouldRetryCriteriaQuery, shouldRetryQuery } from './queryErrorLogging';

const errorWithStatus = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

describe('shouldRetryQuery', () => {
  it.each([400, 403, 404])('never retries a %s response', (status) => {
    expect(shouldRetryQuery(0, errorWithStatus(status))).toBe(false);
  });

  it('retries a 500 response while fewer than three attempts have failed', () => {
    expect([0, 1, 2].map(count => shouldRetryQuery(count, errorWithStatus(500)))).toEqual([true, true, true]);
  });

  it('retries an error without a status while fewer than three attempts have failed', () => {
    expect(shouldRetryQuery(0, new Error('network down'))).toBe(true);
    expect(shouldRetryQuery(2, new Error('network down'))).toBe(true);
  });

  it('stops retrying after three failures', () => {
    expect(shouldRetryQuery(3, errorWithStatus(500))).toBe(false);
    expect(shouldRetryQuery(3, new Error('network down'))).toBe(false);
  });
});

describe('shouldRetryCriteriaQuery', () => {
  it.each([400, 403, 404])('never retries a %s response', (status) => {
    expect(shouldRetryCriteriaQuery(0, errorWithStatus(status))).toBe(false);
  });

  it('retries a 500 response and a network error once', () => {
    expect(shouldRetryCriteriaQuery(0, errorWithStatus(500))).toBe(true);
    expect(shouldRetryCriteriaQuery(1, errorWithStatus(500))).toBe(false);
    expect(shouldRetryCriteriaQuery(0, new Error('network down'))).toBe(true);
    expect(shouldRetryCriteriaQuery(1, new Error('network down'))).toBe(false);
  });
});
