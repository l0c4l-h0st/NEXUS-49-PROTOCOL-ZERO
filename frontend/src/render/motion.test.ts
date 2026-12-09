import { describe, expect, it } from 'vitest';
import { SPIN_SETTLE, spinTiming } from './motion';

describe('spin timing', () => {
  it('starts the incoming columns at a short stagger and settles the last one fully', () => {
    const { columns, duration } = spinTiming([0, 0, 1, 0, 0, 0, 0], true);
    expect(columns[1].start).toBeLessThan(columns[0].travel);
    expect(duration).toBe(columns[6].start + columns[6].travel + SPIN_SETTLE);
    expect(duration).toBeLessThan(900);
  });

  it('begins anticipation only after the actual second key has landed', () => {
    const { columns, anticipationAt } = spinTiming([1, 0, 1, 0, 0, 1, 0], true);
    expect(anticipationAt).toBe(columns[2].start + columns[2].travel);
    expect(columns[3].start).toBeGreaterThan(anticipationAt!);
    expect(columns[3].travel).toBeGreaterThan(columns[2].travel);
    expect(columns[4].start).toBeLessThan(columns[3].start + columns[3].travel);
  });

  it('avoids anticipation without another column or during free spins', () => {
    expect(spinTiming([0, 1, 1], true).anticipationAt).toBeNull();
    expect(spinTiming([2, 0, 0], false).anticipationAt).toBeNull();
  });
});
