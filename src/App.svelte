<script lang="ts">
  import { onMount } from 'svelte';
  import Sidebar from './components/Sidebar.svelte';
  import Toolbar from './components/Toolbar.svelte';
  import Stage from './components/Stage.svelte';
  import Dialog from './components/Dialog.svelte';
  import Toasts from './components/Toasts.svelte';
  import { app, prefs, savePrefs } from './lib/state.svelte';
  import { init, openDrop } from './lib/actions';
  import { handleKey } from './lib/keys';

  let barH = $state(56);
  let width = $state(typeof innerWidth === 'number' ? innerWidth : 1280);
  const mobile = $derived(width < 760);

  const insets = $derived.by(() => {
    if (app.presenting) return { top: 24, right: 24, bottom: 24, left: 24 };
    const side = prefs.sidebar && !mobile ? 12 + 296 : 0;
    return { top: barH + 12, right: 0, bottom: 44, left: side };
  });

  // tema do app (e do site)
  $effect(() => {
    document.documentElement.dataset.theme = app.dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', app.dark ? '#0b0b0d' : '#f2f2f5');
  });

  // preferências guardadas, sem gravar a cada quadro
  let saveT: ReturnType<typeof setTimeout>;
  $effect(() => {
    JSON.stringify(prefs);
    clearTimeout(saveT);
    saveT = setTimeout(savePrefs, 250);
  });

  $effect(() => {
    app.mobile = mobile;
  });

  onMount(() => {
    if (innerWidth < 760) prefs.sidebar = false;
    init();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => (app.systemDark = mq.matches);
    mq.addEventListener('change', onScheme);

    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      app.dropping = true;
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) app.dropping = false;
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      app.dropping = false;
      openDrop(e.dataTransfer!);
    };
    addEventListener('dragenter', enter);
    addEventListener('dragleave', leave);
    addEventListener('dragover', over);
    addEventListener('drop', drop);
    return () => {
      mq.removeEventListener('change', onScheme);
      removeEventListener('dragenter', enter);
      removeEventListener('dragleave', leave);
      removeEventListener('dragover', over);
      removeEventListener('drop', drop);
    };
  });
</script>

<svelte:window bind:innerWidth={width} onkeydown={handleKey} />

<div class="app" class:presenting={app.presenting}>
  <Stage {insets} />
  <Toolbar bind:height={barH} shift={prefs.sidebar && !mobile ? 296 + 10 : 0} />
  <Sidebar {mobile} />
  {#if mobile && prefs.sidebar && !app.presenting}
    <button class="scrim" type="button" aria-label="Fechar o painel" onclick={() => (prefs.sidebar = false)}></button>
  {/if}
  {#if app.dropping}
    <div class="drop" role="presentation" ondragleave={(e) => e.target === e.currentTarget && (app.dropping = false)}>
      <div class="dropbox glass">Solte a pasta para abrir<small>O site abre no aparelho escolhido.</small></div>
    </div>
  {/if}
  {#if app.presenting}
    <div class="mark"><img src="assets/Logo1-icone.svg" alt="" width="16" height="16" /><b>GR Brands<span>.</span></b></div>
  {/if}
  <Dialog />
  <Toasts />
</div>

<style>
  .app { position: fixed; inset: 0; }
  .scrim { position: absolute; inset: 0; z-index: 25; background: rgba(0, 0, 0, 0.25); }
  .drop {
    position: fixed;
    inset: 0;
    z-index: 70;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    outline: 3px dashed var(--accent);
    outline-offset: -12px;
  }
  .dropbox {
    display: grid;
    gap: 4px;
    padding: 22px 30px;
    border-radius: 18px;
    font-size: 18px;
    font-weight: 600;
    text-align: center;
    pointer-events: none;
  }
  .dropbox small { font-size: 13px; font-weight: 400; color: var(--text-2); }
  .mark {
    position: fixed;
    right: 22px;
    bottom: 18px;
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--text-2);
    font-size: 13px;
    opacity: 0.8;
  }
  :global([data-theme='dark']) .mark img { filter: invert(1); }
  .mark span { color: #ff5a1f; }
</style>
