export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Accelerate and brake with a continuous velocity at both ends. */
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** A short, damped compression and release, applied only after contact. */
export const settle = (t: number) => Math.sin(2 * Math.PI * t) * (1 - t) ** 2;

interface ColumnMotion {
  start: number;
  travel: number;
}

export const SPIN_SETTLE = 140;

export function spinTiming(scatters: number[], anticipate: boolean) {
  const columns: ColumnMotion[] = [];
  let visibleKeys = 0;
  let anticipationAt: number | null = null;
  for (const [index, count] of scatters.entries()) {
    const previous = columns[index - 1];
    const start: number = anticipationAt === null
      ? index * 46
      : Math.max(anticipationAt + 120, previous.start + 205);
    const travel: number = anticipationAt === null ? 405 : 545;
    columns.push({ start, travel });
    visibleKeys += count;
    if (anticipate && visibleKeys >= 2 && index < scatters.length - 1 && anticipationAt === null) {
      anticipationAt = start + travel;
    }
  }
  const last = columns.at(-1);
  return { columns, anticipationAt, duration: last ? last.start + last.travel + SPIN_SETTLE : 0 };
}
