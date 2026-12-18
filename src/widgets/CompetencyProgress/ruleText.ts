import type { IntlShape } from '@openedx/frontend-base';
import { isRecognizedRule } from '@src/data/rules';
import type { EffectiveRule } from '@src/data/types';
import messages from './messages';

const OP_MESSAGES = {
  gte: messages.ruleAtOrAbove,
  lte: messages.ruleAtOrBelow,
  eq: messages.ruleExactly,
} as const;

/**
 * Returns the learner-facing text of a scoring rule, such as "at 80% or better", or `null`
 * when the rule is not one the panel can describe.
 */
export const formatRuleText = (rule: EffectiveRule, intl: IntlShape): string | null => {
  if (!isRecognizedRule(rule)) {
    return null;
  }
  const { op, value } = rule.rulePayload as { op: keyof typeof OP_MESSAGES; value: number };
  const score = intl.formatNumber(value, { style: 'percent', maximumFractionDigits: 2 });
  return intl.formatMessage(OP_MESSAGES[op], { score });
};
