import { useIntl } from '@openedx/frontend-base';
import { Card, Icon } from '@openedx/paragon';
import { createElement, useId } from 'react';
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
 * heading's children; the row's name is a heading of level 4 + `depth`, capped at 6.
 */
const CompetencyRow = ({ node, depth }: { node: CardNode; depth: number }) => (
  <div className="mt-3">
    {createElement(
      `h${Math.min(FIRST_ROW_HEADING_LEVEL + depth, MAX_HEADING_LEVEL)}`,
      { className: 'h6 d-flex align-items-start mb-1' },
      <CompetencyMarker />,
      <span className="text-break">{node.name}</span>,
    )}
    {node.groups !== null && <CriteriaGroupList tagGroups={node.groups} />}
    {node.children.length > 0 && (
      <div className="pl-4">
        {node.children.map(child => <CompetencyRow key={JSON.stringify(child.path)} node={child} depth={depth + 1} />)}
      </div>
    )}
  </div>
);

/**
 * A card headed by one competency: the breadcrumb of the heading's ancestor names (plain text),
 * the heading's name as a level 3 heading that is cut short with an ellipsis when too wide, the
 * heading competency's own requirement groups, and a nested row for each competency beneath it.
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
    <Card className="mb-4">
      <Card.Section>
        {breadcrumb.map((entry, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={`${index}-${entry}`} className="text-break text-muted small">{entry}</div>
        ))}
        <h3 className="h4 d-flex align-items-center mb-2">
          {heading.tagId !== null && <CompetencyMarker />}
          <TruncatedName name={heading.name} tooltipId={tooltipId} />
        </h3>
        {heading.groups !== null && <CriteriaGroupList tagGroups={heading.groups} />}
        {heading.children.map(child => <CompetencyRow key={JSON.stringify(child.path)} node={child} depth={0} />)}
      </Card.Section>
    </Card>
  );
};

export default CompetencyCard;
