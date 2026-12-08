<script lang="ts">
  import { ui } from '../lib/ui.svelte';
</script>

<div class="wrap" aria-live="assertive">
  {#if ui.banner}
    {#key ui.banner.id}
      <div class="banner {ui.banner.tone ?? ''}">
        <div class="title">{ui.banner.title}</div>
        {#if ui.banner.detail}<div class="detail">{ui.banner.detail}</div>{/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .wrap {
    position: absolute;
    top: 9%;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
    pointer-events: none;
    z-index: 10;
    padding: 0 4%;
  }
  /* title: what happened; detail: its concrete effect, in one sentence */
  .banner {
    --tone: var(--accent);
    max-width: 100%;
    padding: 10px 22px 11px;
    background: linear-gradient(180deg, rgba(8, 13, 26, 0.97), rgba(3, 6, 14, 0.97));
    border: 1px solid color-mix(in srgb, var(--tone) 70%, transparent);
    border-left: 4px solid var(--tone);
    border-radius: 6px;
    text-align: center;
    animation: in 0.22s ease-out;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.6), 0 0 26px color-mix(in srgb, var(--tone) 30%, transparent);
  }
  .title {
    font-family: var(--font-display);
    font-weight: 900;
    letter-spacing: 0.14em;
    font-size: clamp(0.85rem, 2.4vw, 1.45rem);
    color: var(--tone);
    text-shadow: 0 0 12px color-mix(in srgb, var(--tone) 50%, transparent);
  }
  .detail {
    margin-top: 4px;
    color: var(--white);
    font-size: clamp(0.78rem, 1.8vw, 1.02rem);
    line-height: 1.3;
  }
  .system { --tone: var(--magenta); }
  .energy { --tone: var(--orange); }
  .rewrite { --tone: var(--scarlet); }
  .bonus { --tone: var(--lime); }
  .mult .title { color: var(--lime); font-size: clamp(1.4rem, 4vw, 2.4rem); }
  @keyframes in { from { transform: translateY(-8px) scale(0.96); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .banner { animation: none; } }
</style>
