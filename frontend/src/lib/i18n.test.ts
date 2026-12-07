import { describe, expect, it } from 'vitest';
import { makeT, RAW, resolveLang } from './i18n';

// Restricted phrases for social mode (Stake Engine jurisdiction requirements).
const RESTRICTED = [
  /\bbet(s|ting)?\b/i,
  /\bbuy\b/i,
  /\bbought\b/i,
  /\bpurchase\b/i,
  /\bwager\b/i,
  /\bgamble\b/i,
  /\bcash\b/i,
  /\bmoney\b/i,
  /\bcredits?\b/i,
  /\bcurrency\b/i,
  /\bdeposit\b/i,
  /\bwithdraw\b/i,
  /\bfund\b/i,
  /\bpaid\b/i,
  /\bpay(s|er)?\b/i,
  /\bpay out\b/i,
  /\bstake\b/i,
  /\brebet\b/i,
  /\bcost of\b/i,
];

describe('i18n', () => {
  it('falls back to English for unsupported or empty languages', () => {
    expect(resolveLang('xx')).toBe('en');
    expect(resolveLang('')).toBe('en');
    expect(resolveLang('fr-CA')).toBe('fr');
    expect(makeT(resolveLang('zz'), false)('btn.spin')).toBe('SPIN');
  });
  it('every French key exists in English', () => {
    for (const k of Object.keys(RAW.fr)) expect(RAW.en).toHaveProperty(k);
  });
  it('social mode text contains no restricted phrase', () => {
    const t = makeT('en', true);
    const offenders: string[] = [];
    for (const key of Object.keys(RAW.en)) {
      const text = t(key);
      for (const re of RESTRICTED) if (re.test(text)) offenders.push(`${key}: "${text}" (${re})`);
    }
    expect(offenders).toEqual([]);
  });
  it('social mode is English only', () => {
    expect(makeT('fr', true)('btn.spin')).toBe('SPIN');
  });
});
