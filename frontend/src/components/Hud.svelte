<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { GAME } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  let { game }: { game: GameController } = $props();
  const v = $derived(game.player.view);
  const lvl = $derived(v.inBonus ? GAME.levels[v.level] : null);
  const energyMax = $derived(lvl ? lvl.energyEvery : Math.max(...Object.keys(GAME.base.energyThresholds).map(Number)));
  const energyShown = $derived(lvl ? v.energy % lvl.energyEvery : Math.min(v.energy, energyMax));
  const ladder = $derived(lvl?.cascade === 'ladder' ? lvl.ladder ?? [] : []);
  const path = ['breach', 'overclock', 'collapse', 'protocol'] as const;
</script>

<div class="hud" aria-label="Round status">
  <div class="block round-win">
    <div class="label">{game.t('label.win')}</div>
    <div class="value win" aria-live="polite">{game.fmtBook(v.roundWin + v.spinBase)}</div>
  </div>

  {#if v.inBonus}
    <div class="block">
      <div class="label">{game.t('label.level')}</div>
      <div class="value">{LEVEL_TITLES[v.level]}</div>
      {#if v.phaseName}<div class="phase">{v.phaseName}</div>{/if}
    </div>
    <div class="block">
      <div class="label">{game.t('label.spins')}</div>
      <div class="value">{v.spin} / {v.spinsTotal}</div>
    </div>
    <div class="block">
      <div class="label">{game.t('label.mult')}</div>
      {#if lvl?.cascade === 'ladder'}
        <div class="ladder">
          {#each ladder as m, i}
            <span class:on={m === v.cascadeMult}>×{m}</span>
          {/each}
        </div>
      {:else if lvl?.cascade === 'persistent'}
        <div class="value big">×{v.persistentMult}</div>
      {:else}
        <div class="value big">×{v.globalMult}</div>
      {/if}
    </div>
  {/if}

  <div class="block">
    <div class="label">{game.t('label.energy')}</div>
    <div class="meter" role="meter" aria-valuemin="0" aria-valuemax={energyMax} aria-valuenow={energyShown}>
      {#each Array(energyMax) as _, i}
        <span class:on={i < energyShown}></span>
      {/each}
    </div>
  </div>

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
    background: rgba(13, 20, 36, 0.85);
    border: 1px solid #1a2744;
    border-radius: 8px;
    padding: 8px 10px;
  }
  .win { color: var(--lime); font-size: 1.15rem; }
  .big { font-size: 1.6rem; color: var(--accent); }
  .phase { color: var(--orange); font-size: 0.72rem; letter-spacing: 0.1em; margin-top: 2px; }
  .ladder { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }
  .ladder span { padding: 2px 6px; border: 1px solid #24365c; border-radius: 4px; font-size: 0.8rem; color: var(--muted); }
  .ladder span.on { border-color: var(--accent); color: var(--white); box-shadow: 0 0 8px var(--accent); }
  .meter { display: flex; gap: 3px; margin-top: 6px; }
  .meter span { flex: 1; height: 10px; background: #1a2440; border-radius: 2px; }
  .meter span.on { background: var(--orange); box-shadow: 0 0 6px var(--orange); }
  .path { display: flex; flex-direction: column; gap: 4px; }
  .node { font-family: var(--font-display); font-size: 0.62rem; letter-spacing: 0.12em; color: #3b4a6b; padding: 3px 6px; border-left: 2px solid #25324f; }
  .node.reached { color: var(--white); border-color: var(--accent); }
  .node.current { color: var(--accent); text-shadow: 0 0 8px var(--accent); }
  @media (orientation: portrait) {
    .hud { flex-direction: row; flex-wrap: wrap; }
    .block { flex: 1 1 120px; padding: 4px 8px; }
    .block.round-win, .path { display: none; } /* the round win is shown in the controls */
  }
  @media (orientation: landscape) and (max-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .hud { gap: 4px; }
    .block { padding: 4px 6px; }
    .block.round-win, .path { display: none; }
    .big { font-size: 1.1rem; }
  }
</style>
