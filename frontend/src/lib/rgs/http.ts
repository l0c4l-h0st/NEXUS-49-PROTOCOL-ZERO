/** Stake Engine RGS client (wallet + bet endpoints). The host always comes from `rgs_url`. */
import { parseJson, stringifyJson, type Json } from '../bigjson';
import { parseAuth, parseBalance, parseEvents, parseRound } from './parse';
import { RgsError, type RgsErrorCode, type RgsTransport } from './types';

const KNOWN: RgsErrorCode[] = ['ERR_VAL', 'ERR_IPB', 'ERR_GLE', 'ERR_ACT', 'ERR_GEN'];

export class HttpRgs implements RgsTransport {
  readonly kind = 'rgs' as const;
  private base: string;

  constructor(
    rgsUrl: string,
    private sessionID: string,
    private fetchImpl: typeof fetch = fetch.bind(globalThis),
  ) {
    const host = rgsUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    this.base = `https://${host}`;
  }

  private async request(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Json> {
    let res: Response;
    try {
      res = await this.fetchImpl(this.base + path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? stringifyJson(body) : undefined,
      });
    } catch {
      throw new RgsError('ERR_NETWORK', 'network error', 0);
    }
    const text = await res.text();
    let json: Json = null;
    try {
      json = text ? parseJson(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const o = json && typeof json === 'object' && !Array.isArray(json) ? (json as { [k: string]: Json }) : {};
      const code = typeof o.error === 'string' && KNOWN.includes(o.error as RgsErrorCode) ? (o.error as RgsErrorCode) : null;
      const message = typeof o.message === 'string' ? o.message : text.slice(0, 120);
      if (code) throw new RgsError(code, message, res.status);
      if (res.status === 423) throw new RgsError('ERR_PAUSED', 'new rounds are paused', 423);
      if (res.status === 429) throw new RgsError('ERR_RATE', 'too many requests', 429);
      if (res.status === 404) throw new RgsError('ERR_NOT_FOUND', 'not found', 404);
      if (res.status === 400) throw new RgsError('ERR_BAD_REQUEST', message || 'bad request', 400);
      throw new RgsError('ERR_GEN', message || `HTTP ${res.status}`, res.status);
    }
    return json;
  }

  async authenticate() {
    return parseAuth(await this.request('POST', '/wallet/authenticate', { sessionID: this.sessionID }));
  }

  async balance() {
    const r = await this.request('POST', '/wallet/balance', { sessionID: this.sessionID });
    return parseBalance((r as { balance?: Json })?.balance);
  }

  async play(amount: bigint, mode: string) {
    const r = (await this.request('POST', '/wallet/play', { amount, sessionID: this.sessionID, mode })) as {
      [k: string]: Json;
    };
    const round = parseRound(r.round);
    if (!round) throw new RgsError('ERR_GEN', 'missing round in play response');
    return { balance: parseBalance(r.balance), round };
  }

  async endRound() {
    const r = await this.request('POST', '/wallet/end-round', { sessionID: this.sessionID });
    return parseBalance((r as { balance?: Json })?.balance);
  }

  async saveEvent(event: string) {
    await this.request('POST', '/bet/event', { sessionID: this.sessionID, event: event.slice(0, 32) });
  }

  async replay(game: string, version: string, mode: string, event: string) {
    const path = `/bet/replay/${encodeURIComponent(game)}/${encodeURIComponent(version)}/${encodeURIComponent(mode)}/${encodeURIComponent(event)}`;
    const r = (await this.request('GET', path)) as { [k: string]: Json };
    const num = (v: Json | undefined) => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : 0);
    return { payoutMultiplier: num(r.payoutMultiplier), costMultiplier: num(r.costMultiplier) || 1, events: parseEvents(r.state) };
  }
}
