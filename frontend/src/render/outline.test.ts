import { describe, expect, it } from 'vitest';
import { anchorCell, loopLength, outlineLoops, partialLoop, roundedLoop } from './outline';

describe('cluster outline', () => {
  it('a single cell is one square loop', () => {
    const loops = outlineLoops([[2, 3]]);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toEqual([
      { x: 2, y: 3 },
      { x: 3, y: 3 },
      { x: 3, y: 4 },
      { x: 2, y: 4 },
    ]);
  });

  it('follows the shape of an L, with collinear edges merged', () => {
    const loops = outlineLoops([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
    ]);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(6);
  });

  it('cells touching only by a corner get separate loops', () => {
    expect(outlineLoops([
      [0, 0],
      [1, 1],
    ])).toHaveLength(2);
  });

  it('a ring has an outer loop and a hole', () => {
    const ring: [number, number][] = [];
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (c !== 1 || r !== 1) ring.push([c, r]);
    const loops = outlineLoops(ring);
    expect(loops).toHaveLength(2);
    expect(loops.map((l) => l.length).sort()).toEqual([4, 4]);
  });

  it('the inset moves the outline inside the cells, also around a hole', () => {
    const ring: [number, number][] = [];
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (c !== 1 || r !== 1) ring.push([c, r]);
    const [a, b] = outlineLoops(ring).map((l) => roundedLoop(l.map((p) => ({ x: p.x * 10, y: p.y * 10 })), 1, 0, 1));
    const outer = a.length && Math.min(...a.map((p) => p.x)) < 5 ? a : b;
    const hole = outer === a ? b : a;
    // outer edge moves in from 0..30 to 1..29, the hole grows from 10..20 to 9..21
    expect(Math.min(...outer.map((p) => p.x))).toBeCloseTo(1);
    expect(Math.max(...outer.map((p) => p.x))).toBeCloseTo(29);
    expect(Math.min(...hole.map((p) => p.x))).toBeCloseTo(9);
    expect(Math.max(...hole.map((p) => p.x))).toBeCloseTo(21);
  });

  it('measures and cuts a loop', () => {
    const sq = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(loopLength(sq)).toBe(40);
    const half = partialLoop(sq, 20);
    expect(half.head).toEqual({ x: 10, y: 10 });
    expect(partialLoop(sq, 5).head).toEqual({ x: 5, y: 0 });
  });

  it('places the amount on a cell of the cluster', () => {
    const cells: [number, number][] = [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ];
    const a = anchorCell(cells);
    expect(cells).toContainEqual(a);
  });
});
