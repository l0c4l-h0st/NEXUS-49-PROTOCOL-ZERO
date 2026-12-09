<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { GAME } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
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
  :global(.shell.protocol) .block {
    background: linear-gradient(155deg, #211819f5, #111011f5 75%);
    border: 1px solid #664247;
    border-radius: 6px;
  }
  :global(.shell.protocol) .label,
  :global(.shell.protocol) .meter .count { color: #c9bfc1; }
  :global(.shell.protocol) .node:not(.reached) { color: #8d7f81; border-color: #514346; }
  :global(.shell.protocol) .mult.badge::after { filter: grayscale(1); }
  :global(.shell.protocol) .meter {
    background: repeating-linear-gradient(90deg, #3d3032 0 calc(10% - 3px), transparent calc(10% - 3px) 10%);
    border-radius: 3px;
  }
  :global(.shell.protocol) .meter .fill {
    background: repeating-linear-gradient(90deg, #f1435d 0 calc(10% - 3px), transparent calc(10% - 3px) 10%);
  }
  @media (orientation: portrait) {
    .hud { flex-direction: row; flex-wrap: wrap; }
    .block { flex: 1 1 120px; padding: 4px 8px; }
    .path { display: none; }
    .block.mult.badge { min-height: 0; padding-right: 44px; }
    .mult.badge::after { width: 34px; height: 34px; }
  }
  @media (orientation: landscape) and (max-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .hud { gap: 4px; }
    .block { padding: 4px 6px; }
    .path { display: none; }
    .big { font-size: 1.1rem; }
    .block.mult.badge { min-height: 0; padding-right: 40px; }
    .mult.badge::after { width: 32px; height: 32px; }
  }
</style>
