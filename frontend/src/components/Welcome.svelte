<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { settings } from '../lib/settings.svelte';
  import { artUrl, atlasCss } from '../render/art';

  let { game, onclose }: { game: GameController; onclose: () => void } = $props();
  const t = $derived(game.t);
  const logo = artUrl('branding/logo_main.webp');
  const exampleReplay = $derived('?' + new URLSearchParams({
    local: '1', lang: game.lang, social: game.social ? '1' : '0', replay: 'true', game: 'nexus49', version: '1',
    mode: 'dynamic', event: '2577', amount: '1000000', currency: 'DEMO',
  }));
  let hide = $state(!settings.data.welcome);

  function play() {
    settings.data.welcome = !hide;
    settings.save();
    onclose();
  }

  function focusOnMount(node: HTMLElement) {
    node.focus();
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      play();
    }
  }
</script>

<div class="backdrop" role="presentation" onkeydown={key}>
  <div class="modal welcome" role="dialog" aria-modal="true" aria-label={t('app.title')} data-testid="welcome">
    <div class="intro">
      {#if logo}<img class="logo" src={logo} alt={t('app.title')} width="640" height="260" />{:else}<h2>{t('app.title')}</h2>{/if}
      <h3>{t('welcome.cores.t')}</h3>
      <p>{t('welcome.cores.d')}</p>
      <div class="actions">
        <button class="btn primary play" data-testid="welcome-play" use:focusOnMount onclick={play}>{t('welcome.play')}</button>
        {#if __DEMO__ && game.params.local}
          <a class="example" href={exampleReplay}>{t('welcome.example')}</a>
        {/if}
      </div>
      <label class="hide"><input type="checkbox" bind:checked={hide} /> {t('welcome.hide')}</label>
    </div>

    <div class="diagram" aria-hidden="true">
      <span class="nexus" style={atlasCss('H5')}></span>
      <div class="sample">
        <span class="token" style={atlasCss('MC')}><b>50</b></span>
        <span class="op">+</span>
        <span class="token" style={atlasCss('MC')}><b>3</b></span>
        <span class="op">=</span>
        <strong class="sum">×53</strong>
      </div>
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 120;
    display: grid;
    place-items: center;
    padding: 10px;
    background: #070a13bf;
    backdrop-filter: blur(7px);
    overflow: auto;
  }
  .welcome {
    width: min(94vw, 760px);
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, .9fr);
    gap: clamp(10px, 3vw, 32px);
    align-items: center;
    padding: clamp(13px, 3.2vw, 34px);
    border: 1px solid #6b668e;
    border-radius: 16px;
    background: linear-gradient(140deg, #1d2740 0%, #13182b 55%, #1d1630 100%);
    box-shadow: 0 34px 86px #000b, inset 0 1px #e6deff25;
    animation: rise .34s cubic-bezier(.2,.8,.25,1) both;
  }
  .intro { min-width: 0; }
  .logo { display: block; width: min(220px, 82%); height: auto; margin: -5px 0 8px; }
  h2 { font-family: var(--font-display); }
  h3 { margin: 0; font: 900 clamp(1.05rem, 3vw, 2rem)/1.15 var(--font-display); letter-spacing: .03em; color: #e6d3ff; }
  p { color: #d3ddf2; font-size: clamp(.85rem, 1.65vw, 1.04rem); line-height: 1.4; margin: 10px 0 17px; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .actions .play {
    padding: .8em 1.3em; border-image: none; border: 1px solid #efe3ff;
    border-radius: 7px; color: #1b142b; font-weight: 900;
    background: linear-gradient(145deg, #f3e8ff, #be97f0);
  }
  .example { color: #e1ccff; text-underline-offset: .25em; font-size: .89rem; }
  .hide { display: flex; align-items: center; gap: 5px; margin-top: 12px; font-size: .75rem; color: #bac0d7; }
  .diagram {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    aspect-ratio: 1.05; max-height: 350px; border-radius: 12px; overflow: hidden;
    border: 1px solid #6c5498;
    background: radial-gradient(ellipse at 50% 33%, #624a8e90, #231c41 52%, #100e20 88%);
  }
  .nexus { width: min(61%, 190px); aspect-ratio: 1; filter: drop-shadow(0 7px 10px #0e0a1c); }
  .sample { display: flex; justify-content: center; align-items: center; gap: clamp(3px, 1vw, 12px); width: 100%; }
  .token { position: relative; width: min(17%, 47px); aspect-ratio: 1; display: grid; place-items: center; font: 500 .85rem var(--font-mono); }
  .token b { position: relative; color: #fff; }
  .op { color: #b7a9cd; }
  .sum { font: 900 clamp(.92rem, 2.7vw, 1.5rem) var(--font-display); color: #e9cfff; }
  @keyframes rise { from { opacity: 0; transform: translateY(9px); } }
  @media (max-width: 520px) {
    .welcome { display: flex; flex-direction: column-reverse; gap: 10px; align-items: stretch; }
    .diagram { width: 100%; aspect-ratio: 1.85; max-height: 190px; }
    .nexus { width: min(31%, 104px); }
    .logo { display: none; }
    .actions .play { min-height: 40px; }
  }
  @media (max-height: 440px) and (orientation: landscape) {
    .diagram { max-height: 170px; }
    .logo { display: none; }
    p { margin: 5px 0 8px; }
    .hide { margin-top: 6px; }
  }
</style>
