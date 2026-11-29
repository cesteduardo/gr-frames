<script lang="ts">
  import Icon from './Icon.svelte';
  import Popover from './Popover.svelte';
  import { DEVICES, FREE_LIMITS, FREE_PRESETS, deviceDef, type DeviceId } from '../lib/devices';
  import { app, prefs, stage } from '../lib/state.svelte';
  import { cycleModel, rotate, setDevice, setFinish, setFree, setLayout, setResolution, toggleFold, toggleSidebar } from '../lib/controls';
  import { reload } from '../lib/actions';
  import type { IconName } from '../lib/icons';

  let { height = $bindable(0), shift = 0 }: { height?: number; shift?: number } = $props();
  let rightW = $state(320);

  const spec = $derived(app.spec);
  const def = $derived(deviceDef(prefs.device));
  const single = $derived(app.layout === 'single');

  let resBtn: HTMLButtonElement | undefined = $state();
  let resOpen = $state(false);
  let sizeBtn: HTMLButtonElement | undefined = $state();
  let sizeOpen = $state(false);
  let freeW = $state(prefs.free.w);
  let freeH = $state(prefs.free.h);

  const label = (id: DeviceId) => (id === 'livre' ? 'Livre' : deviceDef(id).name.replace('iPhone Duo', 'Duo'));

  function applyFree(e: SubmitEvent) {
    e.preventDefault();
    const w = Math.round(Math.min(FREE_LIMITS.maxW, Math.max(FREE_LIMITS.min, +freeW || 1280)));
    const h = Math.round(Math.min(FREE_LIMITS.maxH, Math.max(FREE_LIMITS.min, +freeH || 800)));
    freeW = w;
    freeH = h;
    setFree(w, h);
    sizeOpen = false;
  }
</script>

<header class="bar" bind:clientHeight={height} class:hide={app.presenting} style="--shift:{shift}px;--rw:{rightW}px">
  <div class="strip glass left">
    <button class="btn icon ghost" type="button" title="Mostrar ou esconder o painel (P)" aria-label="Painel" aria-pressed={prefs.sidebar} onclick={toggleSidebar}>
      <Icon name="sidebar" />
    </button>
    <span class="sep"></span>
    <div class="seg" role="radiogroup" aria-label="Aparelho">
      {#each DEVICES as d}
        {@const on = single && prefs.device === d.id}
        <button
          type="button"
          role="radio"
          aria-checked={on}
          class="segbtn"
          class:on
          title="{d.name} ({d.key})"
          data-device={d.id}
          onclick={() => setDevice(d.id)}
        >
          <Icon name={d.id as IconName} />
          {#if on}<span class="lbl">{label(d.id)}</span>{/if}
        </button>
      {/each}
    </div>

    {#if single}
      <span class="sep"></span>
      <div class="swatches" role="radiogroup" aria-label="Acabamento">
        {#each spec.finishes as f}
          <button
            type="button"
            role="radio"
            aria-checked={spec.finish.name === f.name}
            class="sw"
            class:on={spec.finish.name === f.name}
            style="--c:{f.swatch}"
            title={f.name}
            aria-label={f.name}
            onclick={() => setFinish(f.name)}
          ></button>
        {/each}
        <span class="swname">{spec.finish.name}</span>
      </div>

      {#if def.models.length > 1 || spec.rotates || spec.kind === 'fold' || spec.resolutions || spec.kind === 'window'}
        <span class="sep"></span>
      {/if}
      {#if def.models.length > 1}
        <button class="btn ghost" type="button" title="Trocar o modelo (M)" onclick={cycleModel} data-act="model">
          <Icon name="models" /><span>{spec.short}</span>
        </button>
      {/if}
      {#if spec.kind === 'fold'}
        <button class="btn ghost" type="button" title="Abrir ou fechar o iPhone Duo (O)" onclick={toggleFold} disabled={app.folding} data-act="fold">
          <Icon name={spec.open ? 'fold' : 'unfold'} /><span>{spec.open ? 'Fechar' : 'Abrir'}</span>
        </button>
      {/if}
      {#if spec.rotates}
        <button class="btn ghost" type="button" title="Girar (G)" onclick={rotate} data-act="rotate">
          <Icon name="rotate" /><span>{spec.landscape ? 'Deitado' : 'Em pé'}</span>
        </button>
      {/if}
      {#if spec.resolutions}
        <button class="btn ghost" type="button" bind:this={resBtn} title="Resolução da tela" aria-haspopup="menu" aria-expanded={resOpen} onclick={() => (resOpen = !resOpen)} data-act="res">
          <Icon name="textsize" /><span>{spec.resolutions[spec.resolutionIndex].label}</span>
        </button>
        <Popover anchor={resBtn} bind:open={resOpen} label="Resolução" width={250}>
          <div class="hd">Resolução da tela</div>
          {#each spec.resolutions as r, i}
            <button type="button" class="opt" class:on={i === spec.resolutionIndex} onclick={() => { setResolution(i); resOpen = false; }}>
              <span class="tick">{#if i === spec.resolutionIndex}<Icon name="check" size={16} />{/if}</span>{r.label}<small>{r.w} × {r.h}</small>
            </button>
          {/each}
        </Popover>
      {/if}
      {#if spec.kind === 'window'}
        <button class="btn ghost" type="button" bind:this={sizeBtn} title="Tamanho da tela" aria-haspopup="menu" aria-expanded={sizeOpen} onclick={() => ((freeW = prefs.free.w), (freeH = prefs.free.h), (sizeOpen = !sizeOpen))} data-act="size">
          <Icon name="resize" /><span>{spec.viewport.w} × {spec.viewport.h}</span>
        </button>
        <Popover anchor={sizeBtn} bind:open={sizeOpen} label="Tamanho" width={260}>
          <form class="free" onsubmit={applyFree}>
            <label><span>Largura</span><input type="number" min={FREE_LIMITS.min} max={FREE_LIMITS.maxW} bind:value={freeW} /></label>
            <span class="x">×</span>
            <label><span>Altura</span><input type="number" min={FREE_LIMITS.min} max={FREE_LIMITS.maxH} bind:value={freeH} /></label>
            <button class="btn sm primary" type="submit">Usar</button>
          </form>
          <div class="sep"></div>
          {#each FREE_PRESETS as r}
            <button type="button" class="opt" onclick={() => { setFree(r.w, r.h); sizeOpen = false; }}>
              <span class="tick">{#if r.w === spec.viewport.w && r.h === spec.viewport.h}<Icon name="check" size={16} />{/if}</span>{r.label}<small>{r.w} × {r.h}</small>
            </button>
          {/each}
        </Popover>
      {/if}
    {/if}
  </div>

  <div class="strip glass right" bind:clientWidth={rightW}>
    <button class="btn icon ghost" class:on={prefs.chrome} type="button" title="Barras do sistema e do navegador" aria-pressed={prefs.chrome} onclick={() => (prefs.chrome = !prefs.chrome)}>
      <Icon name="window" />
    </button>
    <button class="btn icon ghost" class:on={prefs.glare} type="button" title="Reflexo do vidro" aria-pressed={prefs.glare} onclick={() => (prefs.glare = !prefs.glare)}>
      <Icon name="sparkles" />
    </button>
    <button class="btn icon ghost" class:on={app.dark} type="button" title="Modo escuro: app e site (D)" aria-pressed={app.dark} onclick={() => (prefs.theme = app.dark ? 'light' : 'dark')}>
      <Icon name="moon" />
    </button>
    <span class="sep"></span>
    <div class="zoom" role="group" aria-label="Zoom">
      <button type="button" class="btn icon ghost" aria-label="Diminuir o zoom" title="Diminuir (−)" onclick={() => stage.api?.zoomBy(-1)}><Icon name="minus" size={16} /></button>
      <button type="button" class="btn ghost z" title="Ajustar à janela (0)" onclick={() => stage.api?.fit()}>{app.zoomLabel || 'Ajustar'}</button>
      <button type="button" class="btn icon ghost" aria-label="Aumentar o zoom" title="Aumentar (+)" onclick={() => stage.api?.zoomBy(1)}><Icon name="plus" size={16} /></button>
    </div>
    <span class="sep"></span>
    <button class="btn icon ghost" class:on={app.layout === 'compare'} type="button" title="Comparar iPhone e MacBook (C)" aria-pressed={app.layout === 'compare'} onclick={() => setLayout('compare')}>
      <Icon name="compare" />
    </button>
    <button class="btn icon ghost" type="button" title="Recarregar o site (R)" aria-label="Recarregar" onclick={() => reload()} disabled={!app.project}>
      <Icon name="reload" />
    </button>
  </div>
</header>

<style>
  .bar {
    position: absolute;
    top: 12px;
    left: 12px;
    right: 12px;
    z-index: 20;
    display: flex;
    gap: 10px;
    pointer-events: none;
    transition: transform 0.38s var(--ease-out), opacity 0.25s;
  }
  .bar.hide { transform: translateY(-140%); opacity: 0; }
  .strip {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-radius: 14px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .strip::-webkit-scrollbar { display: none; }
  /* o painel lateral empurra a barra com transform (GPU), sem mexer no layout */
  .left {
    flex: none;
    transform: translateX(var(--shift));
    max-width: calc(100% - var(--shift) - var(--rw) - 10px);
    transition: transform 0.38s var(--ease-out);
  }
  .right { position: absolute; right: 0; top: 0; flex: none; }
  .sep { width: 1px; height: 20px; background: var(--panel-line); margin: 0 6px; flex: none; }
  .seg { display: flex; gap: 2px; flex: none; }
  .segbtn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    min-width: 34px;
    padding: 0 7px;
    border-radius: 9px;
    color: var(--text-2);
    transition: background-color 0.15s, color 0.15s;
  }
  .segbtn:hover { background: var(--raise); color: var(--text); }
  .segbtn.on { background: var(--raise-on); color: var(--text); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12), inset 0 0 0 0.5px rgba(0, 0, 0, 0.06); padding-right: 10px; }
  .lbl { font-weight: 600; white-space: nowrap; }
  .swatches { display: flex; align-items: center; gap: 6px; padding: 0 6px; flex: none; }
  .sw {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18), inset 0 1px 1px rgba(255, 255, 255, 0.4);
    transition: transform 0.15s var(--ease);
  }
  .sw:hover { transform: scale(1.12); }
  .sw.on { box-shadow: 0 0 0 2px var(--panel-solid), 0 0 0 3.5px var(--text-2), inset 0 0 0 1px rgba(0, 0, 0, 0.18); }
  .swname { margin-left: 4px; color: var(--text-2); font-size: 12px; white-space: nowrap; min-width: 0; }
  .btn.ghost { color: var(--text-2); flex: none; }
  .btn.ghost:hover:not(:disabled) { color: var(--text); }
  .btn.ghost.on { color: var(--text); background: var(--raise-on); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }
  .zoom { display: flex; align-items: center; flex: none; }
  .zoom .z { min-width: 64px; font-variant-numeric: tabular-nums; padding: 0 6px; }
  .free { display: flex; align-items: flex-end; gap: 6px; padding: 6px 6px 2px; }
  .free label { display: grid; gap: 3px; font-size: 11px; color: var(--text-3); }
  .free input { width: 74px; height: 30px; padding: 0 8px; border-radius: 8px; border: 1px solid var(--panel-line); background: var(--raise); }
  .free .x { padding-bottom: 7px; color: var(--text-3); }
  .free .btn { margin-left: auto; height: 30px; }

  @media (max-width: 1180px) {
    .swname { display: none; }
  }
  @media (max-width: 760px) {
    .bar { flex-direction: column; gap: 8px; top: 8px; left: 8px; right: 8px; }
    .left { transform: none; max-width: 100%; }
    .right { position: static; align-self: flex-end; max-width: 100%; }
  }
</style>
