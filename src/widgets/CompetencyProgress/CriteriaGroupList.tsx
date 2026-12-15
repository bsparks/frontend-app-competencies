import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { ListAlt } from '@openedx/paragon/icons';
import type { CriteriaGroup, CriterionStatus, RuleBox, TagGroups } from '@src/data/types';
import messages from './messages';
import { formatRuleText } from './ruleText';
import StatusOval from './StatusOval';

const LINE_CLASSES = 'text-uppercase text-break text-info-500 micro mt-1 mb-0';

const ITEM_CLASSES = 'text-break small py-1';
const ITEM_BORDER_CLASSES = 'border-bottom border-light-400';

/**
 * `isLast` marks the list that ends the tag's criteria: its last item has no bottom border, so the
 * line does not sit next to the divider or card edge that follows. A subsection whose criterion has an
 * entry in `statuses` shows its oval after the title; the "more subsections" line never does.
 */
const SubsectionList = (
  { ruleBox, isLast, statuses }: { ruleBox: RuleBox; isLast: boolean; statuses?: Map<number, CriterionStatus> },
) => {
  const intl = useIntl();
  return (
    // Paragon's `list-unstyled` sets `list-style: none`, so Safari with VoiceOver drops the list role without this.
    <ul role="list" className="list-unstyled pl-4 mb-1">
      {ruleBox.subsections.map((subsection, index) => {
        const isEnd = isLast && ruleBox.hiddenCriterionIds.length === 0 && index === ruleBox.subsections.length - 1;
        const status = statuses?.get(subsection.criterionId);
        return (
          <li
            key={subsection.criterionId}
            className={`d-flex align-items-start justify-content-between ${
              isEnd ? ITEM_CLASSES : `${ITEM_CLASSES} ${ITEM_BORDER_CLASSES}`}`}
          >
            <span className="text-break">{subsection.title}</span>
            {status && (
              <span className="flex-shrink-0 ml-2">
                <StatusOval status={status.status} percentGraded={status.percentGraded} />
              </span>
            )}
          </li>
        );
      })}
      {ruleBox.hiddenCriterionIds.length > 0 && (
        <li className={`${ITEM_CLASSES} text-muted${isLast ? '' : ` ${ITEM_BORDER_CLASSES}`}`}>
          {intl.formatMessage(messages.hiddenSubsections, { count: ruleBox.hiddenCriterionIds.length })}
        </li>
      )}
    </ul>
  );
};

const GroupBlock = (
  { group, isLastGroup, statuses }: { group: CriteriaGroup; isLastGroup: boolean; statuses?: Map<number, CriterionStatus> },
) => {
  const intl = useIntl();
  const { ruleBoxes, requires } = group;
  const singleRuleText = ruleBoxes.length === 1 ? formatRuleText(ruleBoxes[0].rule, intl) : null;
  let groupLine: string;
  if (singleRuleText !== null) {
    groupLine = intl.formatMessage(
      requires === 'all' ? messages.groupAllWithRule : messages.groupAnyWithRule,
      { rule: singleRuleText },
    );
  } else {
    groupLine = intl.formatMessage(requires === 'all' ? messages.groupAll : messages.groupAny);
  }

  return (
    <div>
      <p className={LINE_CLASSES}>
        <Icon src={ListAlt} size="xs" className="d-inline-block align-middle mr-2" />
        {groupLine}
      </p>
      {ruleBoxes.length === 1 && <SubsectionList ruleBox={ruleBoxes[0]} isLast={isLastGroup} statuses={statuses} />}
      {ruleBoxes.length > 1 && ruleBoxes.map((ruleBox, index) => {
        const ruleText = formatRuleText(ruleBox.rule, intl) ?? intl.formatMessage(messages.ruleOther);
        return (
          <div key={ruleBox.key}>
            <p className={`${LINE_CLASSES} pl-4`}>{ruleText}</p>
            <SubsectionList ruleBox={ruleBox} isLast={isLastGroup && index === ruleBoxes.length - 1} statuses={statuses} />
          </div>
        );
      })}
    </div>
  );
};

/**
 * Lists the requirement groups under one competency, with the separator ("And" or "Or") between
 * them. Each group shows what it requires, then its subsections, with a rule line for each rule
 * box when the group has several ("Other requirements" when the rule cannot be described).
 * `statuses`, keyed by criterion id, adds a status oval to each subsection row that has an entry.
 */
const CriteriaGroupList = (
  { tagGroups, statuses }: { tagGroups: TagGroups; statuses?: Map<number, CriterionStatus> },
) => {
  const intl = useIntl();
  const separatorText = intl.formatMessage(
    tagGroups.separator === 'AND' ? messages.separatorAnd : messages.separatorOr,
  );
  return (
    <div>
      {tagGroups.groups.map((group, index) => (
        <div key={group.id}>
          {index > 0 && <p className="text-uppercase text-break text-muted micro mt-1 mb-0">{separatorText}</p>}
          <GroupBlock group={group} isLastGroup={index === tagGroups.groups.length - 1} statuses={statuses} />
        </div>
      ))}
    </div>
  );
};

export default CriteriaGroupList;
