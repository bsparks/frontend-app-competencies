import { useIntl } from '@openedx/frontend-base';
import { Icon } from '@openedx/paragon';
import CompetencyIcon from './CompetencyIcon';
import messages from './messages';

/** The competency icon, with its screen reader label, that marks a competency name. */
const CompetencyMarker = () => {
  const intl = useIntl();
  return (
    <Icon
      src={CompetencyIcon}
      size="sm"
      className="flex-shrink-0 mr-2"
      screenReaderText={intl.formatMessage(messages.competencyIconLabel)}
    />
  );
};

export default CompetencyMarker;
