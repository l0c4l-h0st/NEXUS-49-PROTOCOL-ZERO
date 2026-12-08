<script lang="ts">
  import Modal from './Modal.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { FEATURES, GAME, modeLabel } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import { ui } from '../lib/ui.svelte';
  import { artUrl } from '../render/art';
  let { game }: { game: GameController } = $props();
  let confirming = $state<string | null>(null);

  const desc: Record<string, string> = {
    breach: '7×7 · 10 free spins · cascade multiplier ×1 → ×25 · sticky wilds',
    overclock: '8×8 · 15 free spins · persistent multiplier up to ×30',
    collapse: '9×9 · 20 free spins · phases ×1/×2/×3 · drone wild · encrypted crates',
  };

  // The list is replaced by the confirmation: move focus into it so Escape and
  // Tab keep working inside the dialog.
  function focusOnMount(node: HTMLElement) {
    node.focus();
  }

  async function start(mode: string) {
    confirming = null;
    ui.panel = null;
    await game.spin(mode);
  }
</script>

<Modal title={game.t('features.title')} onclose={() => (ui.panel = null)} wide={!confirming}>
  {#if game.jurisdiction.disabledBuyFeature}
    <p>{game.t('features.disabled')}</p>
  {:else if confirming}
    <div class="confirm" role="alertdialog" aria-label={game.t('features.confirmTitle')}>
      <h3>{game.t('features.confirmTitle')}</h3>
      <p>{game.t('features.confirmText', { name: modeLabel(confirming), amount: game.fmt(game.realCost(confirming), true) })}</p>
      <p class="small">{game.t('features.cost')}: {game.cost(confirming)}× {game.fmt(game.bet, true)}</p>
      <div class="row">
        <button class="btn" use:focusOnMount onclick={() => (confirming = null)}>{game.t('btn.cancel')}</button>
        <button class="btn primary" data-testid="confirm-feature" onclick={() => start(confirming!)}>{game.t('btn.confirm')}</button>
      </div>
    </div>
  {:else}
    <p class="intro">{game.t('features.intro')}</p>
    <ul class="list">
      {#each FEATURES as f}
        {@const m = GAME.modes.find((x) => x.name === f)}
        <li>
          {#if artUrl(`ui/feature_card_${f}.webp`)}
            <img class="art" src={artUrl(`ui/feature_card_${f}.webp`)} alt="" width="360" height="504" loading="lazy" />
          {/if}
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
  .list { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
  li { border: 1px solid #1d2a47; border-radius: 8px; padding: 10px; display: grid; gap: 4px; align-content: start; background: rgba(6, 10, 20, 0.6); }
  .art { width: 100%; height: auto; aspect-ratio: 5 / 7; max-height: min(240px, 30vh); object-fit: cover; object-position: 50% 60%; border-radius: 6px; }
  @media (max-height: 520px) { .art { max-height: 90px; } }
  @media (max-width: 600px) { .list { grid-template-columns: 1fr; } .art { aspect-ratio: auto; height: 96px; } }
  .name { font-family: var(--font-display); letter-spacing: 0.14em; color: var(--accent); }
  .small { font-size: 0.72rem; color: var(--muted); }
  .cost { display: flex; justify-content: space-between; }
  .confirm {
    padding: 18px 16px 12px;
    border: 1px solid transparent;
    border-image: url('../assets/art/ui/confirm_frame.webp') 30 fill / 12px stretch;
  }
  .confirm h3 { font-family: var(--font-display); letter-spacing: 0.12em; color: var(--orange); }
  .row { display: flex; gap: 10px; justify-content: flex-end; }
</style>
