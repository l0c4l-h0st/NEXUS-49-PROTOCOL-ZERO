<script lang="ts">
  import { untrack } from 'svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { audio } from '../lib/audio';
  import { GAME } from '../lib/gameData';
  import { settings } from '../lib/settings.svelte';
  import { ui, type BigWinState } from '../lib/ui.svelte';
  import { BIG_WIN_FACTOR } from '../lib/presenter';
  let { game }: { game: GameController } = $props();

  // Tiers use the actual round cost. The maximum is the game's fixed base-bet cap.
  const TIERS = [
    { x: BIG_WIN_FACTOR, key: 'win.big', cls: 'big' },
    { x: 100, key: 'win.mega', cls: 'mega' },
    { x: 500, key: 'win.epic', cls: 'epic' },
    { x: 2000, key: 'win.legendary', cls: 'legendary' },
    { x: GAME.maxWinX, key: 'win.max', cls: 'max' },
  ];
  const threshold = (t: (typeof TIERS)[number], price: number) => t.cls === 'max' ? t.x * 100 : t.x * price;
  const tierOf = (amount: number, price: number) => {
    let i = 0;
    TIERS.forEach((t, k) => {
      if (amount >= threshold(t, price)) i = k;
    });
    return i;
  };

  let current = $state<BigWinState | null>(null);
  let shown = $state(0);
  let tier = $state(0);
  let counting = $state(false);
  let burst = $state(0);
  let raf = 0;
  let holdTimer = 0;

  const still = $derived(settings.data.reducedMotion);
  const speed = () => [1, 2, 4][settings.data.turbo] ?? 1;

  /** Count from 0 to the amount, one segment per tier: each tier is reached in turn. */
  function start(bw: BigWinState) {
    current = bw;
    shown = Math.min(bw.amount, threshold(TIERS[0], bw.price));
    tier = 0;
    counting = true;
    burst++;
    if (still) {
      tier = tierOf(bw.amount, bw.price);
      audio.play(TIERS[tier].cls === 'max' ? 'maxwin' : 'bigwin');
      finish(false);
      return;
    }
    audio.play('bigwin');
    const a = bw.amount;
    const bounds = [shown, ...TIERS.slice(1).map((t) => threshold(t, bw.price)).filter((v) => v < a), a];
    const full = 1500 / speed();
    const durs = bounds.slice(1).map((b, i) => {
      const next = TIERS[i + 1] ? threshold(TIERS[i + 1], bw.price) : b;
      const frac = Math.min(1, (b - bounds[i]) / Math.max(1, next - bounds[i]));
      return Math.max(500 / speed(), full * frac);
    });
    const total = durs.reduce((x, y) => x + y, 0);
    const t0 = performance.now();
    const step = (now: number) => {
      if (current?.id !== bw.id) return;
      if (game.skipping) return finish(true);
      let el = now - t0;
      if (el >= total) return finish(false);
      let i = 0;
      while (i < durs.length - 1 && el > durs[i]) el -= durs[i++];
      const k = Math.min(1, el / durs[i]);
      shown = Math.round(bounds[i] + (bounds[i + 1] - bounds[i]) * (1 - (1 - k) * (1 - k)));
      const nt = tierOf(shown, bw.price);
      if (nt !== tier) levelUp(nt);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function levelUp(nt: number) {
    tier = nt;
    burst++;
    audio.play(TIERS[nt].cls === 'max' ? 'maxwin' : 'bigwin');
  }

  /** End of the count (or skipped): show the total, then close after a moment. */
  function finish(skipped: boolean) {
    const bw = current;
    if (!bw) return;
    cancelAnimationFrame(raf);
    shown = bw.amount;
    const nt = tierOf(bw.amount, bw.price);
    if (nt !== tier) levelUp(nt);
    counting = false;
    clearTimeout(holdTimer);
    const ms = skipped || bw.auto ? 1400 / speed() : 2600;
    holdTimer = window.setTimeout(close, ms);
  }

  function close() {
    const bw = current;
    cancelAnimationFrame(raf);
    clearTimeout(holdTimer);
    current = null;
    bw?.resolve();
  }

  function tap() {
    if (counting) finish(true);
    else close();
  }

  $effect(() => {
    const bw = ui.bigWin;
    untrack(() => {
      if (bw && bw.id !== current?.id) start(bw);
      if (!bw && current) {
        cancelAnimationFrame(raf);
        clearTimeout(holdTimer);
        current = null;
      }
    });
  });

  $effect(() => () => {
    cancelAnimationFrame(raf);
    clearTimeout(holdTimer);
  });

  /** A burst of particles each time a tier is reached. */
  function sparks(n: number) {
    return Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2;
      const d = 30 + Math.random() * 45;
      return {
        dx: `${Math.cos(a) * d}vmin`,
        dy: `${Math.sin(a) * d}vmin`,
        s: `${0.5 + Math.random() * 1.1}`,
        delay: `${Math.random() * 120}ms`,
      };
    });
  }
</script>

{#if current}
  {@const tr = TIERS[tier]}
  <button class="bigwin tier-{tr.cls}" class:max={tr.cls === 'max'} onclick={tap} aria-live="assertive" data-testid="bigwin">
    {#key burst}
      <span class="plate" aria-hidden="true"></span>
      {#if tr.cls === 'max'}<span class="plate cap" aria-hidden="true"></span>{/if}
      {#if !still && !settings.data.reducedFlash}
        <span class="sparks" aria-hidden="true">
          {#each sparks(tier >= 3 ? 40 : 26) as p}
            <i style="--dx: {p.dx}; --dy: {p.dy}; --s: {p.s}; animation-delay: {p.delay}"></i>
          {/each}
        </span>
      {/if}
      <span class="title">{game.t(tr.key)}</span>
    {/key}
    <span class="amount">{game.fmtBook(shown)}</span>
    <span class="x">{(shown / current.price).toLocaleString(game.lang, { maximumFractionDigits: 1 })}× {game.t('round.cost')}</span>
    <span class="ladder" aria-hidden="true">
      {#each TIERS as t, i}
        {#if current.amount >= threshold(t, current.price)}<span class:on={i <= tier}></span>{/if}
      {/each}
    </span>
    {#if counting}<span class="skip">{game.t('win.skip')}</span>{/if}
  </button>
{/if}

<style>
  .bigwin {
    --tier: var(--lime);
    position: absolute;
    inset: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    overflow: hidden;
    background: radial-gradient(circle, color-mix(in srgb, var(--tier) 28%, transparent), rgba(2, 4, 10, 0.92) 70%);
    border: none;
    transition: background 0.4s;
  }
  .tier-mega { --tier: var(--cyan); }
  .tier-epic { --tier: var(--violet); }
  .tier-legendary { --tier: var(--orange); }
  .tier-max { --tier: var(--scarlet); }
  .bigwin > span:not(.plate):not(.sparks) { position: relative; }
  /* illustrated burst behind the text (one per tier; the cap adds the lock plate) */
  .plate {
    position: absolute;
    inset: 0;
    background: url('../assets/art/ui/win_plate_big.webp') center / contain no-repeat;
    pointer-events: none;
    animation: burst 0.55s cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  .tier-mega .plate { background-image: url('../assets/art/ui/win_plate_mega.webp'); }
  .tier-epic .plate { background-image: url('../assets/art/ui/win_plate_epic.webp'); }
  .tier-legendary .plate { background-image: url('../assets/art/ui/win_plate_legendary.webp'); }
  .tier-max .plate { background-image: url('../assets/art/ui/win_plate_max.webp'); }
  .tier-max .plate.cap { background-image: url('../assets/art/ui/win_plate_cap.webp'); }
  @keyframes burst { from { transform: scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
  .sparks { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; }
  .sparks i {
    position: absolute;
    width: 8px;
    height: 8px;
    margin: -4px;
    background: var(--tier);
    box-shadow: 0 0 10px var(--tier);
    transform: scale(var(--s));
    opacity: 0;
    animation: spark 1s ease-out forwards;
  }
  .sparks i:nth-child(3n) { background: var(--white); }
  @keyframes spark {
    0% { transform: translate(0, 0) scale(var(--s)); opacity: 1; }
    100% { transform: translate(var(--dx), var(--dy)) scale(0); opacity: 0; }
  }
  .title {
    font-family: var(--font-display);
    font-weight: 900;
    font-size: clamp(1.8rem, 6vw, 4rem);
    letter-spacing: 0.12em;
    color: var(--white);
    text-shadow: 0 0 24px var(--tier), 0 0 4px var(--tier);
    animation: burst 0.45s cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  .amount {
    font-family: var(--font-display);
    font-weight: 900;
    font-size: clamp(1.4rem, 5vw, 3rem);
    color: var(--lime);
    text-shadow: 0 0 16px rgba(185, 255, 53, 0.5);
    font-variant-numeric: tabular-nums;
  }
  .x { color: var(--white); opacity: 0.75; font-variant-numeric: tabular-nums; }
  .ladder { display: flex; gap: 6px; margin-top: 6px; }
  .ladder span { width: 26px; height: 5px; border-radius: 3px; background: #24324f; transition: background 0.3s; }
  .ladder span.on { background: var(--tier); box-shadow: 0 0 8px var(--tier); }
  .skip { position: absolute !important; bottom: 6%; font-size: 0.68rem; letter-spacing: 0.14em; color: var(--muted); }
  @media (prefers-reduced-motion: reduce) { .plate, .title { animation: none; } }
</style>
