import { getSiteConfig, useIntl } from '@openedx/frontend-base';
import { Card, Hyperlink } from '@openedx/paragon';
import { createElement, Fragment } from 'react';
import type { CardNode, CompetencyCardData, CriterionStatus, TagStatus } from '@src/data/types';
import CompetencyMarker from './CompetencyMarker';
import CriteriaGroupList from './CriteriaGroupList';
import messages from './messages';
import StatusOval from './StatusOval';
import TagStatusPill from './TagStatusPill';
import TruncatedName from './TruncatedName';

const MAX_HEADING_LEVEL = 6;
const FIRST_ROW_HEADING_LEVEL = 4;

/**
 * One competency and the rows nested under it. Its name, with the competency icon, is a
 * heading of level 4 plus `depth`, capped at 6, followed by its own requirement groups if it
 * has any. `depth` is 0 for the card heading's children, and `isDivided` draws a divider above
 * the row. The name's pill shows the row's tag status, if `tagStatuses` has one.
 */
const CompetencyRow = (
  { node, depth, isDivided, statuses, tagStatuses }: {
    node: CardNode; depth: number; isDivided: boolean;
    statuses?: Map<number, CriterionStatus>; tagStatuses?: Map<number, TagStatus>;
  },
) => (
  <div className={`${depth === 0 ? 'px-3 ' : ''}py-2${isDivided ? ' border-top' : ''}`}>
    {createElement(
      `h${Math.min(FIRST_ROW_HEADING_LEVEL + depth, MAX_HEADING_LEVEL)}`,
      { className: 'small font-weight-bold d-flex mb-1' },
      <TagStatusPill name={node.name} status={tagStatuses?.get(node.tagId)?.status} />,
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
            tagStatuses={tagStatuses}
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
 * own in the course. No name is a link. `statuses` is passed down to the requirement groups.
 *
 * `tagStatuses` adds each tag's status: after the heading's name as a status oval, and in each
 * row's pill. Breadcrumb entries show none. When the heading was demonstrated in another course,
 * a line naming that course, as a link that opens in a new tab, comes first in the card body.
 */
const CompetencyCard = (
  { card, statuses, tagStatuses }: {
    card: CompetencyCardData; statuses?: Map<number, CriterionStatus>; tagStatuses?: Map<number, TagStatus>;
  },
) => {
  const intl = useIntl();
  const { breadcrumb, heading } = card;
  const headingTag = tagStatuses?.get(heading.tagId);
  const otherCourse = headingTag?.demonstratedInCourse;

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
          {headingTag && <StatusOval status={headingTag.status} className="flex-shrink-0 ml-2" />}
        </h3>
      </div>
      {otherCourse && (
        <p className="small px-3 py-2 mb-0">
          {intl.formatMessage(messages.demonstratedInCourse, {
            course: (
              <Hyperlink
                destination={`${getSiteConfig().lmsBaseUrl}/courses/${otherCourse.courseKey}/`}
                target="_blank"
                isInline
                externalLinkAlternativeText={intl.formatMessage(messages.externalLinkAltText)}
                externalLinkTitle={intl.formatMessage(messages.externalLinkTitle)}
              >
                {otherCourse.title}
              </Hyperlink>
            ),
          })}
        </p>
      )}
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
          tagStatuses={tagStatuses}
          isDivided={index > 0 || heading.groups !== null}
        />
      ))}
    </Card>
  );
};

export default CompetencyCard;
