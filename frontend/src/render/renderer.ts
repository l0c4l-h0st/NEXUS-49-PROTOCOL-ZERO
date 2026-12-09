/**
 * PixiJS board renderer. It only displays what the book says: every method
 * receives the board state computed by lib/game/board.ts from the events.
 *
 * The canvas is transparent: the illustrated level background is drawn by the
 * page behind it (App.svelte). Illustrated art (art.ts) is used once loaded;
 * until then, or if it fails, the procedural drawings are shown.
 */
import { Application, Container, Graphics, Sprite, Texture, type Ticker } from 'pixi.js';
import type { Board } from '../lib/game/board';
import { FIXED, parseToken, token } from '../lib/game/board';
import type { ClusterWin, Pos } from '../lib/game/events';
import { C, THEMES, type LevelTheme } from './palette';
import { symbolLight, SymbolTextures } from './symbols';
import { loadCoreArt, loadFxArt, loadPzSymbols, type ArtLevel, type FxArt } from './art';
import { loopLength, outlineLoops, partialLoop, roundedLoop, type Pt } from './outline';
import { clamp01, settle, smooth, spinTiming, SPIN_SETTLE } from './motion';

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

  /** Turn the columns over directly from the old board into the recorded result. */
  async reveal(board: Board, anticipate = false) {
    if (!this.ready) return;
    const scatterCounts = board.cells.map((col) => col.filter((cell) => cell.s === 'SC').length);
    if (this.motion.skipping() || this.motion.reducedMotion) {
      this.setBoard(board);
      if (!this.motion.skipping()) this.hooks.land?.(board.cols - 1, scatterCounts.some((n) => n > 0));
      return;
    }

    // The two boards move together, so no empty grid or substitute symbols appear mid-spin.
    const rollsOver = board.cols === this.cols && board.rows === this.rows;
    const old = rollsOver ? this.sprites.map((col) => col.map((sp) => {
      const copy = new Sprite(sp.texture);
      copy.anchor.set(0.5);
      return copy;
    })) : [];
    this.setBoard(board);
    for (const column of old) for (const sp of column) this.gridLayer.addChildAt(sp, 0);
    const trails = new Graphics();
    this.under.addChild(trails);
    const { columns, anticipationAt, duration } = spinTiming(scatterCounts, anticipate);
    let landed = 0;
    let announcedTension = false;
    try {
      await this.tween(duration, (t) => {
        const now = duration * t;
        const tension = anticipationAt !== null && now >= anticipationAt && now < duration - SPIN_SETTLE;
        if (tension && !announcedTension) {
          announcedTension = true;
          this.hooks.tension?.();
        }
        trails.clear();
        const scale = this.symScale();
        const span = this.cell * this.rows;
        for (const [c, { start, travel }] of columns.entries()) {
          const progress = clamp01((now - start) / travel);
          const roll = smooth(progress);
          const impact = clamp01((now - start - travel) / SPIN_SETTLE);
          const recoil = settle(impact);
          const speed = 4 * progress * (1 - progress);
          const top = this.oy + span * roll;
          const x = this.center(c, 0).x;
          if (!this.motion.reducedFlash) {
            if (speed > 0.01) {
              trails.rect(x - this.cell * 0.39, top - this.cell * 0.16, this.cell * 0.78, this.cell * 0.15)
                .fill({ color: tension ? C.lime : this.theme.accent, alpha: 0.15 * speed });
              trails.rect(x - this.cell * 0.48, this.oy + 2, this.cell * 0.045, span - 4)
                .fill({ color: this.theme.accent, alpha: 0.22 * speed });
            }
            if (impact > 0 && impact < 1) {
              trails.rect(x - this.cell * 0.35, this.oy + span - 3, this.cell * 0.7, 2)
                .fill({ color: this.theme.accent, alpha: 0.45 * (1 - impact) });
            }
          }
          for (let r = 0; r < this.rows; r++) {
            const p = this.center(c, r);
            const next = this.sprites[c][r];
            next.position.set(p.x, p.y - span * (1 - roll) + this.cell * 0.085 * recoil);
            next.scale.set(scale * (1 + 0.085 * recoil), scale * (1 - 0.11 * recoil));
            const previous = old[c]?.[r];
            if (previous) {
              previous.position.set(p.x, p.y + span * roll);
              previous.scale.set(scale);
              previous.visible = progress < 1;
            }
            if (tension && progress === 1 && board.cells[c][r].s === 'SC') {
              trails.roundRect(p.x - this.cell * 0.44, p.y - this.cell * 0.44, this.cell * 0.88, this.cell * 0.88, this.cell * 0.13)
                .stroke({ color: C.lime, width: Math.max(1, this.cell * 0.025), alpha: this.motion.reducedFlash ? 0.36 : 0.72 });
            }
          }
          if (progress === 1 && c === landed) {
            landed++;
            if (!this.motion.skipping()) this.hooks.land?.(c, scatterCounts[c] > 0);
          }
        }
      });
    } finally {
      trails.destroy();
      for (const column of old) for (const sp of column) sp.destroy();
      this.forEachSprite((sp, c, r) => this.place(sp, c, r));
    }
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
    const dimTo = this.motion.reducedFlash ? 0.58 : 0.40;
    await this.tween(265, (t) => {
      const e = ease(t);
      this.forEachSprite((sp, c, r) => {
        if (!lit.has(`${c},${r}`)) sp.alpha = 1 - (1 - dimTo) * e;
      });
      glow.alpha = (this.motion.reducedFlash ? 0.38 : 0.66) * e;
      draw(this.motion.reducedMotion ? 1 : e);
    });
    draw(1);
  }

  /** Dissolve the cleared cells, then let survivors and new symbols fall through their recorded rows. */
  async tumble(removed: Pos[], after: Board, origin: number[][]) {
    if (!this.ready) return;
    if (this.motion.skipping() || removed.length === 0) {
      this.setBoard(after);
      return;
    }

    const release = this.motion.reducedMotion ? 95 : 175;
    const fade = [...this.fx.children, ...this.textLayer.children].map((node) => ({ node, alpha: node.alpha }));
    if (this.motion.reducedMotion) {
      await this.tween(release, (t) => {
        for (const [c, r] of removed) this.sprites[c][r].alpha = 1 - t;
        for (const { node, alpha } of fade) node.alpha = alpha * (1 - t);
      });
      this.setBoard(after);
      return;
    }

    const bounce = 105;
    const moves = origin.flatMap((column, c) => {
      let incoming = -column.filter((from) => from < 0).length;
      return column.flatMap((from, r) => {
        const distance = r - (from < 0 ? incoming++ : from);
        return distance > 0 ? [{ c, r, distance, delay: c * 13, travel: 135 + 78 * Math.sqrt(distance) }] : [];
      });
    });
    const duration = Math.max(release, ...moves.map((m) => release + m.delay + m.travel + bounce));
    const initialAlpha = this.sprites.map((col) => col.map((sp) => sp.alpha));
    const sparks = new Graphics();
    this.stage.addChild(sparks);
    const protocol = this.level === 'protocol';
    const chips = removed
      .filter((_p, i) => i % Math.max(1, Math.ceil(removed.length / 28)) === 0)
      .map(([c, r]) => ({ c, r, color: symbolLight(parseToken(this.toks[c][r]).s, this.theme.accent, protocol) }));
    let falling = false;
    try {
      await this.tween(duration, (t) => {
        const now = duration * t;
        if (now < release) {
          const dissolve = smooth(clamp01(now / release));
          this.forEachSprite((sp, c, r) => {
            const alpha = initialAlpha[c][r];
            sp.alpha = alpha + (1 - alpha) * dissolve;
          });
          for (const [c, r] of removed) {
            const sp = this.sprites[c][r];
            sp.alpha = 1 - dissolve;
            sp.scale.set(this.symScale() * (1 - 0.12 * dissolve));
          }
          for (const { node, alpha } of fade) node.alpha = alpha * (1 - dissolve);
        } else {
          if (!falling) {
            falling = true;
            this.setBoard(after);
            // Keep locked wilds in front while neighbouring symbols travel down their column.
            this.forEachSprite((sp, c, r) => {
              if (FIXED.has(after.cells[c][r].s)) this.gridLayer.setChildIndex(sp, this.gridLayer.children.length - 1);
            });
          }
          const scale = this.symScale();
          for (const { c, r, distance, delay, travel } of moves) {
            const elapsed = now - release - delay;
            const fall = clamp01(elapsed / travel);
            const impact = clamp01((elapsed - travel) / bounce);
            const recoil = settle(impact);
            const sp = this.sprites[c][r];
            const p = this.center(c, r);
            sp.position.set(p.x, p.y - this.cell * distance * (1 - fall ** 1.75) + this.cell * 0.10 * recoil);
            sp.scale.set(scale * (1 + 0.09 * recoil), scale * (1 - 0.12 * recoil));
          }
        }

        sparks.clear();
        if (!this.motion.reducedFlash) {
          const drift = clamp01(now / (release + 125));
          if (drift < 1) {
            const flight = smooth(drift);
            const size = Math.max(1, this.cell * 0.057 * (1 - drift * 0.55));
            const alpha = Math.sin(Math.PI * drift) * 0.8;
            for (const [index, { c, r, color }] of chips.entries()) {
              const p = this.center(c, r);
              const side = index % 2 === 0 ? 1 : -1;
              sparks.rect(p.x + side * this.cell * (0.13 + 0.43 * flight), p.y - this.cell * (0.08 + 0.34 * flight), size * 2.4, size)
                .fill({ color, alpha });
              sparks.rect(p.x - side * this.cell * (0.15 + 0.3 * flight), p.y + this.cell * (0.16 - 0.4 * flight), size, size)
                .fill({ color, alpha: alpha * 0.68 });
            }
          }
        }
      });
    } finally {
      sparks.destroy();
      this.forEachSprite((sp, c, r) => this.place(sp, c, r));
    }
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
    if (fx === 'chain' || fx === 'sixth') {
      await this.linkKeys(cells, color, fx === 'sixth');
      return;
    }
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
    await this.tween(485, (t) => {
      const a = this.motion.reducedFlash ? 1 - t * 0.5 : Math.sin(t * Math.PI);
      g.alpha = a;
      for (const sp of art) sp.alpha = a * 0.8;
    });
    g.destroy();
    for (const sp of art) sp.destroy();
  }

  /** Light up only the keys from the trigger event. */
  private async linkKeys(cells: Pos[], color: number, isSixth: boolean) {
    const trace = new Graphics();
    this.fx.addChild(trace);
    const sixth = isSixth && this.fxArt?.sixth ? this.addSprite(this.fxArt.sixth, 0, 0, this.cell, undefined, false) : null;
    if (sixth) sixth.alpha = 0;
    try {
      await this.tween(isSixth ? 780 : 530, (t) => {
        trace.clear();
        const tail = clamp01((1 - t) / 0.21);
        const width = Math.max(1.2, this.cell * 0.027);
        for (const [i, [c, r]] of cells.entries()) {
          const progress = this.motion.reducedMotion ? 1 : smooth(clamp01((t - 0.42 * i / cells.length) / 0.30));
          if (progress === 0) continue;
          const p = this.center(c, r);
          const a = progress * tail;
          if (i > 0 && !this.motion.reducedMotion && !this.motion.reducedFlash) {
            const from = this.center(...cells[i - 1]);
            trace.moveTo(from.x, from.y).lineTo(from.x + (p.x - from.x) * progress, from.y + (p.y - from.y) * progress)
              .stroke({ color, width, alpha: a * 0.48 });
          }
          const d = this.cell * 0.46;
          trace.poly(chamfer(p.x - d, p.y - d, d * 2, d * 2, d * .3))
            .stroke({ color, width, alpha: a * (this.motion.reducedFlash ? 0.42 : 0.87) });
          if (sixth && i === cells.length - 1) {
            sixth.position.set(p.x, p.y);
            sixth.width = sixth.height = this.cell * 0.95;
            sixth.alpha = a;
          }
        }
      });
    } finally {
      trace.destroy();
      sixth?.destroy();
    }
  }

  /** Close the board's shutters, change the scene beneath them, and open into the new level. */
  async transitionLevel(level: string, swap: () => void) {
    if (!this.ready || this.level === level || this.motion.reducedMotion || this.motion.skipping()) {
      swap();
      return;
    }
    const panels = new Graphics();
    this.textLayer.addChild(panels);
    const texture = this.motion.reducedFlash ? null : this.fxArt?.portal[level as ArtLevel];
    const seal = texture ? new Sprite(texture) : null;
    if (seal) {
      seal.anchor.set(0.5);
      seal.blendMode = 'add';
      this.textLayer.addChild(seal);
    }
    const previousColor = this.theme.accent;
    let swapped = false;
    try {
      await this.tween(level === 'base' ? 520 : 750, (t) => {
        if (t >= 0.46 && !swapped) {
          swapped = true;
          swap();
        }
        panels.clear();
        const close = smooth(clamp01(t / 0.43));
        const open = smooth(clamp01((t - 0.49) / 0.51));
        const cover = close * (1 - open);
        const x = this.ox - 4, y = this.oy - 4;
        const w = this.cols * this.cell + 8, h = this.rows * this.cell + 8;
        const center = y + h / 2;
        const edge = h * 0.52 * cover;
        const color = swapped ? this.theme.accent : previousColor;
        if (edge > 0.5) {
          const cut = Math.min(edge * 0.45, this.cell * 0.35);
          for (const dir of [-1, 1]) {
            const outer = dir === -1 ? y : y + h;
            const lip = outer - dir * edge;
            panels.poly([
              x, outer, x + w, outer, x + w, lip + dir * cut,
              x + w * 0.77, lip, x + w * 0.23, lip, x, lip + dir * cut,
            ])
              .fill({ color: this.level === 'protocol' ? 0x0d0b0b : 0x0c1118, alpha: 0.99 })
              .stroke({ color: mix(color, 0x29323a, 0.56), width: 1.4, alpha: 0.74 });
            if (edge > 15) {
              panels.moveTo(x + w * 0.05, lip + dir * (cut + 8))
                .lineTo(x + w * 0.23, lip + dir * 9)
                .lineTo(x + w * 0.77, lip + dir * 9)
                .lineTo(x + w * 0.95, lip + dir * (cut + 8))
                .stroke({ color: mix(color, 0x42464c, 0.85), width: 1, alpha: 0.52 });
            }
            panels.moveTo(x + w * 0.23, lip + dir * 4).lineTo(x + w * 0.77, lip + dir * 4)
              .stroke({ color, width: 1.8, alpha: this.motion.reducedFlash ? 0.32 : 0.62 });
          }
        }
        if (seal) {
          seal.position.set(x + w / 2, center);
          seal.scale.set(Math.min(w, h) * (0.40 + 0.25 * open) / seal.texture.width);
          seal.rotation = (open - 0.5) * 0.22;
          seal.alpha = swapped ? 0.33 * Math.sin(Math.PI * clamp01((t - 0.46) / 0.54)) : 0;
        }
      });
    } finally {
      panels.destroy();
      seal?.destroy();
    }
  }
}
