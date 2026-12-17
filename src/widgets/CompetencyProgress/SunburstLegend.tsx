import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import type { DisplayStatus } from '@src/data/types';
import statusDisplay from './statusDisplay';
import './Sunburst.scss';

const LEGEND_ORDER: DisplayStatus[] = ['Demonstrated', 'Available', 'PartiallyAttempted', 'AttemptedNotDemonstrated'];

/**
 * The key to the chart's colors: each status with its icon and label, in a centered row that wraps.
 * The icons are decorative.
 */
const SunburstLegend = () => {
  const intl = useIntl();

  return (
    <ul className="competency-sunburst-legend d-flex flex-wrap justify-content-center list-unstyled m-0 p-0">
      {LEGEND_ORDER.map(status => {
        const { icon, label, className } = statusDisplay[status];
        return (
          <li key={status} className={`${className} competency-status-icon d-flex align-items-center small`}>
            <Icon src={icon} size="xs" />
            {intl.formatMessage(label)}
          </li>
        );
      })}
    </ul>
  );
};

export default SunburstLegend;
