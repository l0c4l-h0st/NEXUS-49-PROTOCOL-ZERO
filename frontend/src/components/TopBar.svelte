<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { settings } from '../lib/settings.svelte';
  import { ui } from '../lib/ui.svelte';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import Icon from './Icon.svelte';
  import { artUrl } from '../render/art';
  const emblem = artUrl('branding/favicon.png');
  let { game }: { game: GameController | null } = $props();

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
</script>

<header class="top">
  <div class="logo" aria-label="NEXUS 49 Protocol Zero">
    {#if emblem}<img src={emblem} alt="" width="44" height="44" />{/if}
    <span class="wordmark"><span class="n">NEXUS <b>49</b></span><span class="sub">PROTOCOL ZERO</span></span>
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
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
    padding: 10px clamp(12px, 3vw, 46px);
    border-bottom: 1px solid var(--edge);
    background: linear-gradient(90deg, #121a2a, #080c16 47%, #111a2b);
  }
  .logo { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
  .logo img { width: 40px; height: 40px; object-fit: contain; }
  .wordmark { display: grid; gap: 2px; }
  .n { font: 900 1.24rem/1 var(--font-display); letter-spacing: .035em; color: var(--white); }
  .n b { color: #85d9ff; }
  .sub { color: var(--muted); font-size: .64rem; letter-spacing: .24em; }
  .level {
    display: flex;
    align-items: center;
    gap: 9px;
    border: 1px solid color-mix(in srgb, var(--accent) 25%, #222b3c);
    background: color-mix(in srgb, var(--accent) 7%, #0d1421);
    border-radius: 6px;
    padding: 7px 12px;
    letter-spacing: .16em;
    color: var(--white);
    font-size: .77rem;
    white-space: nowrap;
  }
  .level::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
  .actions { display: flex; justify-content: end; gap: 6px; }
  .actions :global(.btn) { border-image: none; background: #111a29; border: 1px solid var(--edge); border-radius: 7px; }
  .actions :global(.btn.icon) { width: 34px; height: 34px; }
  @media (max-width: 600px) {
    .top { grid-template-columns: 1fr auto; padding: 6px 8px; gap: 5px; }
    .level { grid-row: 2; grid-column: 1 / -1; justify-self: center; padding: 3px 9px; font-size: .65rem; }
    .logo { gap: 5px; }
    .logo img { width: 31px; height: 31px; }
    .n { font-size: 1rem; }
    .sub { font-size: .51rem; }
    .actions { gap: 4px; }
    .actions :global(.btn.icon) { width: 31px; height: 31px; }
    .actions :global(.btn:not(.icon)) { font-size: .62rem; }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .top { grid-template-columns: 1fr auto 1fr; padding: 3px 8px; }
    .sub { display: none; }
    .level { grid-row: 1; grid-column: 2; font-size: .64rem; padding: 3px 6px; }
    .actions :global(.btn) { padding: 0.3em 0.55em; font-size: 0.65rem; }
    .actions :global(.btn.icon) { width: 25px; height: 25px; padding: 0; }
    .logo img { width: 25px; height: 25px; }
  }
</style>
