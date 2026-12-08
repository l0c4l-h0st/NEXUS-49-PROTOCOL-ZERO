import { describe, expect, it } from 'vitest';
import fixtures from './__fixtures__/rounds.json';
import type { GameEvent } from './events';
import { RoundPlayer, type CardInfo, type Presenter } from './player.svelte';

function recorder() {
  const cards: CardInfo[] = [];
  const bigWins: number[] = [];
  const banners: { title: string; detail?: string }[] = [];
  const reveals: boolean[] = [];
  const multiplies: number[] = [];
  const p: Presenter = {
    setBoard() {},
    async reveal(_b, _l, anticipate) {
      reveals.push(anticipate);
    },
    async wins() {},
    async tumble() {},
    async morph() {},
    async pulse() {},
    async announce(title, detail) {
      banners.push({ title, detail });
    },
    async levelChange() {},
    async crate() {},
    async card(info) {
      cards.push(info);
    },
    async bigWin(amount) {
      bigWins.push(amount);
    },
    async multiply(_cores, coreMult, globalMult) {
      multiplies.push(coreMult * globalMult);
    },
    sfx() {},
  };
  return { p, cards, bigWins, banners, reveals, multiplies };
}

const t = (key: string, vars: Record<string, string | number> = {}) => `${key}${JSON.stringify(vars)}`;

describe('round player presentation', () => {
  it('shows the bonus card, the level-up card and the recap with the bonus statistics', async () => {
    const fx = (fixtures as unknown as Record<string, { events: GameEvent[]; payout: number }>).level_up;
    const r = recorder();
    const player = new RoundPlayer(r.p);
    const final = await player.play(fx.events, { t });
    const kinds = r.cards.map((c) => c.kind);
    expect(kinds[0]).toBe('intro');
    expect(kinds).toContain('levelUp');
    expect(kinds.at(-1)).toBe('recap');
    const recap = r.cards.at(-1) as Extract<CardInfo, { kind: 'recap' }>;
    expect(recap.played).toBe(fx.events.filter((e) => e.type === 'freeSpin').length);
    expect(recap.best).toBeGreaterThanOrEqual(1);
    expect(recap.levels.length).toBeGreaterThanOrEqual(2);
    expect(r.bigWins).toEqual([final]);
    // only the first board of a base game spin can build the bonus tension
    expect(r.reveals[0]).toBe(true);
    expect(r.reveals.slice(1).every((a) => a === false)).toBe(true);
    // the HUD leaves the bonus once it is over
    expect(player.view.inBonus).toBe(false);
    expect(player.view.level).toBe('base');
  });

  it('every banner says what happened and its effect', async () => {
    for (const fx of Object.values(fixtures as unknown as Record<string, { events: GameEvent[] }>)) {
      const r = recorder();
      await new RoundPlayer(r.p).play(fx.events, { t });
      for (const b of r.banners) {
        expect(b.title).toBeTruthy();
        expect(b.detail, b.title).toBeTruthy();
      }
    }
  });

  it('every multiplied spin runs the multiply step, with the meter showing the cores', async () => {
    const all = fixtures as unknown as Record<string, { events: GameEvent[] }>;
    let expected = 0;
    let seen = 0;
    for (const fx of Object.values(all)) {
      const r = recorder();
      const player = new RoundPlayer(r.p);
      r.p.multiply = async (_cores, coreMult) => {
        seen++;
        if (coreMult > 1) expect(player.view.cores).toBe(coreMult);
      };
      await player.play(fx.events, { t });
      expected += fx.events.filter((e) => e.type === 'spinWin' && e.spinWin > 0 && e.coreMult * e.globalMult > 1).length;
    }
    expect(seen).toBe(expected);
    expect(seen).toBeGreaterThan(0);
  });
});
