import { describe, expect, it } from 'vitest';
import fixtures from './__fixtures__/rounds.json';
import { attractBoard, boardsAfterEachEvent, Board } from './board';
import type { GameEvent } from './events';

type Fixture = { events: GameEvent[]; boards: Record<string, string[][]>; payout: number };
const rounds = fixtures as unknown as Record<string, Fixture>;

describe('board reconstruction matches the Python reference', () => {
  for (const [name, fx] of Object.entries(rounds)) {
    it(name, () => {
      const boards = boardsAfterEachEvent(fx.events);
      for (const [i, expected] of Object.entries(fx.boards)) expect(boards[Number(i)], `event ${i}`).toEqual(expected);
      const final = fx.events[fx.events.length - 1];
      expect(final.type).toBe('finalWin');
      expect((final as { amount: number }).amount).toBe(fx.payout);
    });
  }
});

describe('tumble', () => {
  it('fixed cells never move and new cells enter at the top', () => {
    const b = Board.fromTokens([['H1', 'SW:2', 'H2', 'H3', 'H4']]);
    const origin = b.tumble([[0, 3]], [['L1']]);
    expect(b.tokens()).toEqual([['L1', 'SW:2', 'H1', 'H2', 'H4']]);
    expect(origin[0]).toEqual([-1, 1, 0, 2, 4]);
  });
  it('rejects inconsistent tumbles', () => {
    const b = Board.fromTokens([['H1', 'H2']]);
    expect(() => b.tumble([[0, 0]], [[]])).toThrow();
  });
});

describe('attract board', () => {
  it('shows no winning cluster', () => {
    const t = attractBoard().tokens();
    for (let c = 0; c < 7; c++)
      for (let r = 0; r < 7; r++) {
        if (c + 1 < 7) expect(t[c][r]).not.toBe(t[c + 1][r]);
        if (r + 1 < 7) expect(t[c][r]).not.toBe(t[c][r + 1]);
      }
  });
});
