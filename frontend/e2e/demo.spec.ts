import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { amountOf, DEMO, demoBookId, finishRound, playRound, roundsDone, waitIdle } from './helpers';

const GAME = JSON.parse(fs.readFileSync(new URL('../../shared/game-data.json', import.meta.url), 'utf8'));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // fresh demo wallet, fast animations
    if (!sessionStorage.getItem('e2e-init')) {
      localStorage.clear();
      localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 2, sound: false, welcome: false }));
      sessionStorage.setItem('e2e-init', '1');
    }
  });
});

test('local demo: boots with fictional credits and plays a base round @mobile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${DEMO}?local=1`);
  await expect(page.getByRole('note')).toContainText(/demo/i);
  await waitIdle(page);
  const balance = page.getByTestId('balance');
  await expect(balance).toContainText('10,000.00');
  await expect(balance).toContainText('DEMO');
  await expect(page.locator('canvas')).toBeVisible();

  const before = amountOf((await balance.textContent())!);
  const bet = amountOf((await page.getByTestId('bet').textContent())!);
  await playRound(page);
  const win = amountOf((await page.getByTestId('win').textContent())!);
  const after = amountOf((await balance.textContent())!);
  expect(after).toBeCloseTo(before - bet + win, 2);
  expect(errors).toEqual([]);
});

test('feature access requires confirmation and charges the bonus cost', async ({ page }) => {
  await page.goto(`${DEMO}?local=1`);
  await waitIdle(page);
  const balance = page.getByTestId('balance');
  const before = amountOf((await balance.textContent())!);
  await page.getByRole('button', { name: 'FEATURE ACCESS' }).click();
  await page.getByTestId('feature-breach').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  const costText = await dialog.locator('p').first().textContent();
  const cost = amountOf(costText!.split('for')[1] ?? costText!);
  const rounds = await roundsDone(page);
  await page.getByTestId('confirm-feature').click();
  // balance is debited before the bonus plays
  await expect.poll(async () => amountOf((await balance.textContent())!)).toBeCloseTo(before - cost, 2);
  await finishRound(page, rounds);
  await waitIdle(page);
  const win = amountOf((await page.getByTestId('win').textContent())!);
  expect(amountOf((await balance.textContent())!)).toBeCloseTo(before - cost + win, 2);
});

test('a feature spin is offered beside the bonuses and charges its own cost', async ({ page }) => {
  await page.goto(`${DEMO}?local=1`);
  await waitIdle(page);
  const balance = page.getByTestId('balance');
  const before = amountOf((await balance.textContent())!);
  const bet = amountOf((await page.getByTestId('bet').textContent())!);
  await page.getByRole('button', { name: 'FEATURE ACCESS' }).click();
  await expect(page.getByRole('heading', { name: 'FEATURE SPINS' })).toBeVisible();
  await page.getByTestId('feature-override').click();
  const rounds = await roundsDone(page);
  await page.getByTestId('confirm-feature').click();
  const cost = GAME.modes.find((m: { name: string }) => m.name === 'override').cost * bet;
  await expect.poll(async () => amountOf((await balance.textContent())!)).toBeCloseTo(before - cost, 2);
  await finishRound(page, rounds);
  await waitIdle(page);
  const win = amountOf((await page.getByTestId('win').textContent())!);
  expect(amountOf((await balance.textContent())!)).toBeCloseTo(before - cost + win, 2);
});

test('the welcome screen opens once and can be turned off', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 2, sound: false, welcome: true })));
  await page.goto(`${DEMO}?local=1`);
  const welcome = page.getByTestId('welcome');
  await expect(welcome).toBeVisible({ timeout: 30_000 });
  await expect(welcome).toContainText('MULTIPLIER CORES');
  await expect(welcome.getByRole('link', { name: 'See an example' })).toHaveAttribute('href', /event=2577/);
  await welcome.getByRole('checkbox').check();
  await page.getByTestId('welcome-play').click();
  await expect(welcome).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nexus49.settings.v1')!));
  expect(saved.welcome).toBe(false);
});

test('an interrupted round resumes after a reload', async ({ page }) => {
  await page.goto(`${DEMO}?local=1`);
  await waitIdle(page);
  await page.getByRole('button', { name: 'DEV' }).click();
  await page.getByTestId('force-k3').click();
  // reload in the middle of the bonus round
  await expect(page.locator('.shell')).toHaveAttribute('data-phase', 'playing');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: /unfinished round/i })).toBeVisible();
  await finishRound(page, 0);
  await waitIdle(page);
});

test('replay mode plays a recorded round without a session', async ({ page }) => {
  await page.goto(`${DEMO}?replay=true&game=nexus49&version=1&mode=dynamic&event=${demoBookId('dynamic', 200)}&amount=1000000&currency=EUR&local=1`);
  await expect(page.getByTestId('replay-play')).toBeVisible();
  await expect(page.getByTestId('spin')).toHaveCount(0);
  await page.getByTestId('replay-play').click();
  await expect(page.getByTestId('replay-again')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('replay-win')).toContainText('€');
});

test('a below-cost OVERRIDE replay reports the net loss without any big win overlay', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="bigwin"]')) document.documentElement.dataset.celebrated = 'true';
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${DEMO}?local=1&replay=true&game=nexus49&version=1&mode=override&event=106&amount=1000000&currency=DEMO`);
  await page.getByTestId('replay-play').click();
  await expect(page.getByTestId('replay-again')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('replay-win')).toHaveText('31.00 DEMO');
  await expect(page.getByTestId('round-net')).toContainText('-19.00 DEMO');
  await expect(page.locator('html')).not.toHaveAttribute('data-celebrated');
});

test('a recorded core activation shows the applied multiplier and exact returned amount @mobile', async ({ page }) => {
  await page.goto(`${DEMO}?local=1&replay=true&game=nexus49&version=1&mode=dynamic&event=2577&amount=1000000&currency=DEMO`);
  await page.getByTestId('replay-play').click();
  await expect(page.getByTestId('replay-again')).toBeVisible({ timeout: 45_000 });
  const equation = page.getByTestId('core-equation');
  await expect(equation).toBeInViewport();
  await expect(equation).toContainText(/0\.30 DEMO\s*×53\s*=\s*15\.90 DEMO/);
  await expect(page.getByTestId('replay-win')).toHaveText('15.90 DEMO');
});

test('social mode uses no restricted wording', async ({ page }) => {
  await page.goto(`${DEMO}?local=1&social=true`);
  await waitIdle(page);
  await page.getByRole('button', { name: /rules/i }).click();
  const text = (await page.locator('body').innerText()).toLowerCase();
  for (const word of [' bet ', ' bets ', 'buy', 'purchase', 'wager', 'gamble', 'cash', ' money', 'payout', ' paid', 'deposit', 'withdraw']) {
    expect(text, `found "${word}"`).not.toContain(word);
  }
});

test('BOOST (3x cost) must be confirmed before it is activated', async ({ page }) => {
  await page.goto(`${DEMO}?local=1`);
  await waitIdle(page);
  const boost = page.getByTestId('boost');
  await boost.click();
  await expect(page.getByRole('alertdialog')).toContainText('3×');
  await expect(boost).not.toBeChecked();
  await page.getByRole('button', { name: 'CANCEL' }).click();
  await expect(boost).not.toBeChecked();
  await boost.click();
  await page.getByTestId('confirm-boost').click();
  await expect(boost).toBeChecked();
  await expect(page.locator('footer')).toContainText('×3');
  // turning it off needs no confirmation
  await boost.click();
  await expect(boost).not.toBeChecked();
});

for (const [w, h] of [
  [1920, 1080],
  [1366, 768],
  [1024, 768],
  [390, 844],
  [844, 390],
  [360, 640],
  [800, 450],
  [480, 270],
]) {
  test(`fits ${w}x${h} without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${DEMO}?local=1`);
    await waitIdle(page);
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      w: innerWidth,
      h: innerHeight,
    }));
    expect(m.sw).toBeLessThanOrEqual(m.w);
    expect(m.sh).toBeLessThanOrEqual(m.h);
    const box = await page.getByTestId('spin').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(h);
    expect(box!.x + box!.width).toBeLessThanOrEqual(w);
    const canvas = await page.locator('canvas').boundingBox();
    expect(canvas!.width).toBeGreaterThan(100);
    expect(canvas!.height).toBeGreaterThan(80);
    await page.screenshot({ path: `test-results/layout-${w}x${h}.png` });
  });
}

test('replay fits a small popout', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  await page.goto(`${DEMO}?replay=true&game=nexus49&version=1&mode=dynamic&event=${demoBookId('dynamic')}&local=1`);
  await expect(page.getByTestId('replay-play')).toBeInViewport();
  const m = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  expect(m[0]).toBeLessThanOrEqual(m[1]);
});

test('a bonus starts with its rules card and waits for START', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nexus49.settings.v1', JSON.stringify({ turbo: 0, sound: false, welcome: false })));
  await page.goto(`${DEMO}?local=1`);
  await waitIdle(page);
  await page.getByRole('button', { name: 'DEV' }).click();
  await page.getByRole('button', { name: 'breach', exact: true }).click();
  const card = page.getByTestId('bonus-card');
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText('BREACH');
  await expect(card).toContainText(`${GAME.levels.breach.spins} FREE SPINS`);
  // it waits for the player (no autoplay, no turbo)
  await page.waitForTimeout(3000);
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'START' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.shell')).toHaveAttribute('data-phase', 'playing');
});

test.describe('language', () => {
  test.use({ locale: 'fr-FR' });

  test('the browser language is used when the launch URL gives none', async ({ page }) => {
    await page.goto(`${DEMO}?local=1`);
    await expect(page.getByTestId('spin')).toHaveText('LANCER', { timeout: 30_000 });
    await page.getByRole('button', { name: /règles/i }).click();
    await expect(page.locator('.modal')).toContainText('COMMENT JOUER');
  });

  test('the lang parameter of the launch URL comes first', async ({ page }) => {
    await page.goto(`${DEMO}?local=1&lang=en`);
    await waitIdle(page);
    await expect(page.getByTestId('spin')).toHaveText('SPIN');
  });
});
