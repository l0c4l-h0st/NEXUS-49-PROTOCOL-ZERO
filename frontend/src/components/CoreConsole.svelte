<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { ui } from '../lib/ui.svelte';
  import { atlasCss } from '../render/art';

  let { game }: { game: GameController } = $props();
  const flow = $derived(ui.coreFlow);
  const spin = $derived(flow?.applying ? flow.spin : !flow ? game.player.view.lastMultiplier : null);
  const core = $derived(spin?.coreMult ?? (flow ? flow.received : game.player.view.cores));
  const lit = $derived(core > 1 || !!spin);
  const limited = $derived(spin ? spin.baseWin * spin.coreMult * spin.globalMult > spin.spinWin : false);
</script>

<section class="console" class:lit class:charging={!!flow} aria-label={game.t('label.cores')}>
  <span class="avatar" aria-hidden="true" style={atlasCss('H5', ui.level === 'protocol' ? 'pz' : 'base')}></span>
  <div class="readout">
    <span class="label">{game.t('label.cores')}</span>
    <strong class="core-value" data-core-target>{flow && !flow.applying && !core ? '—' : `×${Math.max(1, core)}`}</strong>
  </div>
  <div class="signal" aria-live="polite">
    {#if spin}
      <div class="equation" data-testid="core-equation" aria-label={game.t('cores.equation')}>
        <span class="base">{game.fmtBook(spin.baseWin)}</span>
        <span class="factor">×{spin.coreMult}</span>
        {#if spin.globalMult > 1}<span class="factor level" title={game.t('cores.level')}>×{spin.globalMult}</span>{/if}
        <strong class="answer"><span>{limited ? '→' : '='}</span> {game.fmtBook(spin.spinWin)}</strong>
        {#if limited}<small class="cap">{game.t('cores.capped')}</small>{/if}
      </div>
    {:else}
      <span class="status">{game.t(flow ? 'cores.transfer' : lit ? 'cores.ready' : 'cores.hint')}</span>
    {/if}
  </div>
</section>

<style>
  .console {
    width: min(100%, 660px);
    justify-self: center;
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: clamp(6px, 1.18vw, 15px);
    min-width: 0;
    min-height: 55px;
    padding: 5px clamp(7px, 1.3vw, 18px);
    border: 1px solid #44496e;
    border-radius: 10px;
    background: linear-gradient(120deg, #211d37, #111628 43%, #0c1323 100%);
    box-shadow: inset 0 1px #bca3ff25, 0 6px 21px #0008;
  }
  .console.lit { border-color: color-mix(in srgb, var(--core-tone) 68%, #30233e); }
  .avatar {
    width: clamp(29px, 4vw, 45px);
    aspect-ratio: 1;
    position: relative;
    border: 1px solid #8277a477;
    border-radius: 9px;
    background-color: #100e20;
    filter: saturate(.66);
    transition: filter .2s ease, box-shadow .22s ease;
  }
  .console.charging .avatar {
    filter: saturate(1.13);
    box-shadow: 0 0 13px color-mix(in srgb, var(--core-tone) 36%, transparent);
  }
  .readout { display: grid; gap: 1px; min-width: 0; }
  .label { font-size: clamp(.52rem, 1vw, .65rem); line-height: 1.16; max-width: 18ch; }
  .core-value { font: 900 clamp(1.05rem, 2.4vw, 1.8rem)/1.07 var(--font-display); color: #eee5ff; font-variant-numeric: tabular-nums; }
  .lit .core-value { color: var(--core-tone); }
  .signal { min-width: 0; padding-left: clamp(5px, 1.4vw, 15px); border-left: 1px solid #4d456b; }
  .status { display: block; color: #c1bbd4; font-size: clamp(.64rem, 1.35vw, .92rem); line-height: 1.24; }
  .equation { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; font-size: clamp(.75rem, 1.85vw, 1.15rem); line-height: 1.14; }
  .base, .answer, .factor { white-space: nowrap; }
  .factor { padding: .12em .26em; border: 1px solid #aa90f069; border-radius: 4px; background: #241d39; color: var(--core-tone); }
  .factor.level { border-color: #a7d7e480; background: #1b2b39; color: #c4eefa; }
  .answer { color: #fff; }
  .answer span { color: #abc2dd; }
  .cap { color: #c9cbe1; font-size: .69em; }
  :global(.shell.protocol) .console { background: linear-gradient(110deg, #231319, #151212 74%); }
  :global(.shell.protocol) .console:not(.lit) { border-color: #58434a; }
  :global(.shell.protocol) .avatar { background-color: #171313; border-color: #80646b; }
  :global(.shell.protocol) .label,
  :global(.shell.protocol) .status,
  :global(.shell.protocol) .answer span,
  :global(.shell.protocol) .cap { color: #d7cece; }
  :global(.shell.protocol) .console:not(.lit) .core-value { color: #f1e7e7; }
  :global(.shell.protocol) .signal { border-color: #6b444a; }
  :global(.shell.protocol) .factor { background: #30191d; border-color: #80515b; }
  :global(.shell.protocol) .factor.level { background: #242121; color: #fff; border-color: #ffffff77; }
  :global(.low-flash) .console.charging .avatar { filter: none; box-shadow: none; }
  @media (orientation: landscape) and (max-height: 520px) {
    .console { min-height: 33px; padding: 3px 4px; gap: 4px; }
    .avatar { width: 23px; border-radius: 5px; }
    .readout { grid-auto-flow: column; align-items: center; gap: 4px; }
    .core-value { font-size: 1rem; }
    .signal { padding-left: 4px; }
    .status, .equation { font-size: .60rem; }
    .readout .label { max-width: 13ch; font-size: .49rem; }
  }
</style>
