import { expect, test, type Route } from '@playwright/test';
import fs from 'node:fs';
import { amountOf, playRound, PROD, waitIdle } from './helpers';

const rounds = JSON.parse(fs.readFileSync(new URL('../src/lib/game/__fixtures__/rounds.json', import.meta.url), 'utf8'));
const GAME = JSON.parse(fs.readFileSync(new URL('../../shared/game-data.json', import.meta.url), 'utf8'));
const BREACH_COST = GAME.modes.find((m: { name: string }) => m.name === 'breach').cost;
const RGS = 'https://rgs.e2e.test';

interface Calls {
  path: string;
  body: Record<string, unknown> | null;
}

/** A scripted RGS: authenticate → play (a known Python-generated round) → event → end-round. */
async function mockRgs(page: import('@playwright/test').Page, opts: { social?: boolean; round?: string; currency?: string } = {}) {
  const calls: Calls[] = [];
  let balance = 100_000_000n; // 100.00
  const fx = rounds[opts.round ?? 'base_features'];
  const bet = 1_000_000n;
  const payout = (bet * BigInt(fx.payout)) / 100n;
  const json = (route: Route, body: string, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body, headers: { 'access-control-allow-origin': '*' } });
  await page.route(`${RGS}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const path = new URL(req.url()).pathname;
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    calls.push({ path, body });
    const bal = () => `{"amount":${balance},"currency":"${opts.currency ?? 'USD'}"}`;
    switch (path) {
      case '/wallet/authenticate':
        return json(
          route,
          `{"balance":${bal()},"config":{"minBet":100000,"maxBet":100000000,"stepBet":100000,"defaultBetLevel":1000000,"betLevels":[100000,200000,500000,1000000,2000000,5000000],"gameModes":[{"mode":"STABLE","costMultiplier":1},{"mode":"DYNAMIC","costMultiplier":1},{"mode":"CHAOS","costMultiplier":1},{"mode":"BREACH","costMultiplier":${BREACH_COST}}],"jurisdiction":{"socialCasino":${!!opts.social},"disabledBuyFeature":false}},"round":null}`,
        );
      case '/wallet/play':
        balance -= bet;
        return json(
          route,
          `{"balance":${bal()},"round":{"betID":42,"amount":${bet},"payout":${payout},"payoutMultiplier":${fx.payout / 100},"active":${payout > 0n},"mode":"${body.mode}","event":null,"state":${JSON.stringify(fx.events)}}}`,
        );
      case '/bet/event':
        return json(route, `{"event":${JSON.stringify(body.event)}}`);
      case '/wallet/end-round':
        balance += payout;
        return json(route, `{"balance":${bal()}}`);
      case '/wallet/balance':
        return json(route, `{"balance":${bal()}}`);
      default:
        return json(route, '{"error":"ERR_VAL","message":"unknown"}', 400);
    }
  });
  return { calls, expectedFinal: () => balance };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 2, sound: false })));
});

test('production build: full round against an RGS, win credited by end-round only', async ({ page }) => {
  const rgs = await mockRgs(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${PROD}?sessionID=s-123&rgs_url=rgs.e2e.test&lang=en&currency=USD`);
  await waitIdle(page);
  await expect(page.getByTestId('balance')).toHaveText('$100.00');
  await expect(page.getByTestId('bet')).toHaveText('$1.00');
  // production bundle: no demo banner, no developer panel
  await expect(page.getByRole('note')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'DEV' })).toHaveCount(0);

  await playRound(page);
  const play = rgs.calls.find((c) => c.path === '/wallet/play')!;
  expect(play.body).toEqual({ amount: 1000000, sessionID: 's-123', mode: 'DYNAMIC' });
  expect(rgs.calls.filter((c) => c.path === '/wallet/end-round')).toHaveLength(1);
  const events = rgs.calls.filter((c) => c.path === '/bet/event').map((c) => c.body!.event);
  expect(events.length).toBeGreaterThan(0);
  for (const e of events) expect(e).toMatch(/^\d+$/);
  const final = Number(rgs.expectedFinal()) / 1e6;
  await expect(page.getByTestId('balance')).toHaveText(`$${final.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
  expect(amountOf((await page.getByTestId('win').textContent())!)).toBeCloseTo(rounds.base_features.payout / 100, 2);
  expect(errors).toEqual([]);
});

test('production build: modes missing from the RGS are not offered', async ({ page }) => {
  await mockRgs(page);
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await page.getByRole('button', { name: 'FEATURE ACCESS' }).click();
  await expect(page.getByTestId('feature-breach')).toBeEnabled();
  await expect(page.getByTestId('feature-overclock')).toBeDisabled();
});

test('production build: unreachable RGS shows an error, never a demo', async ({ page }) => {
  await page.route('https://rgs.down.test/**', (r) => r.abort('connectionrefused'));
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.down.test`);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('spin')).toBeDisabled();
  await expect(page.getByTestId('balance')).not.toContainText('DEMO');
});

test('production build: social casino jurisdiction switches wording', async ({ page }) => {
  await mockRgs(page, { social: true, currency: 'XSC' });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test&currency=XSC`);
  await waitIdle(page);
  const text = (await page.locator('footer').innerText()).toUpperCase();
  expect(text).not.toContain('BET');
  expect(text).toContain('PLAY');
  await expect(page.getByTestId('balance')).toHaveText('100.00 SC');
});
