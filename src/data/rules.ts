import type { EffectiveRule } from './types';

const RECOGNIZED_OPS = ['gte', 'lte', 'eq'];

/**
 * Returns a string that is equal for two rules exactly when they have the same rule type
 * and the same `op`, `value`, and `scale` in their payloads.
 */
export const ruleKey = ({ ruleType, rulePayload }: EffectiveRule): string => (
  `${ruleType}|${rulePayload.op}|${rulePayload.value}|${rulePayload.scale}`
);

/**
 * Returns true for a `Grade` rule that compares a percent score with `gte`, `lte`, or `eq`
 * against a finite number, which are the only rules the panel can describe.
 */
export const isRecognizedRule = ({ ruleType, rulePayload }: EffectiveRule): boolean => (
  ruleType === 'Grade'
  && typeof rulePayload.op === 'string'
  && RECOGNIZED_OPS.includes(rulePayload.op)
  && rulePayload.scale === 'percent'
  && typeof rulePayload.value === 'number'
  && Number.isFinite(rulePayload.value)
);
