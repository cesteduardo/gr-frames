<script lang="ts">
  /* Um aparelho: corpo, tela, barras e o site.
     O iframe fica sempre no mesmo lugar da árvore: trocar de aparelho, girar ou
     mudar de modelo só redimensiona o site, sem recarregar. */
  import { untrack } from 'svelte';
  import { footprint, type Spec } from '../lib/devices';
  import { chromeLayout } from '../lib/chrome';
  import { prepareFrame, setFrameDark, siteColors, styleFrame, type FrameHooks } from '../lib/frame';
  import Chrome from './Chrome.svelte';

  type Hooks = Pick<FrameHooks, 'siteBase' | 'onZoomWheel' | 'onKey' | 'onDrag'>;

  let {
    spec,
    chrome = true,
    glare = true,
    uiDark = false,
    siteDark = false,
    request = null,
    domain = '',
    hooks,
    leaf = false,
    primary = false,
    onloaded,
    empty,
    node = $bindable(),
    frame = $bindable(),
  }: {
    spec: Spec;
    chrome?: boolean;
    glare?: boolean;
    uiDark?: boolean;
    siteDark?: boolean;
    request?: { url: string; n: number } | null;
    domain?: string;
    hooks: Hooks;
    leaf?: boolean;
    primary?: boolean;
    onloaded?: (href: string, title: string) => void;
    empty?: import('svelte').Snippet;
    node?: HTMLDivElement;
    frame?: HTMLIFrameElement;
  } = $props();

  const fp = $derived(footprint(spec));
  const layout = $derived(chromeLayout(spec, chrome));
  const k = $derived(spec.screen.w / spec.viewport.w);
  const touch = $derived(spec.kind === 'phone' || spec.kind === 'tablet' || spec.kind === 'fold');
  const t = $derived(spec.finish.tones);
  const band = $derived(spec.band);
  const blank = $derived(!request);

  let colors = $state({ top: '#ffffff', bottom: '#ffffff' });
  let depth = 0;
  let canGoBack = $state(false);
  let doc: Document | null = null;

  /* ---------- botões laterais ---------- */
  type Side = 'l' | 'r' | 't';
  const BUTTONS: Record<string, [Side, number, number][]> = {
    'iphone': [['l', 0.17, 0.034], ['l', 0.245, 0.066], ['l', 0.33, 0.066], ['r', 0.265, 0.1], ['r', 0.56, 0.06]],
    'duo': [['l', 0.2, 0.075], ['l', 0.29, 0.075], ['r', 0.22, 0.09]],
    'ipad': [['t', 0.8, 0.06], ['r', 0.08, 0.05], ['r', 0.145, 0.05]],
    'android:pixel': [['r', 0.2, 0.07], ['r', 0.31, 0.12]],
    'android:galaxy': [['r', 0.2, 0.11], ['r', 0.34, 0.07]],
  };
  const buttons = $derived.by(() => {
    const list = BUTTONS[`${spec.device}:${spec.model}`] ?? BUTTONS[spec.device] ?? [];
    const { w, h } = spec.body;
    const out: { x: number; y: number; w: number; h: number; dir: string }[] = [];
    const T = 4;
    for (let [side, at, len] of list) {
      if (spec.open && side === 'r') continue;
      if (!spec.landscape) {
        if (side === 'l') out.push({ x: -T + 0.5, y: at * h, w: T, h: len * h, dir: 'l' });
        else if (side === 'r') out.push({ x: w - 0.5, y: at * h, w: T, h: len * h, dir: 'r' });
        else out.push({ x: at * w, y: -T + 0.5, w: len * w, h: T, dir: 't' });
      } else {
        // girado no sentido anti-horário: esquerda → baixo, direita → cima, topo → esquerda
        if (side === 'l') out.push({ x: at * w, y: h - 0.5, w: len * w, h: T, dir: 'b' });
        else if (side === 'r') out.push({ x: at * w, y: -T + 0.5, w: len * w, h: T, dir: 't' });
        else out.push({ x: -T + 0.5, y: (1 - at - len) * h, w: T, h: len * h, dir: 'l' });
      }
    }
    return out;
  });

  /* ---------- recortes da tela ---------- */
  const cut = $derived.by(() => {
    const c = spec.cutout;
    const s = spec.screen;
    if (c.type === 'island')
      return spec.landscape
        ? { x: c.top, y: (s.h - c.w) / 2, w: c.h, h: c.w, r: c.h / 2 }
        : { x: (s.w - c.w) / 2, y: c.top, w: c.w, h: c.h, r: c.h / 2 };
    if (c.type === 'punch') {
      const cx = spec.landscape ? c.top + c.d / 2 : s.w * (c.offset ?? 0.5);
      const cy = spec.landscape ? s.h / 2 : c.top + c.d / 2;
      return { x: cx - c.d / 2, y: cy - c.d / 2, w: c.d, h: c.d, r: c.d / 2 };
    }
    if (c.type === 'notch') return { x: (s.w - c.w) / 2, y: 0, w: c.w, h: c.h, r: 0 };
    return null;
  });
  const lens = $derived.by(() => {
    const c = spec.cutout;
    if (c.type !== 'camera') return null;
    return spec.landscape
      ? { x: fp.x + spec.screen.x / 2, y: spec.body.h / 2, d: c.d }
      : { x: fp.x + spec.body.w / 2, y: spec.screen.y / 2, d: c.d };
  });

  const screenRadius = $derived.by(() => {
    const r = spec.screen.r;
    if (spec.kind === 'laptop') return `${r}px ${r}px 3px 3px`;
    return `${r}px`;
  });

  /* ---------- o site ---------- */
  function frameHooks(): FrameHooks {
    return {
      ...hooks,
      touch,
      hideScrollbars: spec.kind !== 'window',
      dark: siteDark,
      onNavigate: (url) => navigate(url, false),
    };
  }

  function navigate(url: string, programmatic = true) {
    if (!frame) return;
    if (programmatic) depth = 0;
    try {
      const win = frame.contentWindow;
      if (win && win.location.origin === location.origin && win.location.href !== 'about:blank') {
        programmatic ? win.location.replace(url) : win.location.assign(url);
        return;
      }
    } catch {
      /* outro domínio */
    }
    frame.src = url;
  }

  $effect(() => {
    const r = request;
    if (!frame) return;
    untrack(() => {
      if (!r) {
        doc = null;
        frame!.src = 'about:blank';
        return;
      }
      navigate(r.url, true);
    });
  });

  let sampleQueued = false;
  function sample() {
    if (sampleQueued) return;
    sampleQueued = true;
    requestAnimationFrame(() => {
      sampleQueued = false;
      if (!doc?.defaultView) return;
      try {
        const c = siteColors(doc);
        if (c.top !== colors.top || c.bottom !== colors.bottom) colors = c;
      } catch {
        /* página descarregando */
      }
    });
  }

  function onload() {
    if (!frame) return;
    let href = '';
    try {
      href = frame.contentWindow?.location.href ?? '';
      doc = frame.contentDocument;
    } catch {
      doc = null;
      href = request?.url ?? '';
    }
    if (href === 'about:blank' || !request) return;
    // o aparelho está saindo (fim da comparação): o documento já veio vazio
    if (!frame.isConnected || (doc && !doc.documentElement)) return;
    depth++;
    canGoBack = depth > 1;
    if (doc) {
      prepareFrame(doc, frameHooks());
      doc.defaultView?.addEventListener('scroll', sample, { passive: true });
      doc.defaultView?.addEventListener('resize', sample, { passive: true });
      sample();
      setTimeout(sample, 400);
    } else {
      colors = siteDark ? { top: '#000000', bottom: '#000000' } : { top: '#ffffff', bottom: '#ffffff' };
    }
    if (primary) onloaded?.(href, doc?.title ?? '');
  }

  function back() {
    if (!canGoBack) return;
    try {
      depth -= 2;
      frame?.contentWindow?.history.back();
    } catch {
      /* outro domínio */
    }
  }

  function reloadFrame() {
    try {
      depth--;
      frame?.contentWindow?.location.reload();
    } catch {
      if (frame) frame.src = frame.src;
    }
  }

  // modo escuro do site
  $effect(() => {
    const dark = siteDark;
    if (doc) {
      setFrameDark(doc, dark);
      sample();
      setTimeout(sample, 120);
    }
  });
  // toque e barras de rolagem conforme o tipo de aparelho
  $effect(() => {
    const opts = { touch, hideScrollbars: spec.kind !== 'window' };
    if (doc) styleFrame(doc, opts);
  });
  // a área do site mudou de tamanho (girar, trocar de aparelho): cores de novo
  $effect(() => {
    void spec.key;
    void chrome;
    setTimeout(sample, 60);
  });
</script>

<div
  bind:this={node}
  class="device {spec.kind} {spec.platform}"
  class:landscape={spec.landscape}
  class:open={spec.open}
  class:leafing={leaf}
  data-device={spec.device}
  style="width:{fp.w}px;height:{fp.h}px;--f0:{t[0]};--f1:{t[1]};--f2:{t[2]};--f3:{t[3]};--r:{spec.body.r}px;--band:{band}px"
>
  {#if spec.kind === 'display'}
    <div class="stand" style="--bw:{spec.body.w}px;--bh:{spec.body.h}px;--below:{spec.below}px">
      <span class="neck"></span>
      <span class="foot"></span>
    </div>
  {/if}
  {#if spec.kind === 'laptop'}
    <span class="hinge" style="left:{fp.x + spec.body.w * 0.05}px;width:{spec.body.w * 0.9}px;top:{spec.body.h - 4}px"></span>
  {/if}

  <div class="body" style="left:{fp.x}px;width:{spec.body.w}px;height:{spec.body.h}px;border-radius:{spec.body.r}px">
    {#each buttons as b}
      <span class="btn-hw {b.dir}" style="left:{b.x}px;top:{b.y}px;width:{b.w}px;height:{b.h}px"></span>
    {/each}
    {#if spec.kind !== 'window'}<span class="bezel"></span>{/if}
  </div>

  {#if spec.kind === 'laptop'}
    <div class="deck" style="top:{spec.body.h - 1}px;height:{spec.below - 4}px">
      <span class="lip"></span>
    </div>
  {/if}

  {#if lens}<span class="lens" style="left:{lens.x - lens.d / 2}px;top:{lens.y - lens.d / 2}px;width:{lens.d}px;height:{lens.d}px"></span>{/if}

  <div
    class="screen"
    style="left:{fp.x + spec.screen.x}px;top:{spec.screen.y}px;width:{spec.screen.w}px;height:{spec.screen.h}px;border-radius:{screenRadius};--clip:{spec.screen.w - (spec.body.w / 2 - spec.screen.x)}px"
  >
    <div class="content" style="width:{spec.viewport.w}px;height:{spec.viewport.h}px;transform:scale({k})">
      <div
        class="site"
        style="top:{layout.insets.top}px;right:{layout.insets.right}px;bottom:{layout.insets.bottom}px;left:{layout.insets.left}px;background:{colors.top}"
      >
        <iframe bind:this={frame} title="Site no aparelho" {onload} allow="fullscreen; autoplay; clipboard-write" class:hidden={blank}></iframe>
        {#if blank && empty}<div class="empty">{@render empty()}</div>{/if}
      </div>
      <Chrome
        {spec}
        {layout}
        on={chrome}
        {domain}
        top={blank ? (uiDark ? '#000000' : '#ffffff') : colors.top}
        bottom={blank ? (uiDark ? '#000000' : '#ffffff') : colors.bottom}
        {uiDark}
        {canGoBack}
        onback={back}
        onreload={reloadFrame}
      />
      {#if layout.insets.left && !blank}<span class="safe l" style="width:{layout.insets.left}px;background:{colors.top}"></span>{/if}
      {#if layout.insets.right && !blank}<span class="safe r" style="width:{layout.insets.right}px;background:{colors.top}"></span>{/if}
    </div>
    {#if cut}<span class="cut {spec.cutout.type}" style="left:{cut.x}px;top:{cut.y}px;width:{cut.w}px;height:{cut.h}px;border-radius:{spec.cutout.type === 'notch' ? '0 0 10px 10px' : cut.r + 'px'}"></span>{/if}
    {#if spec.open}<span class="crease" class:soft={!glare}></span>{/if}
    {#if glare && spec.kind !== 'window'}<span class="glare" class:matte={spec.finish.matte}></span>{/if}
    {#if spec.finish.matte}<span class="nano"></span>{/if}
  </div>

  {#if leaf}
    <!-- tampa do Duo durante a dobra: a frente é a metade direita aberta, o verso é a tela de fora -->
    <div class="leaf" style="left:{fp.x + spec.body.w / 2}px;width:{spec.body.w / 2}px;height:{spec.body.h}px">
      <div class="face front"><span class="in"></span><span class="shade"></span></div>
      <div class="face back"><span class="in"></span><span class="punch"></span><span class="shade"></span></div>
    </div>
  {/if}
</div>

<style>
  .device {
    position: relative;
    flex: none;
    perspective: 2600px;
    contain: layout style;
  }
  .body {
    position: absolute;
    top: 0;
    background: linear-gradient(90deg, var(--f0) 0%, var(--f3) 1.4%, var(--f2) 4.5%, var(--f1) 50%, var(--f2) 95.5%, var(--f3) 98.6%, var(--f0) 100%);
    box-shadow:
      0 44px 80px -34px rgba(0, 0, 0, 0.42),
      0 16px 30px -14px rgba(0, 0, 0, 0.24),
      inset 0 0 0 0.6px rgba(0, 0, 0, 0.38),
      inset 0 1.2px 1px rgba(255, 255, 255, 0.55);
  }
  .landscape .body {
    background: linear-gradient(180deg, var(--f0) 0%, var(--f3) 1.4%, var(--f2) 4.5%, var(--f1) 50%, var(--f2) 95.5%, var(--f3) 98.6%, var(--f0) 100%);
  }
  .bezel {
    position: absolute;
    inset: var(--band);
    border-radius: calc(var(--r) - var(--band));
    background: #050506;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.04);
  }
  .btn-hw {
    position: absolute;
    background: linear-gradient(90deg, var(--f0), var(--f2) 60%, var(--f1));
    box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.3);
  }
  .btn-hw.l { border-radius: 3px 0 0 3px; }
  .btn-hw.r { border-radius: 0 3px 3px 0; background: linear-gradient(90deg, var(--f1), var(--f2) 40%, var(--f0)); }
  .btn-hw.t { border-radius: 3px 3px 0 0; background: linear-gradient(180deg, var(--f0), var(--f2) 60%, var(--f1)); }
  .btn-hw.b { border-radius: 0 0 3px 3px; background: linear-gradient(180deg, var(--f1), var(--f2) 40%, var(--f0)); }

  /* tela */
  .screen {
    position: absolute;
    overflow: hidden;
    background: #000;
    isolation: isolate;
  }
  .content {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
  .site {
    position: absolute;
    overflow: hidden;
    transition: background-color 0.3s;
  }
  .site iframe {
    display: block;
    width: 100%;
    height: 100%;
    border: 0;
    background: transparent;
  }
  .site iframe.hidden { visibility: hidden; }
  .empty { position: absolute; inset: 0; }
  .safe { position: absolute; top: 0; bottom: 0; }
  .safe.l { left: 0; }
  .safe.r { right: 0; }
  .cut {
    position: absolute;
    background: #000;
    z-index: 3;
  }
  .cut.island::after,
  .cut.punch::after {
    content: '';
    position: absolute;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #2a3550 0, #0b0f1a 45%, #000 70%);
  }
  .cut.island::after { width: 11px; height: 11px; right: 14px; top: calc(50% - 5.5px); }
  .landscape .cut.island::after { right: auto; top: auto; bottom: 14px; left: calc(50% - 5.5px); }
  .cut.punch::after { inset: 25%; }
  .lens {
    position: absolute;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #34405c 0, #10141f 50%, #050506 75%);
    z-index: 2;
  }
  .glare {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 4;
    background: linear-gradient(118deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.05) 36%, rgba(255, 255, 255, 0) 36.2%);
  }
  .glare.matte { opacity: 0.3; }
  .nano {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 4;
    background: radial-gradient(ellipse at 30% 20%, rgba(255, 255, 255, 0.06), transparent 60%);
  }
  .crease {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(50% - 9px);
    width: 18px;
    pointer-events: none;
    z-index: 4;
    background: linear-gradient(90deg, transparent, rgba(0, 0, 0, 0.05) 35%, rgba(255, 255, 255, 0.06) 50%, rgba(0, 0, 0, 0.05) 65%, transparent);
  }
  .crease.soft { opacity: 0.5; }

  /* MacBook */
  .laptop .body {
    background: linear-gradient(180deg, var(--f3), var(--f1) 30%, var(--f1) 70%, var(--f0));
    box-shadow: inset 0 0 0 0.6px rgba(0, 0, 0, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.5);
  }
  .laptop .bezel { background: #0a0a0b; border-radius: calc(var(--r) - var(--band)) calc(var(--r) - var(--band)) 6px 6px; }
  .deck {
    position: absolute;
    left: 0;
    right: 0;
    border-radius: 3px 3px 20px 20px / 3px 3px 12px 12px;
    background: linear-gradient(180deg, var(--f3) 0%, var(--f2) 22%, var(--f1) 62%, var(--f0) 100%);
    box-shadow: 0 26px 40px -18px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.6), inset 0 -1px 1px rgba(0, 0, 0, 0.25);
  }
  .lip {
    position: absolute;
    top: 0;
    left: 50%;
    width: 15%;
    height: 7px;
    transform: translateX(-50%);
    border-radius: 0 0 12px 12px;
    background: linear-gradient(180deg, var(--f0), var(--f1));
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.3);
  }
  .hinge {
    position: absolute;
    height: 8px;
    border-radius: 0 0 4px 4px;
    background: linear-gradient(180deg, #1a1a1c, #3a3a3d);
  }

  /* Studio Display: o pé encosta na tela, centrado */
  .display .body {
    background: linear-gradient(180deg, var(--f3), var(--f2) 8%, var(--f1) 92%, var(--f0));
  }
  .display .bezel { background: #08080a; }
  .stand { position: absolute; inset: 0; }
  .neck {
    position: absolute;
    left: 50%;
    top: calc(var(--bh) - 30px);
    width: calc(var(--bw) * 0.21);
    height: calc(var(--below) * 0.8 + 30px);
    transform: translateX(-50%);
    background:
      linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0, rgba(0, 0, 0, 0) 22%),
      linear-gradient(90deg, var(--f0), var(--f2) 18%, var(--f3) 50%, var(--f2) 82%, var(--f0));
    border-radius: 0 0 6px 6px;
  }
  .foot {
    position: absolute;
    left: 50%;
    top: calc(var(--bh) + var(--below) * 0.78);
    width: calc(var(--bw) * 0.3);
    height: calc(var(--below) * 0.22);
    transform: translateX(-50%);
    border-radius: 8px 8px 22px 22px / 6px 6px 16px 16px;
    background: linear-gradient(180deg, var(--f3), var(--f2) 30%, var(--f1));
    box-shadow: 0 30px 40px -18px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  }

  /* tela livre: uma janela */
  .window .body {
    background: var(--f2);
    box-shadow: 0 40px 90px -30px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.08);
  }
  .window .screen { background: var(--f2); }

  /* na exportação, a sombra é desenhada pelo canvas (sem cortes nas bordas) */
  .device:global(.capturing) .body { box-shadow: inset 0 0 0 0.6px rgba(0, 0, 0, 0.38), inset 0 1.2px 1px rgba(255, 255, 255, 0.55); }
  .device:global(.capturing) .deck,
  .device:global(.capturing) .foot { box-shadow: none; }
  .window:global(.capturing) .body { box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.14); }
  /* no vídeo, a camada de cima é só o que está na tela (barras, ilha, reflexo):
     o corpo fica na camada de baixo e a página entra no meio */
  .device:global(.capturing-video) .body,
  .device:global(.capturing-video) .deck,
  .device:global(.capturing-video) .stand,
  .device:global(.capturing-video) .hinge,
  .device:global(.capturing-video) .lens { visibility: hidden !important; }
  .device:global(.capturing-video) .screen,
  .device:global(.capturing-video) .site { background-color: transparent !important; background-image: none !important; }
  /* durante qualquer captura, nada em transição: uma transição em andamento vence
     até o !important, e a foto sairia com a cor antiga */
  .device:global(.capturing) *,
  .device:global(.capturing) { transition: none !important; }

  /* dobra do Duo: a metade direita da base some e a tampa gira na dobradiça */
  .leafing .body { clip-path: inset(-60px 50% -60px -60px); }
  .leafing .screen { clip-path: inset(0 var(--clip) 0 0); }
  .leaf {
    position: absolute;
    top: 0;
    transform-origin: 0 50%;
    transform-style: preserve-3d;
    will-change: transform;
    z-index: 5;
  }
  .face {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    background: linear-gradient(90deg, var(--f1) 0%, var(--f2) 90%, var(--f3) 97%, var(--f0) 100%);
    overflow: hidden;
  }
  .face.front { border-radius: 0 var(--r) var(--r) 0; }
  .face.front .in {
    position: absolute;
    inset: var(--band) var(--band) var(--band) 0;
    border-radius: 0 calc(var(--r) - var(--band)) calc(var(--r) - var(--band)) 0;
    background: #050506;
  }
  .face.back {
    transform: rotateY(180deg);
    border-radius: var(--r);
    background: linear-gradient(90deg, var(--f0) 0%, var(--f3) 3%, var(--f2) 9%, var(--f1) 55%, var(--f2) 91%, var(--f3) 97%, var(--f0) 100%);
  }
  .face.back .in {
    position: absolute;
    inset: var(--band);
    border-radius: calc(var(--r) - var(--band));
    background: #050506;
  }
  .face .punch {
    position: absolute;
    top: 30px;
    left: calc(50% - 12px);
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #2a3550 0, #0b0f1a 45%, #000 70%);
  }
  .face .shade {
    position: absolute;
    inset: 0;
    background: #000;
    opacity: 0;
  }
</style>
