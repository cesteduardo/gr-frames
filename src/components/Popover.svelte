<script lang="ts">
  /* Menu flutuante: nasce do botão que o abriu, fecha com Esc, clique fora ou
     outra ação. Só um aberto por vez. */
  import { onEscape } from '../lib/state.svelte';
  import type { Snippet } from 'svelte';

  let {
    anchor,
    open = $bindable(false),
    align = 'start',
    width = 0,
    label = '',
    children,
  }: {
    anchor: HTMLElement | undefined;
    open?: boolean;
    align?: 'start' | 'end' | 'center';
    width?: number;
    label?: string;
    children: Snippet;
  } = $props();

  let pos = $state({ x: 0, y: 0, ox: '0px', up: false });
  let box: HTMLDivElement | undefined = $state();

  const current: { close: (() => void) | null } = (globalThis as any).__grfPop ?? ((globalThis as any).__grfPop = { close: null });

  $effect(() => {
    if (!open || !anchor) return;
    current.close?.();
    const close = () => (open = false);
    current.close = close;
    const r = anchor.getBoundingClientRect();
    const w = width || 240;
    let x = align === 'end' ? r.right - w : align === 'center' ? r.left + r.width / 2 - w / 2 : r.left;
    x = Math.max(8, Math.min(innerWidth - w - 8, x));
    const up = r.bottom + 320 > innerHeight && r.top > innerHeight / 2;
    pos = { x, y: up ? innerHeight - r.top + 8 : r.bottom + 8, ox: `${r.left + r.width / 2 - x}px`, up };
    const un = onEscape(close);
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box?.contains(t) && !anchor.contains(t)) close();
    };
    // na hora: o botão que abriu já fica de fora do "clique fora"
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', close);
    // clique dentro do site (iframe): a janela perde o foco
    addEventListener('blur', close);
    return () => {
      removeEventListener('blur', close);
      un();
      removeEventListener('pointerdown', outside, true);
      removeEventListener('resize', close);
      if (current.close === close) current.close = null;
    };
  });
</script>

{#if open}
  <div
    bind:this={box}
    class="pop glass"
    class:up={pos.up}
    role="dialog"
    aria-label={label}
    style="left:{pos.x}px;{pos.up ? 'bottom' : 'top'}:{pos.y}px;width:{width || 240}px;transform-origin:{pos.ox} {pos.up ? '100%' : '0'}"
  >
    {@render children()}
  </div>
{/if}

<style>
  .pop {
    position: fixed;
    z-index: 60;
    padding: 6px;
    border-radius: 14px;
    box-shadow: var(--shadow-pop);
    animation: pop 0.16s var(--ease-out);
    max-height: min(70vh, 560px);
    overflow: auto;
  }
  @keyframes pop {
    from { opacity: 0; transform: scale(0.94); }
    to { opacity: 1; transform: none; }
  }
  .pop :global(.opt) {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 10px;
    border-radius: 8px;
    text-align: left;
    color: var(--text);
  }
  .pop :global(.opt:hover) { background: var(--raise); }
  .pop :global(.opt.on) { font-weight: 600; }
  .pop :global(.opt small) { margin-left: auto; color: var(--text-3); font-variant-numeric: tabular-nums; }
  .pop :global(.opt .tick) { width: 16px; color: var(--accent); }
  .pop :global(.sep) { height: 1px; margin: 6px 4px; background: var(--panel-line); }
  .pop :global(.hd) { padding: 6px 10px 4px; font-size: 11px; font-weight: 600; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.04em; }
</style>
