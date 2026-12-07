/**
 * Money is handled as `bigint` micro-units (RGS API: 1_000_000 = 1.00).
 * Book amounts are integers where 100 = 1x the base bet.
 */
import { CURRENCIES, type CurrencyMeta } from './currencies';

export const API_UNIT = 1_000_000n;

export function toBig(v: unknown): bigint {
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return BigInt(Math.round(v));
  if (typeof v === 'string' && /^-?\d+$/.test(v)) return BigInt(v);
  throw new TypeError(`not an integer amount: ${String(v)}`);
}

/** Win in micro-units for a book amount (100 = 1x) at a given base bet. Exact. */
export function bookToMoney(bookAmount: number, baseBet: bigint): bigint {
  return (baseBet * BigInt(bookAmount)) / 100n;
}

/** "x" display of a book amount, e.g. 2350 -> "23.5". */
export function bookToX(bookAmount: number): string {
  const whole = Math.floor(bookAmount / 100);
  const frac = bookAmount % 100;
  if (frac === 0) return whole.toLocaleString('en-US');
  return `${whole.toLocaleString('en-US')}.${String(frac).padStart(2, '0').replace(/0$/, '')}`;
}

export function currencyMeta(code: string): CurrencyMeta {
  return CURRENCIES[code?.toUpperCase?.() ?? ''] ?? { symbol: code || '', decimals: 2, symbolAfter: true };
}

function groupDigits(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Format micro-units. `minDecimals` = the currency's decimals; if the amount has
 * more significant decimals (e.g. a $0.001 win at a $0.01 bet) they are shown,
 * up to 6, so a win is always displayed exactly.
 */
export function formatMoney(amount: bigint, code: string, opts: { exact?: boolean } = {}): string {
  const meta = currencyMeta(code);
  const neg = amount < 0n;
  const abs = neg ? -amount : amount;
  const int = abs / API_UNIT;
  let frac = (abs % API_UNIT).toString().padStart(6, '0');
  let decimals = meta.decimals;
  if (opts.exact) {
    const significant = frac.replace(/0+$/, '').length;
    decimals = Math.max(decimals, significant);
  }
  frac = frac.slice(0, decimals);
  const num = `${neg ? '-' : ''}${groupDigits(int.toString())}${decimals > 0 ? '.' + frac : ''}`;
  return meta.symbolAfter ? `${num} ${meta.symbol}` : `${meta.symbol}${num}`;
}
