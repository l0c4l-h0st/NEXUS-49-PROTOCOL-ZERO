<script lang="ts">
  import type { GameController } from '../lib/controller.svelte';
  import { FEATURES, FEATURE_SPINS, GAME, PROFILES } from '../lib/gameData';
  import { ui } from '../lib/ui.svelte';
  import Modal from './Modal.svelte';
  let { game }: { game: GameController } = $props();
  // BOOST costs 3x the bet: modes above 2x must be confirmed before activation (Stake Engine rule).
  let confirmBoost = $state(false);

  function toggleBoost(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    if (input.checked) {
      input.checked = false;
      confirmBoost = true;
    } else {
      game.boost = false;
    }
  }
  const busy = $derived(game.phase !== 'idle');
  const info = $derived(GAME.modes.find((m) => m.name === game.mode));
  // cheapest purchase of each kind on offer, shown under FEATURE ACCESS
  const cheapest = (names: readonly string[]) => {
    const offered = names.filter((n) => GAME.modes.some((m) => m.name === n) && game.modeAvailable(n));
    return offered.length ? Math.min(...offered.map((n) => game.cost(n))) : null;
  };
  const fromBonus = $derived(cheapest(FEATURES));
  const fromSpin = $derived(cheapest(FEATURE_SPINS));
</script>

<div class="panel">
  {#if !game.jurisdiction.disabledBuyFeature}
    <button class="btn features" disabled={busy} onclick={() => (ui.panel = 'features')}>
      <span class="features-title">{game.t('btn.features')}</span>
      {#if fromBonus !== null}
        <span class="features-sub">
          {fromSpin !== null ? game.t('features.from', { bonus: fromBonus, spin: fromSpin }) : game.t('features.fromBonus', { bonus: fromBonus })}
        </span>
      {/if}
    </button>
  {/if}

  <label class="boost">
    <input
      type="checkbox"
      data-testid="boost"
      checked={game.boost}
      onchange={toggleBoost}
      disabled={busy || !game.modeAvailable(`${game.profile}_boost`)}
    />
    <span>{game.t('label.boost')} ×3</span>
  </label>
  <p class="desc small">{game.t('boost.desc')}</p>

  {#if confirmBoost}
    <Modal title={game.t('boost.confirmTitle')} onclose={() => (confirmBoost = false)}>
      <div role="alertdialog" aria-label={game.t('boost.confirmTitle')}>
        <p>{game.t('boost.confirmText', { amount: game.fmt(game.realCost(`${game.profile}_boost`), true) })}</p>
        <div class="row">
          <button class="btn" onclick={() => (confirmBoost = false)}>{game.t('btn.cancel')}</button>
          <button
            class="btn primary"
            data-testid="confirm-boost"
            onclick={() => {
              game.boost = true;
              confirmBoost = false;
            }}>{game.t('btn.confirm')}</button
          >
        </div>
      </div>
    </Modal>
  {/if}

  <!-- volatility: an option for those who look for it, DYNAMIC by default -->
  <details class="vol-menu">
    <summary>
      <span class="vol {game.profile}" aria-hidden="true"></span>
      <span>{game.t('label.profile')}: <b>{game.t(`profile.${game.profile}`)}</b></span>
    </summary>
    <div class="profiles" role="radiogroup" aria-label={game.t('label.profile')}>
      {#each PROFILES as p}
        <button
          class="btn profile {p}"
          role="radio"
          aria-checked={game.profile === p}
          disabled={busy || !game.modeAvailable(game.boost ? `${p}_boost` : p)}
          onclick={() => (game.profile = p)}
        >
          <span class="vol" aria-hidden="true"></span>{game.t(`profile.${p}`)}
        </button>
      {/each}
    </div>
    <p class="desc">{game.t(`profile.${game.profile}.desc`)}</p>
    {#if info?.bonusOneIn}
      <p class="stat">Bonus ≈ 1 / {Math.round(info.bonusOneIn)}</p>
    {/if}
  </details>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: rgba(6, 10, 20, 0.6);
    border: 1px solid transparent;
    border-image: url('../assets/art/ui/panel_holo.webp') 24 fill / 10px stretch;
    padding: 10px;
  }
  .profiles { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
  .profile { justify-content: flex-start; }
  /* volatility emblems */
  .vol { flex: 0 0 auto; width: 1.9em; height: 1.9em; margin: -0.3em 0; background: center / contain no-repeat; }
  .stable .vol { background-image: url('../assets/art/ui/volatility_stable.webp'); }
  .dynamic .vol { background-image: url('../assets/art/ui/volatility_dynamic.webp'); }
  .chaos .vol { background-image: url('../assets/art/ui/volatility_chaos.webp'); }
  .profile[aria-checked='true'] { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 40%, transparent); }
  .profile.chaos[aria-checked='true'] { border-color: var(--magenta); color: var(--magenta); }
  .profile.stable[aria-checked='true'] { border-color: var(--lime); color: var(--lime); }
  .desc { margin: 0; font-size: 0.75rem; color: var(--muted); }
  .desc.small { font-size: 0.66rem; }
  .stat { margin: 0; font-size: 0.72rem; color: var(--white); }
  .boost { display: flex; gap: 8px; align-items: center; font-family: var(--font-display); font-size: 0.8rem; color: var(--orange); }
  .boost input { width: 18px; height: 18px; accent-color: var(--orange); }
  .features {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 0.7em 0.5em;
    border-color: var(--magenta);
    color: var(--white);
    background: linear-gradient(180deg, color-mix(in srgb, var(--magenta) 45%, #12051a), #12051a);
    box-shadow: 0 0 14px color-mix(in srgb, var(--magenta) 45%, transparent);
  }
  .features-title { font-family: var(--font-display); letter-spacing: 0.12em; font-size: 0.86rem; }
  .features-sub { font-family: var(--font-mono, monospace); font-size: 0.64rem; color: #ffd0ea; letter-spacing: 0; text-transform: none; white-space: nowrap; }
  .vol-menu { border-top: 1px solid #1d2a47; padding-top: 6px; }
  .vol-menu summary {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-size: 0.66rem;
    color: var(--muted);
    letter-spacing: 0.06em;
    list-style: none;
  }
  .vol-menu summary::-webkit-details-marker { display: none; }
  .vol-menu summary::after { content: '▾'; margin-left: auto; }
  .vol-menu[open] summary::after { content: '▴'; }
  .vol-menu summary b { color: var(--white); font-weight: 600; }
  .vol-menu .vol { width: 1.4em; height: 1.4em; margin: 0; }
  .row { display: flex; gap: 10px; justify-content: flex-end; }
  @media (orientation: portrait) {
    .panel { flex-direction: row; flex-wrap: wrap; align-items: center; padding: 6px; }
    .features { flex: 1 1 auto; padding: 0.45em 0.6em; }
    .profiles { flex-direction: row; }
    .vol-menu { border-top: 0; padding-top: 0; }
    .desc, .stat, .label, .features-sub, .boost + .desc { display: none; }
  }
  @media (orientation: landscape) and (max-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .panel { padding: 5px; gap: 4px; }
    .profiles { gap: 3px; }
    .profile { font-size: 0.6rem; padding: 0.35em 0.3em; }
    .features { padding: 0.4em 0.3em; }
    .features-title { font-size: 0.62rem; }
    .features-sub { display: none; }
    .vol { width: 1.4em; height: 1.4em; }
    .boost { font-size: 0.62rem; gap: 4px; }
    .boost input { width: 14px; height: 14px; }
    .desc, .stat, .label { display: none; }
  }
</style>
