import { createIntl } from '@openedx/frontend-base';
import { formatRuleText } from './ruleText';

const intl = createIntl({ locale: 'en' });
const grade = (op: string, value: number) => ({
  ruleType: 'Grade', rulePayload: { op, value, scale: 'percent' },
});

describe('formatRuleText', () => {
  it('describes gte', () => {
    expect(formatRuleText(grade('gte', 0.82), intl)).toBe('at 82% or better');
  });
  it('describes lte', () => {
    expect(formatRuleText(grade('lte', 0.4), intl)).toBe('at 40% or lower');
  });
  it('describes eq', () => {
    expect(formatRuleText(grade('eq', 1), intl)).toBe('at exactly 100%');
  });
  it('avoids float rounding artifacts', () => {
    expect(formatRuleText(grade('gte', 0.29), intl)).toBe('at 29% or better');
  });
  it('keeps up to two fraction digits', () => {
    expect(formatRuleText(grade('gte', 0.825), intl)).toBe('at 82.5% or better');
  });
  it('returns null for an unrecognized rule', () => {
    expect(formatRuleText({ ruleType: 'Other', rulePayload: {} }, intl)).toBeNull();
  });
});
