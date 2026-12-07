import type { GameEvent } from '../game/events';

export interface Balance {
  amount: bigint;
  currency: string;
}

export interface Jurisdiction {
  socialCasino: boolean;
  disabledFullscreen: boolean;
  disabledTurbo: boolean;
  disabledSuperTurbo: boolean;
  disabledAutoplay: boolean;
  disabledSlamstop: boolean;
  disabledSpacebar: boolean;
  disabledBuyFeature: boolean;
  displayNetPosition: boolean;
  displayRTP: boolean;
  displaySessionTimer: boolean;
  minimumRoundDuration: number;
}

export interface GameModeInfo {
  mode: string;
  costMultiplier: number;
  maxBet: bigint | null;
}

export interface BetConfig {
  minBet: bigint;
  maxBet: bigint;
  stepBet: bigint;
  defaultBetLevel: bigint;
  betLevels: bigint[];
  gameModes: GameModeInfo[];
  jurisdiction: Jurisdiction;
}

export interface Round {
  betID: number | bigint | null;
  amount: bigint;
  payout: bigint;
  payoutMultiplier: number;
  active: boolean;
  mode: string;
  events: GameEvent[];
  /** Last value stored with /bet/event (resume position), if any. */
  event: string | null;
}

export interface AuthResult {
  balance: Balance;
  config: BetConfig;
  round: Round | null;
}

export interface PlayResult {
  balance: Balance;
  round: Round;
}

export interface ReplayResult {
  payoutMultiplier: number;
  costMultiplier: number;
  events: GameEvent[];
}

export type RgsErrorCode =
  | 'ERR_VAL'
  | 'ERR_IPB'
  | 'ERR_GLE'
  | 'ERR_ACT'
  | 'ERR_GEN'
  | 'ERR_PAUSED'
  | 'ERR_NETWORK'
  | 'ERR_NOT_FOUND'
  | 'ERR_BAD_REQUEST'
  | 'ERR_RATE';

export class RgsError extends Error {
  constructor(
    public code: RgsErrorCode,
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

/** Everything the game needs from a server. Implemented by the HTTP client and by the local demo. */
export interface RgsTransport {
  readonly kind: 'rgs' | 'local-demo';
  authenticate(): Promise<AuthResult>;
  balance(): Promise<Balance>;
  play(amount: bigint, mode: string): Promise<PlayResult>;
  endRound(): Promise<Balance>;
  saveEvent(event: string): Promise<void>;
  replay(game: string, version: string, mode: string, event: string): Promise<ReplayResult>;
}
