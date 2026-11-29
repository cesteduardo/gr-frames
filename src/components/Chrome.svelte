<script lang="ts">
  /* Barras do sistema e do navegador, desenhadas em pontos do aparelho.
     Ficam por cima da área do site; o site recebe só o espaço que sobra. */
  import type { Spec } from '../lib/devices';
  import type { ChromeLayout } from '../lib/chrome';
  import { colorIsDark } from '../lib/frame';

  let {
    spec,
    layout,
    on,
    domain,
    top,
    bottom,
    uiDark,
    canGoBack = false,
    onback,
    onreload,
  }: {
    spec: Spec;
    layout: ChromeLayout;
    on: boolean;
    domain: string;
    top: string;
    bottom: string;
    uiDark: boolean;
    canGoBack?: boolean;
    onback?: () => void;
    onreload?: () => void;
  } = $props();

  const TIME = '9:41';
  const date = (() => {
    const d = new Date();
    const wd = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const mo = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `${wd[0].toUpperCase()}${wd.slice(1)} ${d.getDate()} de ${mo}.`;
  })();

  const topDark = $derived(colorIsDark(top));
  const bottomDark = $derived(colorIsDark(bottom));
  const vw = $derived(spec.viewport.w);
  const vh = $derived(spec.viewport.h);
  const k = $derived(spec.viewport.w / spec.screen.w);
  /** orelhas da barra de status, dos lados da ilha */
  const ear = $derived.by(() => {
    const c = spec.cutout;
    const gap = c.type === 'island' ? c.w : c.type === 'punch' ? c.d + 40 : 0;
    return Math.max(80, (vw - gap) / 2);
  });
  const notch = $derived(spec.cutout.type === 'notch' ? spec.cutout.w * k : 0);
  const winFinish = $derived(spec.finish.tones);

  // ícones das barras (grade 20 × 20)
  const page = '<path d="M5.5 2.5h6l3.5 3.5v10.5c0 .6-.4 1-1 1h-8.5c-.6 0-1-.4-1-1v-13c0-.6.4-1 1-1z"/><path d="M7.5 9.5h5M7.5 12.5h5"/>';
  const reload = '<path d="M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.6 3.5v3.1h-3.1"/>';
  const back = '<path d="M12.5 4.5 7 10l5.5 5.5"/>';
  const fwd = '<path d="M7.5 4.5 13 10l-5.5 5.5"/>';
  const more = '<circle cx="5" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.3" fill="currentColor" stroke="none"/>';
  const dots = '<circle cx="10" cy="4.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/><circle cx="10" cy="15.5" r="1.4" fill="currentColor" stroke="none"/>';
  const share = '<path d="M10 2.8v9.4M6.6 6.1 10 2.8l3.4 3.3M6 8.5H5c-.6 0-1 .4-1 1v6.7c0 .6.4 1 1 1h10c.6 0 1-.4 1-1V9.5c0-.6-.4-1-1-1h-1"/>';
  const plus = '<path d="M10 4v12M4 10h12"/>';
  const tabs = '<rect x="3" y="6" width="11" height="11" rx="2"/><path d="M6.5 3h8.5c1.1 0 2 .9 2 2v8.5"/>';
  const side = '<rect x="2.5" y="4" width="15" height="12" rx="2.5"/><path d="M7.5 4v12"/>';
  const home = '<path d="M3.5 9 10 3.5 16.5 9v7c0 .6-.4 1-1 1h-3.5v-5h-4v5H4.5c-.6 0-1-.4-1-1z"/>';
  const lock = '<rect x="5" y="8.5" width="10" height="8" rx="1.8"/><path d="M7 8.5V6.5a3 3 0 0 1 6 0v2"/>';
  const tune = '<path d="M3 6h8M15 6h2M3 14h2M9 14h8"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>';
  const star = '<path d="M10 2.8l1.8 4.4 4.7.4-3.6 3 1.1 4.6L10 12.8l-4 2.4 1.1-4.6-3.6-3 4.7-.4z"/>';
</script>

{#snippet signal()}
  <svg class="glyph" viewBox="0 0 18 12" width="18" height="12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx=".8" /><rect x="5" y="5.5" width="3" height="6.5" rx=".8" /><rect x="10" y="3" width="3" height="9" rx=".8" /><rect x="15" y="0" width="3" height="12" rx=".8" /></svg>
{/snippet}
{#snippet wifi()}
  <svg class="glyph" viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><path d="M8 11.6 10.3 9a3.3 3.3 0 0 0-4.6 0zM3.8 6.9l1.3 1.4a4.2 4.2 0 0 1 5.8 0l1.3-1.4a6.1 6.1 0 0 0-8.4 0zM1 3.9l1.3 1.4a8.2 8.2 0 0 1 11.4 0L15 3.9a10.1 10.1 0 0 0-14 0z" /></svg>
{/snippet}
{#snippet battery(pct = false)}
  <span class="bat">
    {#if pct}<span class="pct">100%</span>{/if}
    <svg class="glyph" viewBox="0 0 27 13" width="27" height="13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.6" fill="none" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="20" height="9" rx="2.3" /><path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2z" opacity=".45" /></svg>
  </span>
{/snippet}
{#snippet androidIcons()}
  <span class="aicons">
    <svg class="glyph" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 13.5 15.5 4.6a11.6 11.6 0 0 0-15 0z" /></svg>
    <svg class="glyph" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M14.5 14.5V1.5L1.5 14.5z" /></svg>
    <svg class="glyph" viewBox="0 0 10 16" width="9" height="15" aria-hidden="true"><rect x="0" y="2" width="10" height="14" rx="1.6" /><rect x="3" y="0" width="4" height="2.4" rx=".6" /></svg>
  </span>
{/snippet}
{#snippet ico(d: string, size = 22)}
  <svg class="ico" viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">{@html d}</svg>
{/snippet}


<div class="chrome {spec.platform}" class:ui-dark={uiDark} style="width:{vw}px;height:{vh}px">
  <!-- barra de status / de menus -->
  {#if layout.status}
    {#if spec.platform === 'ios'}
      <div class="status ios" class:light={topDark} style="height:{layout.status}px;background:{top}">
        <span class="ear" style="width:{ear}px"><b class="time">{TIME}</b></span>
        <span class="ear right" style="width:{ear}px">{@render signal()}{@render wifi()}{@render battery()}</span>
      </div>
    {:else if spec.platform === 'ipados'}
      <div class="status ipad" class:light={topDark} style="height:{layout.status}px;background:{top}">
        <b class="time">{TIME}</b><span class="date">{date}</span>
        <span class="grow"></span>
        {@render wifi()}{@render battery(true)}
      </div>
    {:else if spec.platform === 'macos'}
      <div class="status mac" style="height:{layout.status}px">
        <span class="menus">
          <svg class="apple" viewBox="0 0 14 17" width="13" height="16" aria-hidden="true"><path d="M11.6 9c0-2 1.7-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7s-1.6-.7-2.7-.7C3.3 4.4 2 5.2 1.3 6.5c-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.2 2.6 2.1 1-.1 1.4-.7 2.7-.7s1.6.7 2.7.6c1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3 0 0-2.3-.9-2.3-3.7zM9.7 3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" /></svg>
          <b>Safari</b><span>Arquivo</span><span>Editar</span><span>Visualizar</span><span>Histórico</span><span>Favoritos</span><span>Janela</span><span>Ajuda</span>
        </span>
        {#if notch}<span class="notch-gap" style="width:{notch + 24}px"></span>{/if}
        <span class="grow"></span>
        <span class="tray">{@render battery()}{@render wifi()}{@render ico('<circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3 16 16"/>', 15)}<span>{date}&nbsp;&nbsp;{TIME}</span></span>
      </div>
    {:else}
      <div class="status android" class:light={topDark} style="height:{layout.status}px;background:{top}">
        <span class="time">{TIME}</span>
        <span class="grow"></span>
        {@render androidIcons()}
      </div>
    {/if}
  {/if}

  <!-- navegador -->
  {#if on}
    {#if spec.platform === 'ios'}
      <div class="ios-bar" class:dark={bottomDark} class:land={spec.landscape} style="height:{layout.toolbarBottom + layout.home}px;background:{bottom};padding-left:{layout.insets.left}px;padding-right:{layout.insets.right}px">
        <div class="row" style="height:{layout.toolbarBottom}px">
          <button class="circle" type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(back)}</button>
          <span class="pill">
            {@render ico(page, 19)}
            <span class="dom">{domain}</span>
            <button type="button" class="pill-btn" aria-label="Recarregar" onclick={onreload}>{@render ico(reload, 19)}</button>
          </span>
          <span class="circle">{@render ico(more)}</span>
        </div>
      </div>
    {:else if spec.platform === 'ipados'}
      <div class="ipad-bar" class:light={topDark} style="top:{layout.status}px;height:{layout.toolbarTop}px;background:{top}">
        <span class="grp">{@render ico(side)}<button type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(back)}</button>{@render ico(fwd)}</span>
        <span class="pill"><b class="aa">aA</b><span class="dom">{domain}</span><button type="button" class="pill-btn" aria-label="Recarregar" onclick={onreload}>{@render ico(reload, 17)}</button></span>
        <span class="grp">{@render ico(share)}{@render ico(plus)}{@render ico(tabs)}</span>
      </div>
    {:else if spec.platform === 'macos'}
      <div class="mac-bar" style="top:{layout.status}px;height:{layout.toolbarTop}px">
        <span class="lights"><i></i><i></i><i></i></span>
        <span class="grp">{@render ico(side, 19)}<button type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(back, 19)}</button>{@render ico(fwd, 19)}</span>
        <span class="pill"><span class="dom">{domain}</span><button type="button" class="pill-btn" aria-label="Recarregar" onclick={onreload}>{@render ico(reload, 15)}</button></span>
        <span class="grp">{@render ico(share, 19)}{@render ico(plus, 19)}{@render ico(tabs, 19)}</span>
      </div>
    {:else if spec.platform === 'chrome'}
      <div class="chrome-bar" style="top:{layout.status}px;height:{layout.toolbarTop}px">
        <button type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(home)}</button>
        <span class="pill">{@render ico(tune, 18)}<span class="dom">{domain}</span></span>
        <span class="tabn">1</span>
        {@render ico(dots)}
      </div>
    {:else if spec.platform === 'samsung'}
      <div class="sam-bar" style="top:{layout.status}px;height:{layout.toolbarTop}px">
        <span class="pill">{@render ico(lock, 16)}<span class="dom">{domain}</span><button type="button" class="pill-btn" aria-label="Recarregar" onclick={onreload}>{@render ico(reload, 18)}</button></span>
      </div>
      {#if layout.toolbarBottom}
        <div class="sam-bottom" style="bottom:{layout.home}px;height:{layout.toolbarBottom}px">
          <button type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(back)}</button>
          {@render ico(fwd)}{@render ico(home)}{@render ico(star)}{@render ico(tabs)}{@render ico('<path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13"/>')}
        </div>
      {/if}
    {:else if spec.platform === 'window'}
      <div class="win-bar" style="height:{layout.toolbarTop}px;--w0:{winFinish[0]};--w2:{winFinish[2]};--w3:{winFinish[3]}" class:dark={colorIsDark(winFinish[2])}>
        <span class="lights"><i></i><i></i><i></i></span>
        <span class="grp"><button type="button" aria-label="Voltar" disabled={!canGoBack} onclick={onback}>{@render ico(back, 18)}</button>{@render ico(fwd, 18)}</span>
        <span class="pill">{@render ico(page, 15)}<span class="dom">{domain}</span><button type="button" class="pill-btn" aria-label="Recarregar" onclick={onreload}>{@render ico(reload, 15)}</button></span>
        <span class="size">{vw} × {vh}</span>
      </div>
    {/if}
  {/if}

  <!-- indicador de início / barra de gestos -->
  {#if layout.home && spec.platform !== 'macos' && spec.platform !== 'window'}
    <span class="home {spec.platform}" class:light={(on ? bottomDark : colorIsDark(bottom))} style="bottom:{spec.platform === 'ios' ? (spec.landscape ? 5 : 8) : Math.max(4, layout.home / 2 - 2)}px;width:{spec.platform === 'ios' ? (spec.landscape ? 210 : 140) : spec.platform === 'ipados' ? 210 : 108}px"></span>
  {/if}
</div>

<style>
  .chrome {
    position: absolute;
    inset: 0 auto auto 0;
    pointer-events: none;
    font-family: var(--font-ui);
    color: #000;
    z-index: 2;
  }
  .chrome button,
  .chrome .pill-btn {
    pointer-events: auto;
    display: inline-grid;
    place-items: center;
    color: inherit;
  }
  .chrome button:disabled { opacity: 0.35; cursor: default; }
  .glyph { fill: currentColor; display: block; }
  .ico { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; display: block; }
  .grow { flex: 1; }
  .dom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

  .status {
    position: absolute;
    inset: 0 0 auto 0;
    display: flex;
    align-items: center;
    color: #000;
    transition: background-color 0.3s, color 0.3s;
  }
  .status.light { color: #fff; }

  /* iOS */
  .status.ios { align-items: stretch; justify-content: space-between; padding-top: 4px; }
  .status.ios .ear { display: flex; align-items: center; justify-content: center; gap: 6px; }
  .status.ios .ear.right { gap: 6px; padding-right: 4px; }
  .status.ios .time { font-size: 17px; font-weight: 600; letter-spacing: -0.2px; padding-left: 10px; }
  .bat { display: inline-flex; align-items: center; gap: 4px; }
  .pct { font-size: 12px; font-weight: 600; }

  .ios-bar {
    position: absolute;
    inset: auto 0 0 0;
    transition: background-color 0.3s;
  }
  .ios-bar .row { display: flex; align-items: center; gap: 10px; padding: 0 16px; }
  .ios-bar.land .row { padding: 0 12px; gap: 12px; }
  .ios-bar .circle,
  .ios-bar .pill {
    height: 44px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.82);
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 4px 14px rgba(0, 0, 0, 0.1);
    color: #1d1d1f;
    display: inline-flex;
    align-items: center;
  }
  .ios-bar .circle { width: 44px; justify-content: center; flex: none; }
  .ios-bar .pill { flex: 1; min-width: 0; gap: 10px; padding: 0 14px; font-size: 15px; font-weight: 500; }
  .ios-bar .pill .dom { flex: 1; text-align: center; }
  .ios-bar.land .circle, .ios-bar.land .pill { height: 38px; }
  .ios-bar.land .circle { width: 38px; }
  .ios-bar.dark .circle,
  .ios-bar.dark .pill { background: rgba(44, 44, 46, 0.86); color: #f5f5f7; box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 4px 14px rgba(0, 0, 0, 0.3); }

  /* iPadOS (iPad e Duo aberto) */
  .status.ipad { padding: 0 22px; gap: 8px; font-size: 13px; }
  .status.ipad .time { font-weight: 600; }
  .status.ipad .date { font-weight: 500; opacity: 0.9; }
  .status.ipad .glyph { transform: scale(0.85); }
  .ipad-bar {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 18px;
    color: #0a84ff;
    transition: background-color 0.3s;
  }
  .ipad-bar.light { color: #64aaff; }
  .ipad-bar .grp { display: flex; gap: 22px; align-items: center; }
  .ipad-bar .pill {
    width: 42%;
    height: 36px;
    border-radius: 11px;
    background: rgba(118, 118, 128, 0.12);
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    color: #1d1d1f;
    font-size: 15px;
    font-weight: 500;
  }
  .ipad-bar.light .pill { background: rgba(118, 118, 128, 0.28); color: #f5f5f7; }
  .ipad-bar .aa { font-size: 13px; font-weight: 600; }
  .ipad-bar .pill .dom { flex: 1; text-align: center; }

  /* macOS */
  .status.mac {
    padding: 0 12px;
    gap: 18px;
    font-size: 13px;
    background: rgba(240, 240, 242, 0.94);
    color: #1d1d1f;
    border-bottom: 0.5px solid rgba(0, 0, 0, 0.08);
  }
  .ui-dark .status.mac { background: rgba(40, 40, 44, 0.94); color: #f5f5f7; border-color: rgba(255, 255, 255, 0.06); }
  .status.mac .menus { display: flex; align-items: center; gap: 18px; white-space: nowrap; overflow: hidden; }
  .status.mac .apple { fill: currentColor; margin: 0 4px 0 6px; }
  .status.mac .tray { display: flex; align-items: center; gap: 14px; white-space: nowrap; }
  .status.mac .tray .glyph { transform: scale(0.9); }
  .notch-gap { flex: none; }
  .mac-bar {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 0 16px;
    background: #f6f6f7;
    border-bottom: 1px solid rgba(0, 0, 0, 0.09);
    color: #6e6e73;
  }
  .ui-dark .mac-bar { background: #2b2b2e; border-color: rgba(0, 0, 0, 0.5); color: #a1a1a6; }
  .lights { display: flex; gap: 8px; }
  .lights i { width: 12px; height: 12px; border-radius: 50%; background: #ff5f57; box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.12); }
  .lights i:nth-child(2) { background: #febc2e; }
  .lights i:nth-child(3) { background: #28c840; }
  .mac-bar .grp { display: flex; gap: 16px; align-items: center; }
  .mac-bar .pill {
    flex: 1;
    max-width: 46%;
    margin: 0 auto;
    height: 30px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.05);
    display: flex;
    align-items: center;
    padding: 0 10px 0 34px;
    color: #1d1d1f;
    font-size: 13px;
  }
  .ui-dark .mac-bar .pill { background: rgba(255, 255, 255, 0.08); color: #f5f5f7; }
  .mac-bar .pill .dom { flex: 1; text-align: center; }

  /* Android: Chrome e Samsung Internet */
  .status.android { padding: 0 20px 0 24px; font-size: 14px; font-weight: 500; }
  .aicons { display: flex; gap: 5px; align-items: center; }
  .chrome-bar,
  .sam-bar,
  .sam-bottom {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    background: #fff;
    color: #3c4043;
  }
  .ui-dark .chrome-bar, .ui-dark .sam-bar, .ui-dark .sam-bottom { background: #202124; color: #e8eaed; }
  .chrome-bar { gap: 14px; padding: 0 12px 0 16px; }
  .chrome-bar .pill {
    flex: 1;
    min-width: 0;
    height: 42px;
    border-radius: 21px;
    background: #f1f3f4;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    font-size: 15px;
    color: #202124;
  }
  .ui-dark .chrome-bar .pill { background: #303134; color: #e8eaed; }
  .tabn {
    width: 20px;
    height: 20px;
    border: 1.8px solid currentColor;
    border-radius: 4px;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 600;
  }
  .sam-bar { padding: 0 12px; }
  .sam-bar .pill {
    flex: 1;
    height: 40px;
    border-radius: 20px;
    background: #f0f0f2;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 14px;
    font-size: 15px;
    color: #1c1c1e;
  }
  .ui-dark .sam-bar .pill { background: #2c2c2e; color: #f2f2f2; }
  .sam-bar .pill .dom { flex: 1; }
  .sam-bottom { justify-content: space-around; padding: 0 8px; border-top: 0.5px solid rgba(0, 0, 0, 0.08); }

  /* indicador de início */
  .home {
    position: absolute;
    left: 50%;
    height: 5px;
    border-radius: 3px;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.85);
  }
  .home.light { background: rgba(255, 255, 255, 0.92); }
  .home.chrome, .home.samsung { height: 4px; background: rgba(0, 0, 0, 0.6); }
  .home.chrome.light, .home.samsung.light { background: rgba(255, 255, 255, 0.75); }

  /* tela livre */
  .win-bar {
    position: absolute;
    inset: 0 0 auto 0;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 14px;
    background: var(--w2);
    border-bottom: 1px solid var(--w0);
    color: #6e6e73;
    font-size: 12px;
  }
  .win-bar.dark { color: #a1a1a6; }
  .win-bar .grp { display: flex; gap: 10px; }
  .win-bar .pill {
    flex: 1;
    max-width: 52%;
    margin: 0 auto;
    height: 26px;
    border-radius: 7px;
    background: var(--w3);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    color: #1d1d1f;
    font-size: 12.5px;
  }
  .win-bar.dark .pill { background: var(--w0); color: #f5f5f7; }
  .win-bar .pill .dom { flex: 1; text-align: center; }
  .win-bar .size { font-variant-numeric: tabular-nums; min-width: 72px; text-align: right; }
</style>
