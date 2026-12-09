<script lang="ts">
  import { fade } from 'svelte/transition';
  import type { GameController } from '../lib/controller.svelte';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import { GAME } from '../lib/gameData';
  import { levelRules } from '../lib/levelRules';
  import { ui } from '../lib/ui.svelte';
  import { settings } from '../lib/settings.svelte';
  import { artUrl, atlasCss, backgroundUrl } from '../render/art';
  let { game }: { game: GameController } = $props();

  const card = $derived(ui.card);
  const t = $derived(game.t);
  const fadeMs = $derived(settings.data.reducedMotion ? 0 : [180, 110, 65][settings.data.turbo]);

  function focusOnMount(node: HTMLElement) {
    node.focus({ preventScroll: true });
  }

  const xOfBet = (amount: number) => `${(amount / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}×`;
</script>

{#if card}
  {@const lv = GAME.levels[card.level]}
  {@const bg = backgroundUrl(card.level, false, 1)}
  {@const art = card.kind !== 'recap' ? artUrl(`ui/feature_card_${card.level}.webp`) : ''}
  <div
    class="card {card.kind}"
    data-level={card.level}
    role="dialog"
    aria-modal="true"
    aria-label={card.kind === 'recap' ? t('bonus.end') : LEVEL_TITLES[card.level]}
    data-testid="bonus-card"
    style:--card-bg={bg ? `url('${bg}')` : 'none'}
    style:--card-motion={`${[340, 188, 104][settings.data.turbo]}ms`}
    transition:fade={{ duration: fadeMs }}
  >
    {#key card.id}
      <div class="inner">
        {#if card.kind === 'recap'}
          <div class="plate" aria-hidden="true"></div>
          <h3 class="title">{t('bonus.end')}</h3>
          <div class="stat main">
            <span class="k">{t('recap.win')}</span>
            <span class="v">{game.fmtBook(card.win)}</span>
            <span class="x">{xOfBet(card.win)}</span>
          </div>
          <div class="stats">
            <div class="stat"><span class="k">{t('recap.spins')}</span><span class="v">{card.played}</span></div>
            <div class="stat"><span class="k">{t('recap.best')}</span><span class="v">×{card.best.toLocaleString('en-US')}</span></div>
          </div>
          <div class="path" aria-label={t('recap.levels')}>
            {#each card.levels as l, i}
              {#if i > 0}<span class="arrow" aria-hidden="true">→</span>{/if}
              <span class="node" data-level={l}>{LEVEL_TITLES[l]}</span>
            {/each}
          </div>
        {:else}
          {#if art}<img class="art" src={art} alt="" width="360" height="504" />{/if}
          <div class="text">
            <div class="kicker">
              {card.kind === 'levelUp' ? t('card.levelUp') : card.purchased ? t('bonus.purchased') : t('card.bonus')}
            </div>
            <h3 class="title">{LEVEL_TITLES[card.level]}</h3>
            <div class="spins">
              {card.kind === 'levelUp' ? t('card.added', { n: card.added, total: card.total }) : t('bonus.spins', { n: card.spins })}
              {#if lv}<span class="grid">· {t('card.grid', { c: lv.cols, r: lv.rows })}</span>{/if}
            </div>
            <ul class="rules">
              {#each levelRules(card.level, t) as rule}
                <li>
                  {#if rule.icon}
                    <span class="ico" style={atlasCss(rule.icon)} aria-hidden="true"></span>
                  {:else}
                    <span class="ico mult" aria-hidden="true">×</span>
                  {/if}
                  <span>{rule.text}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        <div class="actions">
          <button class="btn primary go" data-testid="card-continue" use:focusOnMount onclick={() => card.resolve()}>
            {card.kind === 'intro' ? t('btn.start') : t('btn.continue')}
          </button>
          {#if card.autoMs}
            <div class="auto" aria-hidden="true">
              <span class="bar" style="animation-duration: {card.autoMs}ms"></span>
            </div>
            <span class="auto-label">{card.kind === 'recap' ? t('card.autoRecap') : t('card.auto')}</span>
          {/if}
        </div>
      </div>
    {/key}
  </div>
{/if}

<style>
  .card {
    position: absolute;
    inset: 3% 4%;
    z-index: 25;
    display: flex;
    overflow: auto;
    container: card / size;
    border: 1px solid var(--accent);
    border-radius: 12px;
    background:
      linear-gradient(180deg, rgba(3, 6, 14, 0.78), rgba(3, 6, 14, 0.94)),
      var(--card-bg, none) center / cover no-repeat,
      #03060e;
    box-shadow: 0 0 40px color-mix(in srgb, var(--accent) 35%, transparent);
  }
  .inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 14px 22px;
    padding: 16px 16px 0;
    max-width: 760px;
    margin: auto; /* centred when there is room, scrollable from the top when not */
    animation: rise var(--card-motion) cubic-bezier(.2, .78, .24, 1) both;
  }
  @keyframes rise { from { transform: translateY(9px); opacity: 0; } to { transform: none; opacity: 1; } }
  .intro, .levelUp {
    background:
      linear-gradient(110deg, #040811c7, #040811ee 67%),
      var(--card-bg, none) center / cover no-repeat,
      #03060e;
    box-shadow: inset 0 1px color-mix(in srgb, var(--accent) 45%, transparent),
      0 12px 42px #000b;
  }
  .intro .kicker::before, .levelUp .kicker::before {
    content: '';
    display: inline-block;
    width: 15px;
    height: 2px;
    margin: 0 8px 3px 0;
    background: var(--accent);
    transform-origin: left center;
    animation: rule-in var(--card-motion) ease-out both;
  }
  @keyframes rule-in { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  .art {
    width: clamp(110px, 22vmin, 210px);
    height: auto;
    border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--accent) 60%, transparent);
    box-shadow: 0 0 24px color-mix(in srgb, var(--accent) 30%, transparent);
  }
  .text { flex: 1 1 280px; min-width: 0; }
  .kicker { font-family: var(--font-display); font-size: 0.72rem; letter-spacing: 0.24em; color: var(--accent); }
  .title {
    margin: 2px 0 4px;
    font-family: var(--font-display);
    font-weight: 900;
    font-size: clamp(1.3rem, 4.4vmin, 2.4rem);
    letter-spacing: 0.1em;
    color: var(--white);
    text-shadow: 0 0 18px color-mix(in srgb, var(--accent) 70%, transparent);
  }
  .spins { font-family: var(--font-display); color: var(--lime); font-size: clamp(0.8rem, 2.2vmin, 1.05rem); letter-spacing: 0.08em; }
  .grid { color: var(--muted); margin-left: 4px; }
  .rules { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 7px; }
  .rules li { display: flex; align-items: center; gap: 10px; font-size: clamp(0.74rem, 2vmin, 0.92rem); line-height: 1.3; color: #d7e2f5; }
  .ico { flex: 0 0 auto; width: 30px; height: 30px; }
  .ico.mult {
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px solid var(--accent);
    color: var(--accent);
    font-family: var(--font-display);
    font-weight: 900;
    font-size: 0.9rem;
  }
  /* the button stays in view when the card has to scroll */
  .actions {
    position: sticky;
    bottom: 0;
    flex: 1 0 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 0 12px;
    background: linear-gradient(180deg, rgba(3, 6, 14, 0), rgba(3, 6, 14, 0.96) 35%);
  }
  .go { min-width: 180px; font-size: 1rem; padding: 0.6em 1.6em; }
  .intro .go, .levelUp .go {
    border: 1px solid color-mix(in srgb, white 60%, var(--accent));
    border-radius: 6px;
    background: linear-gradient(155deg, #f8fafc, color-mix(in srgb, white 55%, var(--accent)));
    color: #080d15;
    box-shadow: inset 0 1px #fff, 0 4px 18px #0009;
  }
  .auto { width: 180px; height: 3px; background: #1a2744; border-radius: 2px; overflow: hidden; }
  .bar { display: block; height: 100%; background: var(--accent); transform-origin: left; animation: fill linear forwards; }
  @keyframes fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  .auto-label { font-size: 0.62rem; color: var(--muted); letter-spacing: 0.08em; }
  /* recap */
  .recap .inner { flex-direction: column; gap: 10px; text-align: center; position: relative; }
  .plate {
    position: absolute;
    inset: -10% -20%;
    background: url('../assets/art/ui/fs_end_plate_base.webp') center / contain no-repeat;
    opacity: 0.55;
    pointer-events: none;
  }
  .card[data-level='breach'] .plate { background-image: url('../assets/art/ui/fs_end_plate_breach.webp'); }
  .card[data-level='overclock'] .plate { background-image: url('../assets/art/ui/fs_end_plate_overclock.webp'); }
  .card[data-level='collapse'] .plate { background-image: url('../assets/art/ui/fs_end_plate_collapse.webp'); }
  .card[data-level='protocol'] .plate { background-image: url('../assets/art/ui/fs_end_plate_protocol.webp'); }
  .recap .inner > :not(.plate) { position: relative; }
  .stat { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .stat .k { font-size: 0.66rem; letter-spacing: 0.18em; color: var(--muted); }
  .stat .v { font-family: var(--font-display); font-weight: 700; font-size: 1.15rem; color: var(--white); }
  .stat.main .v { font-size: clamp(1.5rem, 5vmin, 2.6rem); font-weight: 900; color: var(--lime); text-shadow: 0 0 18px rgba(185, 255, 53, 0.5); }
  .stat .x { color: var(--muted); font-size: 0.85rem; }
  .stats { display: flex; gap: 28px; justify-content: center; flex-wrap: wrap; }
  .path { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: center; font-family: var(--font-display); font-size: 0.68rem; letter-spacing: 0.12em; }
  .node { padding: 3px 8px; border: 1px solid var(--accent); border-radius: 4px; color: var(--white); }
  .arrow { color: var(--muted); }
  /* sized on the board area, not on the window */
  @container card (max-height: 560px) {
    .art { display: none; }
  }
  @container card (max-height: 420px) {
    .inner { padding: 8px 10px 0; gap: 8px; }
    .rules { gap: 3px; margin-top: 6px; }
    .ico { width: 22px; height: 22px; }
    .go { min-width: 140px; padding: 0.4em 1.2em; font-size: 0.85rem; }
    .actions { padding: 6px 0 8px; }
  }
  @container card (max-height: 300px) {
    .rules li { font-size: 0.66rem; gap: 6px; }
    .ico { width: 16px; height: 16px; font-size: 0.6rem; }
    .kicker { font-size: 0.6rem; }
    .auto-label { display: none; }
    .title { font-size: 1.1rem; }
    .spins { font-size: 0.72rem; }
    .stats { gap: 14px; }
    .stat.main .v { font-size: 1.3rem; }
  }
  @container card (max-height: 200px) {
    .rules { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .inner { animation: none; } }
</style>
