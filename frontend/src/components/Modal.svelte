<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, onclose, children, wide = false }: { title: string; onclose: () => void; children: Snippet; wide?: boolean } = $props();
  let box: HTMLDivElement;

  onMount(() => {
    const prev = document.activeElement as HTMLElement | null;
    box?.querySelector<HTMLElement>('button, [href], input, select')?.focus();
    return () => prev?.focus?.();
  });

  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onclose();
    }
  }
</script>

<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()} onkeydown={key}>
  <div class="modal" class:wide role="dialog" aria-modal="true" aria-label={title} bind:this={box}>
    <header>
      <h2>{title}</h2>
      <button class="btn close" aria-label="Close" onclick={onclose}><Icon name="close" size={16} /></button>
    </header>
    <div class="body">{@render children()}</div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(2, 4, 10, 0.78);
    display: grid;
    place-items: center;
    z-index: 100;
    backdrop-filter: blur(3px);
  }
  .modal {
    width: min(94vw, 460px);
    max-height: 88vh;
    display: flex;
    flex-direction: column;
    background: linear-gradient(180deg, #0f1830, #0a1020);
    border: 1px solid var(--accent);
    border-radius: 10px;
    box-shadow: 0 0 40px color-mix(in srgb, var(--accent) 30%, transparent);
  }
  .modal.wide {
    width: min(96vw, 860px);
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 14px;
    border-bottom: 1px solid #1d2a47;
  }
  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 0.95rem;
    letter-spacing: 0.14em;
    color: var(--accent);
  }
  .body {
    padding: 12px 16px 16px;
    overflow: auto;
    user-select: text;
  }
  .close {
    padding: 0.3em 0.6em;
  }
</style>
