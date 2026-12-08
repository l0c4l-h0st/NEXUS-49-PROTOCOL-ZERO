<script lang="ts">
  import { onMount } from 'svelte';
  import { GridRenderer } from './render/renderer';
  import { attractBoard } from './lib/game/board';
  import { GameController } from './lib/controller.svelte';
  import { createPresenter } from './lib/presenter';
  import { readParams } from './lib/params';
  import { HttpRgs } from './lib/rgs/http';
  import type { RgsTransport } from './lib/rgs/types';
  import { RgsError } from './lib/rgs/types';
  import { settings } from './lib/settings.svelte';
  import { audio } from './lib/audio';
  import { ui } from './lib/ui.svelte';
  import { GAME } from './lib/gameData';
  import { THEMES, CSS } from './render/palette';
  import { ART_LEVELS, artUrl, backgroundUrl } from './render/art';
  import TopBar from './components/TopBar.svelte';
  import Hud from './components/Hud.svelte';
  import Controls from './components/Controls.svelte';
  import ProfilePanel from './components/ProfilePanel.svelte';
  import Banner from './components/Banner.svelte';
  import CrateOverlay from './components/CrateOverlay.svelte';
  import BigWin from './components/BigWin.svelte';
  import BonusCard from './components/BonusCard.svelte';
  import RulesPanel from './components/RulesPanel.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import FeatureMenu from './components/FeatureMenu.svelte';
  import ReplayPanel from './components/ReplayPanel.svelte';
  import SessionInfo from './components/SessionInfo.svelte';
  import Welcome from './components/Welcome.svelte';

  const params = readParams(location.search, __DEMO__);
  let stageEl: HTMLDivElement;
  let game = $state<GameController | null>(null);
  let DevPanel = $state<any>(null);
  let demoTransport = $state<any>(null);
  // welcome screen: once per page load, never over a replay or a resumed round
  let welcome = $state(settings.data.welcome);
  const showWelcome = $derived(welcome && !!game && game.phase === 'idle' && !game.params.replay && !game.resumed && game.rounds === 0);

  const renderer = new GridRenderer({
    get speed() {
      return [1, 2, 4][settings.data.turbo];
    },
    get reducedMotion() {
      return settings.data.reducedMotion;
    },
    get reducedFlash() {
      return settings.data.reducedFlash;
    },
    skipping: () => game?.skipping ?? false,
  });

  async function makeTransport(): Promise<RgsTransport> {
    if (__DEMO__ && params.local) {
      const { LocalDemoRgs } = await import('./lib/demo/localRgs');
      const t = new LocalDemoRgs(GAME.modes.map((m) => ({ name: m.name, cost: m.cost })));
      demoTransport = t;
      return t;
    }
    if (!params.rgsUrl) throw new RgsError('ERR_NETWORK', 'missing rgs_url');
    return new HttpRgs(params.rgsUrl, params.sessionID ?? '');
  }

  onMount(() => {
    let disposed = false;
    (async () => {
      await document.fonts?.load?.('900 20px Orbitron').catch(() => {});
      await renderer.init(stageEl);
      renderer.setTheme('base');
      renderer.setBoard(attractBoard());
      let transport: RgsTransport;
      try {
        transport = await makeTransport();
      } catch {
        transport = new HttpRgs('invalid.invalid', '');
      }
      if (disposed) return;
      let g: GameController | null = null;
      const presenter = createPresenter(renderer, (a: number): string => g!.fmtBook(a), (): boolean => g?.skipping ?? false);
      g = new GameController(transport, params, presenter);
      game = g;
      if (__DEV_PANEL__ && demoTransport) {
        DevPanel = (await import('./components/DevPanel.svelte')).default;
      }
      await g.start();
    })();
    return () => {
      disposed = true;
      renderer.destroy();
    };
  });

  $effect(() => {
    audio.enabled = settings.data.sound;
    audio.sfxVolume = settings.data.sfx;
    audio.musicVolume = settings.data.music;
    audio.apply();
    ui.autoCrate = settings.data.turbo > 0 || (game?.autoplayLeft ?? 0) > 0 || !!game?.replayInfo;
  });

  function unlockAudio() {
    audio.unlock();
    audio.music(ui.level);
  }

  function onKey(e: KeyboardEvent) {
    if (!game || e.code !== 'Space' || e.repeat) return;
    const target = e.target as HTMLElement | null;
    if (target && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) return;
    if (ui.panel || game.params.replay) return;
    if (document.querySelector('.modal[aria-modal="true"]')) return; // a confirmation dialog is open
    if (!settings.data.spacebar || game.jurisdiction.disabledSpacebar) return;
    e.preventDefault();
    unlockAudio();
    if (game.phase === 'idle') game.spin();
    else if (game.phase === 'playing') game.requestSkip();
  }

  const theme = $derived(THEMES[ui.level] ?? THEMES.base);

  // Illustrated background: one image per level and orientation (SYSTEM COLLAPSE: one per phase).
  const portraitQuery = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait)') : null;
  let portrait = $state(portraitQuery?.matches ?? false);
  $effect(() => {
    if (!portraitQuery) return;
    const on = (e: MediaQueryListEvent) => (portrait = e.matches);
    portraitQuery.addEventListener('change', on);
    return () => portraitQuery.removeEventListener('change', on);
  });
  const bg = $derived(backgroundUrl(ui.level, portrait, game?.player.view.phase ?? 1));
  const loadingArt = $derived(artUrl(portrait ? 'branding/loading_9x19.webp' : 'branding/loading_16x9.webp'));
  // warm the cache with the bonus backgrounds of this orientation once the game is up
  // (PROTOCOL ZERO is too rare to make every player download it: it loads when reached,
  // behind the level-change flash). The board animates every frame, so the idle
  // callback needs a timeout or it may never run.
  $effect(() => {
    if (!game || game.phase === 'loading') return;
    const o = portrait;
    const levels = ART_LEVELS.filter((l) => l !== 'protocol');
    const urls = [...levels.map((l) => backgroundUrl(l, o)), backgroundUrl('collapse', o, 2), backgroundUrl('collapse', o, 3)];
    const idle = (cb: () => void) =>
      'requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 1500);
    idle(() => urls.forEach((u) => u && (new Image().src = u)));
  });
</script>

<svelte:window onkeydown={onKey} onpointerdown={unlockAudio} />

<div
  class="shell"
  data-phase={game?.phase ?? 'loading'}
  data-rounds={game?.rounds ?? 0}
  class:protocol={ui.level === 'protocol'}
  style="--accent: {CSS(theme.accent)}; --accent-2: {CSS(theme.accent2)};{bg ? ` --bg-art: url('${bg}');` : ''}"
>
  {#if game && game.params.local && !game.params.replay}
    <div class="demo-banner" role="note">{game.t('demo.banner')}</div>
  {/if}

  <TopBar {game} />
  {#if game && !game.params.replay}<SessionInfo {game} />{/if}

  <main class="main">
    {#if game && !game.params.replay}
      <aside class="side left"><ProfilePanel {game} /></aside>
    {/if}
    <section class="stage-wrap" aria-label="Game board">
      <div class="stage" bind:this={stageEl}></div>
      <Banner />
      {#if game}
        <CrateOverlay {game} />
        <BonusCard {game} />
        <BigWin {game} />
      {/if}
      {#if !game || game.phase === 'loading'}
        <div class="boot" role="status" style={loadingArt ? `background-image: url('${loadingArt}')` : ''}>
          <span>{game?.t('loading') ?? 'BOOTING NEXUS TERMINAL…'}</span>
        </div>
      {/if}
    </section>
    {#if game}
      <aside class="side right"><Hud {game} /></aside>
    {/if}
  </main>

  {#if game}
    {#if game.params.replay}
      <ReplayPanel {game} />
    {:else}
      <Controls {game} />
    {/if}

    {#if game.error}
      <div class="toast error" role="alert">
        <span>{game.error}</span>
        {#if game.phase !== 'error'}<button class="btn" onclick={() => game && (game.error = null)}>{game.t('btn.close')}</button>{/if}
      </div>
    {/if}
    {#if game.notice}
      <div class="toast" role="status">{game.notice}</div>
    {/if}

    <!-- win amounts flying from the board to the WIN counter (presenter.ts) -->
    <div class="fx-layer" aria-hidden="true"></div>

    {#if showWelcome}<Welcome {game} onclose={() => (welcome = false)} />{/if}
    {#if ui.panel === 'rules'}<RulesPanel {game} />{/if}
    {#if ui.panel === 'settings'}<SettingsPanel {game} />{/if}
    {#if ui.panel === 'features'}<FeatureMenu {game} />{/if}
    {#if DevPanel && demoTransport}
      <DevPanel {game} transport={demoTransport} />
    {/if}
  {/if}
</div>

<style>
  .shell {
    height: 100%;
    display: grid;
    grid-template-rows: auto auto auto 1fr auto; /* demo banner, top bar, session info, main, controls */
    background:
      radial-gradient(1200px 600px at 50% -10%, color-mix(in srgb, var(--accent) 18%, transparent), transparent),
      var(--bg-art, none) center / cover no-repeat,
      var(--night);
    transition: background-color 0.6s;
  }
  .shell.protocol {
    background:
      radial-gradient(900px 500px at 50% 0%, rgba(255, 31, 61, 0.2), transparent),
      var(--bg-art, none) center / cover no-repeat,
      #000;
  }
  .demo-banner {
    grid-row: 1;
    font-size: 0.7rem;
    text-align: center;
    padding: 3px 8px;
    background: repeating-linear-gradient(45deg, #2a2200, #2a2200 10px, #3a3000 10px, #3a3000 20px);
    color: #ffe680;
    letter-spacing: 0.05em;
  }
  .main {
    grid-row: 4;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(180px, 230px) 1fr minmax(180px, 230px);
    gap: 10px;
    padding: 8px 10px;
  }
  .stage-wrap {
    grid-column: 2;
    grid-row: 1;
    position: relative;
    min-height: 0;
    min-width: 0;
  }
  .side.left {
    grid-column: 1;
    grid-row: 1;
  }
  .side.right {
    grid-column: 3;
    grid-row: 1;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .side {
    min-height: 0;
    overflow: auto;
  }
  .boot {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    letter-spacing: 0.2em;
    color: var(--cyan);
    background: var(--night) center / cover no-repeat;
  }
  .boot span {
    align-self: end;
    margin-bottom: 8%;
    padding: 4px 12px;
    background: rgba(4, 8, 18, 0.8);
    border: 1px solid var(--cyan);
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: 110px;
    transform: translateX(-50%);
    background: #101a2e;
    border: 1px solid var(--cyan);
    padding: 10px 14px;
    border-radius: 8px;
    display: flex;
    gap: 12px;
    align-items: center;
    max-width: min(92vw, 520px);
    z-index: 50;
  }
  .toast.error {
    border-color: var(--scarlet);
  }
  /* portrait phones and tablets: one column */
  @media (orientation: portrait) {
    .main {
      grid-template-columns: 1fr;
      grid-template-rows: auto 1fr auto;
      padding: 4px;
      gap: 4px;
    }
    .side.left {
      grid-column: 1;
      grid-row: 1;
    }
    .stage-wrap {
      grid-column: 1;
      grid-row: 2;
    }
    .side.right {
      grid-column: 1;
      grid-row: 3;
    }
  }
  /* small landscape screens and popout views: narrow side columns */
  @media (orientation: landscape) and (max-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .main {
      grid-template-columns: minmax(96px, 150px) 1fr minmax(96px, 150px);
      padding: 4px;
      gap: 4px;
    }
    .demo-banner {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 0.6rem;
      padding: 1px 6px;
    }
  }
</style>
