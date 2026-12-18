import { isRecognizedRule, ruleKey } from '@src/data/rules';
import { gradeRule } from '@src/tests/competencyFixtures';

const grade = (rulePayload: Record<string, unknown>) => ({ ruleType: 'Grade', rulePayload });

describe('ruleKey', () => {
  it('gives two payloads with the same op, value, and scale the same key', () => {
    expect(ruleKey(grade({ ...gradeRule('gte', 0.75), extra: 1 }))).toBe(ruleKey(grade(gradeRule('gte', 0.75))));
  });

  it('gives different keys when the rule type, op, value, or scale differs', () => {
    const base = ruleKey(grade(gradeRule('gte', 0.75)));
    expect(ruleKey({ ruleType: 'Other', rulePayload: gradeRule('gte', 0.75) })).not.toBe(base);
    expect(ruleKey(grade(gradeRule('lte', 0.75)))).not.toBe(base);
    expect(ruleKey(grade(gradeRule('gte', 0.8)))).not.toBe(base);
    expect(ruleKey(grade({ ...gradeRule('gte', 0.75), scale: 'points' }))).not.toBe(base);
  });
});

describe('isRecognizedRule', () => {
  it.each(['eq', 'lte', 'gte'])('recognizes a %s percent Grade rule', (op) => {
    expect(isRecognizedRule(grade(gradeRule(op, 0.5)))).toBe(true);
  });

  it('does not recognize another rule type', () => {
    expect(isRecognizedRule({ ruleType: 'Other', rulePayload: gradeRule('gte', 0.5) })).toBe(false);
  });

  it('does not recognize another op', () => {
    expect(isRecognizedRule(grade(gradeRule('between', 0.5)))).toBe(false);
  });

  it('does not recognize another scale', () => {
    expect(isRecognizedRule(grade({ ...gradeRule('gte', 0.5), scale: 'points' }))).toBe(false);
  });

  it('does not recognize a value that is not a finite number', () => {
    expect(isRecognizedRule(grade({ op: 'gte', value: '0.5', scale: 'percent' }))).toBe(false);
    expect(isRecognizedRule(grade(gradeRule('gte', Infinity)))).toBe(false);
    expect(isRecognizedRule(grade({ op: 'gte', scale: 'percent' }))).toBe(false);
  });
});
