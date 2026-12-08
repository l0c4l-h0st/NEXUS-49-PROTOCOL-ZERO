<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { audio } from '../lib/audio';
  import { ui } from '../lib/ui.svelte';
  import CountUp from './CountUp.svelte';
  let { game }: { game: GameController } = $props();

  const busy = $derived(game.phase !== 'idle');
  const cost = $derived(game.realCost(game.mode));

  function changeBet(d: number) {
    const n = Math.min(game.betLevels.length - 1, Math.max(0, game.betIndex + d));
    game.betIndex = n;
    audio.play('click');
  }

  function main() {
    audio.unlock();
    if (game.phase === 'idle') game.spin();
    else game.requestSkip();
  }
</script>

<footer class="controls">
  <div class="cell">
    <div class="label">{game.t('label.balance')}</div>
    <div class="value" data-testid="balance">{game.fmt(game.balance)}</div>
  </div>

  <div class="cell bet">
    <div class="label">{game.t('label.bet')}{game.boost ? ' ×3' : ''}</div>
    <div class="bet-row">
      <button class="btn step" aria-label="Decrease" disabled={busy || game.betIndex === 0} onclick={() => changeBet(-1)}>−</button>
      <div class="value" data-testid="bet">{game.fmt(game.bet, true)}</div>
      <button class="btn step" aria-label="Increase" disabled={busy || game.betIndex >= game.betLevels.length - 1} onclick={() => changeBet(1)}>+</button>
    </div>
    {#if game.boost}<div class="sub">{game.t('features.realCost')}: {game.fmt(cost, true)}</div>{/if}
  </div>

  <div class="cell">
    <div class="label">{game.t('label.win')}</div>
    <div class="value win" data-testid="win" data-win-target>
      <CountUp
        value={game.player.view.roundWin + game.player.view.spinBase}
        format={(a) => game.fmtBook(a)}
        instant={game.phase !== 'playing' && game.phase !== 'replay-playing'}
      />
    </div>
  </div>

  <div class="cell buttons">
    {#if !game.jurisdiction.disabledAutoplay}
      {#if game.autoplayLeft > 0}
        <button class="btn danger" onclick={() => game.stopAutoplay()}>{game.t('btn.autoStop')} ({game.autoplayLeft})</button>
      {:else}
        <button class="btn" disabled={busy} onclick={() => (ui.panel = 'settings')}>{game.t('btn.auto')}</button>
      {/if}
    {/if}
    <button
      class="btn primary spin"
      class:playing={game.phase === 'playing'}
      data-testid="spin"
      disabled={game.phase === 'loading' || game.phase === 'error' || (game.phase === 'playing' && game.jurisdiction.disabledSlamstop)}
      onclick={main}
    ><span class="lbl">{game.phase === 'playing' ? game.t('btn.skip') : game.t('btn.spin')}</span></button>
  </div>
</footer>

<style>
  .controls {
    grid-row: 5;
    display: grid;
    grid-template-columns: 1fr auto 1fr auto;
    gap: 12px;
    align-items: center;
    padding: 8px 14px calc(8px + env(safe-area-inset-bottom));
    border-top: 1px solid #16213b;
    background: rgba(8, 11, 20, 0.92);
  }
  .cell { min-width: 0; }
  .bet-row { display: flex; align-items: center; gap: 8px; }
  .step { width: 34px; padding: 0.3em 0; font-size: 1.1rem; }
  .sub { font-size: 0.65rem; color: var(--orange); }
  .win { color: var(--lime); display: inline-block; transform-origin: left center; }
  .buttons { display: flex; gap: 8px; align-items: center; justify-content: flex-end; }
  /* round spin button: illustrated plate, the label sits on its lower rim */
  .spin {
    position: relative;
    width: 76px;
    height: 76px;
    min-width: 0;
    padding: 0;
    border: none;
    border-image: none;
    border-radius: 50%;
    background: url('../assets/art/ui/btn_spin_idle.webp') center / contain no-repeat;
    box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 35%, transparent);
    flex: 0 0 auto;
  }
  .spin:hover:not(:disabled) { background-image: url('../assets/art/ui/btn_spin_hover.webp'); border-image: none; }
  .spin:active:not(:disabled), .spin.playing { background-image: url('../assets/art/ui/btn_spin_pressed.webp'); border-image: none; }
  .spin:disabled { background-image: url('../assets/art/ui/btn_spin_disabled.webp'); border-image: none; }
  .lbl {
    position: absolute;
    left: 50%;
    bottom: -2px;
    transform: translateX(-50%);
    padding: 1px 7px;
    border-radius: 4px;
    background: rgba(5, 8, 16, 0.92);
    border: 1px solid var(--accent);
    color: var(--white);
    font-size: 0.62rem;
    letter-spacing: 0.14em;
    white-space: nowrap;
  }
  @media (orientation: portrait) and (max-width: 700px) {
    .controls { grid-template-columns: auto auto 1fr; gap: 6px 10px; padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); }
    .value { font-size: 0.82rem; white-space: nowrap; }
    .bet-row { gap: 4px; }
    .step { width: 28px; }
    .buttons { grid-column: 1 / -1; justify-content: stretch; }
    .buttons .btn { flex: 1; }
    .buttons .spin { flex: 0 0 auto; width: 64px; height: 64px; }
  }
  /* small landscape / popout: everything on one row */
  @media (orientation: landscape) and (max-height: 520px) {
    .controls { grid-template-columns: auto auto auto auto; justify-content: space-between; gap: 6px; padding: 3px 8px calc(3px + env(safe-area-inset-bottom)); }
    .label { font-size: 0.52rem; }
    .value { font-size: 0.7rem; white-space: nowrap; }
    .bet-row { gap: 4px; }
    .step { width: 22px; font-size: 0.85rem; }
    .buttons { gap: 6px; }
    .spin { width: 50px; height: 50px; }
    .lbl { font-size: 0.5rem; padding: 0 4px; }
    .buttons .btn:not(.spin) { padding: 0.35em 0.45em; font-size: 0.58rem; }
  }
</style>
