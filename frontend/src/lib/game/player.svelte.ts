/**
 * Plays a book's event list: keeps the reactive round state (HUD) and asks the
 * presenter (renderer + overlays) to animate each event. The outcome is never
 * computed here; the board is rebuilt from the events (board.ts).
 */
import { Board, applyEvent, coreSum } from './board';
import { GAME } from '../gameData';
import type { ClusterWin, EventOf, GameEvent, LevelKey, Pos } from './events';
import type { Fx } from '../../render/renderer';
import { SYMBOL_INFO } from '../../render/symbols';

/** A full-board card that waits for the player (or continues by itself). */
export type CardInfo =
  | { kind: 'intro'; level: LevelKey; spins: number; purchased: boolean }
  | { kind: 'levelUp'; level: LevelKey; added: number; total: number }
  | { kind: 'recap'; level: LevelKey; levels: LevelKey[]; win: number; played: number; best: number };

export interface Presenter {
  setBoard(board: Board, level: LevelKey): void;
  /** anticipate: first board of a base game spin (the ZERO KEYS can start a bonus) */
  reveal(board: Board, level: LevelKey, anticipate: boolean): Promise<void>;
  wins(wins: ClusterWin[]): Promise<void>;
  tumble(removed: Pos[], after: Board, origin: number[][]): Promise<void>;
  /** fx: optional illustrated flavour of the effect (see render/renderer.ts Fx) */
  morph(cells: Pos[], after: Board, color?: number, fx?: Fx): Promise<void>;
  pulse(cells: Pos[], color: number, fx?: Fx): Promise<void>;
  announce(title: string, detail?: string, tone?: string): Promise<void>;
  levelChange(level: LevelKey): Promise<void>;
  crate(ev: EventOf<'crateOpen'>): Promise<void>;
  card(info: CardInfo): Promise<void>;
  /** end-of-round celebration of a big win (book units) */
  bigWin(amount: number, price: number): Promise<void>;
  /**
   * The signature moment: the MULTIPLIER CORES of a winning spin charge the
   * spin multiplier, which then multiplies the spin win.
   */
  multiply(spin: EventOf<'spinWin'>): Promise<void>;
  sfx(name: string, intensity?: number): void;
}

/** PROTOCOL ZERO rewrite sequences and their cell overlays. */
const REWRITE_FX: Record<string, Fx> = { LOCKDOWN: 'lock', ROW_SHIFT: 'shift', ZONE_TRANSFORM: 'rewrite', ZERO_SURGE: 'surge' };

export interface Banner {
  title: string;
  detail?: string;
  tone?: string;
}

export class RoundView {
  level = $state<LevelKey>('base');
  inBonus = $state(false);
  spin = $state(0);
  spinsTotal = $state(0);
  roundWin = $state(0); // committed total, book units
  spinBase = $state(0); // current spin, before spin multipliers
  lastWin = $state(0);
  cascadeMult = $state(1);
  persistentMult = $state(1);
  globalMult = $state(1);
  /** sum of the MULTIPLIER CORES on the board (the spin multiplier if the spin wins) */
  cores = $state(0);
  lastMultiplier = $state<EventOf<'spinWin'> | null>(null);
  energy = $state(0);
  phaseName = $state('');
  /** SYSTEM COLLAPSE phase (1-3), 0 outside it */
  phase = $state(0);
  levels = $state<LevelKey[]>([]);
  banner = $state<Banner | null>(null);
  capped = $state(false);
  finished = $state(false);
  final = $state(0);
  eventIndex = $state(0);

  reset() {
    this.level = 'base';
    this.inBonus = false;
    this.spin = 0;
    this.spinsTotal = 0;
    this.roundWin = 0;
    this.spinBase = 0;
    this.lastWin = 0;
    this.cascadeMult = 1;
    this.persistentMult = 1;
    this.globalMult = 1;
    this.cores = 0;
    this.lastMultiplier = null;
    this.energy = 0;
    this.phaseName = '';
    this.phase = 0;
    this.levels = [];
    this.banner = null;
    this.capped = false;
    this.finished = false;
    this.final = 0;
    this.eventIndex = 0;
  }
}

const C = { lime: 0xb9ff35, orange: 0xff7a18, magenta: 0xff168f, cyan: 0x00c8ff, white: 0xe8f4ff, scarlet: 0xff1f3d };

export const LEVEL_TITLES: Record<LevelKey, string> = {
  base: 'NEXUS CITY',
  breach: 'BREACH',
  overclock: 'OVERCLOCK',
  collapse: 'SYSTEM COLLAPSE',
  protocol: 'PROTOCOL ZERO',
};

export interface PlayOptions {
  /** Actual price of this round, including any feature or BOOST, in book units. */
  price: number;
  /** Resume: replay silently up to this event index, then animate. */
  from?: number;
  /** Called at safe resume points (start of each free spin) with the event index. */
  checkpoint?: (index: number) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

/** HUD update for one event (no animation). Shared by silent fast-forward and playback. */
export function updateView(v: RoundView, ev: GameEvent): void {
  v.eventIndex = ev.index;
  switch (ev.type) {
    case 'reveal':
      v.level = ev.level;
      v.spinBase = 0;
      v.lastMultiplier = null;
      v.cascadeMult = 1;
      if (ev.gameType === 'basegame') v.energy = 0;
      break;
    case 'winInfo':
      v.spinBase = ev.spinWin;
      v.cascadeMult = ev.cascadeMult;
      break;
    case 'energy':
      v.energy += ev.gained;
      break;
    case 'spinWin':
      v.roundWin = ev.totalWin;
      v.lastWin = ev.spinWin;
      if (ev.spinWin > 0 && (ev.coreMult > 1 || ev.globalMult > 1)) v.lastMultiplier = ev;
      v.spinBase = 0;
      if (!v.inBonus) v.globalMult = 1;
      break;
    case 'bonusEnter':
      v.inBonus = true;
      v.level = ev.level;
      v.spinsTotal = ev.spins;
      v.spin = 0;
      v.persistentMult = 1;
      v.globalMult = 1;
      v.energy = 0;
      v.levels = [...v.levels, ev.level];
      break;
    case 'phaseChange':
      v.phaseName = ev.name;
      v.phase = ev.phase;
      v.globalMult = ev.globalMult;
      break;
    case 'freeSpin':
      v.spin = ev.spin;
      v.spinsTotal = ev.total;
      v.level = ev.level;
      break;
    case 'crateOpen':
      if (ev.prize.type === 'mult' && ev.prize.target === 'persistent') v.persistentMult += ev.prize.value ?? 0;
      if (ev.prize.type === 'mult' && ev.prize.target === 'global') v.globalMult += ev.prize.value ?? 0;
      if (ev.prize.type === 'spins') v.spinsTotal += ev.prize.value ?? 0;
      break;
    case 'rewrite':
      if (ev.sequence === 'ZERO_SURGE' && ev.persistentMult) v.persistentMult = ev.persistentMult;
      break;
    case 'multiplierUp':
      v.persistentMult = ev.value;
      break;
    case 'energyReward':
      v.spinsTotal = ev.total;
      v.persistentMult = ev.persistentMult;
      v.globalMult = ev.globalMult;
      break;
    case 'retrigger':
      v.spinsTotal = ev.total;
      break;
    case 'levelUp':
      v.level = ev.to;
      v.spinsTotal = ev.total;
      v.levels = [...v.levels, ev.to];
      v.phaseName = '';
      v.phase = 0;
      break;
    case 'bonusEnd':
      v.roundWin = ev.totalWin;
      v.inBonus = false;
      v.level = 'base';
      v.phaseName = '';
      v.phase = 0;
      break;
    case 'wincap':
      v.capped = true;
      v.roundWin = ev.amount;
      break;
    case 'finalWin':
      v.final = ev.amount;
      v.roundWin = ev.amount;
      v.finished = true;
      break;
  }
}

/** What the end-of-bonus recap shows. */
interface BonusStats {
  played: number;
  best: number;
  /** best cluster multiplier (wilds x cascade) of the spin being played */
  spinBest: number;
}

function displayEvent(event: GameEvent): GameEvent {
  const cap = GAME.maxWinX * 100;
  if (event.type !== 'spinWin' || event.totalWin <= cap) return event;
  return { ...event, spinWin: Math.max(0, event.spinWin - (event.totalWin - cap)), totalWin: cap };
}

export class RoundPlayer {
  view = new RoundView();
  board: Board | null = null;
  private stats: BonusStats = { played: 0, best: 1, spinBest: 1 };

  constructor(private presenter: Presenter) {}

  async play(events: GameEvent[], opts: PlayOptions): Promise<number> {
    const v = this.view;
    const p = this.presenter;
    const t = opts.t;
    v.reset();
    this.board = null;
    this.stats = { played: 0, best: 1, spinBest: 1 };
    const from = opts.from ?? 0;
    const paidMoreThanCost = (events.find((event) => event.type === 'finalWin')?.amount ?? 0) > opts.price;

    for (let i = 0; i < events.length; i++) {
      const ev = displayEvent(events[i]);
      this.track(ev);
      if (i < from) {
        this.board = applyEvent(this.board, ev);
        updateView(v, ev);
        v.cores = coreSum(this.board, GAME.caps.coreMult);
        if (i === from - 1 && this.board) p.setBoard(this.board, v.level);
        continue;
      }
      if (ev.type === 'freeSpin') opts.checkpoint?.(i);
      await this.animate(ev, t, opts.price, paidMoreThanCost, events[i + 1]);
      updateView(v, ev);
      v.cores = coreSum(this.board, GAME.caps.coreMult);
    }
    return v.final;
  }

  /** Bonus statistics for the recap (also kept while a resumed round is fast-forwarded). */
  private track(ev: GameEvent) {
    const st = this.stats;
    switch (ev.type) {
      case 'bonusEnter':
        this.stats = { played: 0, best: 1, spinBest: 1 };
        break;
      case 'freeSpin':
        st.played++;
        st.spinBest = 1;
        break;
      case 'winInfo':
        for (const w of ev.wins) st.spinBest = Math.max(st.spinBest, w.clusterMult * w.cascadeMult);
        break;
      case 'spinWin':
        if (ev.spinWin > 0) st.best = Math.max(st.best, st.spinBest * ev.coreMult * ev.globalMult);
        st.spinBest = 1;
        break;
    }
  }

  private async animate(ev: GameEvent, t: PlayOptions['t'], price: number, paidMoreThanCost: boolean, next?: GameEvent) {
    const p = this.presenter;
    const v = this.view;
    /** singular / plural text */
    const tn = (key: string, n: number, vars: Record<string, string | number> = {}) =>
      t(`${key}.${n === 1 ? 'one' : 'many'}`, { n, ...vars });
    const symName = (s?: string) => (s ? SYMBOL_INFO[s]?.name ?? s : '');
    switch (ev.type) {
      case 'reveal': {
        v.lastMultiplier = null;
        this.board = applyEvent(this.board, ev)!;
        p.sfx('spin');
        await p.reveal(this.board, ev.level, ev.gameType === 'basegame');
        return;
      }
      case 'wildExpand':
        this.board = applyEvent(this.board, ev)!;
        await p.morph(ev.cells, this.board, C.lime);
        return;
      case 'systemEvent': {
        this.board = applyEvent(this.board, ev)!;
        p.sfx('glitch');
        const cells = ev.cells ?? (ev.changes ?? []).map((c) => c.pos);
        const detail =
          ev.name === 'DATA_CORRUPTION' ? t('ev.corruption', { sym: symName(ev.symbol) }) : tn('ev.override', cells.length);
        await Promise.all([p.announce(ev.name.replace('_', ' '), detail, 'system'), p.morph(cells, this.board, C.magenta)]);
        return;
      }
      case 'winInfo':
        p.sfx(paidMoreThanCost ? 'win' : 'track', ev.step);
        await p.wins(ev.wins);
        return;
      case 'wildDischarge':
        await p.pulse(ev.positions, C.cyan);
        return;
      case 'tumble': {
        // energy cores collected by this tumble are shown before they leave the board
        if (next?.type === 'energy') {
          p.sfx('energy');
          await p.pulse(next.collected, C.orange, 'energy');
        }
        const origin = this.board!.tumble(ev.removed, ev.newSymbols);
        p.sfx('tumble');
        await p.tumble(ev.removed, this.board!, origin);
        return;
      }
      case 'energy':
        return; // shown with the tumble that removes the cores
      case 'spinWin':
        if (ev.spinWin > 0 && (ev.coreMult > 1 || ev.globalMult > 1)) {
          p.sfx(paidMoreThanCost ? 'mult' : 'track');
          await p.multiply(ev);
        }
        return;
      case 'scatterTrigger':
        p.sfx('trigger');
        await p.pulse(ev.positions, ev.level === 'protocol' ? C.scarlet : C.lime, ev.level === 'protocol' ? 'sixth' : 'chain');
        return;
      case 'bonusEnter':
        await p.levelChange(ev.level);
        await p.card({ kind: 'intro', level: ev.level, spins: ev.spins, purchased: ev.purchased });
        return;
      case 'phaseChange':
        await p.announce(ev.name, t('ev.phase', { p: ev.phase, m: ev.globalMult }), 'phase');
        return;
      case 'crateOpen':
        this.board = applyEvent(this.board, ev)!;
        p.sfx('crate');
        await p.crate(ev);
        await p.morph(
          ev.changes.map((c) => c.pos),
          this.board,
          C.lime,
        );
        return;
      case 'rewrite': {
        this.board = applyEvent(this.board, ev)!;
        p.sfx('glitch');
        const n = (ev.cells ?? []).length;
        const detail =
          ev.sequence === 'LOCKDOWN'
            ? tn('ev.lockdown', n)
            : ev.sequence === 'ROW_SHIFT'
              ? tn('ev.rowShift', ev.shift ?? 1, { r: (ev.row ?? 0) + 1 })
              : ev.sequence === 'ZONE_TRANSFORM'
                ? t('ev.zone', { sym: symName(ev.symbol) })
                : t('ev.zeroSurge', { m: ev.persistentMult ?? v.persistentMult });
        await Promise.all([
          p.announce(`REALITY REWRITE · ${ev.sequence.replace('_', ' ')}`, detail, 'rewrite'),
          p.morph(ev.cells ?? [], this.board, C.scarlet, REWRITE_FX[ev.sequence]),
        ]);
        return;
      }
      case 'multiplierUp':
        p.sfx('mult');
        return;
      case 'energyReward':
        p.sfx('energy');
        await p.announce(
          'ENERGY OVERLOAD',
          ev.reward === 'spins' ? tn('ev.overloadSpins', ev.amount) : t('ev.overloadMult', { n: ev.amount, m: ev.persistentMult }),
          'energy',
        );
        return;
      case 'retrigger': {
        p.sfx('trigger');
        const keys = this.scatters();
        await Promise.all([
          keys.length ? p.pulse(keys, C.lime, 'chain') : Promise.resolve(),
          p.announce(t('bonus.retrigger', { n: ev.addedSpins }), t('ev.retrigger', { n: ev.total }), 'bonus'),
        ]);
        return;
      }
      case 'levelUp':
        p.sfx('levelup');
        await p.levelChange(ev.to);
        await p.card({ kind: 'levelUp', level: ev.to, added: ev.addedSpins, total: ev.total });
        return;
      case 'bonusEnd':
        await p.card({
          kind: 'recap',
          level: ev.level,
          levels: ev.levels,
          win: ev.bonusWin,
          played: this.stats.played,
          best: this.stats.best,
        });
        await p.levelChange('base');
        return;
      case 'finalWin':
        await p.bigWin(ev.amount, price);
        return;
      default:
        return;
    }
  }

  /** ZERO KEYS on the board shown. */
  private scatters(): Pos[] {
    if (!this.board) return [];
    return this.board.cells.flatMap((col, c) => col.map((cell, r) => (cell.s === 'SC' ? ([c, r] as Pos) : null))).filter(Boolean) as Pos[];
  }
}
