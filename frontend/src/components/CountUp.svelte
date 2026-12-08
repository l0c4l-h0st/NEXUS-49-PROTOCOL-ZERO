<script lang="ts">
  import { untrack } from 'svelte';
  import { settings } from '../lib/settings.svelte';

  /**
   * An amount (book units) that climbs to its new value instead of jumping.
   * It jumps when it goes down (new round) or when `instant` is set (no round
   * playing: the value shown must be the final one).
   */
  let {
    value,
    format,
    instant = false,
    ms = 520,
  }: { value: number; format: (amount: number) => string; instant?: boolean; ms?: number } = $props();

  let shown = $state(untrack(() => value));

  $effect(() => {
    const target = value;
    const from = untrack(() => shown);
    const speed = [1, 2, 4][settings.data.turbo] ?? 1;
    const d = settings.data.reducedMotion ? 0 : ms / speed;
    if (instant || target <= from || d <= 0) {
      shown = target;
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / d);
      shown = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  });
</script>

{format(shown)}
