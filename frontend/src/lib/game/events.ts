/**
 * Book event types produced by the math engine (math/nexus49/n49/engine.py).
 * Amounts are integers in book units: 100 = 1x the base bet.
 * Positions are [col, row]; boards are lists of columns, top to bottom.
 */
export type Pos = [number, number];
export type LevelKey = 'base' | 'breach' | 'overclock' | 'collapse' | 'protocol';
export type Change = { pos: Pos; to: string };

export interface ClusterWin {
  symbol: string;
  size: number;
  positions: Pos[];
  basePay: number;
  clusterMult: number;
  multWilds: Pos[];
  cascadeMult: number;
  win: number;
}

interface E<T extends string> {
  index: number;
  type: T;
}

export type GameEvent =
  | (E<'reveal'> & { gameType: 'basegame' | 'freegame'; level: LevelKey; cols: number; rows: number; board: string[][] })
  | (E<'crateReveal'> & { positions: Pos[]; symbol: string })
  | (E<'wildExpand'> & { origin: Pos; cells: Pos[] })
  | (E<'systemEvent'> & { name: 'DATA_CORRUPTION' | 'SIGNAL_OVERRIDE'; cells?: Pos[]; symbol?: string; changes?: Change[] })
  | (E<'energyFeature'> & {
      name: 'SYSTEM_GLITCH' | 'DRONE_INTERVENTION' | 'POWER_SURGE';
      meter: number;
      changes?: Change[];
      globalMult?: number;
    })
  | (E<'winInfo'> & { step: number; cascadeMult: number; wins: ClusterWin[]; stepWin: number; spinWin: number })
  | (E<'wildDischarge'> & { positions: Pos[] })
  | (E<'tumble'> & { removed: Pos[]; newSymbols: string[][] })
  | (E<'energy'> & { collected: Pos[]; gained: number })
  | (E<'spinWin'> & {
      baseWin: number;
      multCores: { pos: Pos; value: number }[];
      coreMult: number;
      globalMult: number;
      spinWin: number;
      totalWin: number;
    })
  | (E<'scatterTrigger'> & { count: number; positions: Pos[]; level: LevelKey })
  | (E<'bonusEnter'> & { level: LevelKey; cols: number; rows: number; spins: number; purchased: boolean })
  | (E<'phaseChange'> & { phase: number; name: string; globalMult: number })
  | (E<'freeSpin'> & { spin: number; total: number; level: LevelKey })
  | (E<'wildMove'> & { moves: { from: Pos | null; to: Pos }[] })
  | (E<'crateOpen'> & {
      position: Pos;
      choices: number;
      prize: { type: 'mult' | 'spins' | 'wilds' | 'transform'; value?: number; target?: string; from?: string; to?: string };
      changes: Change[];
    })
  | (E<'rewrite'> & {
      sequence: 'LOCKDOWN' | 'ROW_SHIFT' | 'ZONE_TRANSFORM' | 'ZERO_SURGE';
      cells?: Pos[];
      tokens?: string[];
      symbol?: string;
      row?: number;
      shift?: number;
      persistentMult?: number;
    })
  | (E<'multiplierUp'> & { target: string; value: number })
  | (E<'energyReward'> & {
      reward: 'spins' | 'persistent';
      amount: number;
      meter: number;
      total: number;
      persistentMult: number;
      globalMult: number;
    })
  | (E<'stickyUpdate'> & { remaining: { pos: Pos; turns: number }[]; expired: Pos[] })
  | (E<'retrigger'> & { count: number; addedSpins: number; total: number })
  | (E<'levelUp'> & { from: LevelKey; to: LevelKey; cols: number; rows: number; addedSpins: number; total: number })
  | (E<'bonusEnd'> & { level: LevelKey; levels: LevelKey[]; bonusWin: number; totalWin: number })
  | (E<'wincap'> & { amount: number })
  | (E<'finalWin'> & { amount: number });

export type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
