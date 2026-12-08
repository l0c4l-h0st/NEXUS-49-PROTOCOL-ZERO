<script lang="ts">
  import Modal from './Modal.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { FEATURES, FEATURE_SPINS, GAME, modeLabel } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import type { LevelKey } from '../lib/game/events';
  import { ui } from '../lib/ui.svelte';
  import { artUrl, atlasCss } from '../render/art';
  let { game }: { game: GameController } = $props();
  let confirming = $state<string | null>(null);
  const t = $derived(game.t);

  const mode = (name: string) => GAME.modes.find((x) => x.name === name);
  // only what the published math holds: a missing mode is never offered
  const bonuses = FEATURES.filter((f) => mode(f));
  const spins = FEATURE_SPINS.filter((f) => mode(f)?.featureSpin);

  /** one line of facts per offer, every number from the exported rules */
  function describe(name: string): string[] {
    const m = mode(name);
    const fs = m?.featureSpin;
    if (fs) {
      const lo = Math.min(...fs.coreValues);
      const hi = Math.max(...fs.coreValues);
      return [t(`feature.${name}`, { n: fs.cores, min: lo, max: hi })];
    }
    const lv = GAME.levels[name];
    if (!lv) return [];
    const facts = t('feature.facts', { c: lv.cols, r: lv.rows, n: lv.spins });
    const ladder = lv.ladder ?? [1];
    const extra = t(`feature.${name}`, {
      from: ladder[0],
      to: ladder[ladder.length - 1],
      cap: lv.persistentCap ?? 0,
      list: lv.phases.map((p) => `×${p.globalMult}`).join('/'),
    });
    return [facts, extra];
  }

  /** a feature spin is drawn: a 3×3 zone of one symbol and its cores */
  function spinArt(name: string) {
    const fs = mode(name)?.featureSpin;
    const sym = fs?.zoneSymbols[0] ?? 'H1';
    return { sym, cores: fs?.coreValues.slice(-Math.min(3, fs.coreValues.length)) ?? [] };
  }

  // The list is replaced by the confirmation: move focus into it so Escape and
  // Tab keep working inside the dialog.
  function focusOnMount(node: HTMLElement) {
    node.focus();
  }

  async function start(name: string) {
    confirming = null;
    ui.panel = null;
    await game.spin(name);
  }
</script>

{#snippet offer(name: string, title: string)}
  {@const m = mode(name)}
  <li class:spin={!!m?.featureSpin}>
    {#if m?.featureSpin}
      {@const a = spinArt(name)}
      <div class="spin-art" aria-hidden="true">
        <div class="zone">
          {#each Array(9) as _}<span class="cell" style={atlasCss(a.sym)}></span>{/each}
        </div>
        <span class="plus">+</span>
        <div class="cores">
          {#each Array(m.featureSpin.cores) as _, i}
            <span class="core" style={atlasCss('MC')}><b>×{a.cores[i % a.cores.length]}</b></span>
          {/each}
        </div>
      </div>
    {:else if artUrl(`ui/feature_card_${name}.webp`)}
      <img class="art" src={artUrl(`ui/feature_card_${name}.webp`)} alt="" width="360" height="504" loading="lazy" />
    {/if}
    <div class="name">{title}</div>
    {#each describe(name) as line}<div class="small">{line}</div>{/each}
    <div class="small">RTP {m?.rtp ? (m.rtp * 100).toFixed(2) : '—'}% · max {GAME.maxWinX.toLocaleString('en-US')}×</div>
    <div class="cost">
      <span class="mult">{game.cost(name)}×</span>
      <strong>{game.fmt(game.realCost(name), true)}</strong>
    </div>
    <button
      class="btn primary"
      data-testid="feature-{name}"
      disabled={game.phase !== 'idle' || !game.canAfford(name) || !game.modeAvailable(name)}
      onclick={() => (confirming = name)}>{modeLabel(name)}</button
    >
  </li>
{/snippet}

<Modal title={t('features.title')} onclose={() => (ui.panel = null)} wide={!confirming}>
  {#if game.jurisdiction.disabledBuyFeature}
    <p>{t('features.disabled')}</p>
  {:else if confirming}
    <div class="confirm" role="alertdialog" aria-label={t('features.confirmTitle')}>
      <h3>{t('features.confirmTitle')}</h3>
      <p>{t('features.confirmText', { name: modeLabel(confirming), amount: game.fmt(game.realCost(confirming), true) })}</p>
      <p class="small">{t('features.cost')}: {game.cost(confirming)}× {game.fmt(game.bet, true)}</p>
      <div class="row">
        <button class="btn" use:focusOnMount onclick={() => (confirming = null)}>{t('btn.cancel')}</button>
        <button class="btn primary" data-testid="confirm-feature" onclick={() => start(confirming!)}>{t('btn.confirm')}</button>
      </div>
    </div>
  {:else}
    <section>
      <h3>{t('features.bonusTitle')}</h3>
      <p class="intro">{t('features.intro')}</p>
      <ul class="list">
        {#each bonuses as f}{@render offer(f, LEVEL_TITLES[f as LevelKey])}{/each}
      </ul>
    </section>
    {#if spins.length}
      <section>
        <h3>{t('features.spinsTitle')}</h3>
        <p class="intro">{t('features.spinsIntro')}</p>
        <ul class="list">
          {#each spins as f}{@render offer(f, modeLabel(f))}{/each}
        </ul>
      </section>
    {/if}
  {/if}
</Modal>

<style>
  section + section { margin-top: 14px; padding-top: 10px; border-top: 1px solid #1d2a47; }
  h3 { margin: 0 0 4px; font-family: var(--font-display); font-size: 0.8rem; letter-spacing: 0.14em; color: var(--accent); }
  .intro { font-size: 0.76rem; color: var(--muted); margin: 0 0 8px; }
  .list { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
  li { border: 1px solid #1d2a47; border-radius: 8px; padding: 10px; display: grid; gap: 4px; align-content: start; background: rgba(6, 10, 20, 0.6); }
  li.spin { border-color: color-mix(in srgb, var(--magenta) 45%, #1d2a47); }
  .art { width: 100%; height: auto; aspect-ratio: 5 / 7; max-height: min(240px, 30vh); object-fit: cover; object-position: 50% 60%; border-radius: 6px; }
  .spin-art {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 6px;
    border-radius: 6px;
    background: radial-gradient(100% 120% at 50% 0%, rgba(255, 22, 143, 0.2), #060b16 70%);
  }
  .zone { display: grid; grid-template-columns: repeat(3, 30px); grid-template-rows: repeat(3, 30px); gap: 1px; padding: 2px; border: 1px solid var(--lime); border-radius: 4px; box-shadow: 0 0 8px rgba(185, 255, 53, 0.4); }
  .zone .cell { background-repeat: no-repeat; }
  .plus { color: var(--muted); font-size: 1.1rem; }
  .cores { display: grid; grid-template-columns: repeat(3, 32px); gap: 2px; }
  .core { position: relative; width: 32px; height: 32px; }
  .core b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font-display); font-size: 0.56rem; color: var(--white); text-shadow: 0 0 3px #000, 0 0 2px #000; }
  @media (max-height: 520px) { .art { max-height: 90px; } }
  @media (max-width: 600px) { .list { grid-template-columns: 1fr; } .art { aspect-ratio: auto; height: 96px; } }
  .name { font-family: var(--font-display); letter-spacing: 0.14em; color: var(--accent); }
  li.spin .name { color: var(--magenta); }
  .small { font-size: 0.72rem; color: var(--muted); }
  .cost { display: flex; justify-content: space-between; align-items: baseline; }
  .mult { font-family: var(--font-display); color: var(--white); }
  .confirm {
    padding: 18px 16px 12px;
    border: 1px solid transparent;
    border-image: url('../assets/art/ui/confirm_frame.webp') 30 fill / 12px stretch;
  }
  .confirm h3 { font-family: var(--font-display); letter-spacing: 0.12em; color: var(--orange); }
  .row { display: flex; gap: 10px; justify-content: flex-end; }
</style>
