/** Bridges the round player to the Pixi renderer, the overlays, the sound and the settings. */
import type { Board } from './game/board';
import type { ClusterWin, EventOf, LevelKey, Pos } from './game/events';
import type { CardInfo, Presenter } from './game/player.svelte';
import { audio, type Sfx } from './audio';
import type { GridRenderer } from '../render/renderer';
import { CSS, THEMES } from '../render/palette';
import { SYMBOL_INFO } from '../render/symbols';
import { anchorCell } from '../render/outline';
import { ui } from './ui.svelte';

let crateSeq = 0;
let cardSeq = 0;
let bigSeq = 0;

/** Big wins start at 20x the bet (book units: 100 = 1x). */
export const BIG_WIN_MIN = 20 * 100;

/** The WIN counter the amounts fly to: the first one shown on screen. */
function winTarget(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>('[data-win-target]')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

export function createPresenter(
  renderer: GridRenderer,
  fmtBook: (amount: number) => string,
  skipping: () => boolean,
): Presenter {
  const hold = (ms: number) => renderer.wait(ms);
  const speed = () => Math.max(1, renderer.motion.speed);

  renderer.hooks = {
    land: (_c, scatter) => {
      audio.play('land');
      if (scatter) audio.play('scatter');
    },
    tension: () => audio.play('tension'),
  };

  /** Run page animations; SKIP ends them at once. */
  async function run(anims: Animation[]) {
    let poll = 0;
    await Promise.race([
      Promise.all(anims.map((a) => a.finished.catch(() => {}))),
      new Promise<void>((resolve) => {
        poll = window.setInterval(() => {
          if (!skipping()) return;
          anims.forEach((a) => a.finish());
          resolve();
        }, 50);
      }),
    ]);
    clearInterval(poll);
  }

  /**
   * The amount of each cluster appears on it, holds a moment, then flies to
   * the WIN counter (which then counts up, see CountUp.svelte).
   */
  async function flyAmounts(wins: ClusterWin[]) {
    const layer = document.querySelector<HTMLElement>('.fx-layer');
    const pop = renderer.dur(180);
    const fly = renderer.dur(440);
    if (!layer || fly === 0 || typeof layer.animate !== 'function') return;
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const chips = wins.map((w) => {
      const [c, r] = anchorCell(w.positions);
      const p = renderer.pagePoint(c, r);
      const el = document.createElement('div');
      el.className = 'win-chip';
      el.style.setProperty('--chip', CSS(SYMBOL_INFO[w.symbol]?.color ?? 0xffffff));
      el.style.fontSize = `${Math.max(12, Math.min(26, renderer.cellSize * 0.3))}px`;
      const amount = document.createElement('span');
      amount.textContent = fmtBook(w.win);
      el.appendChild(amount);
      const mult = w.clusterMult * w.cascadeMult;
      if (mult > 1) {
        const m = document.createElement('small');
        m.textContent = `×${mult}`;
        el.appendChild(m);
      }
      layer.appendChild(el);
      const box = { w: el.offsetWidth, h: el.offsetHeight };
      let x = Math.min(Math.max(4, p.x - box.w / 2), innerWidth - box.w - 4);
      let y = p.y - box.h / 2;
      // several clusters at once: never cover another amount
      for (let guard = 0; guard < 20; guard++) {
        const hit = placed.find((q) => x < q.x + q.w && q.x < x + box.w && y < q.y + q.h && q.y < y + box.h);
        if (!hit) break;
        y = hit.y + hit.h + 4;
      }
      placed.push({ x, y, ...box });
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      return { el, x, y, ...box };
    });
    const step = renderer.dur(90);
    await run(
      chips.map((ch, i) =>
        ch.el.animate(
          [
            { transform: 'scale(0.4)', opacity: 0 },
            { transform: 'scale(1.12)', opacity: 1, offset: 0.7 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          { duration: pop, delay: i * step, easing: 'ease-out', fill: 'both' },
        ),
      ),
    );
    await hold(420 + Math.min(4, chips.length - 1) * 90);
    const target = winTarget();
    const tr = target?.getBoundingClientRect();
    await run(
      chips.map((ch, i) => {
        const dx = tr ? tr.left + tr.width / 2 - (ch.x + ch.w / 2) : 0;
        const dy = tr ? tr.top + tr.height / 2 - (ch.y + ch.h / 2) : -40;
        return ch.el.animate(
          [
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.45)`, opacity: 0.35 },
          ],
          { duration: fly, delay: i * renderer.dur(60), easing: 'cubic-bezier(0.55, 0, 0.8, 0.45)', fill: 'forwards' },
        );
      }),
    );
    for (const ch of chips) ch.el.remove();
    target?.animate(
      [
        { transform: 'scale(1.2)', filter: 'brightness(1.9)' },
        { transform: 'none', filter: 'none' },
      ],
      { duration: renderer.dur(360) || 1, easing: 'ease-out' },
    );
  }

  return {
    setBoard(board: Board, level: LevelKey) {
      ui.level = level;
      renderer.setTheme(level);
      renderer.setBoard(board);
    },
    async reveal(board, level, anticipate) {
      ui.level = level;
      renderer.setTheme(level);
      await renderer.reveal(board, anticipate);
    },
    async wins(wins: ClusterWin[]) {
      await renderer.showWins(wins);
      await flyAmounts(wins);
    },
    async tumble(removed: Pos[], after: Board, origin: number[][]) {
      await renderer.tumble(removed, after, origin);
    },
    async morph(cells, after, color, fx) {
      await renderer.morph(cells, after, color, fx);
    },
    async pulse(cells, color, fx) {
      await renderer.pulse(cells, color, fx);
    },
    async announce(title, detail, tone) {
      const id = ui.showBanner(title, detail, tone);
      // long enough to read the sentence at normal speed
      await hold(detail ? 1700 : 1000);
      ui.hideBanner(id);
    },
    async levelChange(level) {
      ui.level = level;
      audio.music(level);
      await Promise.all([renderer.wash(THEMES[level]?.accent ?? 0xffffff), renderer.portal(level)]);
      renderer.setTheme(level);
    },
    crate(ev: EventOf<'crateOpen'>) {
      return new Promise<void>((resolve) => {
        // ui.crate is deep reactive state (a proxy): identify this crate by id, not by object identity.
        const id = ++crateSeq;
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          if (ui.crate?.id === id) ui.crate = null;
          resolve();
        };
        ui.crate = { id, ev, picked: null, resolve: done };
        // Auto-reveal (autoplay, replay, turbo, or SKIP pressed while waiting; otherwise after 6 s).
        // The prize is the same whatever the pick.
        const started = performance.now();
        const timer = setInterval(() => {
          if (finished || ui.crate?.id !== id) return clearInterval(timer);
          if (ui.crate.picked !== null) return clearInterval(timer); // the player picked: the overlay resolves
          const auto = ui.autoCrate || skipping();
          if (auto ? performance.now() - started < 400 : performance.now() - started < 6000) return;
          clearInterval(timer);
          ui.crate.picked = 0;
          setTimeout(done, auto ? 500 : 1300);
        }, 100);
      });
    },
    card(info: CardInfo) {
      if (skipping()) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const id = ++cardSeq;
        let finished = false;
        // turbo, autoplay and replay continue by themselves; a player has time to read
        const autoMs = ui.autoCrate ? Math.round((info.kind === 'recap' ? 3200 : 2800) / speed()) : null;
        const limit = autoMs ?? (info.kind === 'recap' ? 9000 : 30000);
        const started = performance.now();
        const done = () => {
          if (finished) return;
          finished = true;
          clearInterval(timer);
          if (ui.card?.id === id) ui.card = null;
          audio.play('click');
          resolve();
        };
        ui.card = { ...info, id, autoMs, resolve: done };
        if (info.kind === 'recap') audio.play('bigwin');
        const timer = setInterval(() => {
          if (ui.card?.id !== id || skipping() || performance.now() - started >= limit) done();
        }, 100);
      });
    },
    bigWin(amount: number) {
      if (amount < BIG_WIN_MIN) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const id = ++bigSeq;
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          clearTimeout(safety);
          if (ui.bigWin?.id === id) ui.bigWin = null;
          resolve();
        };
        // the overlay (BigWin.svelte) resolves it; never let a round hang on it
        const safety = setTimeout(done, 30000);
        ui.bigWin = { id, amount, auto: ui.autoCrate, resolve: done };
      });
    },
    sfx(name: string, intensity?: number) {
      audio.play(name as Sfx, intensity);
    },
  };
}
