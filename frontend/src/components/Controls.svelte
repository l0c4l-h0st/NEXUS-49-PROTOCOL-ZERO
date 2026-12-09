<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { audio } from '../lib/audio';
  import { ui } from '../lib/ui.svelte';
  import CountUp from './CountUp.svelte';
  let { game }: { game: GameController } = $props();

  const busy = $derived(game.phase !== 'idle');
  const cost = $derived(game.realCost(game.mode));
  const settled = $derived(game.phase === 'idle' && game.player.view.finished);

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
    {#if settled && game.lastRoundPrice > 100}
      <div class="sub">{game.t('round.cost')} · {game.fmt(game.lastRoundCost, true)}</div>
    {:else if game.boost}<div class="sub">{game.t('features.realCost')}: {game.fmt(cost, true)}</div>{/if}
  </div>

  <div class="cell">
    <div class="label">{game.t(settled ? 'round.return' : 'label.win')}</div>
    <div class="value win" class:profit={settled && game.lastRoundNet > 0n} data-testid="win" data-win-target>
      <CountUp
        value={game.player.view.roundWin + game.player.view.spinBase}
        format={(a) => game.fmtBook(a)}
        instant={game.phase !== 'playing' && game.phase !== 'replay-playing'}
      />
    </div>
    {#if settled}
      <div class="net" data-testid="round-net">{game.t('round.net')} · {game.fmtNet(game.lastRoundNet)}</div>
    {/if}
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
    ><span class="spin-mark" aria-hidden="true"></span><span>{game.phase === 'playing' ? game.t('btn.skip') : game.t('btn.spin')}</span></button>
  </div>
</footer>

<style>
  .controls {
    grid-row: 5;
    width: min(calc(100% - 32px), 1120px);
    margin: 0 auto max(12px, env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr) auto;
    align-items: stretch;
    gap: 8px;
    padding: 8px;
    border-radius: 15px;
    background: linear-gradient(160deg, #182337, #0b111e 54%);
    border: 1px solid #53698876;
    box-shadow: 0 16px 38px #000b, inset 0 1px #ffffff12;
  }
  .cell { min-width: 0; }
  .cell:not(.buttons) {
    display: grid;
    align-content: center;
    gap: 3px;
    border-radius: 9px;
    padding: 5px clamp(8px, 1.5vw, 18px);
    background: #080e19b8;
    border: 1px solid #3c537747;
  }
  .value { font-size: clamp(.9rem, 1.8vw, 1.37rem); overflow-wrap: anywhere; }
  .bet-row { display: flex; align-items: center; gap: 7px; }
  .step {
    flex: none;
    width: 30px;
    height: 29px;
    padding: 0;
    background: #1b2840;
    border: 1px solid var(--edge);
    border-radius: 6px;
    border-image: none;
    font: 1.08rem var(--font-mono);
  }
  .sub { font-size: .65rem; color: #ffac76; }
  .win { color: #c1ccdf; }
  .win.profit { color: #f0ffe4; }
  .net { color: #b6c1d4; font-size: .64rem; line-height: 1.15; }
  .buttons { display: flex; gap: 8px; align-items: stretch; justify-content: flex-end; }
  .buttons .btn { border-image: none; }
  .buttons .btn:not(.spin) {
    background: #151f32;
    border: 1px solid var(--edge);
    border-radius: 9px;
    padding: 0 13px;
    font: .78rem var(--font-mono);
  }
  .buttons .spin {
    gap: 10px;
    align-self: stretch;
    min-width: 136px;
    min-height: 55px;
    padding: 0 16px;
    border: 1px solid color-mix(in srgb, white 50%, var(--accent));
    border-radius: 9px;
    background: linear-gradient(150deg, #e6f4ff 4%, color-mix(in srgb, var(--accent) 58%, #b4e3ff));
    color: #091525;
    font-size: .90rem;
    font-weight: 900;
    box-shadow: inset 0 1px #fff, 0 5px 16px #0008;
    transition: filter .16s ease, transform .16s ease;
  }
  .buttons .spin.playing { background: #1a2a3e; color: #e8f4ff; border-color: #597798; box-shadow: inset 0 1px #ffffff26; }
  .spin:hover:not(:disabled) { filter: brightness(1.09); }
  .spin:active:not(:disabled) { transform: translateY(2px); }
  .spin-mark {
    position: relative; display: block; flex: none; width: 16px; height: 16px;
    border: 1.8px solid currentColor; border-left-color: transparent; border-radius: 50%;
  }
  .spin-mark::after {
    content: ''; position: absolute; width: 0; height: 0; left: -2px; top: -1px;
    border-left: 5px solid currentColor; border-bottom: 5px solid transparent;
  }
  .spin.playing .spin-mark {
    width: 13px; height: 12px; border-radius: 0; border: 0;
    background: currentColor;
    clip-path: polygon(0 0,28% 0,28% 36%,100% 0,100% 100%,28% 64%,28% 100%,0 100%);
    transform: scaleX(-1);
  }
  .spin.playing .spin-mark::after { display: none; }
  @media (orientation: portrait) {
    .controls {
      width: calc(100% - 16px); margin-bottom: max(8px, env(safe-area-inset-bottom));
      grid-template-columns: minmax(0,1.05fr) minmax(0,1.3fr) minmax(0,1fr);
      gap: 5px; padding: 6px;
    }
    .cell:not(.buttons) { padding: 5px 6px; }
    .value { font-size: clamp(.76rem, 3.2vw, 1.1rem); }
    .bet-row { gap: 4px; justify-content: space-between; }
    .step { width: 22px; height: 24px; }
    .buttons { grid-column: 1 / -1; gap: 6px; }
    .buttons .spin { flex: 1; min-height: 44px; }
    .buttons .btn:not(.spin) { min-width: 64px; }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .controls { width: calc(100% - 8px); margin-bottom: 4px; padding: 4px; gap: 4px; border-radius: 9px; }
    .cell:not(.buttons) { padding: 3px 4px; gap: 0; }
    .label { font-size: .56rem; }
    .value { font-size: .76rem; }
    .bet-row { gap: 3px; }
    .step { width: 20px; height: 21px; font-size: .85rem; }
    .buttons { gap: 4px; }
    .buttons .spin { min-width: 65px; min-height: 32px; font-size: .68rem; padding: 0 7px; gap: 4px; }
    .buttons .btn:not(.spin) { font-size: .64rem; padding: 0 6px; }
    .spin-mark { width: 12px; height: 12px; }
  }
</style>
