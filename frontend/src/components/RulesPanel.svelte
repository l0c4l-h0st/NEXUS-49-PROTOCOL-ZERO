<script lang="ts">
  import Modal from './Modal.svelte';
  import Icon from './Icon.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { FEATURE_SPINS, GAME, levelsWith, modeLabel } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import { bookToX } from '../lib/money';
  import { SYMBOL_INFO } from '../render/symbols';
  import { artUrl, atlasCss } from '../render/art';
  import { CSS, THEMES } from '../render/palette';
  import { outlineLoops, roundedLoop } from '../render/outline';
  import { levelRules } from '../lib/levelRules';
  import type { LevelKey } from '../lib/game/events';
  import { ui } from '../lib/ui.svelte';
  let { game }: { game: GameController } = $props();
  const t = $derived(game.t);

  // ---- illustrated examples (real symbols; the outline is the one drawn in game)
  const U = 100; // SVG units per cell
  const BEFORE = [
    ['L1', 'H3', 'L2', 'L4', 'H1'],
    ['H3', 'H3', 'L5', 'H2', 'L3'],
    ['L2', 'H3', 'H3', 'L1', 'L4'],
    ['L5', 'L3', 'H3', 'L2', 'H4'],
  ];
  const CLUSTER: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3]];
  const AFTER = [
    ['H4', 'L4', 'H1', 'L4', 'H1'],
    ['L1', 'H2', 'L3', 'H2', 'L3'],
    ['L2', 'L1', 'L2', 'L1', 'L4'],
    ['L5', 'L3', 'L5', 'L2', 'H4'],
  ];
  const FRESH: [number, number][] = [[0, 0], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1]];
  const key = (c: number, r: number) => `${c},${r}`;
  const has = (list: [number, number][], c: number, r: number) => list.some(([x, y]) => x === c && y === r);
  function outlinePath(cells: [number, number][]) {
    return outlineLoops(cells)
      .map((loop) => roundedLoop(loop.map((p) => ({ x: p.x * U, y: p.y * U })), U * 0.06, U * 0.24))
      .map((pts) => 'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L') + 'Z')
      .join(' ');
  }
  const KEYS: { n: number; level: LevelKey }[] = [
    { n: 3, level: 'breach' },
    { n: 4, level: 'overclock' },
    { n: 5, level: 'collapse' },
    { n: 6, level: 'protocol' },
  ];
  const BONUS: LevelKey[] = ['breach', 'overclock', 'collapse', 'protocol'];
  const levelArt = (l: LevelKey) => artUrl(`ui/feature_card_${l}.webp`) || artUrl(`backgrounds/bg_${l}_16x9.webp`);
  const tone = (l: LevelKey) => CSS(THEMES[l]?.accent ?? 0xffffff);

  const s = $derived(game.social);
  /** wording helper: normal / social (no restricted phrases) */
  const w = (normal: string, social: string) => (s ? social : normal);
  const bet = $derived(w('bet', 'play amount'));
  const paying = ['H5', 'H4', 'H3', 'H2', 'H1', 'L5', 'L4', 'L3', 'L2', 'L1'];
  const lv = GAME.levels;
  const list = (xs: number[]) => xs.map((x) => `×${x}`).join(', ');
  const oneIn = (n: number | null | undefined) => (n ? `1 in ${Math.round(n).toLocaleString('en-US')}` : '—');
  const mc = GAME.base.mcValues;
  const mcMin = Math.min(...mc);
  const mcMax = Math.max(...mc);
  /** "OVERCLOCK and PROTOCOL ZERO" for the levels whose reels hold `sym` */
  const where = (sym: string) => {
    const names = levelsWith(sym).map((l) => LEVEL_TITLES[l as LevelKey]);
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
  };
  const breachEvents = lv.breach.events;
  const spins = FEATURE_SPINS.map((n) => GAME.modes.find((m) => m.name === n)).filter((m) => m?.featureSpin);
</script>

{#snippet mini(rows: string[][], lit: [number, number][], fresh: [number, number][], outline: boolean, fade = false)}
  <div class="mini" style="--cols: {rows[0].length}; --rows: {rows.length}" aria-hidden="true">
    {#each rows as row, r}
      {#each row as sym, c}
        <span
          class="cell"
          class:dim={lit.length > 0 && !has(lit, c, r)}
          class:gone={fade && has(lit, c, r)}
          class:fresh={has(fresh, c, r)}
          data-k={key(c, r)}
          style={atlasCss(sym)}
        ></span>
      {/each}
    {/each}
    {#if outline}
      <svg class="outline" viewBox="0 0 {rows[0].length * U} {rows.length * U}" preserveAspectRatio="none">
        <path d={outlinePath(lit)} />
      </svg>
    {/if}
  </div>
{/snippet}

<Modal title={game.t('rules.title')} onclose={() => (ui.panel = null)} wide>
  <article class="rules">
    <section class="how">
      <h3>{t('how.title')}</h3>
      <div class="tiles">
        <div class="tile signature">
          <div class="icons">
            <span class="sym" style={atlasCss('MC')}><b>×5</b></span>
            <span class="op">+</span>
            <span class="sym" style={atlasCss('MC')}><b>×10</b></span>
            <span class="op">=</span>
            <span class="total">×15</span>
          </div>
          <h4>{t('how.cores.t')}</h4>
          <p>{t('how.cores.d', { min: mcMin, max: mcMax })}</p>
        </div>
        <div class="tile">
          {@render mini(BEFORE, CLUSTER, [], true)}
          <h4>{t('how.cluster.t')}</h4>
          <p>{t('how.cluster.d', { n: GAME.minCluster })}</p>
        </div>
        <div class="tile">
          <div class="pair">
            {@render mini(BEFORE, CLUSTER, [], true)}
            <span class="arrow" aria-hidden="true">→</span>
            {@render mini(AFTER, [], FRESH, false)}
          </div>
          <h4>{t('how.tumble.t')}</h4>
          <p>{t('how.tumble.d')}</p>
        </div>
        <div class="tile">
          <div class="icons">
            <span class="sym" style={atlasCss('W')}></span>
            <span class="sym" style={atlasCss('MW')}><b>×2</b></span>
            <span class="sym" style={atlasCss('EW')}></span>
          </div>
          <h4>{t('how.wilds.t')}</h4>
          <p>{t('how.wilds.d')}</p>
        </div>
        <div class="tile">
          <div class="keys">
            {#each KEYS as k}
              <div class="keyrow">
                <span class="row-syms">{#each Array(k.n) as _}<span class="sym tiny" style={atlasCss('SC')}></span>{/each}</span>
                <span class="to" style="color: {tone(k.level)}">{LEVEL_TITLES[k.level]}</span>
              </div>
            {/each}
          </div>
          <h4>{t('how.keys.t')}</h4>
          <p>{t('how.keys.d')}</p>
        </div>
        <div class="tile">
          <div class="energy">
            <span class="sym small" style={atlasCss('EC')}></span>
            <div class="steps">
              {#each Array(6) as _, i}<span class="step" class:mark={(i + 1) % 3 === 0}></span>{/each}
            </div>
          </div>
          <h4>{t('how.energy.t')}</h4>
          <p>{t('how.energy.d')}</p>
        </div>
      </div>
      <div class="maxwin">
        <span>{t('how.max.t')}</span>
        <strong>{GAME.maxWinX.toLocaleString('en-US')}×</strong>
        <span class="small">{t('how.max.d', { x: GAME.maxWinX.toLocaleString('en-US') })}</span>
      </div>
    </section>

    <section>
      <h3>{t('how.levels')}</h3>
      <div class="levels-grid">
        {#each BONUS as l}
          {@const lvd = lv[l]}
          <div class="lvl" style="--lv: {tone(l)}">
            <div class="lvl-head" style={levelArt(l) ? `background-image: url('${levelArt(l)}')` : ''}>
              <span class="lvl-name">{LEVEL_TITLES[l]}</span>
              <span class="lvl-facts">{t('how.levelFacts', { c: lvd.cols, r: lvd.rows, n: lvd.spins })}</span>
            </div>
            <ul>
              {#each levelRules(l, t) as rule}
                <li>
                  {#if rule.icon}<span class="sym tiny" style={atlasCss(rule.icon)}></span>{:else}<span class="badge">×</span>{/if}
                  <span>{rule.text}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>

    <section>
      <h3>{game.t('rules.paytable')}</h3>
      <p class="small">{t('how.paytableNote', { amount: game.fmt(game.bet, true) })}</p>
      <div class="scroll">
        <table class="pay">
          <thead>
            <tr><th scope="col"></th>{#each GAME.tiers as tier}<th scope="col">{tier}</th>{/each}</tr>
          </thead>
          <tbody>
            {#each paying as sym}
              <tr>
                <th scope="row"><span class="ico" style={atlasCss(sym)} aria-hidden="true"></span>{SYMBOL_INFO[sym].name}</th>
                {#each GAME.paytable[sym] as v}<td>{bookToX(v)}×</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <h2 class="details">{t('how.details')}</h2>
    {#if t('how.detailsNote')}<p class="small">{t('how.detailsNote')}</p>{/if}

    <section>
      <h3>NEXUS 49 — PROTOCOL ZERO</h3>
      <p>
        Nexus City, 2189. Break the network's encryption layer by layer. The game is played on a 7×7 grid
        (8×8, 9×9 and 10×10 in the bonus levels). Groups of {GAME.minCluster} or more identical symbols connected
        horizontally or vertically (never diagonally) form a winning cluster.
      </p>
      <p>
        Maximum win: <strong>{GAME.maxWinX.toLocaleString('en-US')}× the {bet}</strong> per round, in every mode. When
        a round reaches it, the round ends immediately and the maximum win is awarded.
      </p>
    </section>

    <section>
      <h3>Cluster rules</h3>
      <ul>
        <li>Clusters are found in a fixed order (column by column, top to bottom); the result never depends on the display.</li>
        <li>Wilds substitute for every symbol and can belong to several clusters of different symbols at the same time; a wild counts in each of those clusters.</li>
        <li>A cluster always contains at least one regular symbol: wilds alone never form a win.</li>
        <li>Each cluster is counted once, at its full size. Sizes of 15 and more share the "15+" value.</li>
        <li>After every win, the winning symbols are removed, the symbols above fall and new symbols drop in (tumble). Sticky and drone wilds never move and are never removed by a win.</li>
        <li>A sticky or drone wild that took part in a win is discharged for the rest of that spin: it no longer substitutes or connects.</li>
        <li>A spin stops after {GAME.caps.maxCascades} tumbles at most.</li>
      </ul>
    </section>

    <section>
      <h3>Special symbols</h3>
      <dl class="syms">
        <dt><span class="ico" style={atlasCss('W')} aria-hidden="true"></span>WILD</dt><dd>Substitutes for all symbols.</dd>
        <dt><span class="ico" style={atlasCss('MW')} aria-hidden="true"></span>MULTIPLIER WILD</dt><dd>Wild carrying {list(GAME.base.mwValues)}. If it is shared by several clusters, its value is applied once only, to the cluster with the highest value before multipliers. Several multiplier wilds in one cluster add up (maximum ×{GAME.caps.clusterMult}).</dd>
        <dt><span class="ico" style={atlasCss('EW')} aria-hidden="true"></span>EXPANDING WILD</dt><dd>{where('EW')} only. When it lands, turns its regular neighbours (up, right, down, left) into wilds.</dd>
        <dt><span class="ico" style={atlasCss('SW')} aria-hidden="true"></span>STICKY WILD</dt><dd>Free spins only. Stays in place for the number of free spins shown on it, the current one included; it does not move during tumbles.</dd>
        <dt><span class="ico" style={atlasCss('DW')} aria-hidden="true"></span>DRONE WILD</dt><dd>SYSTEM COLLAPSE (one) and PROTOCOL ZERO (two): placed on a random cell before each free spin and stays there during the tumbles of that spin.</dd>
        <dt><span class="ico" style={atlasCss('SC')} aria-hidden="true"></span>ZERO KEY (SCATTER)</dt><dd>Only counts on the first board of a spin. 3, 4, 5 or 6 scatters start BREACH, OVERCLOCK, SYSTEM COLLAPSE or PROTOCOL ZERO.</dd>
        <dt><span class="ico" style={atlasCss('EC')} aria-hidden="true"></span>ENERGY CORE</dt><dd>Bonus levels only. Collected when it is next to a winning cluster; fills the energy meter of the bonus.</dd>
        <dt><span class="ico" style={atlasCss('MC')} aria-hidden="true"></span>MULTIPLIER CORE</dt><dd>Carries {list(GAME.base.mcValues)} (bonus levels: {list(lv.breach.mcValues)}; PROTOCOL ZERO also ×250 and ×500). The values of all cores still on the board when the spin ends are added together (maximum ×{GAME.caps.coreMult}) and multiply the win of that spin. A spin without a win is not affected. The SPIN MULTIPLIER display shows this total during the spin.</dd>
        <dt><span class="ico" style={atlasCss('CR')} aria-hidden="true"></span>ENCRYPTED CRATE</dt><dd>{where('CR')} only: opens a prize (see below) and becomes a wild.</dd>
      </dl>
    </section>

    <section>
      <h3>Multipliers — order of application</h3>
      <ol>
        <li>Cluster value from the paytable × multiplier wilds of the cluster.</li>
        <li>× cascade multiplier of the level (BREACH ladder, or the persistent multiplier of OVERCLOCK / PROTOCOL ZERO).</li>
        <li>Total of the spin × multiplier cores × global multiplier (SYSTEM COLLAPSE phases, crates and REALITY REWRITE; maximum ×{GAME.caps.globalMult}).</li>
        <li>The round total is limited to the maximum win.</li>
      </ol>
      <p class="small">Every multiplier is applied exactly once. All amounts are rounded to 0.1× the {bet} by construction (no rounding is ever applied to a win).</p>
    </section>

    <section>
      <h3>Base game</h3>
      <p>
        The base game holds regular symbols, wilds, multiplier wilds, multiplier cores ({list(mc)}) and ZERO KEYS. It has no meter and no random
        event: the board you see is the board that is evaluated.
      </p>
      {#if breachEvents}
        <h3>System events (BREACH)</h3>
        <ul>
          <li><strong>DATA CORRUPTION</strong> — a {breachEvents.zone}×{breachEvents.zone} zone turns into one regular symbol.</li>
          <li><strong>SIGNAL OVERRIDE</strong> — {breachEvents.overrideCounts.join(', ')} regular symbols turn into multiplier cores.</li>
        </ul>
        <p class="small">An event can strike when the board of a BREACH free spin lands, before the clusters are evaluated.</p>
      {/if}
      {#if spins.length}
        <h3>Feature spins</h3>
        <ul>
          {#each spins as m}
            {@const f = m!.featureSpin!}
            <li>
              <strong>{modeLabel(m!.name)}</strong> ({game.cost(m!.name)}× the {bet}) — one base game spin. When the board lands, a
              {f.zone}×{f.zone} zone turns into {f.zoneSymbols.length > 5 ? 'one regular symbol' : 'one high symbol'} (DATA CORRUPTION), then
              {f.cores} symbols outside that zone turn into multiplier cores {list(f.coreValues)} (SIGNAL OVERRIDE).
            </li>
          {/each}
        </ul>
        <p class="small">A feature spin follows every other base game rule. Its ZERO KEYS can still start BREACH, OVERCLOCK or SYSTEM COLLAPSE; it never holds 6 ZERO KEYS, so it can never start PROTOCOL ZERO.</p>
      {/if}
    </section>

    <section>
      <h3>Bonus levels</h3>
      <p>The number of scatters on the first board of a base spin decides the level: 3 → BREACH, 4 → OVERCLOCK, 5 → SYSTEM COLLAPSE, 6 → PROTOCOL ZERO.</p>
      <dl class="levels">
        <dt>{LEVEL_TITLES.breach} — {lv.breach.cols}×{lv.breach.rows}, {lv.breach.spins} free spins</dt>
        <dd>Cascade multiplier ladder {list(lv.breach.ladder ?? [])}, reset every spin. Sticky wilds last {lv.breach.stickyTurns} spins (max {lv.breach.maxSticky}).{#if breachEvents} System events (see above).{/if} {lv.breach.levelUpOn} scatters level up to OVERCLOCK (+{lv.overclock.levelUpSpins} spins); 2 scatters add {lv.breach.retrigger['2']} spins. Every {lv.breach.energyEvery} energy cores: +1 free spin.</dd>
        <dt>{LEVEL_TITLES.overclock} — {lv.overclock.cols}×{lv.overclock.rows}, {lv.overclock.spins} free spins</dt>
        <dd>Persistent multiplier: +{lv.overclock.persistentStep} after every winning free spin, up to ×{lv.overclock.persistentCap}. {lv.overclock.levelUpOn} scatters level up to SYSTEM COLLAPSE (+{lv.collapse.levelUpSpins} spins). Every {lv.overclock.energyEvery} energy cores: multiplier +1.</dd>
        <dt>{LEVEL_TITLES.collapse} — {lv.collapse.cols}×{lv.collapse.rows}, {lv.collapse.spins} free spins</dt>
        <dd>Phases {lv.collapse.phases.map((p) => `${p.name} ×${p.globalMult} (from spin ${p.fromSpin})`).join(', ')}. One drone wild. Encrypted crates. Every {lv.collapse.energyEvery} energy cores: +1 free spin.</dd>
        <dt>{LEVEL_TITLES.protocol} — {lv.protocol.cols}×{lv.protocol.rows}, {lv.protocol.spins} free spins</dt>
        <dd>Only reachable with 6 scatters in a base game spin. Persistent multiplier (+{lv.protocol.persistentStep} after every winning free spin) up to ×{lv.protocol.persistentCap}; every {lv.protocol.energyEvery} energy cores: multiplier +1. Two drone wilds, encrypted crates and REALITY REWRITE sequences ({lv.protocol.rewrite?.sequences.join(', ')}). Cannot be started from FEATURE ACCESS and never follows a started feature.</dd>
      </dl>
      <p class="small">Free spins are limited to {lv.breach.maxSpins} per bonus.</p>
    </section>

    <section>
      <h3>Encrypted crates</h3>
      <p>{game.t('crate.note')} Possible contents: multiplier {list(lv.collapse.crates?.multValues ?? [])}, {lv.collapse.crates?.spinValues.join('/')} free spins, {lv.collapse.crates?.wildCounts.join('/')} wilds, or a symbol transformation. No content of the unopened crates is ever shown.</p>
    </section>

    <section>
      <h3>Modes</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Mode</th><th>{w('Cost', 'Play amount')}</th><th>RTP</th><th>Max win</th><th>Max win frequency</th><th>Bonus frequency</th></tr></thead>
          <tbody>
            {#each GAME.modes as m}
              <tr>
                <th scope="row">{modeLabel(m.name)}</th>
                <td>{game.cost(m.name)}× {bet}</td>
                <td>{m.rtp ? (m.rtp * 100).toFixed(2) + '%' : '—'}</td>
                <td>{m.maxWinX.toLocaleString('en-US')}×</td>
                <td>{oneIn(m.maxWinOneIn)}</td>
                <td>{m.bonusOneIn ? oneIn(m.bonusOneIn) : m.buyLevel ? 'started directly' : '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="small">
        STABLE, DYNAMIC and CHAOS share the same rules and symbols; they differ in how often each bonus level occurs and in the weight of the multiplier values.
        BOOST {w('costs', 'plays for')} 3× the {bet} and raises the frequency of BREACH, OVERCLOCK and SYSTEM COLLAPSE; the frequency of PROTOCOL ZERO is never raised.
        FEATURE ACCESS starts BREACH, OVERCLOCK or SYSTEM COLLAPSE directly, or plays a feature spin, at the shown {w('cost', 'amount')}, after a confirmation. A started BREACH can still level up to OVERCLOCK and SYSTEM COLLAPSE.
        The expected return of every mode is computed from the published results and is the same for every {bet} size.
      </p>
    </section>

    <section>
      <h3>Controls</h3>
      <ul>
        <li><strong>{game.t('btn.spin')}</strong> — starts a round{s ? '' : ' at the selected bet'}; during a round it becomes <strong>{game.t('btn.skip')}</strong> and speeds the animations up (the result is already decided).</li>
        <li><strong>− / +</strong> — changes the {bet} among the levels allowed by the server.</li>
        <li><strong>{game.t('btn.features')}</strong> — starts a bonus level directly or plays a feature spin (confirmation required).</li>
        <li><strong>BOOST</strong> — see Modes. <strong>{game.t('label.profile')}</strong> (folded under BOOST) — selects STABLE, DYNAMIC (default) or CHAOS.</li>
        <li><strong>{game.t('btn.auto')}</strong> — plays a chosen number of rounds automatically (confirmation required); it stops when the balance is too low or when you press STOP.</li>
        <li><strong class="ic"><Icon name="settings" size={14} /> {game.t('btn.settings')}</strong> — sound, music and effect volumes, turbo, reduced motion, reduced flashes, space bar.</li>
        <li><strong class="ic"><Icon name="sound" size={14} /></strong> — sound on/off. <strong class="ic"><Icon name="fullscreen" size={14} /></strong> — full screen. Space bar — {s ? 'play' : 'spin'} / skip (can be turned off).</li>
      </ul>
    </section>

    <section class="disclaimer">
      <h3>Disclaimer</h3>
      <p>{game.t('rules.disclaimer')}</p>
    </section>
  </article>
</Modal>

<style>
  .ic { display: inline-flex; gap: 4px; align-items: center; vertical-align: middle; }
  .rules { font-size: 0.82rem; line-height: 1.45; }
  h3 { font-family: var(--font-display); font-size: 0.8rem; letter-spacing: 0.14em; color: var(--accent); margin: 16px 0 6px; }
  section:first-child h3 { margin-top: 0; }
  .small { font-size: 0.72rem; color: var(--muted); }
  .scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 0.74rem; }
  th, td { border: 1px solid #1d2a47; padding: 3px 6px; text-align: right; white-space: nowrap; }
  th[scope='row'], thead th:first-child { text-align: left; }
  .ico { display: inline-block; width: 26px; height: 26px; margin: -4px 6px -8px 0; vertical-align: middle; }
  thead th { color: var(--accent); }
  dl dt { font-weight: bold; color: var(--white); margin-top: 6px; }
  dl dd { margin: 0 0 0 12px; color: #c3d0e6; }
  .disclaimer p { color: var(--muted); }
  /* ---- illustrated part */
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
  .tile { background: rgba(8, 14, 28, 0.85); border: 1px solid #1d2a47; border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
  .tile h4 { margin: 6px 0 0; font-family: var(--font-display); font-size: 0.74rem; letter-spacing: 0.14em; color: var(--white); }
  .tile p { margin: 0; color: #c3d0e6; font-size: 0.78rem; }
  .mini { position: relative; display: grid; grid-template-columns: repeat(var(--cols), 1fr); width: 100%; max-width: 190px; aspect-ratio: calc(var(--cols) / var(--rows)); background: #060b16; border-radius: 6px; margin: 0 auto; }
  .mini .cell { background-repeat: no-repeat; }
  .mini .cell.dim { opacity: 0.3; }
  .mini .cell.gone { opacity: 0.12; filter: grayscale(1); }
  .mini .cell.fresh { box-shadow: inset 0 0 0 2px rgba(185, 255, 53, 0.55); border-radius: 4px; }
  .outline { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .outline path { fill: none; stroke: #ff8ccc; stroke-width: 6; vector-effect: non-scaling-stroke; stroke-linejoin: round; filter: drop-shadow(0 0 3px #ff168f); }
  .pair { display: flex; align-items: center; gap: 6px; }
  .pair .mini { max-width: 46%; }
  .arrow { color: var(--lime); font-size: 1.2rem; }
  .icons { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 64px; }
  .sym { position: relative; display: inline-block; width: 56px; height: 56px; flex: 0 0 auto; }
  .sym.small { width: 40px; height: 40px; }
  .sym.tiny { width: 22px; height: 22px; }
  .sym b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font-display); font-size: 0.8rem; color: var(--white); text-shadow: 0 0 4px #000, 0 0 2px #000; }
  .op { color: var(--muted); font-size: 1.2rem; }
  .total { font-family: var(--font-display); font-weight: 900; font-size: 1.4rem; color: var(--lime); }
  .energy { display: flex; align-items: center; gap: 8px; min-height: 64px; padding-right: 10px; }
  .steps { flex: 1; display: grid; grid-template-columns: repeat(6, 1fr); gap: 3px; }
  .tile.signature { grid-column: 1 / -1; border-color: color-mix(in srgb, var(--magenta) 60%, #1d2a47); background: radial-gradient(120% 140% at 50% 0%, rgba(255, 22, 143, 0.18), rgba(8, 14, 28, 0.9) 60%); }
  .tile.signature h4 { color: var(--magenta); font-size: 0.86rem; }
  .tile.signature .total { color: var(--magenta); text-shadow: 0 0 10px rgba(255, 22, 143, 0.6); }
  .step { height: 12px; border-radius: 2px; background: color-mix(in srgb, var(--magenta) 45%, #12182a); }
  .step.mark { background: var(--magenta); box-shadow: 0 0 6px var(--magenta); }
  .keys { display: grid; gap: 3px; min-height: 64px; }
  .keyrow { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .row-syms { display: flex; gap: 1px; }
  .to { font-family: var(--font-display); font-size: 0.6rem; letter-spacing: 0.1em; white-space: nowrap; }
  .maxwin { margin-top: 10px; display: flex; align-items: baseline; justify-content: center; gap: 10px; flex-wrap: wrap; padding: 8px; border: 1px solid #1d2a47; border-radius: 10px; background: rgba(8, 14, 28, 0.85); }
  .maxwin span:first-child { font-family: var(--font-display); font-size: 0.72rem; letter-spacing: 0.14em; }
  .maxwin strong { font-family: var(--font-display); font-size: 1.5rem; color: var(--lime); }
  .levels-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .lvl { border: 1px solid color-mix(in srgb, var(--lv) 55%, #1d2a47); border-radius: 10px; overflow: hidden; background: rgba(8, 14, 28, 0.85); }
  .lvl-head { position: relative; height: 84px; background: #0a1020 center 30% / cover no-repeat; display: flex; flex-direction: column; justify-content: flex-end; padding: 6px 10px; }
  .lvl-head::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(3, 6, 14, 0.15) 0%, rgba(3, 6, 14, 0.95) 85%); }
  .lvl-name, .lvl-facts { position: relative; }
  .lvl-name { font-family: var(--font-display); font-weight: 900; font-size: 0.8rem; letter-spacing: 0.12em; color: var(--lv); text-shadow: 0 0 6px #000, 0 1px 2px #000; }
  .lvl-facts { font-size: 0.68rem; color: var(--white); }
  .lvl ul { list-style: none; margin: 0; padding: 8px 10px 10px; display: grid; gap: 5px; }
  .lvl li { display: flex; gap: 7px; align-items: flex-start; font-size: 0.72rem; line-height: 1.3; color: #c3d0e6; }
  .lvl li .sym.tiny { margin-top: -2px; }
  .badge { flex: 0 0 auto; width: 20px; height: 20px; display: grid; place-items: center; border: 1px solid var(--lv); border-radius: 50%; color: var(--lv); font-size: 0.7rem; font-weight: bold; }
  .details { font-family: var(--font-display); font-size: 0.85rem; letter-spacing: 0.16em; color: var(--muted); margin: 26px 0 0; padding-top: 12px; border-top: 1px solid #1d2a47; }
  .ico { width: 30px; height: 30px; }
</style>
