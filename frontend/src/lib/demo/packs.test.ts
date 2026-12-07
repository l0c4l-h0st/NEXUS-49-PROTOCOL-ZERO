import { describe, expect, it } from 'vitest';
import { packText } from './packs';

describe('packText', () => {
  const json = '{"mode":"dynamic","books":[]}';
  it('inflates a raw gzip file', async () => {
    const gz = await new Response(new Response(json).body!.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    expect(new Uint8Array(gz)[0]).toBe(0x1f);
    expect(await packText(new Response(gz))).toBe(json);
  });
  it('accepts a body the browser already inflated (Content-Encoding: gzip)', async () => {
    expect(await packText(new Response(json))).toBe(json);
  });
});
