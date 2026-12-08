<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { settings } from '../lib/settings.svelte';
  import { ui } from '../lib/ui.svelte';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import Icon from './Icon.svelte';
  import { artUrl } from '../render/art';
  const logo = artUrl('branding/logo_main.webp');
  let { game }: { game: GameController | null } = $props();

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
</script>

<header class="top">
  <div class="logo" aria-label="NEXUS 49 Protocol Zero">
    {#if logo}
      <img src={logo} alt="NEXUS 49 — PROTOCOL ZERO" width="720" height="240" />
    {:else}
      <span class="n">NEXUS</span><span class="num">49</span><span class="sub">// PROTOCOL ZERO</span>
    {/if}
  </div>
  <div class="level" aria-live="polite">{LEVEL_TITLES[ui.level]}</div>
  <nav class="actions">
    {#if game}
      <button class="btn" onclick={() => (ui.panel = 'rules')}>{game.t('btn.rules')}</button>
      <button class="btn icon" onclick={() => (ui.panel = 'settings')} aria-label={game.t('btn.settings')}><Icon name="settings" /></button>
      <button
        class="btn icon"
        aria-pressed={settings.data.sound}
        aria-label={game.t('settings.sound')}
        onclick={() => {
          settings.data.sound = !settings.data.sound;
          settings.save();
        }}><Icon name={settings.data.sound ? 'sound' : 'mute'} /></button
      >
      {#if !game.jurisdiction.disabledFullscreen}
        <button class="btn icon" aria-label="Fullscreen" onclick={fullscreen}><Icon name="fullscreen" /></button>
      {/if}
    {/if}
  </nav>
</header>

<style>
  .top {
    grid-row: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 12px;
    border-bottom: 1px solid #16213b;
    background: rgba(8, 11, 20, 0.85);
  }
  .logo img {
    display: block;
    height: 34px;
    width: auto;
  }
  .logo {
    font-family: var(--font-display);
    font-weight: 900;
    letter-spacing: 0.08em;
    white-space: nowrap;
  }
  .n { color: var(--white); }
  .num { color: var(--magenta); margin-left: 4px; text-shadow: 0 0 10px var(--magenta); }
  .sub { color: var(--accent); font-size: 0.65rem; margin-left: 8px; letter-spacing: 0.2em; }
  .level {
    font-family: var(--font-display);
    letter-spacing: 0.3em;
    color: var(--accent);
    font-size: 0.8rem;
    text-shadow: 0 0 8px var(--accent);
  }
  .actions { display: flex; gap: 6px; }
  @media (max-width: 600px) {
    .sub, .level { display: none; }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .top { padding: 3px 8px; }
    .sub { display: none; }
    .level { font-size: 0.65rem; }
    .actions :global(.btn) { padding: 0.3em 0.55em; font-size: 0.65rem; }
    .actions :global(.btn.icon) { padding: 0; }
    .logo img { height: 24px; }
  }
</style>
