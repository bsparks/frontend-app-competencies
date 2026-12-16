import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import { ListAlt } from '@openedx/paragon/icons';
import type { DisplayStatus, SunburstTooltipContent } from '@src/data/types';
import messages from './messages';
import { formatRuleText } from './ruleText';
import StatusOval from './StatusOval';
import statusDisplay from './statusDisplay';

const LINE_CLASSES = 'text-uppercase text-break micro mt-1 mb-0';

// Keys a status list by status and how many times it has appeared, as the list can repeat a status.
const withKeys = (statuses: DisplayStatus[]) => {
  const seen: Partial<Record<DisplayStatus, number>> = {};
  return statuses.map(status => {
    seen[status] = (seen[status] ?? 0) + 1;
    return { status, key: `${status}-${seen[status]}` };
  });
};

/**
 * The content of a sunburst tooltip: a competency's name, status, assignment count, requirement,
 * and one icon per subsection; or a subsection's name and status; or a note that a subsection is
 * hidden. It sets no width or border; the card or panel that holds it does. The assignment icon
 * and the icon row are decorative.
 */
const SunburstTooltip = ({ content }: { content: SunburstTooltipContent }) => {
  const intl = useIntl();
  const assignmentIcon = <Icon src={ListAlt} size="xs" className="flex-shrink-0 mr-2" />;

  if (content.kind === 'hidden') {
    return (
      <div className="competency-sunburst-tooltip d-flex align-items-start">
        {assignmentIcon}
        <p className="m-0">{intl.formatMessage(messages.tooltipHiddenSubsection)}</p>
      </div>
    );
  }

  const name = (
    <div className="d-flex align-items-start mb-1">
      {content.kind === 'subsection' && assignmentIcon}
      <p className="font-weight-bold text-primary-500 text-break m-0">{content.name}</p>
    </div>
  );

  if (content.kind === 'subsection') {
    return (
      <div className="competency-sunburst-tooltip">
        {name}
        {content.status && (
          <StatusOval status={content.status.status} percentGraded={content.status.percentGraded} />
        )}
      </div>
    );
  }

  const ruleText = content.rule ? formatRuleText(content.rule.rule, intl) : null;
  let requirement = intl.formatMessage(messages.tooltipMultipleRequirements);
  if (content.rule && ruleText !== null) {
    requirement = intl.formatMessage(
      content.rule.requires === 'all' ? messages.tooltipCompleteAll : messages.tooltipCompleteAny,
      { rule: ruleText },
    );
  }

  return (
    <div className="competency-sunburst-tooltip">
      {name}
      {content.status && <StatusOval status={content.status} />}
      <p className={`${LINE_CLASSES} text-muted`}>
        <Icon src={ListAlt} size="xs" className="d-inline-block align-middle mr-2" />
        {intl.formatMessage(messages.tooltipAssignments, { count: content.count })}
      </p>
      <p className={`${LINE_CLASSES} text-info-500`}>{requirement}</p>
      {content.iconStatuses && content.iconStatuses.length > 0 && (
        <div aria-hidden="true" className="d-flex flex-wrap mt-2">
          {withKeys(content.iconStatuses).map(({ status, key }) => (
            <span key={key} className={`${statusDisplay[status].className} mr-1`}>
              <Icon src={statusDisplay[status].icon} size="xs" data-icon-status={status} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default SunburstTooltip;
