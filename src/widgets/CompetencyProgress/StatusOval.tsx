import { isRtl, useIntl } from '@openedx/frontend-base';
import { Badge, Icon } from '@openedx/paragon';
import { formatGradePercent } from '@src/data/gradePercent';
import type { DisplayStatus } from '@src/data/types';
import messages from './messages';
import statusDisplay from './statusDisplay';
import './StatusOval.scss';

// Keeps the percent sign on the number's side in right-to-left text, as Learning does.
const RTL_MARK = '\u200F';

/**
 * A pill that shows a subsection's status as an icon and a label. A Demonstrated
 * subsection with a finite score shows the score instead of the label, with the
 * label kept for screen readers. A score given for any other status is ignored.
 * The oval is not interactive. An optional `className` is added to the oval's own classes.
 */
const StatusOval = (
  { status, percentGraded, className: extraClassName }:
  { status: DisplayStatus; percentGraded?: number | null; className?: string },
) => {
  const intl = useIntl();
  const { icon, label, className } = statusDisplay[status];
  const labelText = intl.formatMessage(label);
  const showScore = status === 'Demonstrated' && typeof percentGraded === 'number' && Number.isFinite(percentGraded);
  const score = showScore ? `${formatGradePercent(percentGraded)}${isRtl(intl.locale) ? RTL_MARK : ''}` : '';

  return (
    <Badge pill className={`${className} d-inline-flex align-items-center${extraClassName ? ` ${extraClassName}` : ''}`}>
      <Icon src={icon} size="xs" />
      {showScore ? (
        <>
          <span className="sr-only">{intl.formatMessage(messages.statusDemonstratedWithScore, { score })}</span>
          <span aria-hidden="true">{intl.formatMessage(messages.statusScore, { score })}</span>
        </>
      ) : labelText}
    </Badge>
  );
};

export default StatusOval;
