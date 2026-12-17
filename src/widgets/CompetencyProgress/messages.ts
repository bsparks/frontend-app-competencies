import { defineMessages } from '@openedx/frontend-base';

const messages = defineMessages({
  groupAll: {
    id: 'competencies.progress.groupAll',
    defaultMessage: 'Complete all of the following',
    description: 'Line above a criteria group that requires every rule box to be met',
  },
  groupAny: {
    id: 'competencies.progress.groupAny',
    defaultMessage: 'Complete any of the following',
    description: 'Line above a criteria group that requires at least one rule box to be met',
  },
  groupAllWithRule: {
    id: 'competencies.progress.groupAllWithRule',
    defaultMessage: 'Complete all of the following {rule}',
    description: 'Line above an all-of group with its rule text, such as "at 80% or better"',
  },
  groupAnyWithRule: {
    id: 'competencies.progress.groupAnyWithRule',
    defaultMessage: 'Complete any of the following {rule}',
    description: 'Line above an any-of group with its rule text, such as "at 80% or better"',
  },
  ruleAtOrAbove: {
    id: 'competencies.progress.ruleAtOrAbove',
    defaultMessage: 'at {score} or better',
    description: 'Rule text for a minimum score; {score} is a percentage',
  },
  ruleAtOrBelow: {
    id: 'competencies.progress.ruleAtOrBelow',
    defaultMessage: 'at {score} or lower',
    description: 'Rule text for a maximum score; {score} is a percentage',
  },
  ruleExactly: {
    id: 'competencies.progress.ruleExactly',
    defaultMessage: 'at exactly {score}',
    description: 'Rule text for an exact score; {score} is a percentage',
  },
  ruleOther: {
    id: 'competencies.progress.ruleOther',
    defaultMessage: 'Other requirements',
    description: 'Line above the subsections of a rule box whose scoring rule the page cannot describe',
  },
  separatorAnd: {
    id: 'competencies.progress.separatorAnd',
    defaultMessage: 'And',
    description: 'Separator shown between tag groups that must all be met',
  },
  separatorOr: {
    id: 'competencies.progress.separatorOr',
    defaultMessage: 'Or',
    description: 'Separator shown between tag groups of which any may be met',
  },
  hiddenSubsections: {
    id: 'competencies.progress.hiddenSubsections',
    defaultMessage: '{count, plural, one {# more subsection that isn\'t visible to you} other {# more subsections that aren\'t visible to you}}',
    description: 'Note on how many subsections of a rule box the learner cannot see',
  },
  competencyIconLabel: {
    id: 'competencies.progress.competencyIconLabel',
    defaultMessage: 'Competency',
    description: 'Accessible label of the icon that marks a competency',
  },
  statusAvailable: {
    id: 'competencies.progress.statusAvailable',
    defaultMessage: 'Available',
    description: 'Status of a subsection with no recorded status yet, whose result is hidden from the learner, or that is not released',
  },
  statusPartiallyAttempted: {
    id: 'competencies.progress.statusPartiallyAttempted',
    defaultMessage: 'Partially Attempted',
    description: 'Status of a subsection the learner has started but not finished',
  },
  statusNotDemonstrated: {
    id: 'competencies.progress.statusNotDemonstrated',
    defaultMessage: 'Not Demonstrated',
    description: 'Status of a subsection the learner has attempted without demonstrating the competency',
  },
  statusDemonstrated: {
    id: 'competencies.progress.statusDemonstrated',
    defaultMessage: 'Demonstrated',
    description: 'Status of a subsection in which the learner has demonstrated the competency',
  },
  statusDemonstratedWithScore: {
    id: 'competencies.progress.statusDemonstratedWithScore',
    defaultMessage: 'Demonstrated, {score}%',
    description: 'Read by screen readers in place of the visible score of a demonstrated subsection; {score} is a formatted number; keep the percent sign where the locale puts it',
  },
  demonstratedInCourse: {
    id: 'competencies.progress.demonstratedInCourse',
    defaultMessage: 'Demonstrated in {course}. You can still complete these assignments, but they aren\'t required.',
    description: 'Line above a card\'s rows when the learner demonstrated the competency in another course; {course} is a link to that course',
  },
  statusScore: {
    id: 'competencies.progress.statusScore',
    defaultMessage: '{score}%',
    description: 'A subsection score shown in its status oval; {score} is a formatted number; keep the percent sign where the locale puts it',
  },
  sunburstCaption: {
    id: 'competencies.progress.sunburstCaption',
    defaultMessage: 'Competencies demonstrated',
    description: 'Caption in the center of the competency sunburst chart; shown in capital letters',
  },
  sunburstAlt: {
    id: 'competencies.progress.sunburstAlt',
    defaultMessage: 'Summary of your competency statuses. The cards below list every competency and its status.',
    description: 'Text alternative of the competency sunburst chart when the page shows one chart',
  },
  sunburstAltWithTaxonomy: {
    id: 'competencies.progress.sunburstAltWithTaxonomy',
    defaultMessage: 'Summary of your competency statuses in {taxonomy}. The cards below list every competency and its status.',
    description: 'Text alternative of a competency sunburst chart when the page shows two charts; {taxonomy} is the taxonomy name',
  },
  tooltipAssignments: {
    id: 'competencies.progress.tooltipAssignments',
    defaultMessage: '{count, plural, one {# assignment} other {# assignments}}',
    description: 'Line in a sunburst competency tooltip: how many assignments the competency has; shown in capital letters',
  },
  tooltipCompleteAll: {
    id: 'competencies.progress.tooltipCompleteAll',
    defaultMessage: 'Complete all {rule}',
    description: 'Line in a sunburst competency tooltip when one rule covers the competency and every assignment must meet it; {rule} is the rule text, such as "at 80% or better"; shown in capital letters',
  },
  tooltipCompleteAny: {
    id: 'competencies.progress.tooltipCompleteAny',
    defaultMessage: 'Complete any {rule}',
    description: 'Line in a sunburst competency tooltip when one rule covers the competency and one assignment meeting it is enough; {rule} is the rule text, such as "at 80% or better"; shown in capital letters',
  },
  tooltipMultipleRequirements: {
    id: 'competencies.progress.tooltipMultipleRequirements',
    defaultMessage: 'Multiple requirements',
    description: 'Line in a sunburst competency tooltip when the competency has more than one rule; shown in capital letters',
  },
  tooltipHiddenSubsection: {
    id: 'competencies.progress.tooltipHiddenSubsection',
    defaultMessage: 'A subsection that isn\'t visible to you',
    description: 'Sunburst tooltip text for a subsection the learner cannot see',
  },
});

export default messages;
