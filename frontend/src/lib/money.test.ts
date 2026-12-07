import { describe, expect, it } from 'vitest';
import { bookToMoney, bookToX, formatMoney } from './money';

describe('formatMoney (Stake Engine currency table)', () => {
  const cases: [string, bigint, string][] = [
    ['USD', 10_000_000n, '$10.00'],
    ['EUR', 1_234_567_890n, '€1,234.56'],
    ['CAD', 10_000_000n, 'CA$10.00'],
    ['MXN', 10_000_000n, 'MX$10.00'],
    ['JPY', 10_000_000n, '¥10'],
    ['USDT', 10_000_000n, '10.00 USDT'],
    ['BTC', 10_000_000n, '10.000000 BTC'],
    ['XSC', 10_000_000n, '10.00 SC'],
    ['XGC', 10_000_000n, '10.00 GC'],
    ['DKK', 10_000_000n, '10.00 kr'],
    ['KWD', 10_000_000n, 'KD10.000'],
    ['IDR', 10_000_000n, 'Rp10'],
    ['ZZZZ', 10_000_000n, '10.00 ZZZZ'],
  ];
  for (const [code, amount, expected] of cases) {
    it(`${code}`, () => expect(formatMoney(amount, code)).toBe(expected));
  }
  it('never prefixes social currencies with $', () => {
    expect(formatMoney(5_000_000n, 'XSC')).not.toContain('$');
  });
  it('shows sub-cent wins exactly', () => {
    // 0.1x win at a $0.01 bet = $0.001
    const win = bookToMoney(10, 10_000n);
    expect(win).toBe(1_000n);
    expect(formatMoney(win, 'USD', { exact: true })).toBe('$0.001');
    expect(formatMoney(win, 'USD')).toBe('$0.00');
  });
});

describe('book amounts', () => {
  it('converts exactly', () => {
    expect(bookToMoney(2350, 1_000_000n)).toBe(23_500_000n);
    expect(bookToMoney(10_000_000, 1_000_000_000n)).toBe(100_000_000_000_000n);
    expect(bookToX(2350)).toBe('23.5');
    expect(bookToX(10)).toBe('0.1');
    expect(bookToX(10_000_000)).toBe('100,000');
  });
});
