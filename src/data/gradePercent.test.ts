import { formatGradePercent } from '@src/data/gradePercent';

describe('formatGradePercent', () => {
  it.each([
    [0, '0'], [0.95, '95'], [0.6, '60'], [1, '100'],
    [0.29, '29.00'], [0.6667, '66.67'], [0.825, '82.50'], [2 / 3, '66.67'],
  ])('formats %p as %p', (value, expected) => {
    expect(formatGradePercent(value)).toBe(expected);
  });
});
