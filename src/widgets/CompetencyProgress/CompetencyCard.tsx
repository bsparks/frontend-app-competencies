import { useIntl } from '@openedx/frontend-base';
import { Card, Icon } from '@openedx/paragon';
import { createElement, Fragment } from 'react';
import type { CardNode, CompetencyCardData, CriterionStatus } from '@src/data/types';
import CompetencyIcon from './CompetencyIcon';
import CriteriaGroupList from './CriteriaGroupList';
import messages from './messages';
import TruncatedName from './TruncatedName';

const MAX_HEADING_LEVEL = 6;
const FIRST_ROW_HEADING_LEVEL = 4;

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

/**
 * One competency and the rows nested under it. Its name, with the competency icon, is a
 * heading of level 4 plus `depth`, capped at 6, followed by its own requirement groups if it
 * has any. `depth` is 0 for the card heading's children, and `isDivided` draws a divider above
 * the row.
 */
const CompetencyRow = (
  { node, depth, isDivided, statuses }: {
    node: CardNode; depth: number; isDivided: boolean; statuses?: Map<number, CriterionStatus>;
  },
) => (
  <div className={`${depth === 0 ? 'px-3 ' : ''}py-2${isDivided ? ' border-top' : ''}`}>
    {createElement(
      `h${Math.min(FIRST_ROW_HEADING_LEVEL + depth, MAX_HEADING_LEVEL)}`,
      { className: 'small font-weight-bold d-flex mb-1' },
      <span className="d-flex align-items-start mw-100 rounded-pill border bg-light-200 px-2 py-1">
        <CompetencyMarker />
        <span className="text-break">{node.name}</span>
      </span>,
    )}
    {node.groups !== null && <CriteriaGroupList tagGroups={node.groups} statuses={statuses} />}
    {node.children.length > 0 && (
      <div className="pl-4">
        {node.children.map((child, index) => (
          <CompetencyRow
            key={child.tagId}
            node={child}
            depth={depth + 1}
            statuses={statuses}
            // A row with no groups of its own has nothing between its pill and its first nested row.
            isDivided={index > 0 || node.groups !== null}
          />
        ))}
      </div>
    )}
  </div>
);

/**
 * A card for one heading competency: the breadcrumb of its ancestor names, its name as a
 * level 3 heading (cut short, with the full name in a tooltip, when too wide), its own
 * requirement groups, and a nested row for each competency beneath it.
 *
 * The heading carries the competency icon only when that competency has requirements of its
 * own in the course. No name is a link. `statuses`, keyed by criterion id, adds a status oval to
 * each subsection row that has an entry.
 */
const CompetencyCard = ({ card, statuses }: { card: CompetencyCardData; statuses?: Map<number, CriterionStatus> }) => {
  const { breadcrumb, heading } = card;

  return (
    <Card className="mb-3">
      <div className="bg-primary-100 border-bottom rounded-top px-3 py-2">
        {breadcrumb.length > 0 && (
          <div className="text-break text-gray-600 micro">
            {breadcrumb.map((entry, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <Fragment key={`${index}-${entry}`}>
                {/* The spaces stay outside the hidden separator so a screen reader still pauses between entries. */}
                {index > 0 && <>{' '}<span aria-hidden="true">/</span>{' '}</>}
                <span className="text-break">{entry}</span>
              </Fragment>
            ))}
          </div>
        )}
        <h3 className="small font-weight-bold d-flex align-items-center mb-0">
          {heading.hasCriteria && <CompetencyMarker />}
          <TruncatedName name={heading.name} />
        </h3>
      </div>
      {heading.groups !== null && (
        <div className="px-3 py-2">
          <CriteriaGroupList tagGroups={heading.groups} statuses={statuses} />
        </div>
      )}
      {heading.children.map((child, index) => (
        <CompetencyRow
          key={child.tagId}
          node={child}
          depth={0}
          statuses={statuses}
          isDivided={index > 0 || heading.groups !== null}
        />
      ))}
    </Card>
  );
};

export default CompetencyCard;
