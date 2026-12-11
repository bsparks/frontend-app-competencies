import { useIntl } from '@openedx/frontend-base';
import type { TagDisplayStatus } from '@src/data/types';
import CompetencyMarker from './CompetencyMarker';
import statusDisplay from './statusDisplay';
import './TagStatusPill.scss';

const STATUS_CLASS: Record<TagDisplayStatus, string> = {
  Available: 'competency-tag-pill-available',
  PartiallyAttempted: 'competency-tag-pill-partially-attempted',
  Demonstrated: 'competency-tag-pill-demonstrated',
};

/**
 * An outlined pill in a competency's tag row: the competency icon and the name, which wraps
 * rather than truncates. With a `status`, the pill is tinted for it and also shows a pipe,
 * hidden from assistive technology, and the status label. Without one, the pill is untinted.
 * The status group, pipe and label, wraps whole onto the next line rather than breaking inside.
 */
const TagStatusPill = ({ name, status }: { name: string; status?: TagDisplayStatus }) => {
  const intl = useIntl();

  return (
    <span
      className={`competency-tag-pill ${status ? STATUS_CLASS[status] : 'border bg-light-200'} d-flex flex-wrap align-items-start mw-100 rounded-pill px-2 py-1`}
    >
      <span className="competency-tag-pill-name-group d-flex align-items-start">
        <CompetencyMarker />
        <span className="text-break">{name}</span>
      </span>
      {status && (
        <span className="d-inline-flex align-items-center text-nowrap flex-shrink-0">
          <span aria-hidden="true" className="mx-2">|</span>
          <span className="x-small">{intl.formatMessage(statusDisplay[status].label)}</span>
        </span>
      )}
    </span>
  );
};

export default TagStatusPill;
