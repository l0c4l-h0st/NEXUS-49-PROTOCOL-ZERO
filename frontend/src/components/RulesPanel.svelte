<script lang="ts">
  import Modal from './Modal.svelte';
  import Icon from './Icon.svelte';
  import type { GameController } from '../lib/controller.svelte';
  import { GAME, modeLabel } from '../lib/gameData';
  import { LEVEL_TITLES } from '../lib/game/player.svelte';
  import { bookToX } from '../lib/money';
  import { SYMBOL_INFO } from '../render/symbols';
  import { atlasCss } from '../render/art';
  import { ui } from '../lib/ui.svelte';
  let { game }: { game: GameController } = $props();

  const s = $derived(game.social);
  /** wording helper: normal / social (no restricted phrases) */
  const w = (normal: string, social: string) => (s ? social : normal);
  const bet = $derived(w('bet', 'play amount'));
  const paying = ['H5', 'H4', 'H3', 'H2', 'H1', 'L5', 'L4', 'L3', 'L2', 'L1'];
  const lv = GAME.levels;
  const list = (xs: number[]) => xs.map((x) => `×${x}`).join(', ');
  const oneIn = (n: number | null | undefined) => (n ? `1 in ${Math.round(n).toLocaleString('en-US')}` : '—');
</script>

<Modal title={game.t('rules.title')} onclose={() => (ui.panel = null)} wide>
  <article class="rules">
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
      <h3>{game.t('rules.paytable')}</h3>
      <p class="small">Values are multiples of the {bet} for a cluster of the given size{w('', '')} ({game.fmt(game.bet, true)} shown).</p>
      <div class="scroll">
        <table class="pay">
          <thead>
            <tr><th scope="col">Symbol</th>{#each GAME.tiers as tier}<th scope="col">{tier}</th>{/each}</tr>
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
        <dt><span class="ico" style={atlasCss('EW')} aria-hidden="true"></span>EXPANDING WILD</dt><dd>When it lands, turns its regular neighbours (up, right, down, left) into wilds.</dd>
        <dt><span class="ico" style={atlasCss('SW')} aria-hidden="true"></span>STICKY WILD</dt><dd>Free spins only. Stays in place for the number of free spins shown on it, the current one included; it does not move during tumbles.</dd>
        <dt><span class="ico" style={atlasCss('DW')} aria-hidden="true"></span>DRONE WILD</dt><dd>SYSTEM COLLAPSE (one) and PROTOCOL ZERO (two): placed on a random cell before each free spin and stays there during the tumbles of that spin.</dd>
        <dt><span class="ico" style={atlasCss('SC')} aria-hidden="true"></span>ZERO KEY (SCATTER)</dt><dd>Only counts on the first board of a spin. 3, 4, 5 or 6 scatters start BREACH, OVERCLOCK, SYSTEM COLLAPSE or PROTOCOL ZERO.</dd>
        <dt><span class="ico" style={atlasCss('EC')} aria-hidden="true"></span>ENERGY CORE</dt><dd>Collected when it is next to a winning cluster; fills the energy meter.</dd>
        <dt><span class="ico" style={atlasCss('MC')} aria-hidden="true"></span>MULTIPLIER CORE</dt><dd>Carries {list(GAME.base.mcValues)} (bonus levels: {list(lv.breach.mcValues)}; PROTOCOL ZERO also ×250 and ×500). The values of all cores still on the board when the spin ends are added together (maximum ×{GAME.caps.coreMult}) and multiply the win of that spin. A spin without a win is not affected.</dd>
        <dt><span class="ico" style={atlasCss('CR')} aria-hidden="true"></span>MYSTERY CRATE</dt><dd>Base game: reveals a random regular symbol where it lands (crates landing at the same time reveal the same symbol). SYSTEM COLLAPSE and PROTOCOL ZERO: opens a prize (see below) and becomes a wild.</dd>
      </dl>
    </section>

    <section>
      <h3>Multipliers — order of application</h3>
      <ol>
        <li>Cluster value from the paytable × multiplier wilds of the cluster.</li>
        <li>× cascade multiplier of the level (BREACH ladder, or the persistent multiplier of OVERCLOCK / PROTOCOL ZERO).</li>
        <li>Total of the spin × multiplier cores × global multiplier (POWER SURGE, SYSTEM COLLAPSE phases and crates; maximum ×{GAME.caps.globalMult}).</li>
        <li>The round total is limited to the maximum win.</li>
      </ol>
      <p class="small">Every multiplier is applied exactly once. All amounts are rounded to 0.1× the {bet} by construction (no rounding is ever applied to a win).</p>
    </section>

    <section>
      <h3>Base game features</h3>
      <ul>
        <li><strong>DATA CORRUPTION</strong> — a 3×3 zone turns into one symbol.</li>
        <li><strong>SIGNAL OVERRIDE</strong> — {GAME.base.overrideCounts.join(', ')} regular symbols turn into wilds.</li>
        <li><strong>Energy</strong> — collected cores fill the meter during the spin: at {Object.keys(GAME.base.energyThresholds).join(' / ')} the
          SYSTEM GLITCH ({GAME.base.glitchWilds} wilds), DRONE INTERVENTION ({GAME.base.droneWilds} wilds) and POWER SURGE (×{GAME.base.surgeMult} on the spin) trigger. The meter resets every spin.</li>
      </ul>
    </section>

    <section>
      <h3>Bonus levels</h3>
      <p>The number of scatters on the first board of a base spin decides the level: 3 → BREACH, 4 → OVERCLOCK, 5 → SYSTEM COLLAPSE, 6 → PROTOCOL ZERO.</p>
      <dl class="levels">
        <dt>{LEVEL_TITLES.breach} — {lv.breach.cols}×{lv.breach.rows}, {lv.breach.spins} free spins</dt>
        <dd>Cascade multiplier ladder {list(lv.breach.ladder ?? [])}, reset every spin. Sticky wilds last {lv.breach.stickyTurns} spins (max {lv.breach.maxSticky}). {lv.breach.levelUpOn} scatters level up to OVERCLOCK (+{lv.overclock.levelUpSpins} spins); 2 scatters add {lv.breach.retrigger['2']} spins. Every {lv.breach.energyEvery} energy cores: +1 free spin.</dd>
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
                <td>{m.bonusOneIn ? oneIn(m.bonusOneIn) : 'started directly'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="small">
        STABLE, DYNAMIC and CHAOS share the same rules and symbols; they differ in how often each bonus level occurs and in the weight of the multiplier values.
        BOOST {w('costs', 'plays for')} 3× the {bet} and raises the frequency of BREACH, OVERCLOCK and SYSTEM COLLAPSE; the frequency of PROTOCOL ZERO is never raised.
        FEATURE ACCESS starts BREACH, OVERCLOCK or SYSTEM COLLAPSE directly at the shown {w('cost', 'amount')}, after a confirmation. A started BREACH can still level up to OVERCLOCK and SYSTEM COLLAPSE.
        The expected return of every mode is computed from the published results and is the same for every {bet} size.
      </p>
    </section>

    <section>
      <h3>Controls</h3>
      <ul>
        <li><strong>{game.t('btn.spin')}</strong> — starts a round{s ? '' : ' at the selected bet'}; during a round it becomes <strong>{game.t('btn.skip')}</strong> and speeds the animations up (the result is already decided).</li>
        <li><strong>− / +</strong> — changes the {bet} among the levels allowed by the server.</li>
        <li><strong>{game.t('label.profile')}</strong> — selects STABLE, DYNAMIC or CHAOS. <strong>BOOST</strong> — see Modes.</li>
        <li><strong>{game.t('btn.features')}</strong> — starts a bonus level directly (confirmation required).</li>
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
</style>
