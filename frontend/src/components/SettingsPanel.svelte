<script lang="ts">
  import Modal from './Modal.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { settings } from '../lib/settings.svelte';
  import { ui } from '../lib/ui.svelte';
  let { game }: { game: GameController } = $props();
  const j = $derived(game.jurisdiction);
  const choices = [10, 25, 50, 100];
  let autoN = $state(10);
  let confirmAuto = $state(false);

  $effect(() => {
    // persist on every change
    JSON.stringify(settings.data);
    settings.save();
  });

  function startAuto() {
    confirmAuto = false;
    ui.panel = null;
    game.autoplay(autoN);
  }
</script>

<Modal title={game.t('settings.title')} onclose={() => (ui.panel = null)}>
  <div class="grid">
    <label><input type="checkbox" bind:checked={settings.data.sound} /> {game.t('settings.sound')}</label>
    <label>{game.t('settings.music')} <input type="range" min="0" max="1" step="0.05" bind:value={settings.data.music} /></label>
    <label>{game.t('settings.sfx')} <input type="range" min="0" max="1" step="0.05" bind:value={settings.data.sfx} /></label>
    {#if !j.disabledTurbo}
      <fieldset>
        <legend>{game.t('settings.turbo')}</legend>
        <label><input type="radio" name="turbo" value={0} bind:group={settings.data.turbo} /> ×1</label>
        <label><input type="radio" name="turbo" value={1} bind:group={settings.data.turbo} /> {game.t('settings.turbo')}</label>
        {#if !j.disabledSuperTurbo}
          <label><input type="radio" name="turbo" value={2} bind:group={settings.data.turbo} /> {game.t('settings.superTurbo')}</label>
        {/if}
      </fieldset>
    {/if}
    <label><input type="checkbox" bind:checked={settings.data.reducedMotion} /> {game.t('settings.reducedMotion')}</label>
    <label><input type="checkbox" bind:checked={settings.data.reducedFlash} /> {game.t('settings.reducedFlash')}</label>
    {#if !j.disabledSpacebar}
      <label><input type="checkbox" bind:checked={settings.data.spacebar} /> {game.t('settings.spacebar')}</label>
    {/if}
  </div>

  {#if !j.disabledAutoplay && !game.params.replay}
    <h3>{game.t('settings.autoTitle')}</h3>
    {#if confirmAuto}
      <p>{game.t('settings.autoConfirm', { n: autoN, amount: game.fmt(game.realCost(game.mode), true) })}</p>
      <div class="row">
        <button class="btn" onclick={() => (confirmAuto = false)}>{game.t('btn.cancel')}</button>
        <button class="btn primary" data-testid="confirm-auto" onclick={startAuto}>{game.t('btn.confirm')}</button>
      </div>
    {:else}
      <div class="row">
        <span class="label">{game.t('settings.autoCount')}</span>
        {#each choices as n}
          <button class="btn" aria-pressed={autoN === n} onclick={() => (autoN = n)}>{n}</button>
        {/each}
        <button class="btn primary" disabled={game.phase !== 'idle'} onclick={() => (confirmAuto = true)}>{game.t('btn.auto')}</button>
      </div>
    {/if}
  {/if}
</Modal>

<style>
  .grid { display: grid; gap: 10px; }
  label { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
  label:has(input[type='checkbox']), label:has(input[type='radio']) { justify-content: flex-start; }
  fieldset { border: 1px solid #1d2a47; border-radius: 6px; display: flex; gap: 12px; flex-wrap: wrap; }
  legend { color: var(--muted); font-size: 0.75rem; }
  h3 { font-family: var(--font-display); font-size: 0.8rem; letter-spacing: 0.14em; color: var(--accent); }
  .row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .btn[aria-pressed='true'] { border-color: var(--lime); color: var(--lime); }
</style>
