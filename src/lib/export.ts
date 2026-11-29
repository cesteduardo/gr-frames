/* Exportar imagem.
   1. Fotografa a parte visível de cada site (mesma origem: o servidor de pastas).
   2. Põe a foto no lugar do iframe e fotografa o aparelho inteiro.
   3. Compõe no canvas: fundo, sombra (desenhada pelo canvas, sem cortes), marca. */
import { domToCanvas } from 'modern-screenshot';
import { app, prefs, stage, toast, type Background, type ExportSize } from './state.svelte';

export const SIZES: { id: ExportSize; label: string; w?: number; h?: number }[] = [
  { id: 'device', label: 'Tamanho do aparelho' },
  { id: 'feed', label: 'Feed 4:5 · 1080 × 1350', w: 1080, h: 1350 },
  { id: 'story', label: 'Stories 9:16 · 1080 × 1920', w: 1080, h: 1920 },
  { id: 'square', label: 'Quadrado · 1080 × 1080', w: 1080, h: 1080 },
  { id: 'wide', label: 'Paisagem 16:9 · 1920 × 1080', w: 1920, h: 1080 },
  { id: 'page', label: 'Página inteira, só o site' },
];

export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'transparent', label: 'Transparente' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'studio', label: 'Estúdio' },
  { id: 'color', label: 'Cor' },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function captureViewport(frame: HTMLIFrameElement, scale: number): Promise<HTMLCanvasElement | null> {
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return null;
  const w = win.innerWidth;
  const h = win.innerHeight;
  const sx = win.scrollX;
  const sy = win.scrollY;
  return domToCanvas(doc.documentElement, {
    width: w,
    height: h,
    scale,
    backgroundColor: win.getComputedStyle(doc.body).backgroundColor || '#fff',
    style: { marginTop: `${-sy}px`, marginLeft: `${-sx}px`, overflow: 'hidden' },
    filter: (n) => (n as Element).id !== 'grf-frame-style',
  });
}

async function capturePage(frame: HTMLIFrameElement, scale: number): Promise<HTMLCanvasElement | null> {
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return null;
  const w = win.innerWidth;
  const h = Math.min(Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0), 16000);
  return domToCanvas(doc.documentElement, {
    width: w,
    height: h,
    scale,
    backgroundColor: win.getComputedStyle(doc.body).backgroundColor || '#fff',
  });
}

function background(ctx: CanvasRenderingContext2D, w: number, h: number, bg: Background, color: string, jpeg: boolean) {
  if (bg === 'transparent' && !jpeg) return;
  if (bg === 'studio') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    g.addColorStop(0, '#fbfbfd');
    g.addColorStop(1, '#dcdce2');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = bg === 'dark' ? '#111113' : bg === 'color' ? color : '#f5f5f7';
  }
  ctx.fillRect(0, 0, w, h);
}

const darkBg = (bg: Background, color: string) => {
  if (bg === 'dark') return true;
  if (bg !== 'color') return false;
  const n = parseInt(color.slice(1), 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 128;
};

function watermark(ctx: CanvasRenderingContext2D, w: number, h: number, dark: boolean) {
  const size = Math.round(Math.max(14, Math.min(w, h) * 0.018));
  ctx.save();
  ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.42)';
  ctx.fillText('GR Brands.', w - size * 1.6, h - size * 1.4);
  ctx.restore();
}

function download(canvas: HTMLCanvasElement, name: string, type: string): Promise<void> {
  return new Promise((ok, fail) =>
    canvas.toBlob(
      (blob) => {
        if (!blob) return fail(new Error('Imagem grande demais para este navegador.'));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        ok();
      },
      type,
      0.92,
    ),
  );
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');

export async function exportImage() {
  const api = stage.api;
  const p = app.project;
  if (app.exporting || !api) return;
  if (!p) return toast('Abra um site primeiro: uma pasta ou o exemplo.', 'info');
  if (p.mode === 'url') return toast('Sites de outros endereços não podem ser fotografados pelo navegador. Abra a pasta do site no app para exportar.', 'error', 7000);
  if (app.folding) return;

  const { format, size, scale: userScale, bg, color, watermark: mark } = prefs.exp;
  const jpeg = format === 'jpeg';
  const type = `image/${format}`;
  const ext = format === 'jpeg' ? 'jpg' : format;
  const frames = api.frames();
  const nodes = api.captureNodes();
  if (!frames.length || !nodes.length) return;

  app.exporting = true;
  const overlays: HTMLElement[] = [];
  try {
    await document.fonts?.ready;
    await wait(30);
    const base = `${slug(p.domain)}-${app.layout === 'single' ? app.spec.device + '-' + app.spec.model : app.layout}`;

    if (size === 'page') {
      const c = await capturePage(frames[0], userScale);
      if (!c) throw new Error('page');
      const out = document.createElement('canvas');
      out.width = c.width;
      out.height = c.height;
      const ctx = out.getContext('2d')!;
      ctx.drawImage(c, 0, 0);
      if (mark) watermark(ctx, out.width, out.height, false);
      await download(out, `${base}-pagina-inteira.${ext}`, type);
      toast(`Imagem salva: ${out.width} × ${out.height}.`, 'ok');
      return;
    }

    const target = app.layout === 'single' ? nodes[0] : (nodes[0].closest('.row') as HTMLElement);
    const box = { w: target.offsetWidth, h: target.offsetHeight };
    const preset = SIZES.find((s) => s.id === size)!;
    const margin = 0.1;
    const scale = preset.w
      ? Math.max(1, Math.min((preset.w! * (1 - margin * 2)) / box.w, (preset.h! * (1 - margin * 2)) / box.h) * 1.05)
      : userScale;

    // 1 e 2: cada site vira uma foto no lugar do iframe
    for (const f of frames) {
      const shot = await captureViewport(f, Math.min(4, scale * 1.25));
      if (!shot) continue;
      const img = document.createElement('img');
      img.src = shot.toDataURL('image/png');
      await img.decode().catch(() => {});
      img.className = 'grf-shot';
      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none';
      f.parentElement!.appendChild(img);
      overlays.push(img);
    }
    for (const n of nodes) n.classList.add('capturing');
    overlays.push(...nodes);

    // tamanho natural: getBoundingClientRect incluiria o zoom do palco
    const shot = await domToCanvas(target, {
      width: box.w,
      height: box.h,
      scale,
      backgroundColor: null,
      filter: (n) => !(n instanceof HTMLIFrameElement),
    });

    // 3: composição
    const pad = preset.w ? 0 : Math.round(Math.max(shot.width, shot.height) * 0.08);
    const W = preset.w ?? shot.width + pad * 2;
    const H = preset.h ?? shot.height + pad * 2;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d')!;
    background(ctx, W, H, bg, color, jpeg);
    const fit = preset.w ? Math.min((W * (1 - margin * 2)) / shot.width, (H * (1 - margin * 2)) / shot.height) : 1;
    const dw = shot.width * fit;
    const dh = shot.height * fit;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.save();
    ctx.shadowColor = bg === 'dark' ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.28)';
    ctx.shadowBlur = Math.max(dw, dh) * 0.05;
    ctx.shadowOffsetY = Math.max(dw, dh) * 0.025;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shot, dx, dy, dw, dh);
    ctx.restore();
    if (mark) watermark(ctx, W, H, darkBg(bg, color));

    await download(out, `${base}${preset.w ? '-' + preset.id : '@' + scale + 'x'}.${ext}`, type);
    toast(`Imagem salva: ${W} × ${H}.`, 'ok');
  } catch (err) {
    console.error(err);
    toast('Não foi possível gerar a imagem. ' + ((err as Error)?.message || ''), 'error', 6000);
  } finally {
    for (const o of overlays) o.classList.contains('grf-shot') ? o.remove() : o.classList.remove('capturing');
    app.exporting = false;
  }
}
