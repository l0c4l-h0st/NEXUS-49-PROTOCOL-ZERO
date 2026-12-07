/**
 * JSON parser that never loses integer precision.
 *
 * RGS money values are integers with six implied decimals and can exceed
 * Number.MAX_SAFE_INTEGER for large balances in small-unit currencies. Integers
 * outside the safe range are returned as `bigint`; everything else is identical
 * to JSON.parse.
 */
export type Json = null | boolean | number | bigint | string | Json[] | { [key: string]: Json };

export function parseJson(text: string): Json {
  let i = 0;
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i])) i++;
  };
  const fail = (msg: string): never => {
    throw new SyntaxError(`${msg} at position ${i}`);
  };

  function value(): Json {
    ws();
    const ch = text[i];
    if (ch === '{') return object();
    if (ch === '[') return array();
    if (ch === '"') return string();
    if (ch === '-' || (ch >= '0' && ch <= '9')) return number();
    if (text.startsWith('true', i)) return (i += 4), true;
    if (text.startsWith('false', i)) return (i += 5), false;
    if (text.startsWith('null', i)) return (i += 4), null;
    return fail('Unexpected token');
  }

  function object(): { [key: string]: Json } {
    const out: { [key: string]: Json } = {};
    i++;
    ws();
    if (text[i] === '}') return i++, out;
    for (;;) {
      ws();
      if (text[i] !== '"') fail('Expected key');
      const key = string();
      ws();
      if (text[i++] !== ':') fail('Expected :');
      out[key] = value();
      ws();
      const c = text[i++];
      if (c === '}') return out;
      if (c !== ',') fail('Expected , or }');
    }
  }

  function array(): Json[] {
    const out: Json[] = [];
    i++;
    ws();
    if (text[i] === ']') return i++, out;
    for (;;) {
      out.push(value());
      ws();
      const c = text[i++];
      if (c === ']') return out;
      if (c !== ',') fail('Expected , or ]');
    }
  }

  function string(): string {
    const start = i;
    i++;
    let escaped = false;
    while (i < text.length) {
      const c = text[i];
      if (c === '\\') {
        escaped = true;
        i += 2;
        continue;
      }
      if (c === '"') break;
      i++;
    }
    if (text[i] !== '"') fail('Unterminated string');
    i++;
    const raw = text.slice(start, i);
    return escaped ? (JSON.parse(raw) as string) : raw.slice(1, -1);
  }

  function number(): number | bigint {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) return fail('Bad number');
    i += m[0].length;
    if (!m[2] && !m[3]) {
      const n = Number(m[0]);
      return Number.isSafeInteger(n) ? n : BigInt(m[0]);
    }
    return Number(m[0]);
  }

  const result = value();
  ws();
  if (i !== text.length) fail('Trailing characters');
  return result;
}

/** Serialise a request body; bigint values are written as plain JSON numbers. */
export function stringifyJson(value: unknown): string {
  const marks: string[] = [];
  const s = JSON.stringify(value, (_k, v) => {
    if (typeof v === 'bigint') {
      marks.push(v.toString());
      return `__BIG_${marks.length - 1}__`;
    }
    return v;
  });
  return s.replace(/"__BIG_(\d+)__"/g, (_m, n) => marks[Number(n)]);
}
