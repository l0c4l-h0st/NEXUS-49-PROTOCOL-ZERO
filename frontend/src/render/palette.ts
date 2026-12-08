/** Art-direction palette (see documentation/07_DIRECTION_ARTISTIQUE.md). */
export const C = {
  night: 0x080b14,
  cyan: 0x00c8ff,
  violet: 0x8b35ff,
  magenta: 0xff168f,
  lime: 0xb9ff35,
  orange: 0xff7a18,
  white: 0xe8f4ff,
  scarlet: 0xff1f3d,
  black: 0x000000,
};

export interface LevelTheme {
  bg: number;
  grid: number;
  accent: number;
  accent2: number;
  label: string;
}

export const THEMES: Record<string, LevelTheme> = {
  base: { bg: 0x080b14, grid: 0x14203a, accent: C.cyan, accent2: C.violet, label: 'NEXUS CITY' },
  breach: { bg: 0x070d1c, grid: 0x10284a, accent: C.cyan, accent2: C.magenta, label: 'BREACH' },
  overclock: { bg: 0x120a06, grid: 0x33200f, accent: C.orange, accent2: C.lime, label: 'OVERCLOCK' },
  collapse: { bg: 0x14050c, grid: 0x3a0f22, accent: C.magenta, accent2: C.orange, label: 'SYSTEM COLLAPSE' },
  protocol: { bg: 0x000000, grid: 0x2a2a2a, accent: C.scarlet, accent2: C.white, label: 'PROTOCOL ZERO' },
};

export const CSS = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
