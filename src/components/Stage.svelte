<script lang="ts">
  /* Palco: onde os aparelhos ficam.
     Tudo o que se move aqui é transform (GPU): a câmera (zoom e arrasto) é uma
     camada só, com translate3d + scale; trocar de aparelho usa View Transitions;
     girar e dobrar o Duo animam transform em 3D. Nada de animar largura, altura
     ou sombra, e nenhuma leitura de layout por quadro. */
  import { onMount, tick } from 'svelte';
  import Device from './Device.svelte';
  import Icon from './Icon.svelte';
  import { app, prefs, specFor, stage, toast } from '../lib/state.svelte';
  import { footprint, type DeviceId, type Spec } from '../lib/devices';
  import { siteSize } from '../lib/chrome';
  import { siteBase } from '../lib/server';
  import { frameLoaded, openSample } from '../lib/actions';
  import { handleKey } from '../lib/keys';

  let { insets }: { insets: { top: number; right: number; bottom: number; left: number } } = $props();

  let el: HTMLDivElement;
  let size = $state({ w: 1200, h: 800 });
  let manual = $state<{ k: number; cx: number; cy: number } | null>(null);
  let smooth = $state(false);
  let moving = $state(false);
  let panning = $state(false);
  let spaceDown = $state(false);
  let leaf = $state(false);
  let leafClip = $state(false);
  let waking = $state(false);
  let nodes: HTMLDivElement[] = $state([]);
  let frames: HTMLIFrameElement[] = $state([]);

  const PAD = 36;
  const GAP = 72;

  /* ---------- o que mostrar ---------- */
  interface Item {
    spec: Spec;
    s: number;
  }

  function refSpec(ref: string): Spec {
    const [d, m] = ref.split(':') as [DeviceId, string];
    return specFor(d, m);
  }

  const items: Item[] = $derived.by(() => {
    let specs: Spec[];
    if (app.layout === 'compare') specs = [specFor('iphone'), specFor('macbook')];
    else if (app.layout === 'group') specs = prefs.group.map(refSpec);
    else return [{ spec: app.spec, s: 1 }];
    // escala real: o mesmo milímetro vira o mesmo pixel em todos
    const ppm = specs.map((s) => s.body.w / s.mm);
    const min = Math.min(...ppm);
    return specs.map((spec, i) => ({ spec, s: min / ppm[i] }));
  });

  const content = $derived.by(() => {
    let w = 0;
    let h = 0;
    items.forEach((it, i) => {
      const f = footprint(it.spec);
      w += f.w * it.s + (i ? GAP : 0);
      h = Math.max(h, f.h * it.s);
    });
    return { w, h };
  });

  const avail = $derived({
    x: insets.left,
    y: insets.top,
    w: Math.max(100, size.w - insets.left - insets.right),
    h: Math.max(100, size.h - insets.top - insets.bottom),
  });

  function fitFor(c: { w: number; h: number }) {
    return Math.min(1, (avail.w - PAD * 2) / c.w, (avail.h - PAD * 2) / c.h);
  }

  const camera = $derived.by(() => {
    const k = manual ? manual.k : fitFor(content);
    const cx = manual ? manual.cx : avail.x + avail.w / 2;
    const cy = manual ? manual.cy : avail.y + avail.h / 2;
    return { k, x: cx - (content.w * k) / 2, y: cy - (content.h * k) / 2 };
  });

  $effect(() => {
    app.zoomLabel = Math.round(camera.k * 100) + '%';
  });

  /* ---------- zoom e arrasto ---------- */
  const clampK = (k: number) => Math.min(4, Math.max(0.08, k));

  function markMoving() {
    moving = true;
    clearTimeout(movingT);
    movingT = setTimeout(() => (moving = false), 180);
  }
  let movingT: ReturnType<typeof setTimeout>;

  /** zoom mantendo fixo o ponto (px, py) da tela */
  function zoomAt(k: number, px: number, py: number, animate = false) {
    const c = camera;
    const nk = clampK(k);
    // ponto do conteúdo sob o cursor
    const ux = (px - c.x) / c.k;
    const uy = (py - c.y) / c.k;
    const nx = px - ux * nk;
    const ny = py - uy * nk;
    smooth = animate;
    manual = { k: nk, cx: nx + (content.w * nk) / 2, cy: ny + (content.h * nk) / 2 };
    if (!animate) markMoving();
  }

  function fit() {
    smooth = true;
    manual = null;
  }

  const center = () => ({ x: avail.x + avail.w / 2, y: avail.y + avail.h / 2 });
  const STEPS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2, 3, 4];
  function zoomBy(dir: number) {
    const k = camera.k;
    const next = dir > 0 ? STEPS.find((s) => s > k + 0.001) ?? 4 : [...STEPS].reverse().find((s) => s < k - 0.001) ?? 0.1;
    const c = center();
    zoomAt(next, c.x, c.y, true);
  }

  function onwheel(e: WheelEvent) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const r = el.getBoundingClientRect();
      zoomAt(camera.k * Math.exp(-e.deltaY * 0.0045), e.clientX - r.left, e.clientY - r.top);
    } else {
      const c = camera;
      smooth = false;
      manual = { k: c.k, cx: c.x + (content.w * c.k) / 2 - e.deltaX, cy: c.y + (content.h * c.k) / 2 - e.deltaY };
      markMoving();
    }
  }

  /** ctrl + roda dentro do site também dá zoom no palco */
  function frameWheel(deltaY: number, clientX: number, clientY: number, frame: HTMLIFrameElement) {
    const fr = frame.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const sx = fr.width / (frame.clientWidth || 1);
    const sy = fr.height / (frame.clientHeight || 1);
    zoomAt(camera.k * Math.exp(-deltaY * 0.0045), fr.left - r.left + clientX * sx, fr.top - r.top + clientY * sy);
  }

  let drag: { id: number; x: number; y: number; cx: number; cy: number } | null = null;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; k: number } | null = null;

  function onpointerdown(e: PointerEvent) {
    const target = e.target as HTMLElement;
    const onDevice = target.closest('.device') && !spaceDown;
    if ((e.button !== 0 && e.button !== 1) || (onDevice && e.button === 0 && e.pointerType === 'mouse')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: camera.k };
      return;
    }
    const c = camera;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: c.x + (content.w * c.k) / 2, cy: c.y + (content.h * c.k) / 2 };
    el.setPointerCapture(e.pointerId);
    panning = true;
    smooth = false;
  }

  function onpointermove(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const r = el.getBoundingClientRect();
      zoomAt(pinch.k * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    manual = { k: camera.k, cx: drag.cx + e.clientX - drag.x, cy: drag.cy + e.clientY - drag.y };
    markMoving();
  }

  function onpointerup(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag?.id === e.pointerId) {
      drag = null;
      panning = false;
    }
  }

  function ondblclick(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('.device')) fit();
  }

  /* ---------- animações ---------- */
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.45,.05,.2,1)';

  async function fold(toOpen: boolean) {
    if (app.folding || prefs.device !== 'duo' || prefs.duoOpen === toOpen) return;
    const node = nodes[0];
    if (app.layout !== 'single' || reduceMotion() || !node) {
      prefs.duoOpen = toOpen;
      return;
    }
    app.folding = true;
    smooth = false;
    const was = prefs.duoOpen;
    prefs.duoOpen = false;
    const closedSpec = specFor('duo');
    prefs.duoOpen = true;
    const openSpec = specFor('duo');
    prefs.duoOpen = was;
    const fc = footprint(closedSpec);
    const fo = footprint(openSpec);
    const kc = manual ? manual.k : fitFor(fc);
    const ko = manual ? manual.k : fitFor(fo);
    const s = kc / ko;
    const W = openSpec.body.w;
    const folded = `translateX(${(W * s) / 4}px) scale(${s})`;
    const D = 640;
    try {
      if (toOpen) {
        prefs.duoOpen = true;
        leaf = true;
        leafClip = true;
        await tick();
        const n = nodes[0];
        const lf = n.querySelector<HTMLElement>('.leaf')!;
        const a1 = n.animate([{ transform: folded }, { transform: 'none' }], { duration: D, easing: EASE });
        const a2 = lf.animate([{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], { duration: D, easing: EASE, fill: 'forwards' });
        lf.querySelector('.front .shade')!.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: D, easing: EASE });
        lf.querySelector('.back .shade')!.animate([{ opacity: 0 }, { opacity: 0.6 }], { duration: D, easing: EASE });
        await Promise.all([a1.finished, a2.finished]);
        leafClip = false;
        await lf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished;
      } else {
        leaf = true;
        await tick();
        const n = nodes[0];
        const lf = n.querySelector<HTMLElement>('.leaf')!;
        await lf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-in', fill: 'forwards' }).finished;
        leafClip = true;
        const a1 = n.animate([{ transform: 'none' }, { transform: folded }], { duration: D, easing: EASE, fill: 'forwards' });
        const a2 = lf.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { duration: D, easing: EASE, fill: 'forwards' });
        lf.querySelector('.front .shade')!.animate([{ opacity: 0 }, { opacity: 0.6 }], { duration: D, easing: EASE, fill: 'forwards' });
        lf.querySelector('.back .shade')!.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: D, easing: EASE, fill: 'forwards' });
        await Promise.all([a1.finished, a2.finished]);
        prefs.duoOpen = false;
        leaf = false;
        leafClip = false;
        waking = true;
        await tick();
        a1.cancel();
        setTimeout(() => (waking = false), 320);
      }
    } finally {
      leaf = false;
      leafClip = false;
      app.folding = false;
    }
  }

  async function rotate() {
    const spec = app.spec;
    if (!spec.rotates) return;
    const node = nodes[0];
    const before = camera.k;
    const toLandscape = !spec.landscape;
    smooth = false;
    prefs.landscape = { ...prefs.landscape, [prefs.device]: toLandscape };
    if (app.layout !== 'single' || reduceMotion() || !node) return;
    await tick();
    const after = camera.k;
    nodes[0]?.animate(
      [{ transform: `rotate(${toLandscape ? 90 : -90}deg) scale(${before / after})` }, { transform: 'none' }],
      { duration: 560, easing: 'cubic-bezier(.3,.0,.15,1)' },
    );
  }

  /** troca de aparelho, modelo ou cor com View Transitions (fotos animadas pela GPU).
      As mudanças entram numa fila: se uma troca nova interrompe a anterior, todas
      são aplicadas, na ordem em que foram pedidas. */
  const pending: (() => void)[] = [];
  const flush = () => {
    while (pending.length) pending.shift()!();
  };
  async function transition(change: () => void) {
    pending.push(change);
    const vt = (document as any).startViewTransition;
    if (!vt || reduceMotion() || app.folding) {
      flush();
      return;
    }
    smooth = false;
    const t = (document as any).startViewTransition(async () => {
      flush();
      await tick();
    });
    // uma troca nova interrompe a anterior: não é erro
    t.ready?.catch(() => {});
    t.updateCallbackDone?.catch(() => {});
    await t.finished?.catch(() => {});
  }

  /* ---------- tela inicial dentro do aparelho ---------- */
  onMount(() => {
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      if (Math.abs(r.width - size.w) > 0.5 || Math.abs(r.height - size.h) > 0.5) size = { w: r.width, h: r.height };
    });
    ro.observe(el);

    const kd = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTyping(e)) {
        if (!spaceDown) spaceDown = true;
        if (e.target === document.body) e.preventDefault();
      }
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDown = false;
    };
    const blur = () => (spaceDown = false);
    addEventListener('keydown', kd);
    addEventListener('keyup', ku);
    addEventListener('blur', blur);

    stage.api = {
      fit,
      zoomBy,
      zoomTo: (k) => {
        const c = center();
        zoomAt(k, c.x, c.y, true);
      },
      captureNodes: () => nodes.filter(Boolean),
      frames: () => frames.filter(Boolean),
      fold,
      rotate,
      transition,
    } as typeof stage.api;
    return () => {
      ro.disconnect();
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      removeEventListener('blur', blur);
      stage.api = null;
    };
  });

  const isTyping = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  };

  // painel aberto ou fechado: a vista desliza junto (transform, GPU)
  let lastInsets = '';
  $effect(() => {
    const key = `${insets.left},${insets.top},${insets.right},${insets.bottom}`;
    if (lastInsets && key !== lastInsets) smooth = true;
    lastInsets = key;
  });

  const hooksFor = (i: number) => ({
    siteBase: app.project && app.project.mode !== 'url' ? siteBase(app.project) : null,
    onZoomWheel: (dy: number, x: number, y: number) => frames[i] && frameWheel(dy, x, y, frames[i]),
    onKey: (e: KeyboardEvent) => handleKey(e),
    onDrag: () => (app.dropping = true),
  });

  const domain = $derived(app.project ? app.project.domain : '');
  const primarySite = $derived(siteSize(items[0].spec, prefs.chrome));

  function loaded(href: string, title: string) {
    frameLoaded(href, title);
  }
</script>

<div
  class="stage"
  class:panning
  class:grab={spaceDown}
  class:presenting={app.presenting}
  bind:this={el}
  {onwheel}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={onpointerup}
  {ondblclick}
  role="application"
  aria-label="Palco: arraste o fundo para mover, Ctrl + roda para zoom"
>
  <div
    class="camera"
    class:smooth
    class:moving
    style="transform:translate3d({camera.x}px,{camera.y}px,0) scale({camera.k});width:{content.w}px;height:{content.h}px"
    ontransitionend={() => (smooth = false)}
  >
    <div class="row" style="gap:{GAP}px" class:vt={app.layout === 'single'}>
      {#each items as it, i (app.layout === 'single' ? 'single' : it.spec.key + i)}
        {@const f = footprint(it.spec)}
        <div class="item" style="width:{f.w * it.s}px;height:{f.h * it.s}px" class:waking={waking && i === 0}>
          <div class="scaler" style="transform:scale({it.s})">
            <Device
              spec={it.spec}
              chrome={prefs.chrome}
              glare={prefs.glare}
              uiDark={app.dark}
              siteDark={app.dark}
              request={app.request}
              {domain}
              hooks={hooksFor(i)}
              leaf={i === 0 && leaf}
              primary={i === 0}
              onloaded={loaded}
              bind:node={nodes[i]}
              bind:frame={frames[i]}
            >
              {#snippet empty()}
                <div class="start" class:wide={it.spec.viewport.w > 700}>
                  <img src="assets/Logo1-icone.svg" alt="" width="44" height="44" />
                  <h2>Abra um site<span>no painel ao lado.</span></h2>
                  <p>Arraste a pasta do site para qualquer lugar da janela, ou digite um endereço.</p>
                  <button type="button" class="btn sm" onclick={openSample}><Icon name="star" size={16} />Ver com um site de exemplo</button>
                </div>
              {/snippet}
            </Device>
          </div>
        </div>
      {/each}
    </div>
  </div>
  {#if spaceDown || panning}<div class="shield" aria-hidden="true"></div>{/if}
  {#if !app.presenting}
    <div class="readout glass" style="left:{avail.x + avail.w / 2}px">
      <b>{app.layout === 'compare' ? 'Comparar' : app.layout === 'group' ? 'Composição' : items[0].spec.name}</b>
      {#if app.layout === 'single'}<span>{primarySite.w} × {primarySite.h} pt</span>{/if}
      <span>{app.zoomLabel}</span>
    </div>
  {/if}
</div>

<style>
  .stage {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background:
      radial-gradient(1200px 800px at 75% 10%, var(--bg-stage-b), transparent 60%),
      radial-gradient(1000px 900px at 10% 90%, var(--bg-stage-a), transparent 60%),
      var(--bg);
    touch-action: none;
    user-select: none;
  }
  .stage.grab { cursor: grab; }
  .stage.panning { cursor: grabbing; }
  .camera {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
  .camera.smooth { transition: transform 0.42s var(--ease-out); }
  .camera.moving { will-change: transform; }
  .row {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
    height: 100%;
  }
  .row.vt { view-transition-name: device; }
  .item { position: relative; flex: none; }
  .scaler { transform-origin: 0 0; }
  .shield { position: absolute; inset: 0; z-index: 10; }
  .waking :global(.screen)::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 6;
    background: #000;
    animation: wake 0.3s ease-out forwards;
  }
  @keyframes wake {
    from { opacity: 1; }
    to { opacity: 0; }
  }

  .start {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 32px;
    text-align: center;
    font-family: var(--font);
    color: #1d1d1f;
    background: #fff;
  }
  :global([data-theme='dark']) .start { background: #000; color: #f5f5f7; }
  :global([data-theme='dark']) .start img { filter: invert(1); }
  .start h2 { margin: 6px 0 0; font-size: 22px; line-height: 1.2; font-weight: 600; letter-spacing: -0.3px; }
  .start h2 span { display: block; color: #86868b; }
  .start p { margin: 0; max-width: 300px; color: #6e6e73; font-size: 14px; line-height: 1.5; }
  .start .btn { margin-top: 10px; }
  .start.wide h2 { font-size: 30px; }
  .start.wide p { font-size: 15px; max-width: 380px; }

  .readout {
    position: absolute;
    bottom: 14px;
    transform: translateX(-50%);
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 12px;
    color: var(--text-2);
    white-space: nowrap;
    pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
  .readout b { color: var(--text); font-weight: 600; }
</style>
