<script lang="ts">
  // Development / local-demo only. Excluded from the production build (see vite.config.ts).
  import type { GameController } from '../lib/controller.svelte';
  import type { LocalDemoRgs } from '../lib/demo/localRgs';
  let { game, transport }: { game: GameController; transport: LocalDemoRgs } = $props();
  let open = $state(false);
  const forced = ['k3', 'k4', 'k5', 'k6', 'wincap', 'bonus'];
  let message = $state('');

  async function force(criteria: string) {
    const mode = game.mode;
    transport.force({ mode, criteria });
    message = `next ${mode}: ${criteria}`;
    open = false;
    await game.spin(mode);
    message = '';
  }

  async function forceFeature(mode: string, criteria: string) {
    transport.force({ mode, criteria });
    open = false;
    await game.spin(mode);
  }
</script>

<div class="dev">
  <button class="btn" onclick={() => (open = !open)} aria-expanded={open}>DEV</button>
  {#if open}
    <div class="box" role="region" aria-label="Developer panel">
      <div class="label">Force next base round ({game.mode})</div>
      <div class="row">
        {#each forced.slice(0, 5) as c}
          <button class="btn" data-testid="force-{c}" disabled={game.phase !== 'idle'} onclick={() => force(c)}>{c}</button>
        {/each}
      </div>
      <div class="label">Force feature</div>
      <div class="row">
        {#each ['breach', 'overclock', 'collapse'] as m}
          <button class="btn" disabled={game.phase !== 'idle'} onclick={() => forceFeature(m, 'bonus')}>{m}</button>
          <button class="btn" disabled={game.phase !== 'idle'} onclick={() => forceFeature(m, 'wincap')}>{m} max</button>
        {/each}
      </div>
      <div class="row">
        <button
          class="btn danger"
          onclick={async () => {
            transport.resetCredits();
            game.balance = (await transport.balance()).amount;
          }}>{game.t('demo.reset')}</button
        >
      </div>
      <p class="small">Forcing picks a showcase book of the chosen criteria from the demo pack. Fictional credits only.</p>
      {#if message}<p class="small">{message}</p>{/if}
    </div>
  {/if}
</div>

<style>
  .dev { position: fixed; left: 50%; top: 4px; transform: translateX(-50%); z-index: 60; display: flex; flex-direction: column; align-items: center; gap: 6px; opacity: 0.85; }
  .dev > :global(.btn) { padding: 0.15em 0.6em; font-size: 0.6rem; }
  .box { background: #0b1222; border: 1px dashed var(--orange); border-radius: 8px; padding: 10px; width: min(92vw, 360px); display: grid; gap: 6px; }
  .row { display: flex; gap: 4px; flex-wrap: wrap; }
  .small { font-size: 0.68rem; color: var(--muted); margin: 0; }
</style>
