/**
 * Procedural symbol art (prototype). Each token is drawn once with Pixi vector
 * graphics and cached as a texture. Final illustrated art replaces these
 * drawings 1:1 (same names) - see ASSET_MANIFEST.md.
 */
import { Container, Graphics, Text, type Renderer, type Texture } from 'pixi.js';
import { C } from './palette';
import { parseToken } from '../lib/game/board';

export const SYMBOL_INFO: Record<string, { name: string; color: number }> = {
  L1: { name: 'DATA SHARD', color: C.cyan },
  L2: { name: 'NODE', color: C.violet },
  L3: { name: 'PULSE', color: 0x3d7bff },
  L4: { name: 'CIPHER', color: C.lime },
  L5: { name: 'GLYPH', color: C.magenta },
  H1: { name: 'NEURAL CHIP', color: 0x4fe3ff },
  H2: { name: 'DRONE EYE', color: 0xb07bff },
  H3: { name: 'SYNTH HEART', color: 0xff4fb0 },
  H4: { name: 'GHOST MASK', color: 0xff9a3c },
  H5: { name: 'NEXUS CROWN', color: 0xfff27a },
  W: { name: 'WILD', color: C.magenta },
  MW: { name: 'MULTIPLIER WILD', color: 0xffc83d },
  EW: { name: 'EXPANDING WILD', color: C.lime },
  SW: { name: 'STICKY WILD', color: C.cyan },
  DW: { name: 'DRONE WILD', color: C.orange },
  SC: { name: 'ZERO SCATTER', color: C.lime },
  EC: { name: 'ENERGY CORE', color: C.orange },
  MC: { name: 'MULTIPLIER CORE', color: C.violet },
  CR: { name: 'ENCRYPTED CRATE', color: 0x9fb4d0 },
};

const S = 128; // texture size (px), scaled down by the grid

function poly(g: Graphics, n: number, r: number, rot = -Math.PI / 2) {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i * 2 * Math.PI) / n;
    pts.push(S / 2 + r * Math.cos(a), S / 2 + r * Math.sin(a));
  }
  return g.poly(pts);
}

function label(text: string, size: number, color: number, y = S / 2, weight: '700' | '900' = '900') {
  const t = new Text({
    text,
    style: { fontFamily: 'Orbitron, sans-serif', fontSize: size, fontWeight: weight, fill: color, align: 'center' },
  });
  t.anchor.set(0.5);
  t.position.set(S / 2, y);
  return t;
}

function tile(g: Graphics, color: number, fillAlpha = 0.16) {
  g.roundRect(8, 8, S - 16, S - 16, 18).fill({ color, alpha: fillAlpha }).stroke({ color, width: 4, alpha: 0.95 });
}

function drawLow(g: Graphics, sym: string, color: number) {
  const outer = { width: 7, color };
  switch (sym) {
    case 'L1':
      poly(g, 3, 40).fill({ color, alpha: 0.18 }).stroke(outer);
      poly(g, 3, 16).fill({ color });
      break;
    case 'L2':
      g.rect(S / 2 - 34, S / 2 - 34, 68, 68).fill({ color, alpha: 0.18 }).stroke(outer);
      g.rect(S / 2 - 12, S / 2 - 12, 24, 24).fill({ color });
      break;
    case 'L3':
      g.circle(S / 2, S / 2, 38).fill({ color, alpha: 0.18 }).stroke(outer);
      g.circle(S / 2, S / 2, 14).fill({ color });
      break;
    case 'L4':
      poly(g, 4, 42, 0).fill({ color, alpha: 0.18 }).stroke(outer);
      poly(g, 4, 15, 0).fill({ color });
      break;
    case 'L5':
      poly(g, 6, 40, 0).fill({ color, alpha: 0.18 }).stroke(outer);
      poly(g, 6, 15, 0).fill({ color });
      break;
  }
}

function drawHigh(g: Graphics, sym: string, color: number) {
  g.roundRect(10, 10, S - 20, S - 20, 22).fill({ color: 0x0b1222 }).stroke({ color, width: 5 });
  const c = S / 2;
  switch (sym) {
    case 'H1': // chip with pins
      g.rect(c - 26, c - 26, 52, 52).fill({ color, alpha: 0.35 }).stroke({ color, width: 4 });
      for (let i = -2; i <= 2; i++) {
        g.rect(c + i * 10 - 2, c - 38, 4, 10).fill({ color });
        g.rect(c + i * 10 - 2, c + 28, 4, 10).fill({ color });
        g.rect(c - 38, c + i * 10 - 2, 10, 4).fill({ color });
        g.rect(c + 28, c + i * 10 - 2, 10, 4).fill({ color });
      }
      g.circle(c, c, 9).fill({ color: C.white });
      break;
    case 'H2': // drone eye
      g.ellipse(c, c, 40, 24).fill({ color, alpha: 0.3 }).stroke({ color, width: 4 });
      g.circle(c, c, 16).fill({ color }).stroke({ color: C.white, width: 3 });
      g.circle(c, c, 6).fill({ color: C.night });
      break;
    case 'H3': // synthetic heart: diamond + pulse line
      poly(g, 4, 38, -Math.PI / 2).fill({ color, alpha: 0.3 }).stroke({ color, width: 4 });
      g.moveTo(c - 30, c).lineTo(c - 12, c).lineTo(c - 4, c - 16).lineTo(c + 6, c + 16).lineTo(c + 12, c).lineTo(c + 30, c).stroke({ color: C.white, width: 4 });
      break;
    case 'H4': // ghost mask
      poly(g, 6, 40, 0).fill({ color, alpha: 0.3 }).stroke({ color, width: 4 });
      g.rect(c - 24, c - 8, 18, 7).fill({ color: C.white });
      g.rect(c + 6, c - 8, 18, 7).fill({ color: C.white });
      g.rect(c - 6, c + 14, 12, 4).fill({ color });
      break;
    case 'H5': // crown
      g.poly([c - 36, c + 22, c - 36, c - 16, c - 18, c + 2, c, c - 30, c + 18, c + 2, c + 36, c - 16, c + 36, c + 22])
        .fill({ color, alpha: 0.45 })
        .stroke({ color, width: 4 });
      g.circle(c, c - 30, 5).fill({ color: C.white });
      g.rect(c - 36, c + 26, 72, 6).fill({ color });
      break;
  }
}

function drawSpecial(root: Container, g: Graphics, sym: string, value: number) {
  const info = SYMBOL_INFO[sym];
  const col = info.color;
  const c = S / 2;
  switch (sym) {
    case 'W':
      tile(g, col, 0.35);
      root.addChild(label('WILD', 26, C.white));
      break;
    case 'MW':
      tile(g, col, 0.3);
      root.addChild(label('WILD', 18, C.white, c - 22, '700'));
      root.addChild(label(`×${value}`, 34, col, c + 16));
      break;
    case 'EW':
      tile(g, col, 0.25);
      for (const [dx, dy, rot] of [[0, -40, 0], [40, 0, 1], [0, 40, 2], [-40, 0, 3]] as const) {
        const a = (rot * Math.PI) / 2;
        const x = c + dx, y = c + dy;
        g.poly([x + 10 * Math.cos(a - Math.PI / 2), y + 10 * Math.sin(a - Math.PI / 2), x + 10 * Math.cos(a + Math.PI / 2), y + 10 * Math.sin(a + Math.PI / 2), x + 10 * Math.cos(a - Math.PI), y + 10 * Math.sin(a - Math.PI)])
          .fill({ color: col });
      }
      root.addChild(label('WILD', 22, C.white));
      break;
    case 'SW':
      tile(g, col, 0.25);
      g.roundRect(c - 14, c - 40, 28, 22, 10).stroke({ color: col, width: 5 });
      root.addChild(label('WILD', 22, C.white, c + 4));
      root.addChild(label(`${value}`, 22, col, c + 34));
      break;
    case 'DW':
      tile(g, col, 0.25);
      g.circle(c - 30, c - 30, 10).stroke({ color: col, width: 4 });
      g.circle(c + 30, c - 30, 10).stroke({ color: col, width: 4 });
      g.moveTo(c - 22, c - 22).lineTo(c + 22, c - 22).stroke({ color: col, width: 4 });
      root.addChild(label('WILD', 22, C.white, c + 8));
      break;
    case 'SC':
      g.circle(c, c, 50).fill({ color: C.night }).stroke({ color: col, width: 6 });
      g.circle(c, c, 38).stroke({ color: C.white, width: 2, alpha: 0.7 });
      root.addChild(label('ZERO', 24, col));
      break;
    case 'EC':
      poly(g, 6, 46, 0).fill({ color: col, alpha: 0.2 }).stroke({ color: col, width: 5 });
      g.poly([c + 6, c - 34, c - 18, c + 6, c - 2, c + 6, c - 8, c + 34, c + 18, c - 8, c + 2, c - 8]).fill({ color: C.white });
      break;
    case 'MC':
      g.circle(c, c, 50).fill({ color: col, alpha: 0.35 }).stroke({ color: C.white, width: 4 });
      root.addChild(label(`×${value}`, value >= 100 ? 28 : 34, C.white));
      break;
    case 'CR':
      g.roundRect(18, 26, S - 36, S - 46, 8).fill({ color: 0x1b2638 }).stroke({ color: col, width: 5 });
      g.rect(18, 50, S - 36, 6).fill({ color: col });
      root.addChild(label('?', 40, C.lime, c + 14));
      break;
  }
}

export class SymbolTextures {
  private cache = new Map<string, Texture>();
  constructor(private renderer: Renderer) {}

  get(tok: string): Texture {
    let t = this.cache.get(tok);
    if (t) return t;
    const { s, v } = parseToken(tok);
    const root = new Container();
    const g = new Graphics();
    root.addChild(g);
    if (s.startsWith('L')) drawLow(g, s, SYMBOL_INFO[s].color);
    else if (s.startsWith('H')) drawHigh(g, s, SYMBOL_INFO[s].color);
    else if (SYMBOL_INFO[s]) drawSpecial(root, g, s, v);
    else root.addChild(label(s, 24, C.white));
    // transparent frame so every texture is exactly S x S
    g.rect(0, 0, S, S).fill({ color: 0, alpha: 0.001 });
    t = this.renderer.generateTexture({ target: root, resolution: 1 });
    root.destroy({ children: true });
    this.cache.set(tok, t);
    return t;
  }

  destroy() {
    for (const t of this.cache.values()) t.destroy(true);
    this.cache.clear();
  }
}

export const TEXTURE_SIZE = S;
