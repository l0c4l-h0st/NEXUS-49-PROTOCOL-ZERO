<script lang="ts">
  /**
   * First screen of a session: the three things to know (multiplier cores,
   * bonus levels, maximum win) and a PLAY button. "Don't show again" is kept
   * in the local settings. Every number comes from the exported rules.
   */
  import type { GameController } from '../lib/controller.svelte';
  import { GAME } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import type { LevelKey } from '../lib/game/events';
  import { settings } from '../lib/settings.svelte';
  import { artUrl, atlasCss } from '../render/art';
  import { CSS, THEMES } from '../render/palette';
  let { game, onclose }: { game: GameController; onclose: () => void } = $props();
  const t = $derived(game.t);

  const logo = artUrl('branding/logo_main.webp');
  const plate = artUrl('ui/win_plate_cap.webp');
  const levels: { n: number; l: LevelKey }[] = [
    { n: 3, l: 'breach' },
    { n: 4, l: 'overclock' },
    { n: 5, l: 'collapse' },
    { n: 6, l: 'protocol' },
  ];
  const mc = [...GAME.base.mcValues].sort((a, b) => a - b);
  const shown = [mc[1] ?? mc[0], mc[Math.floor(mc.length / 2)], mc[mc.length - 1]];
  const total = shown.reduce((a, b) => a + b, 0);
  const max = GAME.maxWinX.toLocaleString('en-US');
  let hide = $state(!settings.data.welcome);

  function play() {
    settings.data.welcome = !hide;
    settings.save();
    onclose();
  }
  function focusOnMount(node: HTMLElement) {
    node.focus();
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      play();
    }
  }
</script>

<div class="backdrop" role="presentation" onkeydown={key}>
  <div class="modal welcome" role="dialog" aria-modal="true" aria-label={t('app.title')} data-testid="welcome">
    {#if logo}<img class="logo" src={logo} alt={t('app.title')} width="640" height="260" />{:else}<h2>{t('app.title')}</h2>{/if}
    <p class="tag">{t('welcome.tag')}</p>

    <div class="cards">
      <section class="card cores">
        <div class="art" aria-hidden="true">
          {#each shown as v, i}
            {#if i > 0}<span class="op">+</span>{/if}
            <span class="sym" style={atlasCss('MC')}><b>×{v}</b></span>
          {/each}
          <span class="op">=</span>
          <span class="total">×{total}</span>
        </div>
        <h3>{t('welcome.cores.t')}</h3>
        <p>{t('welcome.cores.d')}</p>
      </section>

      <section class="card levels">
        <div class="art ladder" aria-hidden="true">
          {#each levels as k}
            <div class="rung" style="--c: {CSS(THEMES[k.l]?.accent ?? 0xffffff)}">
              <span class="keys">{#each Array(k.n) as _}<span class="key" style={atlasCss('SC')}></span>{/each}</span>
              <span class="lv">{LEVEL_TITLES[k.l]}</span>
            </div>
          {/each}
        </div>
        <h3>{t('welcome.levels.t')}</h3>
        <p>{t('welcome.levels.d')}</p>
      </section>

      <section class="card max" style={plate ? `--plate: url('${plate}')` : ''}>
        <div class="art" aria-hidden="true"><strong>{max}×</strong></div>
        <h3>{t('welcome.max.t', { x: max })}</h3>
        <p>{t('welcome.max.d', { x: max })}</p>
      </section>
    </div>

    <button class="btn primary play" data-testid="welcome-play" use:focusOnMount onclick={play}>{t('welcome.play')}</button>
    <label class="hide"><input type="checkbox" bind:checked={hide} /> {t('welcome.hide')}</label>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 120;
    display: grid;
    place-items: center;
    padding: 12px;
    background: radial-gradient(900px 500px at 50% 0%, rgba(0, 240, 255, 0.14), transparent), rgba(2, 4, 10, 0.86);
    backdrop-filter: blur(4px);
    overflow: auto;
  }
  .welcome {
    width: min(96vw, 880px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 18px 18px 14px;
    border: 1px solid var(--accent);
    border-radius: 14px;
    background: linear-gradient(180deg, rgba(15, 24, 48, 0.96), rgba(8, 12, 24, 0.98));
    box-shadow: 0 0 50px color-mix(in srgb, var(--accent) 30%, transparent);
    animation: rise 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  @keyframes rise { from { opacity: 0; transform: translateY(18px) scale(0.97); } }
  .logo { width: min(420px, 70vw); height: auto; filter: drop-shadow(0 0 18px rgba(0, 240, 255, 0.35)); }
  h2 { font-family: var(--font-display); letter-spacing: 0.14em; margin: 0; }
  .tag { margin: 0; color: var(--muted); letter-spacing: 0.08em; font-size: 0.82rem; }
  .cards { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px;
    border: 1px solid #1d2a47;
    border-radius: 10px;
    background: rgba(6, 10, 20, 0.75);
    text-align: center;
  }
  .card h3 { margin: 6px 0 0; font-family: var(--font-display); font-size: 0.8rem; letter-spacing: 0.14em; }
  .card p { margin: 0; font-size: 0.76rem; color: #c3d0e6; line-height: 1.35; }
  .art { min-height: 86px; display: flex; align-items: center; justify-content: center; gap: 4px; }
  .cores { border-color: color-mix(in srgb, var(--magenta) 65%, #1d2a47); background: radial-gradient(120% 120% at 50% 0%, rgba(255, 22, 143, 0.22), rgba(6, 10, 20, 0.85) 65%); }
  .cores h3 { color: var(--magenta); }
  .sym { position: relative; width: 48px; height: 48px; flex: 0 0 auto; }
  .sym b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font-display); font-size: 0.72rem; color: var(--white); text-shadow: 0 0 4px #000, 0 0 2px #000; }
  .op { color: var(--muted); }
  .total { font-family: var(--font-display); font-weight: 900; font-size: 1.5rem; color: var(--magenta); text-shadow: 0 0 12px rgba(255, 22, 143, 0.7); }
  .ladder { flex-direction: column; align-items: stretch; gap: 2px; }
  .rung { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .keys { display: flex; gap: 1px; }
  .key { width: 16px; height: 16px; }
  .lv { font-family: var(--font-display); font-size: 0.58rem; letter-spacing: 0.08em; color: var(--c); white-space: nowrap; }
  .levels h3 { color: var(--accent); }
  .max .art { background: var(--plate, none) center / contain no-repeat; }
  .max strong { font-family: var(--font-display); font-weight: 900; font-size: 1.7rem; color: var(--lime); text-shadow: 0 0 14px rgba(185, 255, 53, 0.55), 0 2px 2px #000; }
  .max h3 { color: var(--lime); }
  .play { min-width: 220px; font-size: 1.05rem; letter-spacing: 0.2em; padding: 0.7em 1.4em; margin-top: 4px; }
  .hide { display: flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--muted); cursor: pointer; }
  @media (max-width: 700px), (orientation: portrait) {
    .cards { grid-template-columns: 1fr; }
    .card { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 10px; text-align: left; padding: 8px 10px; }
    .card .art { grid-row: 1 / 3; min-height: 0; }
    .card h3 { margin: 0; align-self: end; }
    .sym { width: 30px; height: 30px; }
    .sym b { font-size: 0.5rem; }
    .total { font-size: 1rem; }
    .op { display: none; }
    .max strong { font-size: 1.1rem; }
    .lv { display: none; }
    .key { width: 12px; height: 12px; }
    .logo { width: min(300px, 70vw); }
  }
  @media (max-height: 520px) and (orientation: landscape) {
    .welcome { padding: 10px; gap: 6px; }
    .logo { width: 240px; }
    .art { min-height: 56px; }
    .card p { font-size: 0.68rem; }
  }
  @media (prefers-reduced-motion: reduce) { .welcome { animation: none; } }
</style>
