<script lang="ts">
  // Interface icons drawn for NEXUS 49 (stroke-only, angular "terminal" style).
  export type IconName = 'settings' | 'sound' | 'mute' | 'fullscreen' | 'close';
  let { name, size = 18 }: { name: IconName; size?: number } = $props();
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="square"
  stroke-linejoin="miter"
  aria-hidden="true"
  focusable="false"
>
  {#if name === 'settings'}
    <!-- hexagonal chip with four contacts -->
    <path d="M12 4.5 18.5 8.25v7.5L12 19.5 5.5 15.75v-7.5Z" />
    <path d="M12 1.5v3M12 19.5v3M2.5 6.5l3 1.75M18.5 15.75l3 1.75M21.5 6.5l-3 1.75M5.5 15.75l-3 1.75" />
    <path d="M10 10h4v4h-4Z" />
  {:else if name === 'sound'}
    <path d="M3.5 9.5h4l5-4v13l-5-4h-4Z" />
    <path d="M15.5 9.5l1.5 2.5-1.5 2.5M18.5 7l2.5 5-2.5 5" />
  {:else if name === 'mute'}
    <path d="M3.5 9.5h4l5-4v13l-5-4h-4Z" />
    <path d="M16 9l5 6M21 9l-5 6" />
  {:else if name === 'fullscreen'}
    <path d="M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15" />
  {:else if name === 'close'}
    <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
  {/if}
</svg>

<style>
  .icon {
    display: block;
    flex: none;
  }
</style>
