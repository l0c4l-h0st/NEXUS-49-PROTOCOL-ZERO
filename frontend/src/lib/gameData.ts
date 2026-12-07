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
}

export interface ModeData {
  name: string;
  cost: number;
  profile: string;
  buyLevel: string | null;
  boost: boolean;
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
    energyThresholds: Record<string, string>;
    glitchWilds: number;
    droneWilds: number;
    surgeMult: number;
    systemEvents: string[];
    overrideCounts: number[];
  };
  triggers: Record<string, string>;
  levels: Record<string, LevelData>;
  modes: ModeData[];
}

export const GAME: GameData = raw as unknown as GameData;

export const PROFILES = ['stable', 'dynamic', 'chaos'] as const;
export type Profile = (typeof PROFILES)[number];
export const FEATURES = ['breach', 'overclock', 'collapse'] as const;

export function modeName(profile: Profile, boost: boolean) {
  return boost ? `${profile}_boost` : profile;
}

export function modeLabel(name: string) {
  return name.replace(/_/g, ' ').toUpperCase();
}
