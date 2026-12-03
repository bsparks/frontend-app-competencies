import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { ListAlt } from '@openedx/paragon/icons';
import type { CriteriaGroup, RuleBox, TagGroups } from '@src/data/types';
import messages from './messages';
import { formatRuleText } from './ruleText';

const LINE_CLASSES = 'text-uppercase text-break text-info-500 micro mt-1 mb-0';

const ITEM_CLASSES = 'text-break small py-1 border-bottom border-light-400';

const SubsectionList = ({ ruleBox }: { ruleBox: RuleBox }) => {
  const intl = useIntl();
  if (ruleBox.subsections.length === 0 && ruleBox.hiddenCount === 0) {
    return null;
  }
  return (
    // Paragon's `list-unstyled` sets `list-style: none`, so Safari with VoiceOver drops the list role without this.
    <ul role="list" className="list-unstyled pl-4 mb-1">
      {ruleBox.subsections.map(subsection => (
        <li key={subsection.criterionId} className={ITEM_CLASSES}>{subsection.title}</li>
      ))}
      {ruleBox.hiddenCount > 0 && (
        <li className={`${ITEM_CLASSES} text-muted`}>
          {intl.formatMessage(messages.hiddenSubsections, { count: ruleBox.hiddenCount })}
        </li>
      )}
    </ul>
  );
};

const GroupBlock = ({ group }: { group: CriteriaGroup }) => {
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
      {ruleBoxes.length === 1 && <SubsectionList ruleBox={ruleBoxes[0]} />}
      {ruleBoxes.length > 1 && ruleBoxes.map(ruleBox => {
        const ruleText = formatRuleText(ruleBox.rule, intl) ?? intl.formatMessage(messages.ruleOther);
        return (
          <div key={ruleBox.key}>
            <p className={`${LINE_CLASSES} pl-4`}>{ruleText}</p>
            <SubsectionList ruleBox={ruleBox} />
          </div>
        );
      })}
    </div>
  );
};

/**
 * Lists the requirement groups under one competency, with the separator ("And" or "Or") between
 * them. Each group shows what it requires, then its subsections, with a rule line for each rule
 * box when the group has several ("Other requirements" when the rule cannot be described). Renders no card or heading of its own.
 */
const CriteriaGroupList = ({ tagGroups }: { tagGroups: TagGroups }) => {
  const intl = useIntl();
  const separatorText = intl.formatMessage(
    tagGroups.separator === 'AND' ? messages.separatorAnd : messages.separatorOr,
  );
  return (
    <div>
      {tagGroups.groups.map((group, index) => (
        <div key={group.id}>
          {index > 0 && <p className="text-uppercase text-break text-muted micro mt-1 mb-0">{separatorText}</p>}
          <GroupBlock group={group} />
        </div>
      ))}
    </div>
  );
};

export default CriteriaGroupList;
