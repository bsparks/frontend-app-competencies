import { useIntl } from '@openedx/frontend-base';
import { Card, Icon } from '@openedx/paragon';
import { createElement, Fragment, useId } from 'react';
import type { CardNode, CompetencyCardData } from '@src/data/types';
import CompetencyIcon from './CompetencyIcon';
import CriteriaGroupList from './CriteriaGroupList';
import messages from './messages';
import TruncatedName from './TruncatedName';

const MAX_HEADING_LEVEL = 6;
const FIRST_ROW_HEADING_LEVEL = 4;

const CompetencyMarker = () => {
  const intl = useIntl();
  return (
    <>
      <Icon src={CompetencyIcon} size="sm" className="flex-shrink-0 mr-2" />
      <span className="sr-only">{intl.formatMessage(messages.competencyIconLabel)}</span>
    </>
  );
};

/**
 * One competency row, and the rows beneath it indented under it. `depth` is 0 for the card
 * heading's children; the row's name is a heading of level 4 + `depth`, capped at 6, drawn as
 * a pill that holds the icon and the name. `isDivided` draws a line above the row.
 */
const CompetencyRow = ({ node, depth, isDivided }: { node: CardNode; depth: number; isDivided: boolean }) => (
  <div className={`${depth === 0 ? 'px-3 ' : ''}py-2${isDivided ? ' border-top' : ''}`}>
    {createElement(
      `h${Math.min(FIRST_ROW_HEADING_LEVEL + depth, MAX_HEADING_LEVEL)}`,
      { className: 'small font-weight-bold d-flex mb-1' },
      <span className="d-flex align-items-start mw-100 rounded-pill border bg-light-200 px-2 py-1">
        <CompetencyMarker />
        <span className="text-break">{node.name}</span>
      </span>,
    )}
    {node.groups !== null && <CriteriaGroupList tagGroups={node.groups} />}
    {node.children.length > 0 && (
      <div className="pl-4">
        {node.children.map((child, index) => (
          <CompetencyRow
            key={JSON.stringify(child.path)}
            node={child}
            depth={depth + 1}
            // A row with no groups of its own has nothing between its pill and its first nested row.
            isDivided={index > 0 || node.groups !== null}
          />
        ))}
      </div>
    )}
  </div>
);

/**
 * A card headed by one competency: a header band holding the breadcrumb of the heading's ancestor
 * names (plain text, on one line) and the heading's name as a level 3 heading that is cut short with
 * an ellipsis when too wide, then the heading competency's own requirement groups, and a nested row
 * for each competency beneath it.
 *
 * The heading carries the competency icon only when the competency itself has requirements in
 * the course; every row carries it. No name in the card is a link.
 */
const CompetencyCard = ({ card }: { card: CompetencyCardData }) => {
  const { breadcrumb, heading } = card;
  // The path entries are arbitrary tag names, so keep only characters that are safe in an HTML id.
  // The sanitizing can map two paths to one id, and a taxonomy can repeat a path, so useId makes it unique.
  const uniqueSuffix = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const tooltipId = `competency-name-${heading.path.join('-').replace(/[^A-Za-z0-9_-]/g, '_')}-${uniqueSuffix}`;

  return (
    <Card className="mb-3">
      <div className="bg-primary-100 border-bottom rounded-top px-3 py-2">
        {breadcrumb.length > 0 && (
          <div className="text-break text-muted micro">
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
          {heading.tagId !== null && <CompetencyMarker />}
          <TruncatedName name={heading.name} tooltipId={tooltipId} />
        </h3>
      </div>
      {heading.groups !== null && (
        <div className="px-3 py-2">
          <CriteriaGroupList tagGroups={heading.groups} />
        </div>
      )}
      {heading.children.map((child, index) => (
        <CompetencyRow
          key={JSON.stringify(child.path)}
          node={child}
          depth={0}
          isDivided={index > 0 || heading.groups !== null}
        />
      ))}
    </Card>
  );
};

export default CompetencyCard;
