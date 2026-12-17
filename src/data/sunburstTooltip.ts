import { isRecognizedRule } from './rules';
import type { SunburstNode, SunburstTooltipContent } from './types';

const MAX_ICON_STATUSES = 12;

/**
 * Returns the ids of the segments lit while `activeId` is hovered: the segment itself, its
 * ancestors, and everything under it. An id that is not in `nodes` lights only itself.
 */
export const sunburstLitIds = (nodes: SunburstNode[], activeId: string): Set<string> => {
  const lit = new Set<string>([activeId]);
  const active = nodes.find(node => node.id === activeId);
  active?.ancestorIds.forEach(id => lit.add(id));
  nodes.forEach(node => {
    if (node.ancestorIds.includes(activeId)) {
      lit.add(node.id);
    }
  });
  return lit;
};

/**
 * Returns what the tooltip of `node` shows. A competency counts every subsection under it, hidden
 * ones included. A hidden subsection reveals nothing about itself.
 */
export const buildSunburstTooltip = (node: SunburstNode, nodes: SunburstNode[]): SunburstTooltipContent => {
  if (node.kind === 'subsection') {
    return node.title === null
      ? { kind: 'hidden' }
      : { kind: 'subsection', name: node.title, status: node.entry };
  }
  const subsections = nodes.filter(candidate => candidate.kind === 'subsection' && candidate.ancestorIds.includes(node.id));
  const { card } = node;
  const groups = card.groups?.groups ?? [];
  const boxes = groups.length === 1 ? groups[0].ruleBoxes : [];
  const rule = card.children.length === 0 && boxes.length === 1 && isRecognizedRule(boxes[0].rule)
    ? { requires: groups[0].requires, rule: boxes[0].rule }
    : null;
  return {
    kind: 'competency',
    name: card.name,
    status: node.entry?.status ?? null,
    count: subsections.length,
    rule,
    iconStatuses: subsections.length > MAX_ICON_STATUSES ? null : subsections.map(subsection => subsection.status),
  };
};
