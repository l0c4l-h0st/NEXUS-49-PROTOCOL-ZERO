<script lang="ts">
  // Jurisdiction options: session timer, net position and RTP display.
  import { onMount } from 'svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { GAME } from '../lib/gameData';
  let { game }: { game: GameController } = $props();
  let now = $state(Date.now());
  onMount(() => {
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(id);
  });
  const j = $derived(game.jurisdiction);
  const elapsed = $derived(() => {
    const s = Math.max(0, Math.floor((now - game.sessionStart) / 1000));
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  });
  const rtp = $derived(GAME.modes.find((m) => m.name === game.mode)?.rtp ?? 0);
  const net = $derived(game.netPosition);
</script>

{#if game.sessionStart && (j.displaySessionTimer || j.displayNetPosition || j.displayRTP)}
  <div class="session" role="status" aria-label="Session" data-testid="session-info">
    {#if j.displaySessionTimer}<span>{game.t('session.time')} {elapsed()}</span>{/if}
    {#if j.displayNetPosition}<span class:neg={net < 0n}>{game.t('session.net')} {net < 0n ? '−' : '+'}{game.fmt(net < 0n ? -net : net, true)}</span>{/if}
    {#if j.displayRTP}<span>RTP {(rtp * 100).toFixed(2)}%</span>{/if}
  </div>
{/if}

<style>
  .session {
    grid-row: 3;
    display: flex;
    gap: 14px;
    justify-content: center;
    font-size: 0.66rem;
    letter-spacing: 0.06em;
    color: var(--muted);
    padding: 2px 8px;
    background: rgba(8, 11, 20, 0.85);
    border-bottom: 1px solid #16213b;
  }
  .neg { color: var(--orange); }
</style>
