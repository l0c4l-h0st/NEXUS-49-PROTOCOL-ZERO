/**
 * Game controller: owns the session with the RGS (or the local demo), the bet,
 * the selected mode and the round lifecycle. All money is bigint micro-units.
 */
import { GAME, modeName, type Profile } from './gameData';
import { RoundPlayer, type Presenter } from './game/player.svelte';
import type { GameEvent } from './game/events';
import { makeT, resolveLang, type Lang } from './i18n';
import { formatMoney, bookToMoney } from './money';
import type { LaunchParams } from './params';
import { RgsError, type BetConfig, type Jurisdiction, type RgsTransport } from './rgs/types';

export type Phase =
  | 'loading'
  | 'idle'
  | 'playing'
  | 'error'
  | 'replay-loading'
  | 'replay-ready'
  | 'replay-playing'
  | 'replay-done';

const DEFAULT_JURISDICTION: Jurisdiction = {
  socialCasino: false,
  disabledFullscreen: false,
  disabledTurbo: false,
  disabledSuperTurbo: false,
  disabledAutoplay: false,
  disabledSlamstop: false,
  disabledSpacebar: false,
  disabledBuyFeature: false,
  displayNetPosition: false,
  displayRTP: false,
  displaySessionTimer: false,
  minimumRoundDuration: 0,
};

export class GameController {
  phase = $state<Phase>('loading');
  balance = $state<bigint>(0n);
  currency = $state('USD');
  betLevels = $state<bigint[]>([]);
  betIndex = $state(0);
  profile = $state<Profile>('dynamic');
  boost = $state(false);
  config = $state<BetConfig | null>(null);
  jurisdiction = $state<Jurisdiction>(DEFAULT_JURISDICTION);
  error = $state<string | null>(null);
  notice = $state<string | null>(null);
  autoplayLeft = $state(0);
  lastRoundBet = $state<bigint>(0n);
  lastRoundPrice = $state(100); // book units of the actual round cost
  roundMode = $state('');
  replayInfo = $state<null | { mode: string; cost: number; payoutMultiplier: number; amount: bigint }>(null);
  resumed = $state(false);
  /** Session start (for the jurisdiction session timer) and balance at that time (net position). */
  sessionStart = $state(0);
  startBalance = $state<bigint | null>(null);
  /** Rounds finished in this session (played, resumed or replayed); exposed for UI tests. */
  rounds = $state(0);
  lang: Lang;
  social = $state(false);
  t = $state<ReturnType<typeof makeT>>(makeT('en', false));
  player: RoundPlayer;
  private replayEvents: GameEvent[] = [];
  private skipRequested = false;

  constructor(
    public transport: RgsTransport,
    public params: LaunchParams,
    presenter: Presenter,
  ) {
    this.lang = resolveLang(params.lang);
    this.social = params.social;
    this.t = makeT(this.lang, this.social);
    this.player = new RoundPlayer(presenter);
  }

  get bet(): bigint {
    return this.betLevels[this.betIndex] ?? 0n;
  }

  get mode(): string {
    return modeName(this.profile, this.boost);
  }

  /** Cost multiplier of a mode: the RGS value when provided, otherwise the math value. */
  cost(mode: string): number {
    const rgs = this.config?.gameModes.find((m) => m.mode.toLowerCase() === mode.toLowerCase());
    if (rgs) return rgs.costMultiplier;
    return GAME.modes.find((m) => m.name === mode)?.cost ?? 1;
  }

  /** Mode name as the RGS knows it (case preserved from authenticate when available). */
  private rgsMode(mode: string): string {
    return this.config?.gameModes.find((m) => m.mode.toLowerCase() === mode.toLowerCase())?.mode ?? mode;
  }

  modeAvailable(mode: string): boolean {
    if (!this.config || this.config.gameModes.length === 0) return true;
    const m = this.config.gameModes.find((g) => g.mode.toLowerCase() === mode.toLowerCase());
    if (!m) return false;
    return m.maxBet === null || this.bet <= m.maxBet;
  }

  realCost(mode: string, bet = this.bet): bigint {
    return bookToMoney(Math.round(this.cost(mode) * 100), bet);
  }

  get lastRoundCost(): bigint {
    return bookToMoney(this.lastRoundPrice, this.lastRoundBet);
  }

  get lastRoundNet(): bigint {
    return bookToMoney(this.player.view.final, this.lastRoundBet) - this.lastRoundCost;
  }

  fmtNet(amount: bigint) {
    return `${amount > 0n ? '+' : ''}${this.fmt(amount, true)}`;
  }

  fmt(amount: bigint, exact = false) {
    return formatMoney(amount, this.currency, { exact });
  }

  /** Book amount (100 = 1x) at the bet of the round being shown. */
  fmtBook(amount: number) {
    return formatMoney(bookToMoney(amount, this.lastRoundBet || this.bet), this.currency, { exact: true });
  }

  get skipping() {
    return this.skipRequested;
  }

  requestSkip() {
    if (this.jurisdiction.disabledSlamstop) return;
    this.skipRequested = true;
  }

  private describe(e: unknown): string {
    if (e instanceof RgsError) {
      switch (e.code) {
        case 'ERR_IPB':
          return this.t('err.balance');
        case 'ERR_GLE':
          return this.t('err.limits');
        case 'ERR_PAUSED':
          return this.t('err.paused');
        case 'ERR_RATE':
        case 'ERR_ACT':
          return this.t('err.rate');
        case 'ERR_NETWORK':
          return this.t('err.network');
        case 'ERR_VAL':
        case 'ERR_BAD_REQUEST':
          return this.phase === 'loading' ? this.t('err.auth') : `${this.t('err.generic')} (${e.message})`;
        case 'ERR_NOT_FOUND':
          return this.t('err.replay');
      }
    }
    return this.t('err.generic');
  }

  private buildLevels(cfg: BetConfig): bigint[] {
    let levels = cfg.betLevels.filter((b) => b >= cfg.minBet && b <= cfg.maxBet);
    if (!levels.length) {
      levels = [];
      for (const m of [1n, 2n, 5n, 10n, 20n, 50n, 100n, 200n, 500n, 1000n, 2000n, 5000n, 10000n]) {
        const v = cfg.minBet * m;
        if (v <= cfg.maxBet && (cfg.stepBet <= 0n || v % cfg.stepBet === 0n)) levels.push(v);
      }
      if (!levels.length) levels = [cfg.minBet];
    }
    return levels;
  }

  private selectBet(amount: bigint) {
    let idx = this.betLevels.findIndex((b) => b === amount);
    if (idx < 0) {
      idx = 0;
      this.betLevels.forEach((b, i) => {
        if (b <= amount) idx = i;
      });
    }
    this.betIndex = idx;
  }

  // ---------------------------------------------------------------- session
  async start() {
    if (this.params.replay) return this.loadReplay();
    this.phase = 'loading';
    try {
      const auth = await this.transport.authenticate();
      this.config = auth.config;
      this.jurisdiction = auth.config.jurisdiction;
      if (auth.config.jurisdiction.socialCasino && !this.social) {
        this.social = true;
        this.t = makeT(this.lang, true);
      }
      this.balance = auth.balance.amount;
      this.currency = auth.balance.currency || this.params.currency || 'USD';
      this.sessionStart = Date.now();
      // An unfinished round was already paid for: count its cost in the net position.
      this.startBalance = auth.balance.amount + (auth.round?.active ? this.realCostOfRound(auth.round.mode, auth.round.amount) : 0n);
      this.betLevels = this.buildLevels(auth.config);
      this.selectBet(auth.round ? auth.round.amount : auth.config.defaultBetLevel);
      this.phase = 'idle';
      if (auth.round && auth.round.active) await this.resume(auth.round.mode, auth.round.amount, auth.round.events, auth.round.event);
    } catch (e) {
      this.error = this.describe(e);
      this.phase = 'error';
    }
  }

  private async resume(mode: string, amount: bigint, events: GameEvent[], saved: string | null) {
    this.resumed = true;
    this.notice = this.t('resume.text');
    const from = saved && /^\d+$/.test(saved) ? Math.min(Number(saved), events.length - 1) : 0;
    const m = mode.toLowerCase();
    if (m.endsWith('_boost')) this.boost = true;
    this.lastRoundBet = amount;
    this.lastRoundPrice = Math.round(this.cost(m) * 100);
    this.roundMode = m;
    this.phase = 'playing';
    try {
      await this.playEvents(events, from);
      this.balance = (await this.transport.endRound()).amount;
    } catch (e) {
      this.error = this.describe(e);
    } finally {
      this.phase = 'idle';
      this.notice = null;
      this.rounds++;
    }
  }

  private realCostOfRound(mode: string, amount: bigint): bigint {
    return this.realCost(mode.toLowerCase(), amount);
  }

  /** Session result so far (wins minus costs), from the balance. */
  get netPosition(): bigint {
    return this.startBalance === null ? 0n : this.balance - this.startBalance;
  }

  canAfford(mode: string) {
    return this.realCost(mode) <= this.balance;
  }

  async spin(mode = this.mode): Promise<boolean> {
    if (this.phase !== 'idle') return false;
    this.error = null;
    if (!this.canAfford(mode)) {
      this.error = this.t('err.balance');
      this.autoplayLeft = 0;
      return false;
    }
    this.phase = 'playing';
    const started = performance.now();
    const price = Math.round(this.cost(mode) * 100);
    let ok = true;
    try {
      const res = await this.transport.play(this.bet, this.rgsMode(mode));
      this.balance = res.balance.amount;
      this.lastRoundBet = res.round.amount || this.bet;
      this.lastRoundPrice = price;
      this.roundMode = mode;
      await this.playEvents(res.round.events, 0, res.round.active);
      const minMs = this.jurisdiction.minimumRoundDuration || 0;
      const elapsed = performance.now() - started;
      if (minMs > elapsed) await new Promise((r) => setTimeout(r, minMs - elapsed));
      if (res.round.active) this.balance = (await this.transport.endRound()).amount;
    } catch (e) {
      this.error = this.describe(e);
      this.autoplayLeft = 0;
      ok = false;
    } finally {
      this.phase = 'idle';
      this.rounds++;
    }
    return ok;
  }

  private async playEvents(events: GameEvent[], from: number, saveProgress = true) {
    this.skipRequested = false;
    await this.player.play(events, {
      from,
      price: this.lastRoundPrice,
      t: this.t,
      checkpoint: saveProgress
        ? (i) => {
            this.skipRequested = false;
            this.transport.saveEvent(String(i)).catch(() => {});
          }
        : undefined,
    });
    this.skipRequested = false;
  }

  async autoplay(n: number) {
    this.autoplayLeft = n;
    while (this.autoplayLeft > 0 && this.phase === 'idle') {
      this.autoplayLeft--;
      const ok = await this.spin();
      if (!ok) break;
    }
    this.autoplayLeft = 0;
  }

  stopAutoplay() {
    this.autoplayLeft = 0;
  }

  // ---------------------------------------------------------------- replay
  async loadReplay() {
    const r = this.params.replay!;
    this.phase = 'replay-loading';
    this.currency = this.params.currency || 'USD';
    try {
      const res = await this.transport.replay(r.game, r.version, r.mode, r.event);
      this.replayEvents = res.events;
      const amount = r.amount && r.amount > 0n ? r.amount : 1_000_000n;
      this.lastRoundBet = amount;
      this.lastRoundPrice = Math.round(res.costMultiplier * 100);
      this.roundMode = r.mode.toLowerCase();
      this.replayInfo = { mode: r.mode, cost: res.costMultiplier, payoutMultiplier: res.payoutMultiplier, amount };
      this.phase = 'replay-ready';
    } catch (e) {
      this.error = this.describe(e) === this.t('err.generic') ? this.t('err.replay') : this.describe(e);
      this.phase = 'error';
    }
  }

  async playReplay() {
    if (this.phase !== 'replay-ready' && this.phase !== 'replay-done') return;
    this.phase = 'replay-playing';
    await this.playEvents(this.replayEvents, 0, false);
    this.phase = 'replay-done';
    this.rounds++;
  }
}
