import { expect, test, type Route } from '@playwright/test';
import fs from 'node:fs';
import { amountOf, playRound, PROD, waitIdle } from './helpers';

const rounds = JSON.parse(fs.readFileSync(new URL('../src/lib/game/__fixtures__/rounds.json', import.meta.url), 'utf8'));
const GAME = JSON.parse(fs.readFileSync(new URL('../../shared/game-data.json', import.meta.url), 'utf8'));
const BREACH_COST = GAME.modes.find((m: { name: string }) => m.name === 'breach').cost;
const RGS = 'https://rgs.e2e.test';

// A zero-payout round: a board with no cluster (orthogonal neighbours always differ).
const PAYING = ['L1', 'L2', 'L3', 'L4', 'L5', 'H1', 'H2', 'H3', 'H4', 'H5'];
const LOSING_ROUND = {
  payout: 0,
  events: [
    {
      index: 0,
      type: 'reveal',
      gameType: 'basegame',
      level: 'base',
      cols: 7,
      rows: 7,
      board: Array.from({ length: 7 }, (_, c) => Array.from({ length: 7 }, (_, r) => PAYING[(3 * c + 7 * r + 1) % 10])),
    },
    { index: 1, type: 'finalWin', amount: 0 },
  ],
};

interface Calls {
  path: string;
  body: Record<string, unknown> | null;
}

/** A scripted RGS: authenticate → play (a known Python-generated round) → event → end-round. */
async function mockRgs(page: import('@playwright/test').Page, opts: { social?: boolean; round?: string; currency?: string; jurisdiction?: Record<string, unknown>; balance?: bigint; losing?: boolean; levels?: string } = {}) {
  const calls: Calls[] = [];
  let balance = opts.balance ?? 100_000_000n; // 100.00
  const fx = opts.losing ? LOSING_ROUND : rounds[opts.round ?? 'base_cores'];
  const levels =
    opts.levels ?? '"minBet":100000,"maxBet":100000000,"stepBet":100000,"defaultBetLevel":1000000,"betLevels":[100000,200000,500000,1000000,2000000,5000000]';
  let payout = 0n;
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
          `{"balance":${bal()},"config":{${levels},"gameModes":[{"mode":"STABLE","costMultiplier":1},{"mode":"DYNAMIC","costMultiplier":1},{"mode":"CHAOS","costMultiplier":1},{"mode":"BREACH","costMultiplier":${BREACH_COST}}],"jurisdiction":${JSON.stringify({ socialCasino: !!opts.social, disabledBuyFeature: false, ...(opts.jurisdiction ?? {}) })}},"round":null}`,
        );
      case '/wallet/play': {
        const bet = BigInt(body.amount);
        payout = (bet * BigInt(fx.payout)) / 100n;
        balance -= bet;
        return json(
          route,
          `{"balance":${bal()},"round":{"betID":42,"amount":${bet},"payout":${payout},"payoutMultiplier":${fx.payout / 100},"active":${payout > 0n},"mode":"${body.mode}","event":null,"state":${JSON.stringify(fx.events)}}}`,
        );
      }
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
  await page.addInitScript(() => localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 2, sound: false, welcome: false })));
});

test('production build: full round against an RGS, win credited by end-round only', async ({ page }) => {
  // a round with a bonus: progress is saved with /bet/event at every free spin
  const rgs = await mockRgs(page, { round: 'level_up' });
  const errors: string[] = [];
  const consoleMessages: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // GPU driver notices are written by the browser itself (software WebGL in headless Chromium), not by the game
    if (!m.text().startsWith('[.WebGL-')) consoleMessages.push(`${m.type()}: ${m.text()}`);
  });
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
  expect(amountOf((await page.getByTestId('win').textContent())!)).toBeCloseTo(rounds.level_up.payout / 100, 2);
  expect(errors).toEqual([]);
  // reviewers: nothing about the game in the console (no logs, warnings or banners)
  expect(consoleMessages).toEqual([]);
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

test('production build: session timer, net position and RTP when the jurisdiction asks for them', async ({ page }) => {
  await mockRgs(page, { jurisdiction: { displaySessionTimer: true, displayNetPosition: true, displayRTP: true } });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  const info = page.getByTestId('session-info');
  await expect(info).toContainText(/SESSION 00:00:\d\d/);
  await expect(info).toContainText('NET +$0.00');
  await expect(info).toContainText('RTP 96.70%');
  await playRound(page);
  const win = rounds.base_cores.payout / 100 - 1;
  await expect(info).toContainText(`NET ${win >= 0 ? '+' : '−'}$${Math.abs(win).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
});

test('production build: session info hidden by default', async ({ page }) => {
  await mockRgs(page);
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await expect(page.getByTestId('session-info')).toHaveCount(0);
});

test('production build: a losing round is not closed with end-round', async ({ page }) => {
  const rgs = await mockRgs(page, { losing: true });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await playRound(page);
  expect(rgs.calls.filter((c) => c.path === '/wallet/play')).toHaveLength(1);
  expect(rgs.calls.filter((c) => c.path === '/wallet/end-round')).toHaveLength(0);
  await expect(page.getByTestId('balance')).toHaveText('$99.00');
  await expect(page.getByTestId('win')).toHaveText('$0.00');
});

test('production build: no play request when the balance is too low', async ({ page }) => {
  const rgs = await mockRgs(page, { balance: 50_000n }); // 0.05 < minimum bet 0.10
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await page.getByTestId('spin').click();
  await expect(page.getByRole('alert')).toContainText(/insufficient balance/i);
  expect(rgs.calls.filter((c) => c.path === '/wallet/play')).toHaveLength(0);
});

test('production build: the space bar starts a round', async ({ page }) => {
  const rgs = await mockRgs(page, { losing: true });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('Space');
  await expect.poll(() => rgs.calls.filter((c) => c.path === '/wallet/play').length).toBe(1);
});

test('production build: replay through the RGS, without any wallet call', async ({ page }) => {
  const calls: string[] = [];
  const fx = rounds.base_cores;
  await page.route(`${RGS}/**`, async (route) => {
    const url = new URL(route.request().url());
    calls.push(`${route.request().method()} ${url.pathname}`);
    if (url.pathname === '/bet/replay/game-uuid/3/BREACH/1234') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ payoutMultiplier: fx.payout / 100, costMultiplier: BREACH_COST, state: fx.events }),
      });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto(`${PROD}?replay=true&game=game-uuid&version=3&mode=BREACH&event=1234&rgs_url=rgs.e2e.test&currency=EUR&amount=2000000`);
  await expect(page.getByTestId('replay-play')).toBeVisible();
  await expect(page.locator('body')).toContainText(`€${(BREACH_COST * 2).toLocaleString('en-US', { minimumFractionDigits: 2 })}`); // real cost: cost x 2.00
  await page.getByTestId('replay-play').click();
  await expect(page.getByTestId('replay-again')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId('replay-win')).toHaveText(`€${((fx.payout / 100) * 2).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
  expect(calls).toEqual(['GET /bet/replay/game-uuid/3/BREACH/1234']);
});

test('production build: autoplay starts only after confirmation and stops after the chosen count', async ({ page }) => {
  const rgs = await mockRgs(page, { losing: true });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  // the AUTO button of the control bar opens the autoplay settings; nothing is played yet
  await page.locator('.controls').getByRole('button', { name: 'AUTO', exact: true }).click();
  const modal = page.locator('.modal');
  await modal.getByRole('button', { name: '10', exact: true }).click();
  await modal.getByRole('button', { name: 'AUTO', exact: true }).click();
  await expect(modal).toContainText('Start autoplay for 10 spins at $1.00 each?');
  expect(rgs.calls.filter((c) => c.path === '/wallet/play')).toHaveLength(0);
  await page.getByTestId('confirm-auto').click();
  await expect.poll(() => rgs.calls.filter((c) => c.path === '/wallet/play').length, { timeout: 90_000 }).toBe(10);
  await waitIdle(page);
  await page.waitForTimeout(1500);
  expect(rgs.calls.filter((c) => c.path === '/wallet/play')).toHaveLength(10);
  await expect(page.getByTestId('balance')).toHaveText('$90.00');
});

test('production build: autoplay is not offered when the jurisdiction disables it', async ({ page }) => {
  await mockRgs(page, { jurisdiction: { disabledAutoplay: true } });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await page.getByRole('button', { name: 'SETTINGS' }).click();
  await expect(page.locator('.modal')).toBeVisible();
  await expect(page.getByRole('button', { name: 'AUTO', exact: true })).toHaveCount(0);
});

test('production build: feature access is hidden when the jurisdiction disables it', async ({ page }) => {
  await mockRgs(page, { jurisdiction: { disabledBuyFeature: true } });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await expect(page.getByRole('button', { name: 'FEATURE ACCESS' })).toHaveCount(0);
});

test('production build: bet levels come from authenticate, never from the game', async ({ page }) => {
  const rgs = await mockRgs(page, {
    losing: true,
    levels: '"minBet":300000,"maxBet":1300000,"stepBet":100000,"defaultBetLevel":700000,"betLevels":[300000,700000,1300000,9000000]',
  });
  await page.goto(`${PROD}?sessionID=s&rgs_url=rgs.e2e.test`);
  await waitIdle(page);
  await expect(page.getByTestId('bet')).toHaveText('$0.70');
  await page.getByRole('button', { name: 'Increase' }).click();
  await expect(page.getByTestId('bet')).toHaveText('$1.30');
  // 9.00 is above maxBet: the last usable level is 1.30
  await expect(page.getByRole('button', { name: 'Increase' })).toBeDisabled();
  await page.getByRole('button', { name: 'Decrease' }).click();
  await page.getByRole('button', { name: 'Decrease' }).click();
  await expect(page.getByTestId('bet')).toHaveText('$0.30');
  await expect(page.getByRole('button', { name: 'Decrease' })).toBeDisabled();
  await playRound(page);
  expect(rgs.calls.find((c) => c.path === '/wallet/play')!.body!.amount).toBe(300000);
});

test('production build: unknown replay shows an error', async ({ page }) => {
  await page.route(`${RGS}/**`, (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto(`${PROD}?replay=true&game=g&version=1&mode=dynamic&event=999&rgs_url=rgs.e2e.test`);
  await expect(page.getByRole('alert')).toContainText(/replay could not be loaded/i);
  await expect(page.getByTestId('replay-play')).toHaveCount(0);
});
