<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { GAME } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import CountUp from './CountUp.svelte';
  let { game }: { game: GameController } = $props();
  const v = $derived(game.player.view);
  const lvl = $derived(v.inBonus ? GAME.levels[v.level] : null);
  // energy only exists in the bonus levels
  const energyMax = $derived(lvl ? lvl.energyEvery : 0);
  const energyShown = $derived(lvl ? v.energy % lvl.energyEvery : 0);
  const ladder = $derived(lvl?.cascade === 'ladder' ? lvl.ladder ?? [] : []);
  const path = ['breach', 'overclock', 'collapse', 'protocol'] as const;
  const energyPct = $derived(energyMax > 0 ? Math.min(100, (energyShown / energyMax) * 100) : 0);
</script>

<div class="hud" aria-label="Round status">
  <div class="block round-win">
    <div class="label">{game.t('label.win')}</div>
    <div class="value win" data-win-target>
      <CountUp value={v.roundWin + v.spinBase} format={(a) => game.fmtBook(a)} instant={game.phase !== 'playing' && game.phase !== 'replay-playing'} />
    </div>
  </div>

  <!-- signature: the MULTIPLIER CORES on the board add up to the spin multiplier -->
  <div class="block cores" class:on={v.cores > 0} title={game.t('cores.hint')}>
    <div class="label">{game.t('label.cores')}</div>
    {#key v.cores}
      <div class="value core" class:bump={v.cores > 0} data-core-target>×{Math.max(1, v.cores)}</div>
    {/key}
    <div class="hint">{game.t(v.cores > 0 ? 'cores.ready' : 'cores.hint')}</div>
  </div>

  {#if v.inBonus}
    <div class="block">
      <div class="label">{game.t('label.level')}</div>
      <div class="value">{LEVEL_TITLES[v.level]}</div>
      {#if v.phaseName}<div class="phase">{v.phaseName}</div>{/if}
    </div>
    <div class="block counter lvl-{v.level}">
      <div class="label">{game.t('label.spins')}</div>
      <div class="value">{v.spin} / {v.spinsTotal}</div>
    </div>
    <div class="block mult" class:badge={lvl?.cascade !== 'ladder'}>
      <div class="label">{game.t('label.mult')}</div>
      {#if lvl?.cascade === 'ladder'}
        <div class="ladder">
          {#each ladder as m, i}
            <span class:on={m === v.cascadeMult}>×{m}</span>
          {/each}
        </div>
      {:else if lvl?.cascade === 'persistent'}
        {#key v.persistentMult}<div class="value big bump">×{v.persistentMult}</div>{/key}
      {:else}
        {#key v.globalMult}<div class="value big bump">×{v.globalMult}</div>{/key}
      {/if}
    </div>
  {/if}

  {#if lvl}
  <div class="block">
    <div class="label">{game.t('label.energy')}</div>
    <div
      class="meter"
      class:full={energyMax > 0 && energyShown >= energyMax}
      role="meter"
      aria-valuemin="0"
      aria-valuemax={energyMax}
      aria-valuenow={energyShown}
      style="--fill: {energyPct}%"
    >
      <span class="fill"></span>
      <span class="count">{energyShown}/{energyMax}</span>
    </div>
  </div>
  {/if}

  <div class="block path" aria-label="Bonus levels">
    {#each path as p}
      <div class="node" class:reached={v.levels.includes(p)} class:current={v.inBonus && v.level === p}>
        {LEVEL_TITLES[p]}
      </div>
    {/each}
  </div>
</div>

<style>
  .hud { display: flex; flex-direction: column; gap: 8px; }
  .block {
    background: rgba(6, 10, 20, 0.6);
    border: 1px solid transparent;
    border-image: url('../assets/art/ui/panel_holo.webp') 24 fill / 10px stretch;
    padding: 8px 10px;
  }
  /* free spins counter plate, one per level */
  .block.counter {
    border-image: none;
    background: url('../assets/art/ui/freespins_counter_base.webp') center / 100% 100% no-repeat;
    aspect-ratio: 12 / 5;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 10% 0 25%;
  }
  .counter.lvl-breach { background-image: url('../assets/art/ui/freespins_counter_breach.webp'); }
  .counter.lvl-overclock { background-image: url('../assets/art/ui/freespins_counter_overclock.webp'); }
  .counter.lvl-collapse { background-image: url('../assets/art/ui/freespins_counter_collapse.webp'); }
  .counter.lvl-protocol { background-image: url('../assets/art/ui/freespins_counter_protocol.webp'); }
  /* multiplier badge */
  .block.mult.badge { position: relative; padding-right: 64px; min-height: 64px; }
  .mult.badge::after {
    content: '';
    position: absolute;
    right: 6px;
    top: 50%;
    width: 52px;
    height: 52px;
    transform: translateY(-50%);
    background: url('../assets/art/ui/multiplier_badge.webp') center / contain no-repeat;
    opacity: 0.9;
    pointer-events: none;
  }
  .win { color: var(--lime); font-size: 1.15rem; transform-origin: left center; }
  /* spin multiplier meter (signature) */
  .block.cores { position: relative; padding-right: 64px; min-height: 70px; }
  .cores::after {
    content: '';
    position: absolute;
    right: 6px;
    top: 50%;
    width: 54px;
    height: 54px;
    transform: translateY(-50%);
    background: url('../assets/art/ui/multiplier_badge.webp') center / contain no-repeat;
    opacity: 0.35;
    filter: grayscale(0.6);
    transition: opacity 0.3s, filter 0.3s;
    pointer-events: none;
  }
  .cores.on::after { opacity: 1; filter: drop-shadow(0 0 10px var(--magenta)); }
  .core { font-family: var(--font-display); font-weight: 900; font-size: 1.9rem; color: #5a4a6a; display: inline-block; transform-origin: left center; }
  .cores.on .core { color: var(--magenta); text-shadow: 0 0 14px color-mix(in srgb, var(--magenta) 70%, transparent); }
  .hint { font-size: 0.62rem; color: var(--muted); line-height: 1.25; }
  .big { font-size: 1.6rem; color: var(--accent); }
  .bump { display: inline-block; animation: bump 0.5s ease-out; }
  @keyframes bump { 0% { transform: scale(1.5); text-shadow: 0 0 18px var(--accent); } 100% { transform: none; } }
  @media (prefers-reduced-motion: reduce) { .bump { animation: none; } }
  .phase { color: var(--orange); font-size: 0.72rem; letter-spacing: 0.1em; margin-top: 2px; }
  .ladder { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }
  .ladder span { padding: 2px 6px; border: 1px solid #24365c; border-radius: 4px; font-size: 0.8rem; color: var(--muted); }
  .ladder span.on { border-color: var(--accent); color: var(--white); box-shadow: 0 0 8px var(--accent); }
  /* energy gauge: illustrated frame, the fill is revealed in proportion */
  .meter {
    position: relative;
    margin-top: 6px;
    aspect-ratio: 6 / 1;
    background: url('../assets/art/ui/energy_meter_frame.webp') center / 100% 100% no-repeat;
  }
  .meter .fill {
    position: absolute;
    inset: 0;
    background: url('../assets/art/ui/energy_meter_fill.webp') center / 100% 100% no-repeat;
    clip-path: inset(0 calc(100% - var(--fill)) 0 0);
  }
  .meter.full .fill { background-image: url('../assets/art/ui/energy_meter_full.webp'); clip-path: none; }
  .meter .count {
    position: absolute;
    right: 4px;
    bottom: -14px;
    font-size: 0.6rem;
    color: var(--muted);
  }
  .path { display: flex; flex-direction: column; gap: 4px; }
  .node { font-family: var(--font-display); font-size: 0.62rem; letter-spacing: 0.12em; color: #3b4a6b; padding: 3px 6px; border-left: 2px solid #25324f; }
  .node.reached { color: var(--white); border-color: var(--accent); }
  .node.current { color: var(--accent); text-shadow: 0 0 8px var(--accent); }
  @media (orientation: portrait) {
    .hud { flex-direction: row; flex-wrap: wrap; }
    .block { flex: 1 1 120px; padding: 4px 8px; }
    .block.round-win, .path { display: none; } /* the round win is shown in the controls */
    .block.mult.badge { min-height: 0; padding-right: 44px; }
    .block.cores { min-height: 0; padding-right: 40px; }
    .cores::after { width: 34px; height: 34px; }
    .core { font-size: 1.3rem; }
    .hint { display: none; }
    .mult.badge::after { width: 34px; height: 34px; }
  }
  @media (orientation: landscape) and (max-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .hud { gap: 4px; }
    .block { padding: 4px 6px; }
    .block.round-win, .path { display: none; }
    .big { font-size: 1.1rem; }
    .block.mult.badge { min-height: 0; padding-right: 40px; }
    .block.cores { min-height: 0; padding-right: 38px; }
    .cores::after { width: 32px; height: 32px; }
    .core { font-size: 1.2rem; }
    .hint { display: none; }
    .mult.badge::after { width: 32px; height: 32px; }
  }
</style>
