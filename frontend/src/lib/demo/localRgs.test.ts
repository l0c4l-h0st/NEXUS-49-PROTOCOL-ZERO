import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoPack } from './packs';

const pack: DemoPack = {
  mode: 'dynamic',
  cost: 1,
  sample: { draws: 2, method: 'test', publishedBooks: 2 },
  books: [
    { id: 1, criteria: 'k0', payoutMultiplier: 0, events: [{ index: 0, type: 'finalWin', amount: 0 }] },
    { id: 2, criteria: 'k3', payoutMultiplier: 250, events: [{ index: 0, type: 'finalWin', amount: 250 }] },
  ],
  draw: [0, 1],
  showcase: { k0: [0], k3: [1] },
};
vi.mock('./packs', () => ({ loadPack: vi.fn(async () => pack) }));

const { LocalDemoRgs } = await import('./localRgs');

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

describe('LocalDemoRgs', () => {
  let store: MemStorage;
  beforeEach(() => (store = new MemStorage()));

  it('debits the cost, credits the win only at end-round, and resumes an open round', async () => {
    const rgs = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage, () => 0.99);
    const auth = await rgs.authenticate();
    const start = auth.balance.amount;
    expect(auth.balance.currency).toBe('DEMO');
    const res = await rgs.play(1_000_000n, 'dynamic');
    expect(res.round.active).toBe(true);
    expect(res.round.payout).toBe(2_500_000n);
    expect(res.balance.amount).toBe(start - 1_000_000n);
    await rgs.saveEvent('12');
    // a reload sees the open round with its progress
    const again = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage);
    const auth2 = await again.authenticate();
    expect(auth2.round?.active).toBe(true);
    expect(auth2.round?.event).toBe('12');
    await expect(again.play(1_000_000n, 'dynamic')).rejects.toMatchObject({ code: 'ERR_VAL' });
    const bal = await again.endRound();
    expect(bal.amount).toBe(start + 1_500_000n);
  });

  it('a losing round closes itself', async () => {
    const rgs = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage, () => 0);
    const res = await rgs.play(1_000_000n, 'dynamic');
    expect(res.round.active).toBe(false);
    expect((await rgs.authenticate()).round).toBeNull();
  });

  it('refuses a bet above the balance', async () => {
    const rgs = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage);
    await expect(rgs.play(10n ** 15n, 'dynamic')).rejects.toMatchObject({ code: 'ERR_IPB' });
  });

  it('dev force picks a showcase book', async () => {
    const rgs = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage, () => 0);
    rgs.force({ mode: 'dynamic', criteria: 'k3' });
    expect((await rgs.play(1_000_000n, 'dynamic')).round.betID).toBe(2);
  });

  it('replays a book by id', async () => {
    const rgs = new LocalDemoRgs([{ name: 'dynamic', cost: 1 }], store as unknown as Storage);
    const r = await rgs.replay('local', '1', 'dynamic', '2');
    expect(r.payoutMultiplier).toBe(2.5);
    await expect(rgs.replay('local', '1', 'dynamic', '99')).rejects.toMatchObject({ code: 'ERR_NOT_FOUND' });
  });
});
