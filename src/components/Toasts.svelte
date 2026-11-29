<script lang="ts">
  import { app } from '../lib/state.svelte';
</script>

<div class="toasts" aria-live="polite">
  {#if app.busy}<div class="toast glass">{app.busy}</div>{/if}
  {#each app.toasts as t (t.id)}
    <div class="toast glass {t.tone}" role={t.tone === 'error' ? 'alert' : 'status'}>{t.text}</div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: 50%;
    bottom: 56px;
    z-index: 90;
    transform: translateX(-50%);
    display: grid;
    gap: 8px;
    justify-items: center;
    pointer-events: none;
    width: min(520px, calc(100vw - 24px));
  }
  .toast {
    padding: 10px 16px;
    border-radius: 12px;
    color: var(--text);
    text-align: center;
    animation: in 0.26s var(--ease-out);
    box-shadow: var(--shadow-pop);
  }
  .toast.error { border-color: color-mix(in srgb, var(--danger) 40%, transparent); }
  .toast.ok { border-color: color-mix(in srgb, var(--ok) 40%, transparent); }
  @keyframes in { from { opacity: 0; transform: translateY(10px); } }
</style>
