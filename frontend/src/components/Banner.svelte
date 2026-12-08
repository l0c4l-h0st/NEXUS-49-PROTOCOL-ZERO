<script lang="ts">
  import { ui } from '../lib/ui.svelte';
</script>

<div class="wrap" aria-live="assertive">
  {#if ui.banner}
    {#key ui.banner.id}
      <div class="banner {ui.banner.tone ?? ''}" class:plated={ui.banner.tone === 'end'} data-level={ui.level}>
        <div class="title">{ui.banner.title}</div>
        {#if ui.banner.detail}<div class="detail">{ui.banner.detail}</div>{/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .wrap {
    position: absolute;
    top: 12%;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    pointer-events: none;
    z-index: 10;
  }
  .banner {
    padding: 10px 26px;
    background: rgba(4, 8, 18, 0.9);
    border: 1px solid var(--accent);
    border-left: 4px solid var(--accent);
    text-align: center;
    animation: in 0.18s ease-out;
    box-shadow: 0 0 30px color-mix(in srgb, var(--accent) 35%, transparent);
  }
  .title {
    font-family: var(--font-display);
    font-weight: 900;
    letter-spacing: 0.16em;
    font-size: clamp(0.9rem, 2.6vw, 1.6rem);
  }
  .detail { color: var(--lime); font-size: 1rem; margin-top: 2px; letter-spacing: 0.1em; }
  .system { border-color: var(--magenta); }
  .energy { border-color: var(--orange); }
  .mult .title { color: var(--lime); font-size: clamp(1.4rem, 4vw, 2.4rem); }
  .rewrite { border-color: var(--scarlet); background: rgba(0, 0, 0, 0.92); }
  /* end of the free spins: the level's ray plate around a dark pool that keeps the text readable */
  .plated {
    --plate: url('../assets/art/ui/fs_end_plate_base.webp');
    width: min(70vw, 460px, 100vh);
    aspect-ratio: 16 / 9;
    display: flex;
    flex-direction: column;
    justify-content: center;
    border: none;
    background:
      var(--plate) center / contain no-repeat,
      radial-gradient(ellipse 50% 42% at center, rgba(4, 8, 18, 0.94) 0 55%, rgba(4, 8, 18, 0) 100%);
    box-shadow: none;
  }
  .plated .title { color: var(--accent); text-shadow: 0 0 18px color-mix(in srgb, var(--accent) 60%, transparent); }
  .plated[data-level='breach'] { --plate: url('../assets/art/ui/fs_end_plate_breach.webp'); }
  .plated[data-level='overclock'] { --plate: url('../assets/art/ui/fs_end_plate_overclock.webp'); }
  .plated[data-level='collapse'] { --plate: url('../assets/art/ui/fs_end_plate_collapse.webp'); }
  .plated[data-level='protocol'] { --plate: url('../assets/art/ui/fs_end_plate_protocol.webp'); }
  @keyframes in { from { transform: scale(0.92); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .banner { animation: none; } }
</style>
