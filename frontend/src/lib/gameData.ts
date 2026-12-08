/** Rules data exported from the math (math/nexus49/export_frontend.py). */
import raw from '../../../shared/game-data.json';

export interface LevelData {
  cols: number;
  rows: number;
  spins: number;
  maxSpins: number;
  cascade: 'none' | 'ladder' | 'persistent';
  ladder: number[] | null;
  persistentStep: number | null;
  persistentCap: number | null;
  retrigger: Record<string, number>;
  levelUpOn: number | null;
  nextLevel: string | null;
  levelUpSpins: number;
  maxSticky: number;
  stickyTurns: number;
  mobileWilds: number;
  energyEvery: number;
  energyReward: [string, number];
  phases: { fromSpin: number; name: string; globalMult: number }[];
  symbols: string[];
  mcValues: number[];
  mwValues: number[];
  crates: null | { choices: number; prizes: string[]; multValues: number[]; spinValues: number[]; wildCounts: number[] };
  rewrite: null | { sequences: string[]; zone: number; surge: number; lockSizes: number[] };
  /** SYSTEM EVENTS drawn on every free spin reveal of the level */
  events: null | { names: string[]; zone: number; overrideCounts: number[] };
}

/** A feature spin: one base spin with a DATA CORRUPTION zone and a SIGNAL OVERRIDE. */
export interface FeatureSpinData {
  zone: number;
  zoneSymbols: string[];
  cores: number;
  coreValues: number[];
}

export interface ModeData {
  name: string;
  cost: number;
  profile: string;
  buyLevel: string | null;
  boost: boolean;
  featureSpin: FeatureSpinData | null;
  rtp: number | null;
  maxWinX: number;
  maxWinOneIn: number | null;
  triggerOneIn?: Record<string, number>;
  bonusOneIn?: number;
}

export interface GameData {
  version: number;
  maxWinX: number;
  minCluster: number;
  tiers: string[];
  paytable: Record<string, number[]>;
  caps: { clusterMult: number; coreMult: number; globalMult: number; maxCascades: number };
  base: {
    cols: number;
    rows: number;
    symbols: string[];
    mcValues: number[];
    mwValues: number[];
  };
  triggers: Record<string, string>;
  levels: Record<string, LevelData>;
  modes: ModeData[];
}

export const GAME: GameData = raw as unknown as GameData;

export const PROFILES = ['stable', 'dynamic', 'chaos'] as const;
export type Profile = (typeof PROFILES)[number];
/** Purchasable bonuses, then purchasable feature spins (FEATURE ACCESS menu). */
export const FEATURES = ['breach', 'overclock', 'collapse'] as const;
export const FEATURE_SPINS = ['override', 'surge'] as const;

export function modeName(profile: Profile, boost: boolean) {
  return boost ? `${profile}_boost` : profile;
}

/** Display names of the feature spins (bonus modes use the level titles). */
export const SPIN_TITLES: Record<string, string> = { override: 'OVERRIDE SPIN', surge: 'SURGE SPIN' };

export function modeLabel(name: string) {
  return SPIN_TITLES[name] ?? name.replace(/_/g, ' ').toUpperCase();
}

/** Bonus levels whose reels hold the given symbol, in level order. */
export function levelsWith(sym: string): string[] {
  return Object.entries(GAME.levels)
    .filter(([, l]) => l.symbols.includes(sym))
    .map(([k]) => k);
}
