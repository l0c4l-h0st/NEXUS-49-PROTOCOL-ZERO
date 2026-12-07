import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPresenter } from './presenter';
import { ui } from './ui.svelte';
import type { GridRenderer } from '../render/renderer';
import type { EventOf } from './game/events';

const ev = {
  index: 3,
  type: 'crateOpen',
  cell: [2, 2],
  choices: 3,
  prize: { type: 'mult', value: 3 },
} as unknown as EventOf<'crateOpen'>;

const renderer = { wait: async () => {} } as unknown as GridRenderer;

describe('encrypted crate presenter', () => {
  afterEach(() => {
    vi.useRealTimers();
    ui.crate = null;
    ui.autoCrate = false;
  });

  it('auto-reveals in turbo/autoplay without a pick', async () => {
    vi.useFakeTimers();
    ui.autoCrate = true;
    const p = createPresenter(renderer, String, () => false);
    let done = false;
    p.crate(ev).then(() => (done = true));
    expect(ui.crate?.picked).toBeNull();
    await vi.advanceTimersByTimeAsync(600);
    expect(ui.crate?.picked).toBe(0);
    await vi.advanceTimersByTimeAsync(600);
    expect(done).toBe(true);
    expect(ui.crate).toBeNull();
  });

  it('waits for the player, then reveals by itself after 6 s', async () => {
    vi.useFakeTimers();
    const p = createPresenter(renderer, String, () => false);
    let done = false;
    p.crate(ev).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(5000);
    expect(ui.crate?.picked).toBeNull();
    await vi.advanceTimersByTimeAsync(2600);
    expect(done).toBe(true);
  });

  it('SKIP pressed while waiting reveals at once', async () => {
    vi.useFakeTimers();
    let skip = false;
    const p = createPresenter(renderer, String, () => skip);
    let done = false;
    p.crate(ev).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(1000);
    expect(ui.crate?.picked).toBeNull();
    skip = true;
    await vi.advanceTimersByTimeAsync(700);
    expect(done).toBe(true);
  });

  it('a player pick resolves once', async () => {
    vi.useFakeTimers();
    const p = createPresenter(renderer, String, () => false);
    const resolved = vi.fn();
    p.crate(ev).then(resolved);
    ui.crate!.picked = 2;
    ui.crate!.resolve();
    ui.crate?.resolve();
    await vi.advanceTimersByTimeAsync(8000);
    expect(resolved).toHaveBeenCalledTimes(1);
    expect(ui.crate).toBeNull();
  });
});
