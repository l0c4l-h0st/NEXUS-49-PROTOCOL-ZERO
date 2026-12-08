/**
 * Plays a book's event list: keeps the reactive round state (HUD) and asks the
 * presenter (renderer + overlays) to animate each event. The outcome is never
 * computed here; the board is rebuilt from the events (board.ts).
 */
import { Board, applyEvent } from './board';
import type { ClusterWin, EventOf, GameEvent, LevelKey, Pos } from './events';
import type { Fx } from '../../render/renderer';

export interface Presenter {
  setBoard(board: Board, level: LevelKey): void;
  reveal(board: Board, level: LevelKey): Promise<void>;
  wins(wins: ClusterWin[]): Promise<void>;
  tumble(removed: Pos[], after: Board, origin: number[][]): Promise<void>;
  /** fx: optional illustrated flavour of the effect (see render/renderer.ts Fx) */
  morph(cells: Pos[], after: Board, color?: number, fx?: Fx): Promise<void>;
  pulse(cells: Pos[], color: number, fx?: Fx): Promise<void>;
  announce(title: string, detail?: string, tone?: string): Promise<void>;
  levelChange(level: LevelKey): Promise<void>;
  crate(ev: EventOf<'crateOpen'>): Promise<void>;
  sfx(name: string, intensity?: number): void;
  shake(): Promise<void>;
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
    case 'energyFeature':
      if (ev.globalMult) v.globalMult = ev.globalMult;
      break;
    case 'spinWin':
      v.roundWin = ev.totalWin;
      v.lastWin = ev.spinWin;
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

export class RoundPlayer {
  view = new RoundView();
  board: Board | null = null;

  constructor(private presenter: Presenter) {}

  async play(events: GameEvent[], opts: PlayOptions): Promise<number> {
    const v = this.view;
    const p = this.presenter;
    const t = opts.t;
    v.reset();
    this.board = null;
    const from = opts.from ?? 0;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (i < from) {
        this.board = applyEvent(this.board, ev);
        updateView(v, ev);
        if (i === from - 1 && this.board) p.setBoard(this.board, v.level);
        continue;
      }
      if (ev.type === 'freeSpin') opts.checkpoint?.(i);
      await this.animate(ev, t, events[i + 1]);
      updateView(v, ev);
    }
    return v.final;
  }

  private async animate(ev: GameEvent, t: PlayOptions['t'], next?: GameEvent) {
    const p = this.presenter;
    const v = this.view;
    switch (ev.type) {
      case 'reveal': {
        this.board = applyEvent(this.board, ev)!;
        p.sfx('spin');
        await p.reveal(this.board, ev.level);
        const sc = this.board.cells.flatMap((col, c) => col.map((cell, r) => (cell.s === 'SC' ? ([c, r] as Pos) : null))).filter(Boolean) as Pos[];
        if (sc.length) {
          p.sfx('scatter');
          await p.pulse(sc, C.lime);
        }
        return;
      }
      case 'crateReveal':
        this.board = applyEvent(this.board, ev)!;
        await p.morph(ev.positions, this.board, C.white);
        return;
      case 'wildExpand':
        this.board = applyEvent(this.board, ev)!;
        await p.morph(ev.cells, this.board, C.lime);
        return;
      case 'systemEvent': {
        this.board = applyEvent(this.board, ev)!;
        p.sfx('glitch');
        const cells = ev.cells ?? (ev.changes ?? []).map((c) => c.pos);
        await Promise.all([p.announce(ev.name.replace('_', ' '), undefined, 'system'), p.morph(cells, this.board, C.magenta)]);
        return;
      }
      case 'energyFeature': {
        this.board = applyEvent(this.board, ev)!;
        p.sfx(ev.name === 'POWER_SURGE' ? 'surge' : 'glitch');
        const detail = ev.name === 'POWER_SURGE' ? `×${ev.globalMult}` : undefined;
        await Promise.all([
          p.announce(ev.name.replace('_', ' '), detail, 'energy'),
          p.morph((ev.changes ?? []).map((c) => c.pos), this.board, C.orange, ev.name === 'DRONE_INTERVENTION' ? 'drone' : undefined),
        ]);
        return;
      }
      case 'winInfo':
        p.sfx('win', ev.step);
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
        if (ev.coreMult > 1 || ev.globalMult > 1) {
          p.sfx('mult');
          await p.pulse(
            ev.multCores.map((m) => m.pos),
            C.magenta,
          );
          await p.announce(`×${ev.coreMult * ev.globalMult}`, undefined, 'mult');
        }
        return;
      case 'scatterTrigger':
        p.sfx('trigger');
        await p.pulse(ev.positions, ev.level === 'protocol' ? C.scarlet : C.lime, ev.level === 'protocol' ? 'sixth' : 'chain');
        return;
      case 'bonusEnter':
        await p.levelChange(ev.level);
        await p.announce(
          ev.purchased ? t('bonus.purchased') : t('bonus.enter', { level: LEVEL_TITLES[ev.level] }),
          t('bonus.spins', { n: ev.spins }),
          'bonus',
        );
        return;
      case 'phaseChange':
        if (v.phaseName && v.phaseName !== ev.name) await p.announce(ev.name, `×${ev.globalMult}`, 'phase');
        else if (!v.phaseName) await p.announce(ev.name, `×${ev.globalMult}`, 'phase');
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
      case 'rewrite':
        this.board = applyEvent(this.board, ev)!;
        p.sfx('glitch');
        await Promise.all([
          p.announce(`REALITY REWRITE`, ev.sequence.replace('_', ' '), 'rewrite'),
          p.morph(ev.cells ?? [], this.board, C.scarlet, REWRITE_FX[ev.sequence]),
        ]);
        return;
      case 'multiplierUp':
        p.sfx('mult');
        return;
      case 'energyReward':
        p.sfx('energy');
        await p.announce(
          'ENERGY OVERLOAD',
          ev.reward === 'spins' ? `+${ev.amount} FREE SPIN` : `+${ev.amount} MULTIPLIER`,
          'energy',
        );
        return;
      case 'retrigger':
        p.sfx('trigger');
        await p.announce(t('bonus.retrigger', { n: ev.addedSpins }), undefined, 'bonus');
        return;
      case 'levelUp':
        p.sfx('levelup');
        await p.levelChange(ev.to);
        await p.announce(t('bonus.levelUp', { level: LEVEL_TITLES[ev.to] }), `+${ev.addedSpins}`, 'bonus');
        return;
      case 'bonusEnd':
        await p.announce(t('bonus.end'), undefined, 'end');
        await p.levelChange('base');
        return;
      case 'wincap':
        p.sfx('maxwin');
        await p.shake();
        return;
      default:
        return;
    }
  }
}
