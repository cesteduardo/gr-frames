/* Vídeo: a página inteira rolando dentro do aparelho.

   Não grava a tela. O vídeo é montado quadro a quadro, em nitidez de exportação:
   1. a página é fotografada uma vez, em faixas emendadas;
   2. cabeçalhos fixos e "grudados" (position: fixed / sticky) viram camadas à parte,
      desenhadas por cima conforme a rolagem;
   3. a moldura é fotografada com a tela vazada;
   4. cada quadro = fundo + fatia da página + camadas + moldura, codificado pela
      placa de vídeo (WebCodecs) em MP4, ou WebM onde o MP4 não existir.
   Não pede permissão, sai igual em qualquer zoom e fica pronto mais rápido do que
   a própria duração. */
import { domToCanvas } from 'modern-screenshot';
import { app, onEscape, prefs, stage, toast } from './state.svelte';
import { SIZES, backgroundIsDark, capturePage, drawWithShadow, megabytes, paintBackground, saveBlob, wait, watermark } from './capture';
import { canCapture, fileBase } from './export';

interface Layer {
  img: HTMLCanvasElement;
  kind: 'fixed' | 'sticky';
  /** posição na tela (fixed) ou na página (sticky), em CSS px */
  x: number;
  y: number;
  w: number;
  h: number;
  /** distância do topo em que o elemento gruda (sticky) */
  stick: number;
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** elementos fixos e grudados de primeiro nível (os de dentro vão junto na camada) */
function floatingElements(doc: Document, win: Window): { el: HTMLElement; kind: 'fixed' | 'sticky'; stick: number }[] {
  const out: { el: HTMLElement; kind: 'fixed' | 'sticky'; stick: number }[] = [];
  for (const el of Array.from(doc.body.querySelectorAll<HTMLElement>('*'))) {
    if (out.some((o) => o.el.contains(el))) continue;
    const st = win.getComputedStyle(el);
    if (st.position !== 'fixed' && st.position !== 'sticky') continue;
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const stick = parseFloat(st.top);
    // grudado sem "top" não gruda em cima: fica na foto da página
    if (st.position === 'sticky' && Number.isNaN(stick)) continue;
    out.push({ el, kind: st.position, stick: Number.isNaN(stick) ? 0 : stick });
  }
  return out;
}

export async function recordVideo() {
  const api = stage.api;
  if (app.recording >= 0 || app.exporting || !canCapture() || !api) return;
  if (app.layout !== 'single') return toast('O vídeo é de um aparelho só. Saia da comparação ou da composição (Esc) e grave de novo.', 'info', 6000);
  const node = api.captureNodes()[0];
  const frame = api.frames()[0];
  const win = frame?.contentWindow;
  const doc = frame?.contentDocument;
  if (!node || !win || !doc) return;

  const seconds = prefs.exp.seconds;
  const { bg, color, watermark: mark } = prefs.exp;
  let cancelled = false;
  const unEsc = onEscape(() => (cancelled = true));
  const saved = { x: win.scrollX, y: win.scrollY };
  const hidden: HTMLElement[] = [];
  app.recording = 0;
  app.recordLabel = 'Preparando o vídeo…';

  try {
    const mb = await import('mediabunny');
    await document.fonts?.ready;

    /* ---------- medidas ---------- */
    const box = { w: node.offsetWidth, h: node.offsetHeight };
    const nr = node.getBoundingClientRect();
    const cam = nr.width / box.w;
    const rel = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - nr.left) / cam, y: (r.top - nr.top) / cam, w: r.width / cam, h: r.height / cam };
    };
    const siteEl = frame.parentElement!;
    const screenEl = node.querySelector('.screen')!;
    const site = rel(siteEl);
    const screen = rel(screenEl);
    const scs = getComputedStyle(screenEl);
    const radii = [scs.borderTopLeftRadius, scs.borderTopRightRadius, scs.borderBottomRightRadius, scs.borderBottomLeftRadius].map(
      (r) => parseFloat(r) || 0,
    );

    // tamanho do vídeo: o do aparelho (até 1920 no lado maior) ou o formato escolhido
    const preset = SIZES.find((s) => s.id === prefs.exp.size);
    let s: number, W: number, H: number;
    if (preset?.w && preset.h) {
      W = preset.w;
      H = preset.h;
      s = Math.min((W * 0.8) / box.w, (H * 0.8) / box.h);
    } else {
      s = Math.min(2, 1920 / (Math.max(box.w, box.h) * 1.16));
      const pad = Math.max(box.w, box.h) * s * 0.08;
      W = even(box.w * s + pad * 2);
      H = even(box.h * s + pad * 2);
    }
    const dx = (W - box.w * s) / 2;
    const dy = (H - box.h * s) / 2;

    const codec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1', 'vp8'], { width: W, height: H });
    if (!codec) throw new Error('Este navegador não consegue gerar vídeo. Use o Chrome, o Edge ou o Safari atualizados.');
    const mp4 = codec === 'avc' || codec === 'av1';

    /* ---------- a página e as camadas ---------- */
    app.recordLabel = 'Fotografando a página…';
    win.scrollTo(0, 0);
    await wait(120);
    const cssW = win.innerWidth;
    const viewH = win.innerHeight;
    const cs = (site.w * s) / cssW; // pixels do vídeo por CSS px do site

    const layers: Layer[] = [];
    for (const f of floatingElements(doc, win)) {
      const r = f.el.getBoundingClientRect();
      const img = await domToCanvas(f.el, { width: r.width, height: r.height, scale: cs, backgroundColor: null });
      layers.push({ img, kind: f.kind, x: r.left, y: r.top + (f.kind === 'sticky' ? win.scrollY : 0), w: r.width, h: r.height, stick: f.stick });
      // o fixo sai da foto da página (senão apareceria no topo e no fim); o grudado fica
      if (f.kind === 'fixed') {
        f.el.style.setProperty('visibility', 'hidden', 'important');
        hidden.push(f.el);
      }
    }

    const page = await capturePage(frame, cs, (p) => (app.recording = p * 0.15));
    if (!page) throw new Error('Não foi possível fotografar a página.');
    for (const el of hidden) el.style.removeProperty('visibility');
    hidden.length = 0;
    const scrollMax = Math.max(0, page.cssH - viewH);
    const siteBg = win.getComputedStyle(doc.body).backgroundColor || '#fff';

    /* ---------- a moldura, em duas camadas ----------
       embaixo: o corpo do aparelho (com sombra); em cima: só o que está na tela
       (barras do sistema e do navegador, ilha, reflexo); a página entra no meio */
    app.recordLabel = 'Fotografando o aparelho…';
    const shoot = () =>
      domToCanvas(node, { width: box.w, height: box.h, scale: s, backgroundColor: null, filter: (n) => !(n instanceof HTMLIFrameElement) });
    let under: HTMLCanvasElement;
    let over: HTMLCanvasElement;
    node.classList.add('capturing');
    try {
      under = await shoot();
      node.classList.add('capturing-video');
      over = await shoot();
    } finally {
      node.classList.remove('capturing', 'capturing-video');
    }

    // fundo + corpo com sombra: igual em todos os quadros, pintado uma vez só
    const dark = backgroundIsDark(bg, color);
    const base = document.createElement('canvas');
    base.width = W;
    base.height = H;
    const bctx = base.getContext('2d')!;
    paintBackground(bctx, W, H, bg, color, true);
    drawWithShadow(bctx, under, dx, dy, box.w * s, box.h * s, dark);

    /* ---------- quadro a quadro ---------- */
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const output = new mb.Output({ format: mp4 ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' }) : new mb.WebMOutputFormat(), target: new mb.BufferTarget() });
    const source = new mb.CanvasSource(canvas, { codec, quality: mb.QUALITY_HIGH });
    const fps = seconds >= 30 ? 30 : 60;
    output.addVideoTrack(source, { frameRate: fps });
    await output.start();

    const N = seconds * fps;
    const hold = Math.min(1.2, seconds * 0.1); // parado no topo e no fim
    const sx = dx + site.x * s;
    const sy = dy + site.y * s;
    const sw = site.w * s;
    const sh = site.h * s;
    const clip = new Path2D();
    clip.roundRect(dx + screen.x * s, dy + screen.y * s, screen.w * s, screen.h * s, radii.map((r) => r * s));
    app.recordLabel = 'Gerando o vídeo… Esc cancela.';

    for (let i = 0; i < N; i++) {
      if (cancelled) {
        await output.cancel();
        toast('Vídeo cancelado.', 'info');
        return;
      }
      const t = i / fps;
      const k = easeInOut(Math.min(1, Math.max(0, (t - hold) / Math.max(0.1, seconds - hold * 2))));
      const scroll = k * scrollMax;

      ctx.drawImage(base, 0, 0);
      ctx.save();
      ctx.clip(clip);
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();
      ctx.fillStyle = siteBg;
      ctx.fillRect(sx, sy, sw, sh);
      const srcH = Math.min(viewH, page.cssH - scroll);
      ctx.drawImage(page.canvas, 0, scroll * cs, page.canvas.width, srcH * cs, sx, sy, sw, srcH * cs);
      for (const L of layers) {
        if (L.kind === 'fixed') ctx.drawImage(L.img, sx + L.x * cs, sy + L.y * cs, L.w * cs, L.h * cs);
        else if (L.y - scroll < L.stick) ctx.drawImage(L.img, sx + L.x * cs, sy + L.stick * cs, L.w * cs, L.h * cs);
      }
      ctx.restore();
      // por cima: barras do sistema e do navegador, ilha, reflexo
      ctx.drawImage(over, dx, dy, box.w * s, box.h * s);
      if (mark) watermark(ctx, W, H, dark);

      await source.add(t, 1 / fps);
      if (i % 10 === 0) {
        app.recording = 0.15 + (i / N) * 0.85;
        await wait(0); // deixa a interface respirar
      }
    }

    app.recordLabel = 'Finalizando…';
    await output.finalize();
    const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer!;
    const blob = new Blob([buf], { type: mp4 ? 'video/mp4' : 'video/webm' });
    saveBlob(blob, `${fileBase()}-video-${seconds}s.${mp4 ? 'mp4' : 'webm'}`);
    toast(`Vídeo salvo: ${W} × ${H}, ${seconds} s, ${mp4 ? 'MP4' : 'WebM'}, ${megabytes(blob.size)}.`, 'ok', 6000);
  } catch (err) {
    console.error(err);
    toast('Não foi possível gerar o vídeo. ' + ((err as Error)?.message || ''), 'error', 7000);
  } finally {
    for (const el of hidden) el.style.removeProperty('visibility');
    try {
      win.scrollTo(saved.x, saved.y);
    } catch {
      /* página trocada */
    }
    unEsc();
    app.recording = -1;
    app.recordLabel = '';
  }
}
