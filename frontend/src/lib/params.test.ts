import { describe, expect, it } from 'vitest';
import { readParams } from './params';

describe('launch parameters', () => {
  it('the operator lang comes first', () => {
    expect(readParams('?lang=en&rgs_url=x', false, 'fr-FR').lang).toBe('en');
  });
  it('without lang, the browser language is used', () => {
    expect(readParams('?rgs_url=x', false, 'fr-FR').lang).toBe('fr-fr');
    expect(readParams('?lang=&rgs_url=x', false, 'fr').lang).toBe('fr');
  });
  it('falls back to English', () => {
    expect(readParams('?rgs_url=x', false, '').lang).toBe('en');
  });
});
