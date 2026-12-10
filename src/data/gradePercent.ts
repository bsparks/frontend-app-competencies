/**
 * Formats a subsection score (a fraction from 0 to 1) as the number part of a percentage,
 * without the "%" sign. Mirrors the Grade Summary table on Learning's Progress tab: a whole
 * percentage has no decimals and any other has two, so `0.29` gives `29.00` and `0.95` gives `95`.
 */
export const formatGradePercent = (percentGraded: number): string => {
  const percent = percentGraded * 100;
  return Number.isInteger(percent) ? percent.toFixed(0) : percent.toFixed(2);
};
