/**
 * PixiJS board renderer. It only displays what the book says: every method
 * receives the board state computed by lib/game/board.ts from the events.
 *
 * The canvas is transparent: the illustrated level background is drawn by the
 * page behind it (App.svelte). Illustrated art (art.ts) is used once loaded;
 * until then, or if it fails, the procedural drawings are shown.
 */
import { Application, Container, Graphics, Rectangle, Sprite, Texture, type Ticker } from 'pixi.js';
import type { Board } from '../lib/game/board';
import { parseToken, token } from '../lib/game/board';
import type { ClusterWin, Pos } from '../lib/game/events';
import { C, THEMES, type LevelTheme } from './palette';
import { symbolLight, SymbolTextures } from './symbols';
import { loadCoreArt, loadFxArt, loadPzSymbols, type ArtLevel, type FxArt } from './art';
import { loopLength, outlineLoops, partialLoop, roundedLoop, type Pt } from './outline';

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
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Blend two 0xRRGGBB colours. */
const mix = (a: number, b: number, k: number) => {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k) << sh;
  return ch(16) | ch(8) | ch(0);
};

/** Sounds and other side effects the board asks for while it animates. */
export interface BoardHooks {
  /** a column of the new board has landed (scatter: it holds a ZERO KEY) */
  land?: (col: number, scatter: boolean) => void;
  /** the remaining columns slow down: one scatter short of a bonus */
  tension?: () => void;
}

/** Drop timings (ms, before the speed setting). */
const DROP = { stagger: 70, fall: 360, bounce: 150, tenseGap: 300, tenseFall: 640 };

const chamfer = (x: number, y: number, w: number, h: number, d: number) => [
  x + d, y, x + w - d, y, x + w, y + d, x + w, y + h - d,
  x + w - d, y + h, x + d, y + h, x, y + h - d, x, y + d,
];

export class GridRenderer {
  app = new Application();
  private textures!: SymbolTextures;
  private stage = new Container();
  private bg = new Graphics();
  private gridLayer = new Container();
  /** Clips the symbols to the grid: new symbols drop in from behind the frame's top edge. */
  private gridMask = new Graphics();
  private fx = new Container();
  /** effects drawn behind the symbols (glow of the keys during the tension) */
  private under = new Container();
  private textLayer = new Container();
  private sprites: Sprite[][] = [];
  private toks: string[][] = [];
  private cols = 7;
  private rows = 7;
  private cell = 64;
  private ox = 0;
  private oy = 0;
  private level = 'base';
  private theme: LevelTheme = THEMES.base;
  private fxArt: FxArt | null = null;
  private mipmaps = false;
  private pzLoading: Promise<void> | null = null;
  private host: HTMLElement | null = null;
  private resizeObs: ResizeObserver | null = null;
  ready = false;
  hooks: BoardHooks = {};
  /** sub-textures of each symbol texture, for the pixel dissolve */
  private pieces = new WeakMap<Texture, Texture[]>();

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
    if (core) this.textures.art = core;
    this.stage.addChild(this.bg, this.under, this.gridLayer, this.gridMask, this.fx, this.textLayer);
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
  /** Real duration of an animation of `ms` at the current speed (0 while skipping). */
  dur(ms: number) {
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
  private layout() {
    if (!this.ready || !this.host) return;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const pad = Math.max(10, Math.min(w, h) * .034);
    this.cell = Math.max(1, Math.floor(Math.min((w - 2 * pad) / this.cols, (h - 2 * pad) / this.rows)));
    this.ox = Math.round((w - this.cell * this.cols) / 2);
    this.oy = Math.round((h - this.cell * this.rows) / 2);
    this.drawBackground();
    for (let c = 0; c < this.sprites.length; c++)
      for (let r = 0; r < this.sprites[c].length; r++) this.place(this.sprites[c][r], c, r);
  }

  private drawBackground() {
    const g = this.bg;
    const t = this.theme;
    const x0 = this.ox, y0 = this.oy, s = this.cell;
    const gw = s * this.cols, gh = s * this.rows;
    const rim = Math.max(7, Math.min(17, s * .22));
    const mono = this.level === 'protocol';
    const casing = mono ? 0x171719 : 0x172236;
    const facet = mono ? 0x39393b : 0x334663;
    const outer = chamfer(x0 - rim, y0 - rim, gw + rim * 2, gh + rim * 2, rim);

    g.clear();
    g.poly(chamfer(x0 - rim - 3, y0 - rim + 3, gw + rim * 2 + 6, gh + rim * 2 + 4, rim + 3))
      .fill({ color: 0x000000, alpha: .8 });
    g.poly(outer).fill(casing).stroke({ color: facet, width: 1.5 });
    g.poly(chamfer(x0 - rim + 4, y0 - rim + 4, gw + rim * 2 - 8, gh + rim * 2 - 8, rim - 3))
      .fill({ color: t.bg }).stroke({ color: 0x000000, width: 2.5 });
    g.poly(chamfer(x0 - 3, y0 - 3, gw + 6, gh + 6, 5))
      .stroke({ color: t.accent, alpha: .56, width: 1 });
    const cap = s * .55;
    for (const [x, y, dx, dy] of [
      [x0, y0, 1, 1], [x0 + gw, y0, -1, 1], [x0 + gw, y0 + gh, -1, -1], [x0, y0 + gh, 1, -1],
    ]) {
      g.moveTo(x + cap * dx, y - 4 * dy).lineTo(x + dx * 2, y - 4 * dy)
        .lineTo(x - dx * 4, y + dy * 2).lineTo(x - dx * 4, y + cap * dy)
        .stroke({ color: dy > 0 ? t.accent : t.accent2, alpha: .85, width: 2.5 });
    }

    const gap = Math.min(2, s * .055);
    for (let c = 0; c < this.cols; c++) {
      for (let r = 0; r < this.rows; r++) {
        const x = x0 + c * s + gap, y = y0 + r * s + gap;
        const size = Math.max(1, s - 2 * gap);
        g.roundRect(x, y, size, size, Math.min(6, s * .10))
          .fill({ color: mono ? 0x101012 : c % 2 ? 0x131d30 : 0x161f33, alpha: .83 })
          .stroke({ color: mono ? 0x555557 : 0x607a9c, alpha: .21, width: .75 });
      }
    }
    // a little margin so the win pop of an edge symbol is not cut
    const m = Math.max(2, Math.round(s * 0.06));
    this.gridMask.clear().rect(x0 - m, y0 - m, gw + 2 * m, gh + 2 * m).fill({ color: 0xffffff });
  }

  private center(c: number, r: number) {
    return { x: this.ox + (c + 0.5) * this.cell, y: this.oy + (r + 0.5) * this.cell };
  }

  /** Page coordinates (CSS px) of a cell's centre, for the overlays drawn by the page. */
  pagePoint(c: number, r: number) {
    const rect = this.app.canvas.getBoundingClientRect();
    const p = this.center(c, r);
    return { x: rect.left + p.x, y: rect.top + p.y };
  }

  /** Size of a cell in CSS px. */
  get cellSize() {
    return this.cell;
  }

  private symScale() {
    return this.cell / this.textures.size;
  }

  private place(sp: Sprite, c: number, r: number) {
    const p = this.center(c, r);
    sp.position.set(p.x, p.y);
    sp.scale.set(this.symScale());
  }

  async prepareLevel(level: string) {
    if (level === 'protocol' && this.textures?.art && !this.textures.art.pz) await this.loadPz();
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
    return this.pzLoading;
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

  /**
   * The board on screen falls out of the grid, then the new board drops in
   * column by column and each column lands with a small bounce. With
   * `anticipate` (first board of a base game spin), once two ZERO KEYS have
   * landed the remaining columns slow down and the keys glow: one more starts a bonus.
   */
  async reveal(board: Board, anticipate = false) {
    if (!this.ready) return;
    this.clearFx();
    await this.dropOut();
    this.setBoard(board);
    const cols = board.cols;
    const rows = board.rows;
    const scatterCols = board.cells.map((col) => col.filter((cell) => cell.s === 'SC').length);
    if (this.motion.reducedMotion || this.dur(DROP.fall) === 0) {
      scatterCols.forEach((n, c) => this.hooks.land?.(c, n > 0));
      await this.tween(150, (t) => this.forEachSprite((sp) => (sp.alpha = t)));
      return;
    }
    // timeline (ms at speed 1): start and fall time of every column
    let tenseFrom = cols;
    if (anticipate) {
      let n = 0;
      for (let c = 0; c < cols - 1; c++) {
        n += scatterCols[c];
        if (n >= 2) {
          tenseFrom = c + 1;
          break;
        }
      }
    }
    const start: number[] = [];
    const fall: number[] = [];
    for (let c = 0; c < cols; c++) {
      if (c < tenseFrom) {
        start.push(c * DROP.stagger);
        fall.push(DROP.fall);
      } else {
        start.push(start[c - 1] + fall[c - 1] + DROP.tenseGap);
        fall.push(DROP.tenseFall);
      }
    }
    const total = start[cols - 1] + fall[cols - 1] + DROP.bounce;
    const drop = this.cell * (rows + 0.5);
    const targets = this.sprites.map((col, c) => col.map((_sp, r) => this.center(c, r).y));
    const s = this.symScale();
    // tension: a light beam on every column still to come, the landed keys glow
    const beams: Graphics[] = [];
    const glows: { sp: Sprite; c: number }[] = [];
    if (tenseFrom < cols) {
      for (let c = tenseFrom; c < cols; c++) {
        // a beam brighter at the top, with bright edges
        const g = new Graphics();
        const x = this.ox + c * this.cell + 2;
        const w = this.cell - 4;
        const bands = 10;
        const bh = (this.cell * rows) / bands;
        for (let i = 0; i < bands; i++) g.rect(x, this.oy + i * bh, w, bh + 0.5).fill({ color: C.lime, alpha: 0.26 * (1 - i / bands) + 0.03 });
        g.rect(x, this.oy, 2, this.cell * rows).fill({ color: C.lime, alpha: 0.5 });
        g.rect(x + w - 2, this.oy, 2, this.cell * rows).fill({ color: C.lime, alpha: 0.5 });
        g.alpha = 0;
        g.blendMode = 'add';
        this.fx.addChild(g);
        beams.push(g);
      }
      board.cells.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (cell.s !== 'SC') return;
          const p = this.center(c, r);
          const sp = this.fxArt?.halo
            ? this.addSprite(this.fxArt.halo, p.x, p.y, this.cell * 1.8, C.lime)
            : (() => {
                const g = new Sprite(Texture.WHITE);
                g.anchor.set(0.5);
                g.position.set(p.x, p.y);
                g.width = g.height = this.cell;
                g.tint = C.lime;
                g.blendMode = 'add';
                this.fx.addChild(g);
                return g;
              })();
          sp.alpha = 0;
          glows.push({ sp, c });
        }),
      );
      for (const gl of glows) this.under.addChild(gl.sp); // the glow sits behind the symbols
    }
    const landed = new Set<number>();
    let tense = false;
    await this.tween(total, (t) => {
      const now = t * total;
      for (let c = 0; c < cols; c++) {
        const u = clamp01((now - start[c]) / fall[c]);
        const v = clamp01((now - start[c] - fall[c]) / DROP.bounce);
        const hop = v > 0 && v < 1 ? this.cell * 0.09 * Math.sin(Math.PI * v) : 0;
        const squash = v > 0 ? Math.max(0, 1 - v / 0.35) : 0;
        for (let r = 0; r < rows; r++) {
          const sp = this.sprites[c][r];
          sp.y = targets[c][r] - drop * (1 - u * u) - hop;
          sp.scale.set(s * (1 + 0.06 * squash), s * (1 - 0.08 * squash));
        }
        if (u >= 1 && !landed.has(c)) {
          landed.add(c);
          this.hooks.land?.(c, scatterCols[c] > 0);
        }
      }
      if (tenseFrom < cols) {
        const on = now >= start[tenseFrom - 1] + fall[tenseFrom - 1];
        if (on && !tense) {
          tense = true;
          this.hooks.tension?.();
        }
        const breathe = 0.65 + 0.35 * Math.sin(now / 140);
        beams.forEach((g, i) => {
          const c = tenseFrom + i;
          g.alpha = on && !landed.has(c) ? breathe : Math.max(0, g.alpha - 0.08);
        });
        for (const gl of glows) gl.sp.alpha = on && landed.has(gl.c) ? 0.9 * breathe : 0;
      }
    });
    this.forEachSprite((sp, c, r) => this.place(sp, c, r));
    if (glows.length) {
      await this.tween(220, (t) => glows.forEach((gl) => (gl.sp.alpha *= 1 - t)));
    }
    for (const b of beams) b.destroy();
    for (const gl of glows) gl.sp.destroy();
  }

  /** The symbols on screen fall out through the bottom of the grid. */
  private async dropOut() {
    if (!this.sprites.length || this.motion.reducedMotion || this.dur(300) === 0) return;
    const cols = this.sprites.length;
    const total = 300 + cols * 25;
    const y0 = this.sprites.map((col) => col.map((sp) => sp.y));
    const d = this.cell * (this.rows + 1);
    await this.tween(total, (t) => {
      const now = t * total;
      this.forEachSprite((sp, c, r) => {
        const u = clamp01((now - c * 25) / 300);
        sp.y = y0[c][r] + d * u * u;
      });
    });
  }

  private forEachSprite(fn: (sp: Sprite, c: number, r: number) => void) {
    this.sprites.forEach((col, c) => col.forEach((sp, r) => fn(sp, c, r)));
  }

  clearFx() {
    for (const ch of this.fx.removeChildren()) ch.destroy({ children: true });
    for (const ch of this.under.removeChildren()) ch.destroy({ children: true });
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

  /**
   * Winning clusters: the rest of the board dims, the winners light up in
   * their colour and a contour traces itself around the shape of each
   * cluster. The amounts are shown by the page (presenter).
   */
  async showWins(wins: ClusterWin[]) {
    if (!this.ready || !wins.length) return;
    const lit = new Set<string>();
    for (const w of wins) for (const [c, r] of w.positions) lit.add(`${c},${r}`);
    const glow = new Container();
    const halo = new Graphics();
    const line = new Graphics();
    const head = new Graphics();
    halo.blendMode = 'add';
    head.blendMode = 'add';
    this.fx.addChild(glow, halo, line, head);
    // illustrated glow: the symbol's emissive mask, additive, in the symbol's colour
    const protocol = this.level === 'protocol';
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
      sp.tint = symbolLight(parseToken(tok!).s, this.theme.accent, protocol);
      glow.addChild(sp);
    }
    glow.alpha = 0;
    const s = this.cell;
    const shapes = wins.map((w) => {
      const color = symbolLight(w.symbol, this.theme.accent, protocol);
      const loops = outlineLoops(w.positions).map((loop) =>
        roundedLoop(
          loop.map((p) => ({ x: this.ox + p.x * s, y: this.oy + p.y * s })),
          s * 0.06,
          s * 0.24,
        ),
      );
      return { color, loops: loops.map((pts) => ({ pts, len: loopLength(pts) })) };
    });
    const width = Math.max(2, s * 0.05);
    const draw = (k: number) => {
      halo.clear();
      line.clear();
      head.clear();
      for (const sh of shapes)
        for (const lp of sh.loops) {
          const part = k >= 1 ? { pts: lp.pts, head: lp.pts[0] } : partialLoop(lp.pts, lp.len * k);
          const path = (g: Graphics) => {
            g.moveTo(part.pts[0].x, part.pts[0].y);
            for (let i = 1; i < part.pts.length; i++) g.lineTo(part.pts[i].x, part.pts[i].y);
            if (k >= 1) g.closePath();
          };
          path(halo);
          halo.stroke({ color: sh.color, width: width * 4, alpha: 0.28, join: 'round', cap: 'round' });
          path(line);
          line.stroke({ color: mix(sh.color, 0xffffff, 0.45), width, join: 'round', cap: 'round' });
          if (k < 1) head.circle(part.head.x, part.head.y, width * 2.2).fill({ color: 0xffffff, alpha: 0.9 });
        }
    };
    const dimTo = this.motion.reducedFlash ? 0.45 : 0.32;
    await this.tween(360, (t) => {
      const e = ease(t);
      this.forEachSprite((sp, c, r) => {
        if (!lit.has(`${c},${r}`)) sp.alpha = 1 - (1 - dimTo) * e;
      });
      glow.alpha = (this.motion.reducedFlash ? 0.5 : 0.85) * e;
      draw(this.motion.reducedMotion ? 1 : e);
    });
    draw(1);
  }

  /** The k x k pieces of a symbol texture (cached), for the pixel dissolve. */
  private piecesOf(tex: Texture, k: number): Texture[] {
    let arr = this.pieces.get(tex);
    if (arr) return arr;
    const f = tex.frame;
    const w = f.width / k;
    const h = f.height / k;
    arr = [];
    for (let j = 0; j < k; j++)
      for (let i = 0; i < k; i++) arr.push(new Texture({ source: tex.source, frame: new Rectangle(f.x + i * w, f.y + j * h, w, h) }));
    this.pieces.set(tex, arr);
    return arr;
  }

  /**
   * Winning symbols glitch and break up into pixels that drift away (digital
   * dissolve); then the survivors fall and new symbols drop in, each landing
   * with a small bounce.
   */
  async tumble(removed: Pos[], after: Board, origin: number[][]) {
    if (!this.ready) return;
    await this.dissolve(removed);
    for (const ch of this.textLayer.removeChildren()) ch.destroy({ children: true });
    for (const ch of this.fx.removeChildren()) ch.destroy({ children: true });
    // New layout: sprite (c, r) shows after.cells[c][r], starting from its origin row.
    const startY: number[][] = [];
    const dist: number[][] = [];
    for (let c = 0; c < after.cols; c++) {
      let fresh = 0;
      const newCount = origin[c].filter((o) => o < 0).length;
      startY.push([]);
      dist.push([]);
      for (let r = 0; r < after.rows; r++) {
        const sp = this.sprites[c][r];
        this.setCell(c, r, token(after.cells[c][r]));
        sp.alpha = 1;
        sp.tint = 0xffffff;
        this.place(sp, c, r);
        const o = origin[c][r];
        const from = o >= 0 ? o : -(newCount - fresh++);
        startY[c].push(this.center(c, from).y);
        dist[c].push(r - from);
      }
    }
    if (this.motion.reducedMotion) return;
    // fall time grows with the height, like a real fall
    const stagger = 35;
    const fallOf = (d: number) => 190 + 120 * Math.sqrt(d);
    const bounce = 140;
    let total = 0;
    for (let c = 0; c < after.cols; c++)
      for (let r = 0; r < after.rows; r++) if (dist[c][r] > 0) total = Math.max(total, c * stagger + fallOf(dist[c][r]) + bounce);
    if (total === 0) return;
    const s = this.symScale();
    await this.tween(total, (t) => {
      const now = t * total;
      this.forEachSprite((sp, c, r) => {
        const d = dist[c][r];
        if (d <= 0) return;
        const f = fallOf(d);
        const u = clamp01((now - c * stagger) / f);
        const v = clamp01((now - c * stagger - f) / bounce);
        const target = this.center(c, r).y;
        const hop = v > 0 && v < 1 ? this.cell * 0.07 * Math.min(1, d / 2) * Math.sin(Math.PI * v) : 0;
        const squash = v > 0 ? Math.max(0, 1 - v / 0.35) : 0;
        sp.y = startY[c][r] + (target - startY[c][r]) * u * u - hop;
        sp.scale.set(s * (1 + 0.05 * squash), s * (1 - 0.07 * squash));
      });
    });
    this.forEachSprite((sp, c, r) => this.place(sp, c, r));
  }

  /** Digital dissolve of the removed cells: a short glitch, then the symbol breaks into drifting pixels. */
  private async dissolve(removed: Pos[]) {
    const fading = [...this.fx.children, ...this.textLayer.children];
    const fadeFrom = fading.map((ch) => ch.alpha);
    if (this.motion.reducedMotion || this.dur(480) === 0) {
      await this.tween(120, (t) => {
        for (const [c, r] of removed) this.sprites[c][r].alpha = 1 - t;
        fading.forEach((ch, i) => (ch.alpha = fadeFrom[i] * (1 - t)));
      });
      return;
    }
    const k = 8;
    const s = this.symScale();
    const size = this.textures.size * s;
    const layer = new Container();
    const split = new Container();
    split.blendMode = 'add';
    this.fx.addChild(split, layer);
    const q = size / k / 2; // the pixels move on a coarse grid: a stepped, digital drift
    type Piece = { sp: Sprite; x: number; y: number; dx: number; dy: number; delay: number };
    const pieces: Piece[] = [];
    const ghosts: { sp: Sprite; x: number; y: number }[] = [];
    const protocol = this.level === 'protocol';
    const splitColors = protocol ? [C.scarlet, 0xffffff] : [0xff2a6d, 0x00e5ff];
    for (const [c, r] of removed) {
      const src = this.sprites[c][r];
      const tok = this.toks[c][r];
      const color = symbolLight(parseToken(tok).s, this.theme.accent, protocol);
      const p = this.center(c, r);
      for (const tint of splitColors) {
        const g = new Sprite(src.texture);
        g.anchor.set(0.5);
        g.position.set(p.x, p.y);
        g.scale.set(s);
        g.tint = tint;
        g.alpha = 0;
        split.addChild(g);
        ghosts.push({ sp: g, x: p.x, y: p.y });
      }
      const texs = this.piecesOf(src.texture, k);
      for (let j = 0; j < k; j++)
        for (let i = 0; i < k; i++) {
          const sp = new Sprite(texs[j * k + i]);
          sp.anchor.set(0.5);
          const x = p.x + ((i + 0.5) / k - 0.5) * size;
          const y = p.y + ((j + 0.5) / k - 0.5) * size;
          sp.position.set(x, y);
          sp.scale.set(s);
          sp.visible = false;
          sp.tint = Math.random() < 0.3 ? color : 0xffffff;
          layer.addChild(sp);
          pieces.push({
            sp,
            x,
            y,
            dx: (Math.random() - 0.5) * this.cell * 0.6,
            dy: -this.cell * (0.15 + Math.random() * 0.45),
            // a sweep from the top of the symbol, with noise
            delay: 0.32 * Math.random() + 0.16 * (j / k),
          });
        }
    }
    const glitchEnd = 0.2;
    let broken = false;
    await this.tween(480, (t) => {
      fading.forEach((ch, i) => (ch.alpha = fadeFrom[i] * (1 - clamp01(t / 0.4))));
      if (t < glitchEnd) {
        const jitter = this.cell * 0.05;
        for (const [c, r] of removed) {
          const sp = this.sprites[c][r];
          sp.x = this.center(c, r).x + (Math.random() - 0.5) * jitter;
        }
        ghosts.forEach((g, i) => {
          g.sp.alpha = this.motion.reducedFlash ? 0.25 : 0.6;
          g.sp.x = g.x + (i % 2 ? 1 : -1) * this.cell * (0.03 + Math.random() * 0.03);
        });
        return;
      }
      if (!broken) {
        broken = true;
        for (const [c, r] of removed) this.sprites[c][r].alpha = 0;
        for (const g of ghosts) g.sp.visible = false;
        for (const pc of pieces) pc.sp.visible = true;
      }
      const tt = (t - glitchEnd) / (1 - glitchEnd);
      for (const pc of pieces) {
        const u = clamp01((tt - pc.delay) / (1 - 0.48));
        const e = ease(u);
        pc.sp.x = pc.x + Math.round((pc.dx * e) / q) * q;
        pc.sp.y = pc.y + Math.round((pc.dy * e) / q) * q;
        pc.sp.scale.set(s * (1 - 0.55 * u));
        pc.sp.alpha = 1 - u * u;
      }
    });
    for (const [c, r] of removed) this.sprites[c][r].alpha = 0;
    split.destroy({ children: true });
    layer.destroy({ children: true });
  }

  /** Cells change symbol (wild placement, transformation, crate reveal...). */
  async morph(cells: Pos[], after: Board, accent: number = C.white, fx?: Fx) {
    if (!this.ready || !cells.length) return;
    const color = this.level === 'protocol' ? C.scarlet : accent;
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
      // the new symbol pops once as the flash fades
      const s = this.symScale();
      await this.tween(300, (t) => {
        g.alpha = 1 - t;
        for (const sp of extra) sp.alpha = 1 - t;
        const k = this.motion.reducedMotion ? 1 : 1 + 0.14 * Math.sin(Math.PI * t);
        for (const [c, r] of cells) this.sprites[c][r].scale.set(s * k);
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

  /** Bracket the cores selected by the result before transferring their values. */
  async chargeCores(cells: Pos[]) {
    if (!this.ready || !cells.length || this.motion.skipping()) return;
    const color = this.level === 'protocol' ? C.scarlet : 0xba91ff;
    const field = new Graphics();
    this.fx.addChild(field);
    await this.tween(390, (t) => {
      field.clear();
      const progress = this.motion.reducedMotion ? 1 : ease(t);
      for (const [c, r] of cells) {
        const { x, y } = this.center(c, r);
        const radius = this.cell * (.36 + .10 * progress);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + (1 - progress) * .46;
          field.arc(x, y, radius, a - .38, a + .38)
            .stroke({ color, width: Math.max(1.3, this.cell * .026), alpha: this.motion.reducedFlash ? .5 : .85 });
        }
      }
      field.alpha = this.motion.reducedFlash ? .7 : Math.min(1, t * 4);
    });
    field.destroy();
  }

  /** Short emphasis on some cells (scatters, energy...). */
  async pulse(cells: Pos[], accent: number, fx?: Fx) {
    if (!this.ready || !cells.length) return;
    const color = this.level === 'protocol' ? C.scarlet : accent;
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

  private boardBounds() {
    return { x: this.ox - 6, y: this.oy - 6, w: this.cell * this.cols + 12, h: this.cell * this.rows + 12, r: 10 };
  }

  /** Trace the edges of the board as the scene changes. */
  async wash(color: number) {
    if (!this.ready || this.motion.reducedMotion || this.motion.reducedFlash) return;
    const b = this.boardBounds();
    const g = new Graphics();
    g.roundRect(b.x, b.y, b.w, b.h, b.r)
      .fill({ color, alpha: 0.1 })
      .stroke({ color, alpha: 0.65, width: 2 });
    this.textLayer.addChild(g);
    await this.tween(520, (t) => (g.alpha = Math.sin(t * Math.PI)));
    g.destroy();
  }

  /** The level's portal opens over the grid (bonus entry and level up). */
  async portal(level: string) {
    const tex = this.fxArt?.portal[level as ArtLevel];
    if (!this.ready || !tex || this.motion.reducedMotion) return;
    const size = Math.min(this.app.screen.width, this.app.screen.height) * 0.95;
    const sp = new Sprite(tex);
    sp.anchor.set(0.5);
    sp.position.set(this.app.screen.width / 2, this.app.screen.height / 2);
    sp.blendMode = 'add';
    this.textLayer.addChild(sp);
    const base = size / tex.width;
    const peak = this.motion.reducedFlash ? 0.16 : 0.52;
    await this.tween(680, (t) => {
      sp.scale.set(base * (0.65 + 0.47 * ease(t)));
      sp.rotation = t * 0.48;
      sp.alpha = peak * Math.sin(t * Math.PI);
    });
    sp.destroy();
  }
}
