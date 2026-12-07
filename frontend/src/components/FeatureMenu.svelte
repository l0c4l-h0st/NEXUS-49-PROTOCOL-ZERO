<script lang="ts">
  import Modal from './Modal.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { FEATURES, GAME, modeLabel } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import { ui } from '../lib/ui.svelte';
  let { game }: { game: GameController } = $props();
  let confirming = $state<string | null>(null);

  const desc: Record<string, string> = {
    breach: '7×7 · 10 free spins · cascade multiplier ×1 → ×25 · sticky wilds',
    overclock: '8×8 · 15 free spins · persistent multiplier up to ×30',
    collapse: '9×9 · 20 free spins · phases ×1/×2/×3 · drone wild · encrypted crates',
  };

  async function start(mode: string) {
    confirming = null;
    ui.panel = null;
    await game.spin(mode);
  }
</script>

<Modal title={game.t('features.title')} onclose={() => (ui.panel = null)}>
  {#if game.jurisdiction.disabledBuyFeature}
    <p>{game.t('features.disabled')}</p>
  {:else if confirming}
    <div class="confirm" role="alertdialog" aria-label={game.t('features.confirmTitle')}>
      <h3>{game.t('features.confirmTitle')}</h3>
      <p>{game.t('features.confirmText', { name: modeLabel(confirming), amount: game.fmt(game.realCost(confirming), true) })}</p>
      <p class="small">{game.t('features.cost')}: {game.cost(confirming)}× {game.fmt(game.bet, true)}</p>
      <div class="row">
        <button class="btn" onclick={() => (confirming = null)}>{game.t('btn.cancel')}</button>
        <button class="btn primary" data-testid="confirm-feature" onclick={() => start(confirming!)}>{game.t('btn.confirm')}</button>
      </div>
    </div>
  {:else}
    <p class="intro">{game.t('features.intro')}</p>
    <ul class="list">
      {#each FEATURES as f}
        {@const m = GAME.modes.find((x) => x.name === f)}
        <li>
          <div class="name">{LEVEL_TITLES[f]}</div>
          <div class="small">{desc[f]}</div>
          <div class="small">RTP {m?.rtp ? (m.rtp * 100).toFixed(2) : '—'}% · max {GAME.maxWinX.toLocaleString('en-US')}×</div>
          <div class="cost">
            <span>{game.t('features.cost')}: {game.cost(f)}×</span>
            <strong>{game.fmt(game.realCost(f), true)}</strong>
          </div>
          <button
            class="btn primary"
            data-testid="feature-{f}"
            disabled={game.phase !== 'idle' || !game.canAfford(f) || !game.modeAvailable(f)}
            onclick={() => (confirming = f)}>{modeLabel(f)}</button
          >
        </li>
      {/each}
    </ul>
  {/if}
</Modal>

<style>
  .intro { font-size: 0.8rem; color: var(--muted); margin-top: 0; }
  .list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  li { border: 1px solid #1d2a47; border-radius: 8px; padding: 10px; display: grid; gap: 4px; }
  .name { font-family: var(--font-display); letter-spacing: 0.14em; color: var(--accent); }
  .small { font-size: 0.72rem; color: var(--muted); }
  .cost { display: flex; justify-content: space-between; }
  .confirm h3 { font-family: var(--font-display); letter-spacing: 0.12em; color: var(--orange); }
  .row { display: flex; gap: 10px; justify-content: flex-end; }
</style>
