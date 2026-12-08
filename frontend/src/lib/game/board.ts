/**
 * Board model rebuilt from book events, mirroring math/nexus49/n49/replay.py.
 * The front end never decides an outcome: it only applies the recorded changes.
 */
import type { GameEvent, Pos } from './events';

export interface Cell {
  s: string;
  v: number;
}

export const FIXED = new Set(['SW', 'DW']);
export const VALUED = new Set(['MW', 'MC', 'SW']);
export const WILDS = new Set(['W', 'MW', 'EW', 'SW', 'DW']);
export const PAYING = new Set(['L1', 'L2', 'L3', 'L4', 'L5', 'H1', 'H2', 'H3', 'H4', 'H5']);

export function parseToken(tok: string): Cell {
  const i = tok.indexOf(':');
  return i < 0 ? { s: tok, v: 0 } : { s: tok.slice(0, i), v: Number(tok.slice(i + 1)) };
}

export function token(c: Cell): string {
  return VALUED.has(c.s) ? `${c.s}:${c.v}` : c.s;
}

export class Board {
  cells: Cell[][];
  constructor(
    public cols: number,
    public rows: number,
    cells?: Cell[][],
  ) {
    this.cells = cells ?? Array.from({ length: cols }, () => Array.from({ length: rows }, () => ({ s: 'L1', v: 0 })));
  }

  static fromTokens(columns: string[][]): Board {
    return new Board(
      columns.length,
      columns[0].length,
      columns.map((col) => col.map(parseToken)),
    );
  }

  clone(): Board {
    return new Board(
      this.cols,
      this.rows,
      this.cells.map((col) => col.map((c) => ({ ...c }))),
    );
  }

  get(p: Pos): Cell {
    return this.cells[p[0]][p[1]];
  }

  set(p: Pos, c: Cell): void {
    this.cells[p[0]][p[1]] = c;
  }

  tokens(): string[][] {
    return this.cells.map((col) => col.map(token));
  }

  /**
   * Gravity identical to the engine: fixed cells (SW, DW) never move; in each
   * column the surviving movable cells keep their order and drop into the lowest
   * movable slots; new cells fill the remaining slots at the top.
   * Returns, for every cell after the tumble, the row it came from (or -1 if new)
   * so the renderer can animate the fall.
   */
  tumble(removed: Pos[], newSymbols: string[][]): number[][] {
    const gone = new Set(removed.map(([c, r]) => `${c},${r}`));
    const origin: number[][] = [];
    for (let c = 0; c < this.cols; c++) {
      const col = this.cells[c];
      const slots: number[] = [];
      for (let r = 0; r < this.rows; r++) if (!FIXED.has(col[r].s)) slots.push(r);
      const survivors = slots.filter((r) => !gone.has(`${c},${r}`)).map((r) => ({ cell: col[r], from: r }));
      const fresh = (newSymbols[c] ?? []).map((t) => ({ cell: parseToken(t), from: -1 }));
      if (fresh.length + survivors.length !== slots.length) {
        throw new Error(`tumble mismatch in column ${c}`);
      }
      const stack = [...fresh, ...survivors];
      const o = Array.from({ length: this.rows }, (_, r) => r);
      slots.forEach((r, i) => {
        col[r] = stack[i].cell;
        o[r] = stack[i].from;
      });
      origin.push(o);
    }
    return origin;
  }
}

/** Apply one event's board changes in place (no-op for informational events). */
export function applyEvent(board: Board | null, ev: GameEvent): Board | null {
  switch (ev.type) {
    case 'reveal':
      return Board.fromTokens(ev.board);
    case 'systemEvent':
    case 'crateOpen':
      if (!board) return board;
      for (const ch of ev.changes ?? []) board.set(ch.pos, parseToken(ch.to));
      if (ev.type === 'systemEvent' && ev.cells && ev.symbol) for (const p of ev.cells) board.set(p, { s: ev.symbol, v: 0 });
      return board;
    case 'wildExpand':
      if (board) for (const p of ev.cells) board.set(p, { s: 'W', v: 0 });
      return board;
    case 'rewrite':
      if (!board) return board;
      if (ev.sequence === 'LOCKDOWN') for (const p of ev.cells ?? []) board.set(p, { s: 'SW', v: 1 });
      if (ev.sequence === 'ROW_SHIFT') (ev.cells ?? []).forEach((p, i) => board.set(p, parseToken(ev.tokens![i])));
      if (ev.sequence === 'ZONE_TRANSFORM') for (const p of ev.cells ?? []) board.set(p, { s: ev.symbol!, v: 0 });
      return board;
    case 'tumble':
      board?.tumble(ev.removed, ev.newSymbols);
      return board;
    default:
      return board;
  }
}

/** Board after every event (used by replay seeking, resume and tests). */
export function boardsAfterEachEvent(events: GameEvent[]): (string[][] | null)[] {
  let board: Board | null = null;
  return events.map((ev) => {
    board = applyEvent(board, ev);
    return board ? board.tokens() : null;
  });
}

const PAYING_ORDER = [...PAYING]; // L1..L5, H1..H5

/**
 * Board shown before the first round (purely decorative, not a game outcome).
 * Symbol index (3c + 7r) mod 10: orthogonal neighbours always differ, so it
 * never shows a winning cluster.
 */
export function attractBoard(cols = 7, rows = 7): Board {
  return Board.fromTokens(Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => PAYING_ORDER[(3 * c + 7 * r) % 10])));
}

/** Sum of the MULTIPLIER CORES on the board: the spin multiplier if the spin wins. */
export function coreSum(board: Board | null, cap = Infinity): number {
  if (!board) return 0;
  let sum = 0;
  for (const col of board.cells) for (const c of col) if (c.s === 'MC') sum += c.v;
  return Math.min(sum, cap);
}
