/**
 * Outline of a winning cluster: the closed loops that follow the outer edge of
 * its cells (and the edge of any hole), so the win can be drawn as one shape
 * instead of one box per cell. Pure geometry, no Pixi.
 */
export type Pt = { x: number; y: number };

/**
 * Loops of grid corners around a set of cells ([col, row]), in grid units.
 * Every loop runs with the cluster on its right-hand side (screen axes, y down),
 * collinear edges merged. Cells that only touch by a corner get separate loops.
 */
export function outlineLoops(cells: [number, number][]): Pt[][] {
  const inside = new Set(cells.map(([c, r]) => `${c},${r}`));
  const has = (c: number, r: number) => inside.has(`${c},${r}`);
  type Edge = { a: Pt; b: Pt; used: boolean };
  const out = new Map<string, Edge[]>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const e = { a: { x: ax, y: ay }, b: { x: bx, y: by }, used: false };
    const k = `${ax},${ay}`;
    (out.get(k) ?? out.set(k, []).get(k)!).push(e);
  };
  for (const [c, r] of cells) {
    if (!has(c, r - 1)) add(c, r, c + 1, r); // top, left to right
    if (!has(c + 1, r)) add(c + 1, r, c + 1, r + 1); // right, downwards
    if (!has(c, r + 1)) add(c + 1, r + 1, c, r + 1); // bottom, right to left
    if (!has(c - 1, r)) add(c, r + 1, c, r); // left, upwards
  }
  const dir = (e: Edge) => ({ x: e.b.x - e.a.x, y: e.b.y - e.a.y });
  // at a corner shared by two diagonal cells, turning right keeps each cell's loop apart
  const rank = (from: Pt, to: Pt) => {
    const cross = from.x * to.y - from.y * to.x;
    return cross > 0 ? 0 : cross === 0 ? 1 : 2;
  };
  const loops: Pt[][] = [];
  const all = [...out.values()].flat().sort((p, q) => p.a.y - q.a.y || p.a.x - q.a.x);
  for (const start of all) {
    if (start.used) continue;
    const pts: Pt[] = [];
    let e: Edge | undefined = start;
    while (e && !e.used) {
      e.used = true;
      pts.push(e.a);
      const d = dir(e);
      const next: Edge[] = (out.get(`${e.b.x},${e.b.y}`) ?? []).filter((n) => !n.used);
      next.sort((p, q) => rank(d, dir(p)) - rank(d, dir(q)));
      e = next[0];
    }
    loops.push(mergeCollinear(pts));
  }
  return loops;
}

function mergeCollinear(pts: Pt[]): Pt[] {
  const n = pts.length;
  return pts.filter((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    return (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x) !== 0;
  });
}

/**
 * A loop in pixels: moved inwards by `inset` (the cluster is on the right of
 * every edge) and with its corners rounded, sampled as a closed polyline.
 */
export function roundedLoop(loop: Pt[], inset: number, radius: number, steps = 4): Pt[] {
  const n = loop.length;
  const unit = (a: Pt, b: Pt) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  // edges are axis-aligned and consecutive edges perpendicular: offset = sum of both inward normals
  const moved = loop.map((p, i) => {
    const d1 = unit(loop[(i - 1 + n) % n], p);
    const d2 = unit(p, loop[(i + 1) % n]);
    return { x: p.x + inset * (-d1.y - d2.y), y: p.y + inset * (d1.x + d2.x) };
  });
  const res: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = moved[(i - 1 + n) % n];
    const p = moved[i];
    const b = moved[(i + 1) % n];
    const r = Math.min(radius, Math.hypot(p.x - a.x, p.y - a.y) / 2, Math.hypot(b.x - p.x, b.y - p.y) / 2);
    const ua = unit(p, a);
    const ub = unit(p, b);
    const p1 = { x: p.x + ua.x * r, y: p.y + ua.y * r };
    const p2 = { x: p.x + ub.x * r, y: p.y + ub.y * r };
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const k = 1 - t;
      res.push({ x: k * k * p1.x + 2 * k * t * p.x + t * t * p2.x, y: k * k * p1.y + 2 * k * t * p.y + t * t * p2.y });
    }
  }
  return res;
}

/** Total length of a closed polyline. */
export function loopLength(pts: Pt[]): number {
  let l = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    l += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return l;
}

/** The part of a closed polyline from its start up to `len`, and the point reached. */
export function partialLoop(pts: Pt[], len: number): { pts: Pt[]; head: Pt } {
  const res: Pt[] = [pts[0]];
  let left = len;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l >= left) {
      const k = l ? left / l : 0;
      const head = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      res.push(head);
      return { pts: res, head };
    }
    res.push(b);
    left -= l;
  }
  return { pts: res, head: pts[0] };
}

/** The cell of a cluster closest to its centre of mass (where its amount is shown). */
export function anchorCell(cells: [number, number][]): [number, number] {
  const cx = cells.reduce((a, [c]) => a + c, 0) / cells.length;
  const cy = cells.reduce((a, [, r]) => a + r, 0) / cells.length;
  let best = cells[0];
  let bd = Infinity;
  for (const p of cells) {
    const d = (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}
