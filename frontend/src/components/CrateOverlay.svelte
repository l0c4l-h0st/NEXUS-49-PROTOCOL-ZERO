<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { ui } from '../lib/ui.svelte';
  let { game }: { game: GameController } = $props();

  const crate = $derived(ui.crate);

  function prizeText(): string {
    const p = crate!.ev.prize;
    if (p.type === 'mult') return game.t('crate.prize.mult', { n: p.value ?? 0 });
    if (p.type === 'spins') return game.t('crate.prize.spins', { n: p.value ?? 0 });
    if (p.type === 'wilds') return game.t('crate.prize.wilds', { n: p.value ?? 0 });
    return game.t('crate.prize.transform', { from: p.from ?? '', to: p.to ?? '' });
  }

  function pick(i: number) {
    if (!crate || crate.picked !== null) return;
    crate.picked = i;
    const c = crate;
    setTimeout(() => c.resolve(), 1300);
  }
</script>

{#if crate}
  <div class="overlay" role="dialog" aria-modal="true" aria-label={game.t('crate.title')}>
    <h3>{game.t('crate.title')}</h3>
    <p class="hint">{game.t('crate.pick')}</p>
    <div class="crates">
      {#each Array(crate.ev.choices) as _, i}
        <button
          class="crate"
          class:open={crate.picked === i}
          class:closed={crate.picked !== null && crate.picked !== i}
          disabled={crate.picked !== null}
          onclick={() => pick(i)}
          aria-label="Crate {i + 1}"
        >
          {#if crate.picked === i}
            <span class="prize">{prizeText()}</span>
          {:else}
            <span class="lock">{crate.picked === null ? '?' : 'ENCRYPTED'}</span>
          {/if}
        </button>
      {/each}
    </div>
    <p class="note">{game.t('crate.note')}</p>
  </div>
{/if}

<style>
  .overlay {
    --sealed-crate: url('../assets/art/symbols/crate_big.webp');
    --opened-crate: url('../assets/art/symbols/crate_big_open.webp');
    --crate-highlight: var(--lime);
    position: absolute;
    inset: 8% 6%;
    background: rgba(3, 6, 14, 0.94);
    border: 1px solid var(--accent);
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    z-index: 20;
    padding: 16px;
  }
  :global(.shell.protocol) .overlay {
    --sealed-crate: url('../assets/art/symbols/crate_big_pz.webp');
    --opened-crate: url('../assets/art/symbols/crate_big_open_pz.webp');
    --crate-highlight: #ffe3e8;
    background: #100e0ff5;
  }
  h3 { margin: 0; font-family: var(--font-display); letter-spacing: 0.2em; color: var(--crate-highlight); }
  .hint { margin: 0; color: var(--white); }
  .crates { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
  .crate {
    width: clamp(80px, 16vw, 130px);
    aspect-ratio: 1;
    background: var(--sealed-crate) center / 92% no-repeat, linear-gradient(160deg, #242932, #101216);
    border: 2px solid #9fb4d0;
    border-radius: 10px;
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-weight: 900;
  }
  .crate:hover:not(:disabled) { border-color: var(--crate-highlight); box-shadow: 0 0 16px var(--crate-highlight); }
  .crate.open {
    border-color: var(--crate-highlight);
    box-shadow: 0 0 24px var(--crate-highlight);
    background-image: var(--opened-crate), linear-gradient(160deg, #242932, #101216);
  }
  .lock, .prize { background: rgba(3, 6, 14, 0.82); border-radius: 6px; padding: 2px 8px; }
  .crate.closed { opacity: 0.35; }
  .lock { font-size: 1.6rem; color: var(--muted); }
  .closed .lock { font-size: 0.65rem; letter-spacing: 0.12em; }
  .prize { color: var(--crate-highlight); font-size: 0.9rem; text-align: center; padding: 4px; }
  .note { max-width: 520px; text-align: center; font-size: 0.72rem; color: var(--muted); margin: 0; }
</style>
