import { useLayoutEffect, useRef, useState } from 'react';
import { isRtl, useIntl } from '@openedx/frontend-base';
import { buildSunburstTree } from '@src/data/buildSunburstTree';
import type { CompetencyStatuses, TaxonomySection } from '@src/data/types';
import messages from './messages';
import { layoutSunburst, sunburstRadii } from './sunburstGeometry';
import './statusColors.scss';
import './Sunburst.scss';

// The caption is hidden below this diameter, where it no longer fits the hole. It is also hidden
// whenever its widest word is wider than the hole.
const MIN_CAPTION_DIAMETER = 320;

/**
 * A static sunburst chart of one taxonomy's statuses: a ring for each depth of competency tags and
 * an outer ring of subsections. It reads statuses from `statuses`, treating a missing entry as
 * Available, and is square with sides of `diameter` px. With `showTaxonomyName`, the taxonomy name
 * shows above the chart and joins its text alternative. No segment is focusable or labelled.
 */
const Sunburst = (
  { section, statuses, diameter, showTaxonomyName }:
  { section: TaxonomySection; statuses: CompetencyStatuses; diameter: number; showTaxonomyName: boolean },
) => {
  const intl = useIntl();
  const { nodes, tagRingCount } = buildSunburstTree(section, statuses);
  const segments = layoutSunburst(nodes, tagRingCount, diameter, isRtl(intl.locale));
  const captionRef = useRef<HTMLDivElement>(null);
  const [captionFits, setCaptionFits] = useState(true);
  const caption = intl.formatMessage(messages.sunburstCaption);
  const showCaption = diameter >= MIN_CAPTION_DIAMETER;

  // The caption box is as wide as the hole, so a word wider than the hole overflows the box.
  useLayoutEffect(() => {
    const el = captionRef.current;
    if (el) {
      setCaptionFits(el.scrollWidth <= el.clientWidth);
    }
  }, [diameter, caption, showCaption]);

  const label = showTaxonomyName
    ? intl.formatMessage(messages.sunburstAltWithTaxonomy, { taxonomy: section.name })
    : intl.formatMessage(messages.sunburstAlt);

  return (
    <>
      {showTaxonomyName && (
        <div className="competency-sunburst-name text-center font-weight-bold" aria-hidden="true">{section.name}</div>
      )}
      <div className="competency-sunburst" style={{ width: diameter, height: diameter }}>
        <svg
          role="img"
          aria-label={label}
          width={diameter}
          height={diameter}
          viewBox={`${-diameter / 2} ${-diameter / 2} ${diameter} ${diameter}`}
        >
          {segments.map(segment => (
            <path
              key={segment.id}
              d={segment.d}
              data-segment-id={segment.id}
              data-status={segment.status}
              data-ring={segment.kind === 'tag' ? segment.ring : 'subsection'}
            />
          ))}
        </svg>
        {showCaption && (
          <div
            ref={captionRef}
            className="competency-sunburst-caption position-absolute d-flex justify-content-center text-uppercase micro font-weight-bold text-center"
            style={{
              width: 2 * sunburstRadii(diameter, tagRingCount).hole,
              visibility: captionFits ? undefined : 'hidden',
            }}
            aria-hidden="true"
          >
            {caption}
          </div>
        )}
      </div>
    </>
  );
};

export default Sunburst;
