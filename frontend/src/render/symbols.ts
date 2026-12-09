/**
 * Symbol textures. The illustrated art (art.ts, one atlas frame per symbol)
 * is used when it is loaded; numbers and the WILD label are written by the
 * game over it. The procedural vector drawings below stay as the fallback
 * (and are what unit tests and a failed load show).
 */
import { Container, Graphics, Rectangle, Sprite, Text, type Renderer, type Texture } from 'pixi.js';
import { C } from './palette';
import { parseToken } from '../lib/game/board';
import { ATLAS_CELL, type SymbolArt } from './art';

// Names and objects from the game brief (section 7); colours follow ASSET_MANIFEST.md section 5.
export const SYMBOL_INFO: Record<string, { name: string; color: number }> = {
  L1: { name: 'DATA CHIP', color: C.cyan },
  L2: { name: 'ENERGY CELL', color: C.lime },
  L3: { name: 'NEON CIRCUIT', color: C.violet },
  L4: { name: 'ACCESS KEY', color: 0xbfefff },
  L5: { name: 'SIGNAL MODULE', color: C.orange },
  H1: { name: 'CYBER DRONE', color: 0x4fa8ff },
  H2: { name: 'QUANTUM CORE', color: 0xb07bff },
  H3: { name: 'CYBER MASK', color: C.magenta },
  H4: { name: 'NEXUS CRYSTAL', color: 0xc6ff6b },
  H5: { name: 'AI OVERLORD', color: C.white },
  W: { name: 'WILD', color: C.white },
  MW: { name: 'MULTIPLIER WILD', color: C.violet },
  EW: { name: 'EXPANDING WILD', color: C.lime },
  SW: { name: 'STICKY WILD', color: C.cyan },
  DW: { name: 'DRONE WILD', color: C.orange },
  SC: { name: 'ZERO KEY', color: 0x7fe8ff },
  EC: { name: 'ENERGY CORE', color: C.magenta },
  MC: { name: 'MULTIPLIER CORE', color: C.violet },
  CR: { name: 'MYSTERY CRATE', color: 0x9fb4d0 },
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

/** Simplified silhouettes of the brief's objects (placeholders until the final art). */
function drawLow(g: Graphics, sym: string, color: number) {
  const c = S / 2;
  const line = { width: 6, color };
  switch (sym) {
    case 'L1': // data chip: square package, pins, glowing die
      for (const i of [-1, 0, 1]) {
        g.rect(c + i * 16 - 4, c - 42, 8, 12).fill({ color });
        g.rect(c + i * 16 - 4, c + 30, 8, 12).fill({ color });
        g.rect(c - 42, c + i * 16 - 4, 12, 8).fill({ color });
        g.rect(c + 30, c + i * 16 - 4, 12, 8).fill({ color });
      }
      g.rect(c - 30, c - 30, 60, 60).fill({ color, alpha: 0.2 }).stroke(line);
      g.rect(c - 12, c - 12, 24, 24).fill({ color });
      break;
    case 'L2': // energy cell: upright battery with three charge bars
      g.rect(c - 9, c - 46, 18, 9).fill({ color });
      g.roundRect(c - 22, c - 38, 44, 80, 8).fill({ color, alpha: 0.2 }).stroke(line);
      for (let i = 0; i < 3; i++) g.rect(c - 12, c - 26 + i * 20, 24, 12).fill({ color });
      break;
    case 'L3': // neon circuit: octagonal board, traces to a central node
      poly(g, 8, 44, Math.PI / 8).fill({ color, alpha: 0.18 }).stroke(line);
      g.moveTo(c - 36, c - 14).lineTo(c - 14, c - 14).lineTo(c, c)
        .moveTo(c + 36, c - 14).lineTo(c + 14, c - 14).lineTo(c, c)
        .moveTo(c, c + 38).lineTo(c, c)
        .stroke({ color, width: 5 });
      g.circle(c, c, 11).fill({ color });
      break;
    case 'L4': // access key: rectangular card with a key bit and a ring hole
      g.roundRect(c - 40, c - 26, 80, 52, 8).fill({ color, alpha: 0.2 }).stroke(line);
      g.circle(c - 26, c - 12, 6).stroke({ color, width: 4 });
      g.rect(c + 38, c - 14, 8, 8).fill({ color });
      g.rect(c + 38, c - 2, 12, 8).fill({ color });
      g.rect(c + 38, c + 10, 8, 8).fill({ color });
      break;
    case 'L5': // signal module: box with an antenna and a speaker grille
      g.moveTo(c + 18, c - 12).lineTo(c + 18, c - 44).stroke({ color, width: 5 });
      g.circle(c + 18, c - 46, 6).fill({ color });
      g.roundRect(c - 36, c - 12, 72, 48, 6).fill({ color, alpha: 0.2 }).stroke(line);
      for (const [dx, dy] of [[-18, 4], [-8, 4], [-18, 16], [-8, 16]]) g.circle(c + dx, c + dy, 3).fill({ color });
      g.rect(c + 4, c + 2, 22, 4).fill({ color });
      g.rect(c + 4, c + 14, 22, 4).fill({ color });
      break;
  }
}

function drawHigh(g: Graphics, sym: string, color: number) {
  g.roundRect(10, 10, S - 20, S - 20, 22).fill({ color: 0x0b1222 }).stroke({ color, width: 5 });
  const c = S / 2;
  switch (sym) {
    case 'H1': // cyber drone: body, four rotors, one sensor eye
      for (const [dx, dy] of [[-32, -18], [32, -18], [-32, 22], [32, 22]]) {
        g.moveTo(c, c + 2).lineTo(c + dx, c + dy).stroke({ color, width: 4 });
        g.circle(c + dx, c + dy, 11).fill({ color: 0x0b1222 }).stroke({ color, width: 4 });
      }
      g.ellipse(c, c + 2, 24, 14).fill({ color, alpha: 0.45 }).stroke({ color, width: 4 });
      g.circle(c, c + 2, 6).fill({ color: C.white });
      break;
    case 'H2': // quantum core: sphere inside gyroscope rings
      g.ellipse(c, c, 42, 14).stroke({ color, width: 4 });
      g.ellipse(c, c, 14, 42).stroke({ color, width: 4 });
      g.circle(c, c, 18).fill({ color }).stroke({ color: C.white, width: 3 });
      g.circle(c, c, 7).fill({ color: C.white });
      break;
    case 'H3': // cyber mask: symmetrical face plate, eye slits, vents
      g.poly([c - 30, c - 38, c + 30, c - 38, c + 38, c - 6, c + 20, c + 38, c - 20, c + 38, c - 38, c - 6])
        .fill({ color, alpha: 0.35 })
        .stroke({ color, width: 4 });
      g.poly([c - 28, c - 12, c - 6, c - 6, c - 8, c - 1, c - 28, c - 6]).fill({ color: C.white });
      g.poly([c + 28, c - 12, c + 6, c - 6, c + 8, c - 1, c + 28, c - 6]).fill({ color: C.white });
      for (let i = 0; i < 3; i++) g.rect(c - 12, c + 14 + i * 7, 24, 3).fill({ color });
      break;
    case 'H4': // nexus crystal: tall hexagonal bipyramid with a collar
      g.poly([c, c - 48, c + 20, c - 16, c + 20, c + 16, c, c + 48, c - 20, c + 16, c - 20, c - 16])
        .fill({ color, alpha: 0.4 })
        .stroke({ color, width: 4 });
      g.moveTo(c, c - 48).lineTo(c, c + 48).stroke({ color: C.white, width: 2, alpha: 0.6 });
      g.rect(c - 25, c - 4, 50, 8).fill({ color: 0x7d8ba6 });
      break;
    case 'H5': { // AI overlord: shield face, visor, halo of light blades
      const blades = [C.cyan, C.violet, C.magenta, C.white, C.magenta, C.violet, C.cyan];
      blades.forEach((b, i) => {
        const a = Math.PI + (Math.PI * (i + 1)) / (blades.length + 1);
        g.moveTo(c + 30 * Math.cos(a), c + 4 + 30 * Math.sin(a))
          .lineTo(c + 50 * Math.cos(a), c + 4 + 50 * Math.sin(a))
          .stroke({ color: b, width: 4 });
      });
      g.poly([c - 26, c - 22, c + 26, c - 22, c + 26, c + 8, c, c + 40, c - 26, c + 8])
        .fill({ color: 0x0d1018 })
        .stroke({ color, width: 4 });
      g.rect(c - 20, c - 6, 40, 6).fill({ color: C.white });
      break;
    }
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
      root.addChild(label(`×${value}`, 34, C.white, c + 16));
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
    case 'SC': // zero key: triangular holographic access key (the only triangle of the game)
      poly(g, 3, 52).fill({ color: C.night }).stroke({ color: col, width: 6 });
      poly(g, 3, 36).stroke({ color: C.white, width: 2, alpha: 0.6 });
      poly(g, 3, 14, Math.PI / 2).fill({ color: C.violet });
      for (const dx of [-16, 0, 16]) g.rect(c + dx - 4, c + 28, 8, 9).fill({ color: col });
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

const WILDS = new Set(['W', 'MW', 'EW', 'SW', 'DW']);
const A = ATLAS_CELL; // illustrated texture size (px)

/** Text drawn by the game over the illustrated art (the images carry no text). */
function artLabel(text: string, size: number, color: number, y: number) {
  const t = new Text({
    text,
    style: {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: size,
      fontWeight: '900',
      fill: color,
      stroke: { color: 0x05070d, width: Math.max(4, size / 4.5), join: 'round' },
      align: 'center',
    },
  });
  t.anchor.set(0.5);
  t.position.set(A / 2, y);
  return t;
}

export type SymbolVariant = 'base' | 'pz';

export class SymbolTextures {
  private cache = new Map<string, Texture>();
  private owned = new Set<Texture>();
  /** Illustrated art (null: procedural drawings). */
  art: SymbolArt | null = null;
  variant: SymbolVariant = 'base';
  constructor(private renderer: Renderer) {}

  /** Size in pixels of the textures returned by get(). */
  get size() {
    return this.art ? A : S;
  }

  /** Win glow mask of a token's symbol (additive), or null. */
  emissive(tok: string): Texture | null {
    return this.art?.emissive?.get(parseToken(tok).s) ?? null;
  }

  get(tok: string): Texture {
    const pz = this.variant === 'pz' && !!this.art?.pz;
    const key = `${pz ? 'pz' : this.art ? 'art' : 'vec'}|${tok}`;
    let t = this.cache.get(key);
    if (t) return t;
    const { s, v } = parseToken(tok);
    const frame = (pz ? this.art?.pz : this.art?.base)?.get(s);
    if (frame) {
      if (!WILDS.has(s) && s !== 'MC') {
        this.cache.set(key, frame); // plain symbol: the atlas frame itself
        return frame;
      }
      const root = new Container();
      const sp = new Sprite(frame);
      root.addChild(sp);
      if (s === 'MW') root.addChild(artLabel(`×${v}`, v >= 100 ? 54 : 66, C.white, A / 2));
      if (s === 'MC') {
        const face = new Graphics();
        const tone = pz ? C.scarlet : 0xcaa7ff;
        const center = A / 2;
        face.circle(center, center, 53).fill({ color: pz ? 0x09090c : 0x131023, alpha: .93 });
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI / 2 - Math.PI / 4;
          face.arc(center, center, 95, angle - .16, angle + .16).stroke({ color: tone, width: 7 });
        }
        root.addChild(face, artLabel(`×${v}`, v >= 100 ? 45 : 57, C.white, center));
      }
      if (s === 'SW') root.addChild(artLabel(`${v}`, 46, pz ? C.scarlet : C.cyan, A * 0.24));
      if (WILDS.has(s)) root.addChild(artLabel('WILD', 34, C.white, A - 30));
      t = this.renderer.generateTexture({ target: root, resolution: 1, frame: new Rectangle(0, 0, A, A) });
      root.destroy({ children: true });
    } else {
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
    }
    this.owned.add(t);
    this.cache.set(key, t);
    return t;
  }

  destroy() {
    for (const t of this.owned) t.destroy(true);
    this.owned.clear();
    this.cache.clear();
  }
}
