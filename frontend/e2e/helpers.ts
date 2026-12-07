import { expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import zlib from 'node:zlib';

/** A winning book id from the demo pack of a mode (the demo replays only books in its pack). */
export function demoBookId(mode: string, minPayout = 1): number {
  const file = new URL(`../demo-public/demo/books_${mode}.json.gz`, import.meta.url);
  const pack = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const book = pack.books.find((b: { payoutMultiplier: number }) => b.payoutMultiplier >= minPayout);
  if (!book) throw new Error(`no book with payout >= ${minPayout} in ${mode}`);
  return book.id;
}

export const DEMO = 'http://localhost:4173/';
export const PROD = 'http://localhost:4174/';

/** Parse a displayed amount such as "10,000.00 DEMO" or "$1.00". */
export function amountOf(text: string): number {
  const m = text.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!m) throw new Error(`no amount in "${text}"`);
  return Number(m[0]);
}

export async function roundsDone(page: Page): Promise<number> {
  return Number(await page.locator('.shell').getAttribute('data-rounds'));
}

/**
 * Wait until more than `before` rounds are finished (the counter avoids racing
 * very short rounds). The tests run in turbo; SKIP is not pressed because the
 * same button becomes SPIN when the round ends, and a late click would start a
 * second round.
 */
export async function finishRound(page: Page, before: number, timeout = 120_000) {
  await expect
    .poll(() => roundsDone(page), { timeout, intervals: [100, 250, 500] })
    .toBeGreaterThan(before);
}

/** Click SPIN and wait for the round to finish. */
export async function playRound(page: Page) {
  const before = await roundsDone(page);
  await page.getByTestId('spin').click();
  await finishRound(page, before);
  await waitIdle(page);
}

export async function waitIdle(page: Page) {
  await expect(page.getByTestId('spin')).toHaveText(/^(SPIN|PLAY)$/, { timeout: 30_000 });
  await expect(page.getByTestId('spin')).toBeEnabled();
}
