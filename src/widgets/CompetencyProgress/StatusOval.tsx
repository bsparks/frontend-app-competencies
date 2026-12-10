import { isRtl, useIntl } from '@openedx/frontend-base';
import { Badge, Icon } from '@openedx/paragon';
import { formatGradePercent } from '@src/data/gradePercent';
import type { DisplayStatus } from '@src/data/types';
import messages from './messages';
import statusDisplay from './statusDisplay';
import './StatusOval.scss';

// Keeps the percent sign on the number's side in right-to-left text, as Learning does.
const RTL_MARK = '‏';

/**
 * A pill that shows a subsection's status as an icon and a label. A Demonstrated
 * subsection with a finite score shows the score instead of the label, with the
 * label kept for screen readers. A score given for any other status is ignored.
 * The oval is not interactive.
 */
const StatusOval = ({ status, percentGraded }: { status: DisplayStatus; percentGraded?: number | null }) => {
  const intl = useIntl();
  const { icon, label, className } = statusDisplay[status];
  const labelText = intl.formatMessage(label);
  const showScore = status === 'Demonstrated' && typeof percentGraded === 'number' && Number.isFinite(percentGraded);

  return (
    <Badge pill className={`${className} d-inline-flex align-items-center`}>
      <span aria-hidden="true" className="d-inline-flex">
        <Icon src={icon} size="xs" />
      </span>
      {showScore ? (
        <>
          <span className="sr-only">{intl.formatMessage(messages.statusDemonstratedWithScore)}</span>
          <span>
            {intl.formatMessage(messages.statusScore, {
              score: `${formatGradePercent(percentGraded)}${isRtl(intl.locale) ? RTL_MARK : ''}`,
            })}
          </span>
        </>
      ) : labelText}
    </Badge>
  );
};

export default StatusOval;
