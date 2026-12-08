/**
 * Local demo transport: behaves like the RGS (same calls, same errors, same
 * round lifecycle incl. resume) but uses fictional credits and plays books from
 * the demo packs. No network call leaves the page.
 */
import { RgsError, type AuthResult, type Balance, type PlayResult, type ReplayResult, type RgsTransport, type Round } from '../rgs/types';
import { loadPack, type DemoBook, type DemoPack } from './packs';

export const DEMO_CURRENCY = 'DEMO';
const START_BALANCE = 10_000_000_000n; // 10,000.00 fictional credits
const STORE_KEY = 'nexus49.demo.v1';

interface Stored {
  balance: string;
  round: null | { mode: string; amount: string; payout: string; bookId: number; event: string | null; criteria: string };
}

export interface ForceRequest {
  mode: string;
  criteria?: string;
  bookId?: number;
}

/** localStorage, or null where reading it throws (sandboxed frames, some private modes). */
function browserStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export class LocalDemoRgs implements RgsTransport {
  readonly kind = 'local-demo' as const;
  private state: Stored;
  private nextForce: ForceRequest | null = null;
  private rand: () => number;

  constructor(
    private modes: { name: string; cost: number }[],
    private storage: Storage | null = browserStorage(),
    rand: () => number = Math.random,
  ) {
    this.rand = rand;
    this.state = this.load();
  }

  private load(): Stored {
    try {
      const raw = this.storage?.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw) as Stored;
    } catch {
      /* ignore corrupt storage */
    }
    return { balance: START_BALANCE.toString(), round: null };
  }

  private save() {
    try {
      this.storage?.setItem(STORE_KEY, JSON.stringify(this.state));
    } catch {
      /* storage may be unavailable (private mode) */
    }
  }

  private bal(): Balance {
    return { amount: BigInt(this.state.balance), currency: DEMO_CURRENCY };
  }

  /** Dev tools: choose the next outcome (a criteria such as "k6" or a book id). */
  force(req: ForceRequest | null) {
    this.nextForce = req;
  }

  resetCredits() {
    this.state = { balance: START_BALANCE.toString(), round: null };
    this.save();
  }

  private async roundFromStore(): Promise<Round | null> {
    const r = this.state.round;
    if (!r) return null;
    const pack = await loadPack(r.mode);
    const book = pack.books.find((b) => b.id === r.bookId);
    if (!book) return null;
    return {
      betID: r.bookId,
      amount: BigInt(r.amount),
      payout: BigInt(r.payout),
      payoutMultiplier: book.payoutMultiplier / 100,
      active: true,
      mode: r.mode,
      events: book.events,
      event: r.event,
    };
  }

  async authenticate(): Promise<AuthResult> {
    const levels = [100_000n, 200_000n, 500_000n, 1_000_000n, 2_000_000n, 5_000_000n, 10_000_000n, 20_000_000n, 50_000_000n, 100_000_000n];
    return {
      balance: this.bal(),
      config: {
        minBet: levels[0],
        maxBet: levels[levels.length - 1],
        stepBet: 100_000n,
        defaultBetLevel: 1_000_000n,
        betLevels: levels,
        gameModes: this.modes.map((m) => ({ mode: m.name, costMultiplier: m.cost, maxBet: null })),
        jurisdiction: {
          socialCasino: false,
          disabledFullscreen: false,
          disabledTurbo: false,
          disabledSuperTurbo: false,
          disabledAutoplay: false,
          disabledSlamstop: false,
          disabledSpacebar: false,
          disabledBuyFeature: false,
          displayNetPosition: false,
          displayRTP: true,
          displaySessionTimer: false,
          minimumRoundDuration: 0,
        },
      },
      round: await this.roundFromStore(),
    };
  }

  async balance() {
    return this.bal();
  }

  private pick(pack: DemoPack, force: ForceRequest | null): DemoBook {
    if (force && force.mode === pack.mode) {
      if (force.bookId !== undefined) {
        const b = pack.books.find((x) => x.id === force.bookId);
        if (b) return b;
      }
      if (force.criteria) {
        const list = pack.showcase[force.criteria] ?? [];
        if (list.length) return pack.books[list[Math.floor(this.rand() * list.length)]];
      }
    }
    return pack.books[pack.draw[Math.floor(this.rand() * pack.draw.length)]];
  }

  async play(amount: bigint, mode: string): Promise<PlayResult> {
    if (this.state.round) throw new RgsError('ERR_VAL', 'round already active', 400);
    const info = this.modes.find((m) => m.name === mode);
    if (!info) throw new RgsError('ERR_VAL', 'unknown mode', 400);
    const cost = (amount * BigInt(Math.round(info.cost * 100))) / 100n;
    const balance = BigInt(this.state.balance);
    if (cost > balance) throw new RgsError('ERR_IPB', 'insufficient balance', 400);
    const pack = await loadPack(mode);
    const force = this.nextForce;
    this.nextForce = null;
    const book = this.pick(pack, force);
    const payout = (amount * BigInt(book.payoutMultiplier)) / 100n;
    this.state.balance = (balance - cost).toString();
    const active = payout > 0n;
    this.state.round = active
      ? { mode, amount: amount.toString(), payout: payout.toString(), bookId: book.id, event: null, criteria: book.criteria }
      : null;
    this.save();
    return {
      balance: this.bal(),
      round: {
        betID: book.id,
        amount,
        payout,
        payoutMultiplier: book.payoutMultiplier / 100,
        active,
        mode,
        events: book.events,
        event: null,
      },
    };
  }

  async endRound(): Promise<Balance> {
    const r = this.state.round;
    if (!r) throw new RgsError('ERR_VAL', 'no active round', 400);
    this.state.balance = (BigInt(this.state.balance) + BigInt(r.payout)).toString();
    this.state.round = null;
    this.save();
    return this.bal();
  }

  async saveEvent(event: string): Promise<void> {
    if (!this.state.round) throw new RgsError('ERR_VAL', 'no active round', 400);
    this.state.round.event = event.slice(0, 32);
    this.save();
  }

  async replay(_game: string, _version: string, mode: string, event: string): Promise<ReplayResult> {
    const info = this.modes.find((m) => m.name === mode);
    const pack = await loadPack(mode).catch(() => null);
    const book = pack?.books.find((b) => String(b.id) === event);
    if (!info || !pack || !book) throw new RgsError('ERR_NOT_FOUND', 'not found', 404);
    return { payoutMultiplier: book.payoutMultiplier / 100, costMultiplier: info.cost, events: book.events };
  }
}
