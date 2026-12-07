/** Defensive conversion of RGS JSON payloads into typed objects. */
import type { Json } from '../bigjson';
import { toBig } from '../money';
import type { GameEvent } from '../game/events';
import type { AuthResult, Balance, BetConfig, Jurisdiction, Round } from './types';

type Obj = { [k: string]: Json };

const obj = (v: Json | undefined): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const bool = (v: Json | undefined) => v === true;
const num = (v: Json | undefined, d = 0) => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : d);

export function parseBalance(v: Json | undefined): Balance {
  const b = obj(v);
  return { amount: toBig(b.amount ?? 0), currency: typeof b.currency === 'string' ? b.currency : '' };
}

export function parseJurisdiction(v: Json | undefined): Jurisdiction {
  const j = obj(v);
  return {
    socialCasino: bool(j.socialCasino),
    disabledFullscreen: bool(j.disabledFullscreen),
    disabledTurbo: bool(j.disabledTurbo),
    disabledSuperTurbo: bool(j.disabledSuperTurbo),
    disabledAutoplay: bool(j.disabledAutoplay),
    disabledSlamstop: bool(j.disabledSlamstop),
    disabledSpacebar: bool(j.disabledSpacebar),
    disabledBuyFeature: bool(j.disabledBuyFeature),
    displayNetPosition: bool(j.displayNetPosition),
    displayRTP: bool(j.displayRTP),
    displaySessionTimer: bool(j.displaySessionTimer),
    minimumRoundDuration: num(j.minimumRoundDuration),
  };
}

export function parseConfig(v: Json | undefined): BetConfig {
  const c = obj(v);
  const levels = Array.isArray(c.betLevels) ? c.betLevels.map((x) => toBig(x)) : [];
  const modes = Array.isArray(c.gameModes)
    ? c.gameModes.map((m) => {
        const o = obj(m);
        return {
          mode: String(o.mode ?? ''),
          costMultiplier: num(o.costMultiplier, 1),
          maxBet: o.maxBet === undefined ? null : toBig(o.maxBet),
        };
      })
    : [];
  return {
    minBet: toBig(c.minBet ?? 0),
    maxBet: toBig(c.maxBet ?? 0),
    stepBet: toBig(c.stepBet ?? 1),
    defaultBetLevel: toBig(c.defaultBetLevel ?? c.minBet ?? 0),
    betLevels: levels,
    gameModes: modes,
    jurisdiction: parseJurisdiction(c.jurisdiction),
  };
}

/** The round `state` is the book's event list (an array, or an object holding `events`). */
export function parseEvents(state: Json | undefined): GameEvent[] {
  if (Array.isArray(state)) return state as unknown as GameEvent[];
  const o = obj(state);
  if (Array.isArray(o.events)) return o.events as unknown as GameEvent[];
  return [];
}

export function parseRound(v: Json | undefined): Round | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = v as Obj;
  return {
    betID: typeof r.betID === 'number' || typeof r.betID === 'bigint' ? r.betID : null,
    amount: toBig(r.amount ?? 0),
    payout: toBig(r.payout ?? 0),
    payoutMultiplier: num(r.payoutMultiplier),
    active: bool(r.active),
    mode: String(r.mode ?? ''),
    events: parseEvents(r.state),
    event: typeof r.event === 'string' ? r.event : null,
  };
}

export function parseAuth(v: Json): AuthResult {
  const o = obj(v);
  return { balance: parseBalance(o.balance), config: parseConfig(o.config), round: parseRound(o.round) };
}
