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

describe('bonus cards and big wins', () => {
  const motionRenderer = { wait: async () => {}, motion: { speed: 1 } } as unknown as GridRenderer;
  const info = { kind: 'intro', level: 'breach', spins: 10, purchased: false } as const;

  afterEach(() => {
    vi.useRealTimers();
    ui.card = null;
    ui.bigWin = null;
    ui.autoCrate = false;
  });

  it('a card waits for the player', async () => {
    vi.useFakeTimers();
    const p = createPresenter(motionRenderer, String, () => false);
    let done = false;
    p.card(info).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(10000);
    expect(done).toBe(false);
    expect(ui.card?.autoMs).toBeNull();
    ui.card!.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
    expect(ui.card).toBeNull();
  });

  it('a card continues by itself in turbo, autoplay and replay', async () => {
    vi.useFakeTimers();
    ui.autoCrate = true;
    const p = createPresenter(motionRenderer, String, () => false);
    let done = false;
    p.card(info).then(() => (done = true));
    expect(ui.card?.autoMs).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(ui.card!.autoMs! + 200);
    expect(done).toBe(true);
  });

  it('SKIP closes a card', async () => {
    vi.useFakeTimers();
    let skip = false;
    const p = createPresenter(motionRenderer, String, () => skip);
    let done = false;
    p.card(info).then(() => (done = true));
    skip = true;
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
  });

  it('only wins of 20x and more are celebrated', async () => {
    const p = createPresenter(motionRenderer, String, () => false);
    await p.bigWin(1999, 100);
    expect(ui.bigWin).toBeNull();
    let done = false;
    p.bigWin(2000, 100).then(() => (done = true));
    expect(ui.bigWin?.amount).toBe(2000);
    ui.bigWin!.resolve();
    await Promise.resolve();
    expect(done).toBe(true);
    expect(ui.bigWin).toBeNull();
  });

  it('uses the price of an OVERRIDE round for celebrations', async () => {
    const p = createPresenter(motionRenderer, String, () => false);
    for (const amount of [0, 3100, 5000, 99999]) {
      await p.bigWin(amount, 5000);
      expect(ui.bigWin).toBeNull();
    }
    const done = p.bigWin(100000, 5000);
    expect(ui.bigWin).toMatchObject({ amount: 100000, price: 5000 });
    ui.bigWin!.resolve();
    await done;
  });
});
