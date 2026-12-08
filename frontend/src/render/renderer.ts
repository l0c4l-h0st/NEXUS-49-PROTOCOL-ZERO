/**
 * PixiJS board renderer. It only displays what the book says: every method
 * receives the board state computed by lib/game/board.ts from the events.
 */
import { Application, Container, Graphics, Sprite, Text, type Ticker } from 'pixi.js';
import type { Board } from '../lib/game/board';
import { token } from '../lib/game/board';
import type { ClusterWin, Pos } from '../lib/game/events';
import { C, THEMES, type LevelTheme } from './palette';
import { SymbolTextures, TEXTURE_SIZE } from './symbols';

export interface Motion {
  /** 1 = normal, 2 = turbo, 4 = super turbo */
  speed: number;
  reducedMotion: boolean;
  reducedFlash: boolean;
  /** true while the player asked to skip the current animation (slam stop) */
  skipping: () => boolean;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export class GridRenderer {
  app = new Application();
  private textures!: SymbolTextures;
  private stage = new Container();
  private bg = new Graphics();
  private gridLayer = new Container();
  private fx = new Container();
  private textLayer = new Container();
  private sprites: Sprite[][] = [];
  private cols = 7;
  private rows = 7;
  private cell = 64;
  private ox = 0;
  private oy = 0;
  private theme: LevelTheme = THEMES.base;
  private host: HTMLElement | null = null;
  private resizeObs: ResizeObserver | null = null;
  ready = false;

  constructor(public motion: Motion) {}

  async init(host: HTMLElement) {
    this.host = host;
    await this.app.init({
      background: C.night,
      antialias: true,
      resizeTo: host,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl',
    });
    this.app.canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(this.app.canvas);
    this.textures = new SymbolTextures(this.app.renderer);
    this.stage.addChild(this.bg, this.gridLayer, this.fx, this.textLayer);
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
  private layout() {
    if (!this.ready || !this.host) return;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const pad = Math.max(8, Math.min(w, h) * 0.03);
    this.cell = Math.floor(Math.min((w - 2 * pad) / this.cols, (h - 2 * pad) / this.rows));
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
    g.rect(0, 0, this.app.screen.width, this.app.screen.height).fill({ color: t.bg });
    const x0 = this.ox, y0 = this.oy, s = this.cell;
    g.roundRect(x0 - 6, y0 - 6, s * this.cols + 12, s * this.rows + 12, 10)
      .fill({ color: 0x000000, alpha: 0.35 })
      .stroke({ color: t.accent, width: 2, alpha: 0.8 });
    for (let c = 0; c <= this.cols; c++) g.moveTo(x0 + c * s, y0).lineTo(x0 + c * s, y0 + s * this.rows);
    for (let r = 0; r <= this.rows; r++) g.moveTo(x0, y0 + r * s).lineTo(x0 + s * this.cols, y0 + r * s);
    g.stroke({ color: t.grid, width: 1, alpha: 0.9 });
  }

  private center(c: number, r: number) {
    return { x: this.ox + (c + 0.5) * this.cell, y: this.oy + (r + 0.5) * this.cell };
  }

  private place(sp: Sprite, c: number, r: number) {
    const p = this.center(c, r);
    sp.position.set(p.x, p.y);
    sp.scale.set((this.cell * 0.9) / TEXTURE_SIZE);
  }

  setTheme(level: string) {
    this.theme = THEMES[level] ?? THEMES.base;
    this.drawBackground();
  }

  private ensureSize(cols: number, rows: number) {
    if (cols === this.cols && rows === this.rows && this.sprites.length === cols) return;
    for (const col of this.sprites) for (const sp of col) sp.destroy();
    this.cols = cols;
    this.rows = rows;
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
        sp.texture = this.textures.get(token(board.cells[c][r]));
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
    for (const ch of this.fx.removeChildren()) ch.destroy();
    for (const ch of this.textLayer.removeChildren()) ch.destroy();
    this.forEachSprite((sp) => {
      sp.alpha = 1;
      sp.tint = 0xffffff;
    });
  }

  /** Highlight winning clusters and show the amount of each one. */
  async showWins(wins: ClusterWin[], fmt: (amount: number) => string) {
    if (!this.ready) return;
    const lit = new Set<string>();
    const g = new Graphics();
    this.fx.addChild(g);
    for (const w of wins) for (const [c, r] of w.positions) lit.add(`${c},${r}`);
    this.forEachSprite((sp, c, r) => {
      if (!lit.has(`${c},${r}`)) sp.alpha = 0.32;
    });
    for (const w of wins) {
      for (const [c, r] of w.positions) {
        const p = this.center(c, r);
        g.roundRect(p.x - this.cell / 2 + 3, p.y - this.cell / 2 + 3, this.cell - 6, this.cell - 6, 8).stroke({
          color: this.theme.accent,
          width: 3,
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
      g.alpha = this.motion.reducedFlash ? 1 : 0.55 + 0.45 * Math.sin(t * Math.PI);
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
    await this.tween(260, (t) =>
      this.forEachSprite((sp, c, r) => {
        if (gone.has(`${c},${r}`)) {
          sp.alpha = 1 - t;
          sp.scale.set(((this.cell * 0.9) / TEXTURE_SIZE) * (1 + 0.3 * t));
        }
      }),
    );
    for (const ch of this.textLayer.removeChildren()) ch.destroy();
    for (const ch of this.fx.removeChildren()) ch.destroy();
    // New layout: sprite (c, r) shows after.cells[c][r], starting from its origin row.
    const startY: number[][] = [];
    for (let c = 0; c < after.cols; c++) {
      let fresh = 0;
      const newCount = origin[c].filter((o) => o < 0).length;
      startY.push([]);
      for (let r = 0; r < after.rows; r++) {
        const sp = this.sprites[c][r];
        sp.texture = this.textures.get(token(after.cells[c][r]));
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
  async morph(cells: Pos[], after: Board, color: number = C.white) {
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
    await this.tween(220, (t) => (g.alpha = t));
    for (const [c, r] of cells) this.sprites[c][r].texture = this.textures.get(token(after.cells[c][r]));
    await this.tween(260, (t) => (g.alpha = 1 - t));
    g.destroy();
  }

  /** Short emphasis on some cells (scatters, cores...). */
  async pulse(cells: Pos[], color: number) {
    if (!this.ready || !cells.length) return;
    const g = new Graphics();
    this.fx.addChild(g);
    for (const [c, r] of cells) {
      const p = this.center(c, r);
      g.circle(p.x, p.y, this.cell * 0.48).stroke({ color, width: 4 });
    }
    await this.tween(600, (t) => {
      g.alpha = this.motion.reducedFlash ? 1 - t * 0.5 : Math.sin(t * Math.PI);
    });
    g.destroy();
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
  async wash(color: number) {
    if (!this.ready) return;
    const g = new Graphics();
    g.rect(0, 0, this.app.screen.width, this.app.screen.height).fill({ color });
    this.textLayer.addChild(g);
    const peak = this.motion.reducedFlash ? 0.35 : 0.85;
    await this.tween(260, (t) => (g.alpha = peak * t));
    await this.tween(420, (t) => (g.alpha = peak * (1 - t)));
    g.destroy();
  }
}
