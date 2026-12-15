import { logError } from '@openedx/frontend-base';

import { isRecognizedRule, ruleKey } from './rules';
import type {
  CourseCriteriaResponse, CourseOutline, CriteriaGroup, EffectiveRule, RawCriterion, RawGroup, RuleBox, TagGroups,
} from './types';

const byOrderingThenId = (a: RawGroup, b: RawGroup) => (a.ordering - b.ordering) || (a.id - b.id);

const childrenOf = (groups: RawGroup[], parentId: number) => (
  groups.filter(group => group.parent_id === parentId).sort(byOrderingThenId)
);

/** Maps each usage key in the outline to its title and its position in outline order. */
export const indexOutline = (outline: CourseOutline) => {
  const index = new Map<string, { title: string; position: number }>();
  outline.sections.forEach(section => {
    section.sequence_ids.forEach(usageKey => {
      const sequence = outline.sequences[usageKey];
      if (sequence && !index.has(usageKey)) {
        index.set(usageKey, { title: sequence.title, position: index.size });
      }
    });
  });
  return index;
};

/**
 * Returns each competency's groups in this course, keyed by competency id.
 *
 * A competency's groups are the children of its course-level group, which is the first
 * child by `(ordering, id)` of the root group for that competency. A competency with no
 * such course-level group is left out of the result. Criteria are grouped into rule boxes
 * by effective rule. A criterion whose subsection is missing from `outline` is counted in
 * its box's `hiddenCount` and `hiddenCriterionIds` (ascending by id) and never named. Each
 * distinct unrecognized rule is reported once per call with `logError`.
 */
export const buildTagGroups = (
  response: CourseCriteriaResponse,
  outline: CourseOutline,
): Map<number, TagGroups> => {
  const index = indexOutline(outline);
  const criteriaByGroup = new Map<number, RawCriterion[]>();
  response.criteria.forEach(criterion => {
    const list = criteriaByGroup.get(criterion.group_id) ?? [];
    list.push(criterion);
    criteriaByGroup.set(criterion.group_id, list);
  });
  const reportedRules = new Set<string>();

  const buildRuleBoxes = (criteria: RawCriterion[]): RuleBox[] => {
    const boxes = new Map<string, { rule: EffectiveRule; criteria: RawCriterion[] }>();
    [...criteria].sort((a, b) => a.id - b.id).forEach(criterion => {
      const rule: EffectiveRule = { ruleType: criterion.rule_type, rulePayload: criterion.rule_payload };
      const key = ruleKey(rule);
      if (!boxes.has(key)) {
        boxes.set(key, { rule, criteria: [] });
        if (!isRecognizedRule(rule) && !reportedRules.has(key)) {
          reportedRules.add(key);
          logError(`Unrecognized competency criterion rule: ${key}`);
        }
      }
      boxes.get(key)!.criteria.push(criterion);
    });
    return [...boxes].map(([key, { rule, criteria: members }]) => {
      const visible = members.filter(criterion => index.has(criterion.object_id));
      const hiddenCriterionIds = members.filter(criterion => !index.has(criterion.object_id)).map(criterion => criterion.id);
      return {
        key,
        rule,
        subsections: visible
          .map(criterion => ({
            criterionId: criterion.id,
            usageKey: criterion.object_id,
            title: index.get(criterion.object_id)!.title,
          }))
          .sort((a, b) => index.get(a.usageKey)!.position - index.get(b.usageKey)!.position),
        hiddenCount: hiddenCriterionIds.length,
        hiddenCriterionIds,
      };
    });
  };

  const result = new Map<number, TagGroups>();
  response.competencies.forEach(competency => {
    const root = response.groups.find(group => group.tag_id === competency.id && group.parent_id === null);
    const courseLevel = root && childrenOf(response.groups, root.id)[0];
    if (!courseLevel) {
      return;
    }
    const groups: CriteriaGroup[] = childrenOf(response.groups, courseLevel.id).map(group => ({
      id: group.id,
      requires: group.logic_operator === 'AND' ? 'all' : 'any',
      ruleBoxes: buildRuleBoxes(criteriaByGroup.get(group.id) ?? []),
    }));
    result.set(competency.id, {
      separator: courseLevel.logic_operator === 'AND' ? 'AND' : 'OR',
      groups,
    });
  });
  return result;
};
