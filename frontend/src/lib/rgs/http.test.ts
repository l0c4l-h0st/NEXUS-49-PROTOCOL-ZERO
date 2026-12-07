import { describe, expect, it, vi } from 'vitest';
import { HttpRgs } from './http';
import { RgsError } from './types';

function fake(status: number, body: string) {
  return vi.fn(async () => new Response(body, { status }));
}

describe('HttpRgs', () => {
  it('calls https://{rgs_url}/wallet/authenticate and parses big amounts', async () => {
    const f = fake(
      200,
      '{"balance":{"amount":123456789012345678901,"currency":"USD"},"config":{"minBet":100000,"maxBet":1000000000,"stepBet":100000,"defaultBetLevel":1000000,"betLevels":[100000,1000000],"gameModes":[{"mode":"dynamic","costMultiplier":1,"maxBet":1000000000}],"jurisdiction":{"socialCasino":true}}}',
    );
    const rgs = new HttpRgs('rgs.example.test', 'S1', f as unknown as typeof fetch);
    const auth = await rgs.authenticate();
    expect(f).toHaveBeenCalledWith('https://rgs.example.test/wallet/authenticate', expect.objectContaining({ method: 'POST' }));
    expect(auth.balance.amount).toBe(123456789012345678901n);
    expect(auth.config.betLevels).toEqual([100000n, 1000000n]);
    expect(auth.config.jurisdiction.socialCasino).toBe(true);
    expect(auth.round).toBeNull();
  });

  it('sends amount as a JSON number and reads the round state', async () => {
    const f = fake(200, '{"balance":{"amount":0,"currency":"EUR"},"round":{"betID":7,"amount":1000000,"payout":0,"payoutMultiplier":0,"active":false,"mode":"dynamic","state":[{"index":0,"type":"finalWin","amount":0}]}}');
    const rgs = new HttpRgs('https://rgs.example.test/', 'S1', f as unknown as typeof fetch);
    const res = await rgs.play(1_000_000n, 'dynamic');
    const body = (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string;
    expect(body).toBe('{"amount":1000000,"sessionID":"S1","mode":"dynamic"}');
    expect(res.round.events).toHaveLength(1);
    expect(res.round.active).toBe(false);
  });

  it('maps RGS error codes', async () => {
    const rgs = new HttpRgs('h', 's', fake(400, '{"error":"ERR_IPB","message":"insufficient"}') as unknown as typeof fetch);
    await expect(rgs.play(1n, 'x')).rejects.toMatchObject({ code: 'ERR_IPB' });
    const paused = new HttpRgs('h', 's', fake(423, '') as unknown as typeof fetch);
    await expect(paused.play(1n, 'x')).rejects.toMatchObject({ code: 'ERR_PAUSED' });
    const down = new HttpRgs('h', 's', vi.fn(async () => { throw new TypeError('fail'); }) as unknown as typeof fetch);
    await expect(down.balance()).rejects.toBeInstanceOf(RgsError);
  });

  it('replay uses GET /bet/replay/{game}/{version}/{mode}/{event} without a session', async () => {
    const f = fake(200, '{"payoutMultiplier":25.0,"costMultiplier":1.0,"state":[{"index":0,"type":"finalWin","amount":2500}]}');
    const rgs = new HttpRgs('rgs.example.test', '', f as unknown as typeof fetch);
    const r = await rgs.replay('g-1', '2', 'dynamic', '55');
    expect(f).toHaveBeenCalledWith('https://rgs.example.test/bet/replay/g-1/2/dynamic/55', expect.objectContaining({ method: 'GET' }));
    expect(r.payoutMultiplier).toBe(25);
    expect(r.events[0].type).toBe('finalWin');
  });

  it('404 on replay is reported as not found', async () => {
    const rgs = new HttpRgs('h', '', fake(404, 'Not Found') as unknown as typeof fetch);
    await expect(rgs.replay('g', '1', 'm', '1')).rejects.toMatchObject({ code: 'ERR_NOT_FOUND' });
  });
});
