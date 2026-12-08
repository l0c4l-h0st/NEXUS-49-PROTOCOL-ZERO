/**
 * PixiJS board renderer. It only displays what the book says: every method
 * receives the board state computed by lib/game/board.ts from the events.
 *
 * The canvas is transparent: the illustrated level background is drawn by the
 * page behind it (App.svelte). Illustrated art (art.ts) is used once loaded;
 * until then, or if it fails, the procedural drawings are shown.
 */
import { Application, Container, Graphics, Sprite, Text, type Texture, type Ticker } from 'pixi.js';
import type { Board } from '../lib/game/board';
import { parseToken, token } from '../lib/game/board';
import type { ClusterWin, Pos } from '../lib/game/events';
import { C, THEMES, type LevelTheme } from './palette';
import { SYMBOL_INFO, SymbolTextures } from './symbols';
import { loadCoreArt, loadFxArt, loadPzSymbols, type ArtLevel, type BoardArt, type FxArt } from './art';

export interface Motion {
  /** 1 = normal, 2 = turbo, 4 = super turbo */
  speed: number;
  reducedMotion: boolean;
  reducedFlash: boolean;
  /** true while the player asked to skip the current animation (slam stop) */
  skipping: () => boolean;
}

/** Optional effect flavour for morph() and pulse(). */
export type Fx = 'drone' | 'lock' | 'shift' | 'rewrite' | 'surge' | 'sixth' | 'chain' | 'energy';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

// grid_frame_*.webp: the transparent opening spans 62..961 of 1024 px
const FRAME_IN = 62 / 1024;
const FRAME_OPEN = (961 - 62) / 1024;

export class GridRenderer {
  app = new Application();
  private textures!: SymbolTextures;
  private stage = new Container();
  private bg = new Graphics();
  private cellLayer = new Container();
  private frame = new Sprite();
  private gridLayer = new Container();
  /** Clips the symbols to the grid: new symbols drop in from behind the frame's top edge. */
  private gridMask = new Graphics();
  private fx = new Container();
  private textLayer = new Container();
  private sprites: Sprite[][] = [];
  private cellSprites: Sprite[] = [];
  private toks: string[][] = [];
  private cols = 7;
  private rows = 7;
  private cell = 64;
  private ox = 0;
  private oy = 0;
  private level = 'base';
  private theme: LevelTheme = THEMES.base;
  private boardArt: BoardArt | null = null;
  private fxArt: FxArt | null = null;
  private mipmaps = false;
  private pzLoading: Promise<void> | null = null;
  private host: HTMLElement | null = null;
  private resizeObs: ResizeObserver | null = null;
  ready = false;

  constructor(public motion: Motion) {}

  async init(host: HTMLElement) {
    this.host = host;
    await this.app.init({
      backgroundAlpha: 0,
      antialias: true,
      resizeTo: host,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl',
    });
    this.app.canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(this.app.canvas);
    this.textures = new SymbolTextures(this.app.renderer);
    // NPOT atlases can only be mipmapped on WebGL 2
    this.mipmaps = (this.app.renderer as unknown as { context?: { webGLVersion?: number } }).context?.webGLVersion === 2;
    const core = await loadCoreArt(this.mipmaps).catch(() => null);
    if (core) {
      this.textures.art = core.symbols;
      this.boardArt = core.board;
    }
    this.frame.visible = false;
    this.stage.addChild(this.bg, this.cellLayer, this.frame, this.gridLayer, this.gridMask, this.fx, this.textLayer);
    this.gridLayer.mask = this.gridMask;
    this.app.stage.addChild(this.stage);
    // Pixi's resizeTo only follows window resizes; the stage also changes size
    // when the surrounding layout changes (side panels, orientation, popout).
    this.resizeObs = new ResizeObserver(() => {
      this.app.resize();
      this.layout();
    });
    this.resizeObs.observe(host);
    this.ready = true;
    this.layout();
    // effects are not needed for the first board
    loadFxArt()
      .then((fx) => (this.fxArt = fx))
      .catch(() => {});
  }

  destroy() {
    this.resizeObs?.disconnect();
    this.textures?.destroy();
    this.app.destroy(true, { children: true });
  }

  // ------------------------------------------------------------------ timing
  private dur(ms: number) {
    if (this.motion.skipping()) return 0;
    const d = ms / Math.max(1, this.motion.speed);
    return this.motion.reducedMotion ? Math.min(d, 120) : d;
  }

  tween(ms: number, fn: (t: number) => void): Promise<void> {
    const d = this.dur(ms);
    if (d <= 0 || !this.ready) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let el = 0;
      const tick = (tk: Ticker) => {
        el += tk.deltaMS;
        const done = el >= d || this.motion.skipping();
        fn(done ? 1 : el / d);
        if (done) {
          this.app.ticker.remove(tick);
          resolve();
        }
      };
      this.app.ticker.add(tick);
    });
  }

  wait(ms: number) {
    return this.tween(ms, () => {});
  }

  // ------------------------------------------------------------------ layout
  private get framed() {
    return !!this.boardArt?.frames[this.level as ArtLevel];
  }

  private layout() {
    if (!this.ready || !this.host) return;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const pad = Math.max(8, Math.min(w, h) * 0.03);
    // the illustrated frame needs room around the grid
    const k = this.framed ? 1 / FRAME_OPEN : 1;
    this.cell = Math.floor(Math.min((w - 2 * pad) / (this.cols * k), (h - 2 * pad) / (this.rows * k)));
    this.ox = Math.round((w - this.cell * this.cols) / 2);
    this.oy = Math.round((h - this.cell * this.rows) / 2);
    this.drawBackground();
    for (let c = 0; c < this.sprites.length; c++)
      for (let r = 0; r < this.sprites[c].length; r++) this.place(this.sprites[c][r], c, r);
  }

  private drawBackground() {
    const g = this.bg;
    const t = this.theme;
    g.clear();
    const x0 = this.ox, y0 = this.oy, s = this.cell;
    const gw = s * this.cols, gh = s * this.rows;
    const art = this.boardArt;
    const frameTex = art?.frames[this.level as ArtLevel];
    // dark backing so the symbols read on any background
    g.roundRect(x0 - 6, y0 - 6, gw + 12, gh + 12, 10).fill({ color: t.bg, alpha: art ? 0.72 : 1 });
    if (!art) {
      g.rect(0, 0, this.app.screen.width, this.app.screen.height).fill({ color: t.bg });
      g.roundRect(x0 - 6, y0 - 6, gw + 12, gh + 12, 10)
        .fill({ color: 0x000000, alpha: 0.35 })
        .stroke({ color: t.accent, width: 2, alpha: 0.8 });
    }
    // cells
    const n = this.cols * this.rows;
    if (art?.cell) {
      while (this.cellSprites.length < n) {
        const sp = new Sprite(art.cell);
        sp.anchor.set(0.5);
        this.cellLayer.addChild(sp);
        this.cellSprites.push(sp);
      }
      this.cellSprites.forEach((sp, i) => {
        sp.visible = i < n;
        if (i >= n) return;
        const c = Math.floor(i / this.rows), r = i % this.rows;
        sp.position.set(x0 + (c + 0.5) * s, y0 + (r + 0.5) * s);
        sp.width = sp.height = s - 2;
        sp.alpha = 0.85;
      });
    } else {
      for (let c = 0; c <= this.cols; c++) g.moveTo(x0 + c * s, y0).lineTo(x0 + c * s, y0 + gh);
      for (let r = 0; r <= this.rows; r++) g.moveTo(x0, y0 + r * s).lineTo(x0 + gw, y0 + r * s);
      g.stroke({ color: t.grid, width: 1, alpha: 0.9 });
    }
    // frame
    if (frameTex) {
      this.frame.texture = frameTex;
      this.frame.visible = true;
      this.frame.width = gw / FRAME_OPEN;
      this.frame.height = gh / FRAME_OPEN;
      this.frame.position.set(x0 - this.frame.width * FRAME_IN, y0 - this.frame.height * FRAME_IN);
    } else {
      this.frame.visible = false;
    }
    // a little margin so the win pop of an edge symbol is not cut
    const m = Math.max(2, Math.round(s * 0.06));
    this.gridMask.clear().rect(x0 - m, y0 - m, gw + 2 * m, gh + 2 * m).fill({ color: 0xffffff });
  }

  private center(c: number, r: number) {
    return { x: this.ox + (c + 0.5) * this.cell, y: this.oy + (r + 0.5) * this.cell };
  }

  private symScale() {
    return (this.cell * 0.9) / this.textures.size;
  }

  private place(sp: Sprite, c: number, r: number) {
    const p = this.center(c, r);
    sp.position.set(p.x, p.y);
    sp.scale.set(this.symScale());
  }

  setTheme(level: string) {
    const changed = level !== this.level;
    this.level = level;
    this.theme = THEMES[level] ?? THEMES.base;
    const variant = level === 'protocol' ? 'pz' : 'base';
    if (this.textures && variant !== this.textures.variant) {
      this.textures.variant = variant;
      if (variant === 'pz' && this.textures.art && !this.textures.art.pz) this.loadPz();
      this.retexture();
    }
    if (changed) this.layout();
    else this.drawBackground();
  }

  private loadPz() {
    this.pzLoading ??= loadPzSymbols(this.mipmaps)
      .then((pz) => {
        if (pz && this.textures.art) {
          this.textures.art.pz = pz;
          this.retexture();
        }
      })
      .catch(() => {});
  }

  /** Re-apply the textures of the board shown (variant change). */
  private retexture() {
    this.forEachSprite((sp, c, r) => {
      const tok = this.toks[c]?.[r];
      if (tok) sp.texture = this.textures.get(tok);
    });
  }

  private setCell(c: number, r: number, tok: string) {
    this.toks[c][r] = tok;
    this.sprites[c][r].texture = this.textures.get(tok);
  }

  private ensureSize(cols: number, rows: number) {
    if (cols === this.cols && rows === this.rows && this.sprites.length === cols) return;
    for (const col of this.sprites) for (const sp of col) sp.destroy();
    this.cols = cols;
    this.rows = rows;
    this.toks = Array.from({ length: cols }, () => Array.from({ length: rows }, () => ''));
    this.sprites = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => {
        const sp = new Sprite();
        sp.anchor.set(0.5);
        this.gridLayer.addChild(sp);
        return sp;
      }),
    );
    this.layout();
  }

  /** Show a board instantly. */
  setBoard(board: Board) {
    if (!this.ready) return;
    this.ensureSize(board.cols, board.rows);
    this.clearFx();
    for (let c = 0; c < board.cols; c++)
      for (let r = 0; r < board.rows; r++) {
        const sp = this.sprites[c][r];
        this.setCell(c, r, token(board.cells[c][r]));
        sp.alpha = 1;
        sp.tint = 0xffffff;
        this.place(sp, c, r);
      }
  }

  /** New board falls in column by column. */
  async reveal(board: Board) {
    if (!this.ready) return;
    this.setBoard(board);
    if (this.motion.reducedMotion) {
      await this.tween(150, (t) => this.forEachSprite((sp) => (sp.alpha = t)));
      return;
    }
    const drop = this.cell * board.rows;
    const targets = this.sprites.map((col, c) => col.map((_sp, r) => this.center(c, r).y));
    await this.tween(420 + board.cols * 40, (t) => {
      for (let c = 0; c < board.cols; c++) {
        const local = Math.min(1, Math.max(0, (t * (1 + board.cols * 0.12) - c * 0.12)));
        for (let r = 0; r < board.rows; r++) {
          const sp = this.sprites[c][r];
          sp.y = targets[c][r] - drop * (1 - ease(local));
          sp.alpha = local > 0 ? 1 : 0;
        }
      }
    });
  }

  private forEachSprite(fn: (sp: Sprite, c: number, r: number) => void) {
    this.sprites.forEach((col, c) => col.forEach((sp, r) => fn(sp, c, r)));
  }

  clearFx() {
    for (const ch of this.fx.removeChildren()) ch.destroy({ children: true });
    for (const ch of this.textLayer.removeChildren()) ch.destroy({ children: true });
    this.forEachSprite((sp) => {
      sp.alpha = 1;
      sp.tint = 0xffffff;
    });
  }

  // ------------------------------------------------------------------ effect helpers
  private addSprite(tex: Texture, x: number, y: number, size: number, color?: number, add = true) {
    const sp = new Sprite(tex);
    sp.anchor.set(0.5);
    sp.position.set(x, y);
    sp.scale.set(size / Math.max(tex.width, tex.height));
    if (color !== undefined) sp.tint = color;
    if (add) sp.blendMode = 'add';
    this.fx.addChild(sp);
    return sp;
  }

  /** A lightning bolt from a to b (additive, tinted). */
  private bolt(a: { x: number; y: number }, b: { x: number; y: number }, color: number) {
    const set = this.fxArt?.lightning;
    if (!set?.length) return null;
    const tex = set[Math.floor(Math.random() * set.length)];
    const sp = new Sprite(tex);
    sp.anchor.set(0.03, 0.5); // the bolt starts ~3 % inside the image
    sp.position.set(a.x, a.y);
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    sp.width = d / 0.94;
    sp.height = Math.max(this.cell * 0.45, sp.width * 0.12);
    sp.rotation = Math.atan2(b.y - a.y, b.x - a.x);
    sp.tint = color;
    sp.blendMode = 'add';
    this.fx.addChild(sp);
    return sp;
  }

  /** Highlight winning clusters and show the amount of each one. */
  async showWins(wins: ClusterWin[], fmt: (amount: number) => string) {
    if (!this.ready) return;
    const lit = new Set<string>();
    const g = new Graphics();
    const glow = new Container();
    this.fx.addChild(glow, g);
    for (const w of wins) for (const [c, r] of w.positions) lit.add(`${c},${r}`);
    this.forEachSprite((sp, c, r) => {
      if (!lit.has(`${c},${r}`)) sp.alpha = 0.32;
    });
    // illustrated glow: the symbol's emissive mask, additive, in the symbol's colour
    for (const key of lit) {
      const [c, r] = key.split(',').map(Number);
      const tok = this.toks[c]?.[r];
      const mask = tok ? this.textures.emissive(tok) : null;
      if (!mask) continue;
      const p = this.center(c, r);
      const sp = new Sprite(mask);
      sp.anchor.set(0.5);
      sp.position.set(p.x, p.y);
      sp.scale.set(this.symScale());
      sp.blendMode = 'add';
      sp.tint = SYMBOL_INFO[parseToken(tok!).s]?.color ?? this.theme.accent;
      glow.addChild(sp);
    }
    for (const w of wins) {
      for (const [c, r] of w.positions) {
        const p = this.center(c, r);
        g.roundRect(p.x - this.cell / 2 + 3, p.y - this.cell / 2 + 3, this.cell - 6, this.cell - 6, 8).stroke({
          color: this.theme.accent,
          width: glow.children.length ? 2 : 3,
        });
      }
      const cx = w.positions.reduce((a, [c]) => a + c, 0) / w.positions.length;
      const cy = w.positions.reduce((a, [, r]) => a + r, 0) / w.positions.length;
      const p = { x: this.ox + (cx + 0.5) * this.cell, y: this.oy + (cy + 0.5) * this.cell };
      const mult = w.clusterMult * w.cascadeMult > 1 ? `  ×${w.clusterMult * w.cascadeMult}` : '';
      this.floatText(`${fmt(w.win)}${mult}`, p.x, p.y, C.white, Math.max(14, this.cell * 0.32));
    }
    await this.tween(650, (t) => {
      // one smooth rise and fall per highlight, whatever the speed: no strobing in turbo
      const a = this.motion.reducedFlash ? 1 : 0.55 + 0.45 * Math.sin(t * Math.PI);
      g.alpha = a;
      glow.alpha = this.motion.reducedFlash ? 0.6 : 0.35 + 0.65 * Math.sin(t * Math.PI);
    });
  }

  floatText(text: string, x: number, y: number, color: number, size: number) {
    const t = new Text({
      text,
      style: {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: size,
        fontWeight: '900',
        fill: color,
        stroke: { color: 0x000000, width: Math.max(3, size / 5) },
      },
    });
    t.anchor.set(0.5);
    t.position.set(x, y);
    this.textLayer.addChild(t);
    return t;
  }

  /** Winning cells vanish, survivors fall, new cells drop from the top. */
  async tumble(removed: Pos[], after: Board, origin: number[][]) {
    if (!this.ready) return;
    const gone = new Set(removed.map(([c, r]) => `${c},${r}`));
    // shards burst out of the removed cells
    const shards: { sp: Sprite; x: number; y: number; dx: number; dy: number; spin: number }[] = [];
    const parts = this.fxArt?.particles;
    if (parts?.length && !this.motion.reducedMotion) {
      for (const [c, r] of removed) {
        const p = this.center(c, r);
        const color = SYMBOL_INFO[parseToken(this.toks[c]?.[r] ?? '').s]?.color ?? this.theme.accent;
        for (let i = 0; i < 3; i++) {
          const sp = this.addSprite(parts[Math.floor(Math.random() * parts.length)], p.x, p.y, this.cell * 0.5, color);
          const a = Math.random() * Math.PI * 2;
          const d = this.cell * (0.5 + Math.random() * 0.5);
          shards.push({ sp, x: p.x, y: p.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d, spin: (Math.random() - 0.5) * 4 });
        }
      }
    }
    await this.tween(260, (t) => {
      this.forEachSprite((sp, c, r) => {
        if (gone.has(`${c},${r}`)) {
          sp.alpha = 1 - t;
          sp.scale.set(this.symScale() * (1 + 0.3 * t));
        }
      });
      const e = ease(t);
      for (const s of shards) {
        s.sp.position.set(s.x + s.dx * e, s.y + s.dy * e);
        s.sp.rotation = s.spin * t;
        s.sp.alpha = 1 - t;
      }
    });
    for (const ch of this.textLayer.removeChildren()) ch.destroy({ children: true });
    for (const ch of this.fx.removeChildren()) ch.destroy({ children: true });
    // New layout: sprite (c, r) shows after.cells[c][r], starting from its origin row.
    const startY: number[][] = [];
    for (let c = 0; c < after.cols; c++) {
      let fresh = 0;
      const newCount = origin[c].filter((o) => o < 0).length;
      startY.push([]);
      for (let r = 0; r < after.rows; r++) {
        const sp = this.sprites[c][r];
        this.setCell(c, r, token(after.cells[c][r]));
        sp.alpha = 1;
        sp.tint = 0xffffff;
        this.place(sp, c, r);
        const o = origin[c][r];
        const from = o >= 0 ? o : -(newCount - fresh++);
        startY[c].push(this.center(c, from).y);
      }
    }
    if (this.motion.reducedMotion) return;
    await this.tween(380, (t) =>
      this.forEachSprite((sp, c, r) => {
        const target = this.center(c, r).y;
        sp.y = startY[c][r] + (target - startY[c][r]) * ease(t);
      }),
    );
  }

  /** Cells change symbol (wild placement, transformation, crate reveal...). */
  async morph(cells: Pos[], after: Board, color: number = C.white, fx?: Fx) {
    if (!this.ready || !cells.length) return;
    const g = new Graphics();
    this.fx.addChild(g);
    for (const [c, r] of cells) {
      const p = this.center(c, r);
      g.roundRect(p.x - this.cell / 2 + 2, p.y - this.cell / 2 + 2, this.cell - 4, this.cell - 4, 8).fill({
        color,
        alpha: this.motion.reducedFlash ? 0.25 : 0.6,
      });
    }
    // illustrated accents
    const extra: Sprite[] = [];
    const overlay = fx === 'lock' || fx === 'shift' || fx === 'rewrite' ? this.fxArt?.pzOverlay[fx] : null;
    for (const [c, r] of cells) {
      const p = this.center(c, r);
      if (overlay) extra.push(this.addSprite(overlay, p.x, p.y, this.cell * 0.96, undefined, false));
      else if (!this.motion.reducedFlash && this.fxArt?.lightning.length) {
        const a = Math.random() * Math.PI;
        const d = this.cell * 0.55;
        const b = this.bolt({ x: p.x - Math.cos(a) * d, y: p.y - Math.sin(a) * d }, { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }, color);
        if (b) extra.push(b);
      }
    }
    const flash = async () => {
      await this.tween(220, (t) => {
        g.alpha = t;
        for (const sp of extra) sp.alpha = t;
      });
      for (const [c, r] of cells) this.setCell(c, r, token(after.cells[c][r]));
      await this.tween(260, (t) => {
        g.alpha = 1 - t;
        for (const sp of extra) sp.alpha = 1 - t;
      });
    };
    await Promise.all([flash(), fx === 'drone' ? this.flyDrone() : Promise.resolve()]);
    g.destroy();
    for (const sp of extra) sp.destroy();
  }

  /** The intervention drone crosses the grid (DRONE INTERVENTION). */
  private async flyDrone() {
    const tex = this.fxArt?.drone;
    if (!tex || this.motion.reducedMotion) return;
    const gw = this.cell * this.cols;
    const sp = this.addSprite(tex, this.ox - gw * 0.3, this.oy + this.cell * 0.8, gw * 0.42, undefined, false);
    await this.tween(700, (t) => {
      sp.x = this.ox - gw * 0.3 + gw * 1.6 * t;
      sp.y = this.oy + this.cell * (0.8 + 0.3 * Math.sin(t * Math.PI));
      sp.alpha = Math.min(1, Math.sin(t * Math.PI) * 2);
    });
    sp.destroy();
  }

  /** Short emphasis on some cells (scatters, cores...). */
  async pulse(cells: Pos[], color: number, fx?: Fx) {
    if (!this.ready || !cells.length) return;
    const g = new Graphics();
    this.fx.addChild(g);
    const art: Sprite[] = [];
    const pts = cells.map(([c, r]) => this.center(c, r));
    for (const p of pts) {
      g.circle(p.x, p.y, this.cell * 0.48).stroke({ color, width: 4 });
      if (this.fxArt?.halo) art.push(this.addSprite(this.fxArt.halo, p.x, p.y, this.cell * 1.3, color));
      if (fx === 'energy' && this.fxArt?.trail) {
        const tr = this.addSprite(this.fxArt.trail, p.x, p.y, this.cell * 1.2, undefined, true);
        art.push(tr);
      }
    }
    // scatters are linked by lightning when they trigger a bonus
    if ((fx === 'chain' || fx === 'sixth') && !this.motion.reducedFlash) {
      for (let i = 1; i < pts.length; i++) {
        const b = this.bolt(pts[i - 1], pts[i], color);
        if (b) art.push(b);
      }
    }
    // the sixth scatter (PROTOCOL ZERO) cracks open
    let sixth: Sprite | null = null;
    if (fx === 'sixth' && this.fxArt?.sixth) {
      const p = pts[pts.length - 1];
      sixth = this.addSprite(this.fxArt.sixth, p.x, p.y, this.cell * 0.95, undefined, false);
    }
    await this.tween(fx === 'sixth' ? 1100 : 600, (t) => {
      const a = this.motion.reducedFlash ? 1 - t * 0.5 : Math.sin(t * Math.PI);
      g.alpha = a;
      for (const sp of art) sp.alpha = a * 0.8;
      if (sixth) sixth.alpha = Math.min(1, t * 3);
    });
    g.destroy();
    for (const sp of art) sp.destroy();
    sixth?.destroy();
  }

  async shake(strength = 6) {
    if (!this.ready || this.motion.reducedMotion) return;
    await this.tween(300, (t) => {
      const a = strength * (1 - t);
      this.stage.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    });
    this.stage.position.set(0, 0);
  }

  /** Full-screen colour wash for level transitions (replaced by a fade when flashes are reduced). */
  /** The board's outer bounds: the illustrated frame when shown, else the grid. */
  private boardBounds() {
    if (this.frame.visible) {
      const f = this.frame;
      return { x: f.x, y: f.y, w: f.width, h: f.height, r: f.width * 0.06 };
    }
    return { x: this.ox - 6, y: this.oy - 6, w: this.cell * this.cols + 12, h: this.cell * this.rows + 12, r: 10 };
  }

  /** A flash of the level's colour over the board (the canvas is transparent around it). */
  async wash(color: number) {
    if (!this.ready) return;
    const b = this.boardBounds();
    const g = new Graphics();
    g.roundRect(b.x, b.y, b.w, b.h, b.r).fill({ color });
    this.textLayer.addChild(g);
    const peak = this.motion.reducedFlash ? 0.35 : this.fxArt ? 0.55 : 0.85;
    await this.tween(260, (t) => (g.alpha = peak * t));
    await this.tween(420, (t) => (g.alpha = peak * (1 - t)));
    g.destroy();
  }

  /** The level's portal opens over the grid (bonus entry and level up). */
  async portal(level: string) {
    const tex = this.fxArt?.portal[level as ArtLevel];
    if (!this.ready || !tex) return;
    const size = Math.min(this.app.screen.width, this.app.screen.height) * 0.95;
    const sp = new Sprite(tex);
    sp.anchor.set(0.5);
    sp.position.set(this.app.screen.width / 2, this.app.screen.height / 2);
    sp.blendMode = 'add';
    this.textLayer.addChild(sp);
    const base = size / tex.width;
    const still = this.motion.reducedMotion;
    const peak = this.motion.reducedFlash ? 0.5 : 1;
    await this.tween(680, (t) => {
      sp.scale.set(base * (still ? 1 : 0.3 + 0.9 * ease(t)));
      sp.rotation = still ? 0 : t * 1.4;
      sp.alpha = peak * Math.sin(t * Math.PI);
    });
    sp.destroy();
  }
}
