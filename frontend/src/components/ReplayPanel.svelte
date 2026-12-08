<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { modeLabel } from '../lib/gameData';
  let { game }: { game: GameController } = $props();
  const info = $derived(game.replayInfo);
  const realCost = $derived(info ? (info.amount * BigInt(Math.round(info.cost * 100))) / 100n : 0n);
</script>

<footer class="replay" aria-label={game.t('replay.title')}>
  <div class="tag">{game.t('replay.title')}</div>
  {#if info}
    <div class="cell">
      <div class="label">{modeLabel(info.mode)} · {game.t('replay.bet')}</div>
      <div class="value">{game.fmt(info.amount, true)}</div>
    </div>
    <div class="cell">
      <div class="label">{game.t('replay.realCost')} ({info.cost}×)</div>
      <div class="value">{game.fmt(realCost, true)}</div>
    </div>
    <div class="cell">
      <div class="label">{game.t('label.win')} ({info.payoutMultiplier}×)</div>
      <div class="value win" data-testid="replay-win">{game.fmtBook(game.player.view.roundWin)}</div>
    </div>
  {/if}
  <div class="cell">
    {#if game.phase === 'replay-ready'}
      <button class="btn primary" data-testid="replay-play" onclick={() => game.playReplay()}>{game.t('btn.play')}</button>
    {:else if game.phase === 'replay-done'}
      <button class="btn primary" data-testid="replay-again" onclick={() => game.playReplay()}>{game.t('btn.playAgain')}</button>
    {:else if game.phase === 'replay-playing'}
      <button class="btn" onclick={() => game.requestSkip()}>{game.t('btn.skip')}</button>
    {/if}
  </div>
</footer>

<style>
  .replay {
    grid-row: 5;
    display: flex;
    gap: 14px;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    padding: 8px 12px;
    border-top: 1px solid var(--accent);
    background: rgba(8, 11, 20, 0.95);
  }
  .tag { font-family: var(--font-display); letter-spacing: 0.3em; color: var(--accent); }
  .win { color: var(--lime); }
</style>
