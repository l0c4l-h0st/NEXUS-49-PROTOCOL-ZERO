/** Bridges the round player to the Pixi renderer, the overlays, the sound and the settings. */
import type { Board } from './game/board';
import type { ClusterWin, EventOf, LevelKey, Pos } from './game/events';
import type { Presenter } from './game/player.svelte';
import { audio, type Sfx } from './audio';
import type { GridRenderer } from '../render/renderer';
import { THEMES } from '../render/palette';
import { ui } from './ui.svelte';

let crateSeq = 0;

export function createPresenter(
  renderer: GridRenderer,
  fmtBook: (amount: number) => string,
  skipping: () => boolean,
): Presenter {
  const hold = (ms: number) => renderer.wait(ms);
  return {
    setBoard(board: Board, level: LevelKey) {
      ui.level = level;
      renderer.setTheme(level);
      renderer.setBoard(board);
    },
    async reveal(board, level) {
      ui.level = level;
      renderer.setTheme(level);
      await renderer.reveal(board);
    },
    async wins(wins: ClusterWin[]) {
      await renderer.showWins(wins, fmtBook);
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
      await hold(tone === 'bonus' || tone === 'end' ? 1400 : 900);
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
    sfx(name: string, intensity?: number) {
      audio.play(name as Sfx, intensity);
    },
    async shake() {
      await renderer.shake(10);
    },
  };
}
