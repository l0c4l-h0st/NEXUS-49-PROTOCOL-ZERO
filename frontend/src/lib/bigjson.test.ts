import { describe, expect, it } from 'vitest';
import { parseJson, stringifyJson } from './bigjson';

describe('parseJson', () => {
  it('matches JSON.parse for ordinary documents', () => {
    const doc = '{"a":[1,2.5,-3,true,false,null,"x\\"y\\u00e9"],"b":{"c":{}},"d":[]}';
    expect(parseJson(doc)).toEqual(JSON.parse(doc));
  });
  it('keeps integers beyond 2^53 exact as bigint', () => {
    const v = parseJson('{"amount": 123456789012345678901, "small": 9007199254740991}') as Record<string, unknown>;
    expect(v.amount).toBe(123456789012345678901n);
    expect(v.small).toBe(9007199254740991);
  });
  it('rejects malformed input', () => {
    expect(() => parseJson('{"a":1,}')).toThrow();
    expect(() => parseJson('[1 2]')).toThrow();
    expect(() => parseJson('{"a":1} x')).toThrow();
  });
  it('serialises bigint as a JSON number', () => {
    expect(stringifyJson({ amount: 10n ** 20n, mode: 'dynamic' })).toBe('{"amount":100000000000000000000,"mode":"dynamic"}');
  });
});
