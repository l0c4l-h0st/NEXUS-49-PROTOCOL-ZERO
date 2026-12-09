import { describe, expect, it, vi } from 'vitest';
import importScript from '../../../scripts/import_assets.py?raw';

// art.ts only needs pixi to load textures, which these tests never do.
vi.mock('pixi.js', () => ({ Assets: {}, Rectangle: class {}, Texture: class {} }));

const { ART_LEVELS, ATLAS_ORDER, artUrl, atlasCss, backgroundUrl } = await import('./art');
const { GAME } = await import('../lib/gameData');

describe('bundled art', () => {
  it('the atlas order matches the one the import script writes', () => {
    const list = importScript.match(/SYMBOLS = \[([^\]]+)\]/)![1];
    expect([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual([...ATLAS_ORDER]);
  });

  it('every symbol the game can show has an atlas frame', () => {
    const symbols = new Set([...GAME.base.symbols, ...Object.values(GAME.levels).flatMap((l) => l.symbols), ...Object.keys(GAME.paytable)]);
    for (const s of symbols) expect(ATLAS_ORDER, s).toContain(s);
  });

  it('atlasCss points at the right frame', () => {
    expect(atlasCss('L1')).toContain('background-position:0% 0%');
    expect(atlasCss('CR_open')).toContain('background-position:100% 100%');
    expect(atlasCss('H1')).toMatch(/background-position:0% 33\.3+\d*%/);
    expect(atlasCss('SC', 'pz')).toContain('atlas_pz');
    expect(atlasCss('NOPE')).toBe('');
  });

  it('every level has its frame and a background in both orientations', () => {
    for (const level of ART_LEVELS) {
      expect(artUrl(`ui/grid_frame_${level}.webp`), level).not.toBe('');
      for (const portrait of [false, true]) {
        const url = backgroundUrl(level, portrait);
        const name = level === 'collapse' ? 'collapse_p1' : level;
        expect(url, `${level} ${portrait}`).toContain(`bg_${name}_${portrait ? '9x19' : '16x9'}`);
      }
    }
  });

  it('the collapse background follows the phase, clamped to 1..3', () => {
    expect(backgroundUrl('collapse', false, 0)).toContain('bg_collapse_p1_16x9');
    expect(backgroundUrl('collapse', false, 2)).toContain('bg_collapse_p2_16x9');
    expect(backgroundUrl('collapse', true, 9)).toContain('bg_collapse_p3_9x19');
  });

  it('an unknown level falls back to the base background', () => {
    expect(backgroundUrl('nowhere', false)).toContain('bg_base_16x9');
  });

  it('uses the rewrite scene exclusively in Protocol Zero', () => {
    expect(backgroundUrl('protocol', false, 1, true)).toContain('bg_protocol_rewrite_16x9');
    expect(backgroundUrl('protocol', true, 1, true)).toContain('bg_protocol_rewrite_9x19');
    expect(backgroundUrl('collapse', false, 2, true)).toContain('bg_collapse_p2_16x9');
  });
});
