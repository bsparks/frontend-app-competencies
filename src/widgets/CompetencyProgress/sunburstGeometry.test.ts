import type { SunburstSubsectionNode, SunburstTagNode } from '@src/data/types';
import { layoutSunburst, sunburstRadii } from './sunburstGeometry';

interface Command {
  type: string;
  args: number[];
}

const parse = (d: string): Command[] => Array.from(d.matchAll(/([MLAZ])([^MLAZ]*)/g)).map(([, type, rest]) => ({
  type,
  args: rest.split(',').filter(Boolean).map(Number),
}));
const arcs = (d: string) => parse(d).filter(c => c.type === 'A');
const points = (d: string) => parse(d).filter(c => c.type !== 'Z').map(c => c.args.slice(-2));
const radius = ([x, y]: number[]) => Math.hypot(x, y);

const tagNode = (overrides: Partial<SunburstTagNode> = {}): SunburstTagNode => ({
  id: 'tag-1',
  kind: 'tag',
  status: 'Available',
  ring: 0,
  startAngle: 0,
  endAngle: Math.PI / 2,
  ownEndAngle: Math.PI / 2,
  ancestorIds: [],
  card: { path: ['Tag'], name: 'Tag', tagId: 1, hasCriteria: false, groups: null, children: [] },
  entry: null,
  ...overrides,
});

const subsectionNode = (overrides: Partial<SunburstSubsectionNode> = {}): SunburstSubsectionNode => ({
  id: 'criterion-1',
  kind: 'subsection',
  status: 'Available',
  startAngle: 0,
  endAngle: Math.PI / 2,
  ancestorIds: [],
  title: null,
  entry: null,
  ...overrides,
});

const DIAMETER = 400;
const radii = sunburstRadii(DIAMETER, 2);

describe('sunburstRadii', () => {
  it('derives the radii from the diameter and ring count', () => {
    expect(radii.outer).toBeCloseTo(184);
    expect(radii.hole).toBeCloseTo(58.88);
    expect(radii.subsectionInner).toBeCloseTo(167);
    expect(radii.bandOuter).toBeCloseTo(165);
    expect(radii.ringWidth).toBeCloseTo(53.06);
  });
});

describe('layoutSunburst', () => {
  it('draws a plain segment as two arcs and two lines', () => {
    const [segment] = layoutSunburst([tagNode({ ring: 1 })], 2, DIAMETER, false);
    const commands = parse(segment.d);
    expect(commands.filter(c => c.type === 'A')).toHaveLength(2);
    expect(commands.filter(c => c.type === 'L')).toHaveLength(1);
    expect(commands.filter(c => c.type === 'Z')).toHaveLength(1);
    const [outerArc, innerArc] = arcs(segment.d);
    expect(outerArc.args[0]).toBeCloseTo(radii.bandOuter);
    expect(innerArc.args[0]).toBeCloseTo(radii.hole + radii.ringWidth);
  });

  it('draws a full-circle segment as one path with a single gap at its start', () => {
    const [segment] = layoutSunburst([tagNode({ endAngle: 2 * Math.PI, ownEndAngle: 2 * Math.PI })], 2, DIAMETER, false);
    const commands = parse(segment.d);
    expect(commands.filter(c => c.type === 'M')).toHaveLength(1);
    expect(commands.filter(c => c.type === 'Z')).toHaveLength(1);
    expect(arcs(segment.d)).toHaveLength(4);
    commands.forEach((c, i) => {
      if (c.type === 'A') {
        const start = commands.slice(0, i).reverse().find(p => p.type !== 'Z')!.args.slice(-2);
        const end = c.args.slice(-2);
        expect(Math.hypot(end[0] - start[0], end[1] - start[1])).toBeGreaterThan(1);
      }
    });
    // The one line runs from the outer radius to the inner radius at 12 o'clock, the start angle.
    const lines = commands.filter(c => c.type === 'L');
    expect(lines).toHaveLength(1);
    const [lineEnd] = lines.map(c => c.args);
    const outerStart = points(segment.d)[0];
    expect(radius(outerStart)).toBeCloseTo(radii.bandOuter);
    expect(outerStart[0]).toBeCloseTo(0);
    expect(outerStart[1]).toBeLessThan(0);
    expect(radius(lineEnd)).toBeCloseTo(radii.hole);
    expect(lineEnd[0]).toBeCloseTo(0);
    expect(lineEnd[1]).toBeLessThan(0);
    // Nothing is drawn as a line at 6 o'clock, the opposite angle.
    lines.forEach(({ args }) => expect(args[1]).toBeLessThan(0));
    const sweeps = arcs(segment.d).map(a => a.args[4]);
    expect(sweeps).toEqual([1, 1, 0, 0]);
    expect(arcs(segment.d).map(a => a.args[0])).toEqual([
      expect.closeTo(radii.bandOuter), expect.closeTo(radii.bandOuter), expect.closeTo(radii.hole), expect.closeTo(radii.hole),
    ]);
  });

  it('mirrors a full-circle segment in right-to-left', () => {
    const input = [tagNode({ endAngle: 2 * Math.PI, ownEndAngle: 2 * Math.PI })];
    const [ltr] = layoutSunburst(input, 2, DIAMETER, false);
    const [rtl] = layoutSunburst(input, 2, DIAMETER, true);
    const a = points(ltr.d);
    const b = points(rtl.d);
    expect(b).toHaveLength(a.length);
    a.forEach(([x, y], j) => {
      expect(b[j][0]).toBeCloseTo(-x);
      expect(b[j][1]).toBeCloseTo(y);
    });
    arcs(ltr.d).forEach((arc, j) => expect(arcs(rtl.d)[j].args[4]).toBe(1 - arc.args[4]));
  });

  it('sets the large-arc flag for a span over half the circle', () => {
    const [big] = layoutSunburst([tagNode({ endAngle: 1.5 * Math.PI, ownEndAngle: 1.5 * Math.PI })], 2, DIAMETER, false);
    const [small] = layoutSunburst([tagNode({ endAngle: Math.PI / 2, ownEndAngle: Math.PI / 2 })], 2, DIAMETER, false);
    arcs(big.d).forEach(({ args }) => expect(args[3]).toBe(1));
    arcs(small.d).forEach(({ args }) => expect(args[3]).toBe(0));
  });

  it('extends a leaf tag to the outer edge of the competency band', () => {
    const [segment] = layoutSunburst([tagNode({ ring: 1 })], 2, DIAMETER, false);
    expect(Math.max(...points(segment.d).map(radius))).toBeCloseTo(radii.bandOuter);
  });

  it('draws a tag with only child rows one ring deep', () => {
    const [segment] = layoutSunburst([tagNode({ ring: 0, ownEndAngle: 0 })], 2, DIAMETER, false);
    expect(Math.max(...points(segment.d).map(radius))).toBeCloseTo(radii.hole + radii.ringWidth);
  });

  it('draws a tag with own subsections and rows as one path of three arcs and three lines', () => {
    const [segment] = layoutSunburst([tagNode({ ring: 0, ownEndAngle: Math.PI / 4 })], 2, DIAMETER, false);
    const commands = parse(segment.d);
    expect(commands.filter(c => c.type === 'M')).toHaveLength(1);
    expect(commands.filter(c => c.type === 'A')).toHaveLength(3);
    // The third line is the one Z draws.
    expect(commands.filter(c => c.type === 'L')).toHaveLength(2);
    expect(commands.filter(c => c.type === 'Z')).toHaveLength(1);
    const radiiOfArcs = arcs(segment.d).map(a => a.args[0]);
    expect(radiiOfArcs[0]).toBeCloseTo(radii.bandOuter);
    expect(radiiOfArcs[1]).toBeCloseTo(radii.hole + radii.ringWidth);
    expect(radiiOfArcs[2]).toBeCloseTo(radii.hole);
  });

  it('draws a full-circle tag with own subsections and rows without a degenerate arc', () => {
    const [segment] = layoutSunburst([tagNode({ endAngle: 2 * Math.PI, ownEndAngle: (4 * Math.PI) / 3 })], 2, DIAMETER, false);
    const commands = parse(segment.d);
    expect(commands.filter(c => c.type === 'M')).toHaveLength(1);
    expect(commands.filter(c => c.type === 'Z')).toHaveLength(1);
    commands.forEach((c, i) => {
      if (c.type === 'A') {
        const start = commands.slice(0, i).reverse().find(p => p.type !== 'Z')!.args.slice(-2);
        const end = c.args.slice(-2);
        expect(Math.hypot(end[0] - start[0], end[1] - start[1])).toBeGreaterThan(1);
      }
    });
    // Only the 4pi/3 arc over the own span exceeds half the circle.
    expect(arcs(segment.d).map(a => a.args[3])).toEqual([1, 0, 0, 0]);
  });

  it('draws a subsection from the subsection ring inner radius to the outer radius', () => {
    const [segment] = layoutSunburst([subsectionNode()], 2, DIAMETER, false);
    const rs = points(segment.d).map(radius);
    expect(Math.min(...rs)).toBeCloseTo(radii.subsectionInner);
    expect(Math.max(...rs)).toBeCloseTo(radii.outer);
  });

  it('starts the first segment at 12 o\'clock', () => {
    const [segment] = layoutSunburst([tagNode()], 2, DIAMETER, false);
    const [x, y] = points(segment.d)[0];
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(-radii.bandOuter);
  });

  it('mirrors x and flips the sweep in right-to-left', () => {
    const input = [tagNode({ ring: 1, ownEndAngle: Math.PI / 4 }), tagNode({ id: 'tag-2', endAngle: 2 * Math.PI, ownEndAngle: 2 * Math.PI })];
    const ltr = layoutSunburst(input, 2, DIAMETER, false);
    const rtl = layoutSunburst(input, 2, DIAMETER, true);
    ltr.forEach((segment, i) => {
      const a = points(segment.d);
      const b = points(rtl[i].d);
      a.forEach(([x, y], j) => {
        expect(b[j][0]).toBeCloseTo(-x);
        expect(b[j][1]).toBeCloseTo(y);
      });
      arcs(segment.d).forEach((arc, j) => {
        expect(arcs(rtl[i].d)[j].args[4]).toBe(1 - arc.args[4]);
      });
    });
  });

  it('returns one segment per node, in order, carrying the node\'s fields and a path', () => {
    const input = [
      tagNode({ id: 'tag-1', ring: 0, status: 'Demonstrated' }),
      subsectionNode({ id: 'criterion-2', status: 'PartiallyAttempted' }),
    ];
    const result = layoutSunburst(input, 2, DIAMETER, false);
    expect(result).toEqual(input.map(candidate => ({
      ...candidate,
      d: expect.stringMatching(/^M.*Z$/),
      centroid: { x: expect.any(Number), y: expect.any(Number) },
      midArcLength: expect.any(Number),
    })));
  });

  describe('centroid', () => {
    const halfTurn = Math.PI / 2;

    it('puts a subsection centroid mid-ring at its angular midpoint', () => {
      const [segment] = layoutSunburst([subsectionNode({ startAngle: 0, endAngle: halfTurn })], 2, DIAMETER, false);
      expect(segment.centroid.x).toBeCloseTo(124.10);
      expect(segment.centroid.y).toBeCloseTo(-124.10);
      expect(segment.midArcLength).toBeCloseTo(275.67);
    });

    it('measures a tag with no child rows across its ring out to the band edge', () => {
      const [segment] = layoutSunburst(
        [tagNode({ ring: 0, startAngle: 0, endAngle: Math.PI, ownEndAngle: Math.PI })], 2, DIAMETER, false,
      );
      expect(segment.centroid.x).toBeCloseTo(111.94);
      expect(segment.centroid.y).toBeCloseTo(0);
      expect(segment.midArcLength).toBeCloseTo(Math.PI * 111.94);
    });

    it('measures a tag with child rows across its one ring', () => {
      [0, halfTurn].forEach(ownEndAngle => {
        const [segment] = layoutSunburst(
          [tagNode({ ring: 0, startAngle: 0, endAngle: Math.PI, ownEndAngle })], 2, DIAMETER, false,
        );
        expect(Math.hypot(segment.centroid.x, segment.centroid.y)).toBeCloseTo(85.41);
        expect(segment.midArcLength).toBeCloseTo(Math.PI * 85.41);
      });
    });

    it('puts a full-circle centroid on the vertical centre line', () => {
      const [segment] = layoutSunburst(
        [tagNode({ ring: 0, startAngle: 0, endAngle: 2 * Math.PI, ownEndAngle: 2 * Math.PI })], 2, DIAMETER, false,
      );
      expect(segment.centroid.x).toBeCloseTo(0);
      expect(segment.centroid.y).toBeGreaterThan(0);
    });

    it('mirrors the centroid in a right-to-left chart', () => {
      const [segment] = layoutSunburst([subsectionNode({ startAngle: 0, endAngle: halfTurn })], 2, DIAMETER, true);
      expect(segment.centroid.x).toBeCloseTo(-124.10);
      expect(segment.centroid.y).toBeCloseTo(-124.10);
    });
  });
});
