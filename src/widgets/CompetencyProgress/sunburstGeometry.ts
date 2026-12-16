import type { SunburstNode, SunburstTagNode } from '@src/data/types';

/**
 * One drawable segment: a node with its SVG path data `d`, its `centroid` in px from the chart's
 * centre (x mirrored in right-to-left), and the arc length `midArcLength` at the centroid's radius.
 */
export type SunburstSegment = SunburstNode & { d: string; centroid: { x: number; y: number }; midArcLength: number };

/**
 * The radii of the chart, in px: the outer edge, the center hole, the outer edge of the
 * competency band, the width of one tag ring, and the inner edge of the subsection ring.
 */
export interface SunburstRadii {
  outer: number;
  hole: number;
  bandOuter: number;
  ringWidth: number;
  subsectionInner: number;
}

const SUBSECTION_RING = 17;
const SUBSECTION_SPACE = 2;
const FULL_CIRCLE = Math.PI * 2;
const EPSILON = 1e-6;

/** Returns the radii of the chart for a diameter and a number of tag rings. */
export const sunburstRadii = (diameter: number, tagRingCount: number): SunburstRadii => {
  const outer = diameter * 0.46;
  const hole = outer * 0.32;
  const subsectionInner = outer - SUBSECTION_RING;
  const bandOuter = subsectionInner - SUBSECTION_SPACE;
  return { outer, hole, bandOuter, ringWidth: (bandOuter - hole) / tagRingCount, subsectionInner };
};

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Draws one arc across `[start, end]` at `radius`, sweeping forward or back. In a right-to-left
 * language the sweep flag flips and x is mirrored.
 */
const arc = (radius: number, start: number, end: number, forward: boolean, isRtl: boolean) => {
  const large = end - start > Math.PI ? 1 : 0;
  const sweep = forward !== isRtl ? 1 : 0;
  const to = forward ? end : start;
  return `A${radius},${radius},0,${large},${sweep},${round(isRtl ? -radius * Math.sin(to) : radius * Math.sin(to))},${round(-radius * Math.cos(to))}`;
};

const move = (radius: number, angle: number, command: 'M' | 'L', isRtl: boolean) => {
  const x = radius * Math.sin(angle);
  return `${command}${round(isRtl ? -x : x)},${round(-radius * Math.cos(angle))}`;
};

/**
 * An annular sector from `inner` to `outer` over `[start, end]`. A full circle is one closed path
 * with a single radial gap at `start`, its arcs drawn as halves so none starts where it ends.
 */
const sector = (inner: number, outer: number, start: number, end: number, isRtl: boolean): string => {
  if (end - start >= FULL_CIRCLE - EPSILON) {
    const mid = start + Math.PI;
    return [
      move(outer, start, 'M', isRtl),
      arc(outer, start, mid, true, isRtl),
      arc(outer, mid, end, true, isRtl),
      move(inner, end, 'L', isRtl),
      arc(inner, mid, end, false, isRtl),
      arc(inner, start, mid, false, isRtl),
      'Z',
    ].join('');
  }
  return [
    move(outer, start, 'M', isRtl),
    arc(outer, start, end, true, isRtl),
    move(inner, end, 'L', isRtl),
    arc(inner, start, end, false, isRtl),
    'Z',
  ].join('');
};

/**
 * A tag with own subsections and child rows: full depth over its own span, one ring deep over the
 * rest, as a single path with no seam. Assumes the own span starts at the span's start, which the
 * node tree guarantees. A full-circle span draws its inner arc as two halves.
 */
const steppedSector = (
  inner: number, ringOuter: number, bandOuter: number, node: SunburstTagNode, isRtl: boolean,
): string => [
  move(bandOuter, node.startAngle, 'M', isRtl),
  arc(bandOuter, node.startAngle, node.ownEndAngle, true, isRtl),
  move(ringOuter, node.ownEndAngle, 'L', isRtl),
  arc(ringOuter, node.ownEndAngle, node.endAngle, true, isRtl),
  move(inner, node.endAngle, 'L', isRtl),
  ...(node.endAngle - node.startAngle >= FULL_CIRCLE - EPSILON
    ? [
        arc(inner, node.startAngle + Math.PI, node.endAngle, false, isRtl),
        arc(inner, node.startAngle, node.startAngle + Math.PI, false, isRtl),
      ]
    : [arc(inner, node.startAngle, node.endAngle, false, isRtl)]),
  'Z',
].join('');

/**
 * Turns nodes into SVG paths centered on the origin, one segment per node and in the same order.
 * Angles run clockwise from 12 o'clock, or counterclockwise when `isRtl` is true.
 */
export const layoutSunburst = (
  nodes: SunburstNode[], tagRingCount: number, diameter: number, isRtl: boolean,
): SunburstSegment[] => {
  const { outer, hole, bandOuter, ringWidth, subsectionInner } = sunburstRadii(diameter, tagRingCount);
  return nodes.map((node): SunburstSegment => {
    let d: string;
    let bandInner: number;
    let bandEnd: number;
    if (node.kind === 'subsection') {
      d = sector(subsectionInner, outer, node.startAngle, node.endAngle, isRtl);
      bandInner = subsectionInner;
      bandEnd = outer;
    } else {
      const inner = hole + node.ring * ringWidth;
      const ringOuter = inner + ringWidth;
      bandInner = inner;
      const ownSpanIsWhole = Math.abs(node.ownEndAngle - node.endAngle) < EPSILON;
      bandEnd = ownSpanIsWhole ? bandOuter : ringOuter;
      if (ownSpanIsWhole) {
        d = sector(inner, bandOuter, node.startAngle, node.endAngle, isRtl);
      } else if (node.ownEndAngle - node.startAngle < EPSILON) {
        d = sector(inner, ringOuter, node.startAngle, node.endAngle, isRtl);
      } else {
        d = steppedSector(inner, ringOuter, bandOuter, node, isRtl);
      }
    }
    const angle = (node.startAngle + node.endAngle) / 2;
    const radius = (bandInner + bandEnd) / 2;
    const x = radius * Math.sin(angle);
    const centroid = { x: isRtl ? -x : x, y: -radius * Math.cos(angle) };
    return { ...node, d, centroid, midArcLength: (node.endAngle - node.startAngle) * radius };
  });
};
