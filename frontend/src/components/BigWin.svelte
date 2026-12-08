<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { audio } from '../lib/audio';
  import { GAME } from '../lib/gameData';
  let { game }: { game: GameController } = $props();

  // Tiers in multiples of the base bet (book units: 100 = 1x).
  const TIERS = [
    { x: GAME.maxWinX, key: 'win.max' },
    { x: 2000, key: 'win.legendary' },
    { x: 500, key: 'win.epic' },
    { x: 100, key: 'win.mega' },
    { x: 20, key: 'win.big' },
  ];
  let shown = $state<{ key: string; amount: number } | null>(null);
  let lastIndex = -1;

  $effect(() => {
    const v = game.player.view;
    if (v.finished && v.eventIndex !== lastIndex) {
      lastIndex = v.eventIndex;
      const tier = TIERS.find((t) => v.final >= t.x * 100);
      if (tier) {
        shown = { key: tier.key, amount: v.final };
        audio.play(tier.key === 'win.max' ? 'maxwin' : 'bigwin');
        setTimeout(() => (shown = null), 2600);
      }
    }
  });
</script>

{#if shown}
  <button class="bigwin tier-{shown.key.slice(4)}" class:max={shown.key === 'win.max'} onclick={() => (shown = null)} aria-live="assertive">
    <span class="plate" aria-hidden="true"></span>
    {#if shown.key === 'win.max'}<span class="plate cap" aria-hidden="true"></span>{/if}
    <span class="title">{game.t(shown.key)}</span>
    <span class="amount">{game.fmtBook(shown.amount)}</span>
    <span class="x">{(shown.amount / 100).toLocaleString('en-US')}×</span>
  </button>
{/if}

<style>
  .bigwin {
    position: absolute;
    inset: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: radial-gradient(circle, rgba(139, 53, 255, 0.45), rgba(2, 4, 10, 0.9));
    border: none;
  }
  .bigwin.max { background: radial-gradient(circle, rgba(255, 31, 61, 0.5), rgba(0, 0, 0, 0.95)); }
  .bigwin > span:not(.plate) { position: relative; }
  /* illustrated burst behind the text (one per tier; the cap adds the lock plate) */
  .plate {
    position: absolute;
    inset: 0;
    background: url('../assets/art/ui/win_plate_big.webp') center / contain no-repeat;
    pointer-events: none;
    animation: burst 0.5s ease-out;
  }
  .tier-mega .plate { background-image: url('../assets/art/ui/win_plate_mega.webp'); }
  .tier-epic .plate { background-image: url('../assets/art/ui/win_plate_epic.webp'); }
  .tier-legendary .plate { background-image: url('../assets/art/ui/win_plate_legendary.webp'); }
  .tier-max .plate { background-image: url('../assets/art/ui/win_plate_max.webp'); }
  .tier-max .plate.cap { background-image: url('../assets/art/ui/win_plate_cap.webp'); }
  @keyframes burst { from { transform: scale(0.7); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .plate { animation: none; } }
  .title { font-family: var(--font-display); font-weight: 900; font-size: clamp(1.8rem, 6vw, 4rem); letter-spacing: 0.12em; color: var(--lime); text-shadow: 0 0 24px var(--lime); }
  .max .title { color: var(--white); text-shadow: 0 0 30px var(--scarlet); }
  .amount { font-family: var(--font-display); font-size: clamp(1.2rem, 4vw, 2.4rem); color: var(--white); }
  .x { color: var(--muted); }
</style>
