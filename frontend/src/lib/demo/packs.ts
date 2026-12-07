/**
 * Demo book packs: a sample of the published books of each mode, exported by
 * math/nexus49/export_frontend.py. `draw` lists book indices drawn from the
 * published lookup table in proportion to their weights (with replacement), so
 * playing the demo replays real, verified books. The demo sample is far smaller
 * than the published files: its return is NOT the game's RTP.
 */
import type { GameEvent } from '../game/events';

export interface DemoBook {
  id: number;
  criteria: string;
  payoutMultiplier: number; // book units, 100 = 1x
  events: GameEvent[];
}

export interface DemoPack {
  mode: string;
  cost: number;
  sample: { draws: number; method: string; publishedBooks: number };
  books: DemoBook[];
  draw: number[];
  showcase: Record<string, number[]>;
}

const cache = new Map<string, Promise<DemoPack>>();

/**
 * Pack text from a `.json.gz` response. Servers differ: some send the file as
 * is, others add `Content-Encoding: gzip` and the browser has already inflated
 * it. Decompress only when the bytes still start with the gzip magic number.
 */
export async function packText(res: Response): Promise<string> {
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }
  return new TextDecoder().decode(bytes);
}

export function loadPack(mode: string, baseUrl = import.meta.env.BASE_URL): Promise<DemoPack> {
  let p = cache.get(mode);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${baseUrl}demo/books_${mode}.json.gz`);
      if (!res.ok) throw new Error(`demo pack for ${mode} not found (${res.status})`);
      return JSON.parse(await packText(res)) as DemoPack;
    })();
    p.catch(() => cache.delete(mode));
    cache.set(mode, p);
  }
  return p;
}
