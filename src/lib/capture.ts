/* Captura: o que exportar imagem, vídeo e arquivo para o cliente têm em comum. */
import { domToCanvas } from 'modern-screenshot';
import type { Background, ExportSize } from './state.svelte';
import { bgImage, bgImageDark } from './bgimage';

export const SIZES: { id: ExportSize; label: string; w?: number; h?: number }[] = [
  { id: 'device', label: 'Tamanho do aparelho' },
  { id: 'feed', label: 'Feed 4:5 · 1080 × 1350', w: 1080, h: 1350 },
  { id: 'story', label: 'Stories 9:16 · 1080 × 1920', w: 1080, h: 1920 },
  { id: 'square', label: 'Quadrado · 1080 × 1080', w: 1080, h: 1080 },
  { id: 'wide', label: 'Paisagem 16:9 · 1920 × 1080', w: 1920, h: 1080 },
  { id: 'page', label: 'Página inteira, só o site' },
];

export const BACKGROUNDS: { id: Background; label: string; title: string }[] = [
  { id: 'transparent', label: 'Transp.', title: 'Transparente' },
  { id: 'light', label: 'Claro', title: 'Claro' },
  { id: 'dark', label: 'Escuro', title: 'Escuro' },
  { id: 'studio', label: 'Estúdio', title: 'Estúdio, com luz suave' },
  { id: 'color', label: 'Cor', title: 'Uma cor (clique de novo para trocar)' },
  { id: 'image', label: 'Imagem', title: 'Uma imagem sua (clique de novo para trocar)' },
];

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');

const bodyBg = (win: Window, doc: Document) => {
  const c = win.getComputedStyle(doc.body).backgroundColor;
  if (c && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(c)) return c;
  const h = win.getComputedStyle(doc.documentElement).backgroundColor;
  return h && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(h) ? h : '#ffffff';
};

/** a parte do site que aparece na tela, a partir de "top" (em CSS px) */
export async function captureViewport(frame: HTMLIFrameElement, scale: number, top?: number): Promise<HTMLCanvasElement | null> {
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return null;
  const y = top ?? win.scrollY;
  return domToCanvas(doc.documentElement, {
    width: win.innerWidth,
    height: win.innerHeight,
    scale,
    backgroundColor: bodyBg(win, doc),
    // sem overflow hidden: a raiz deslocada recortaria tudo abaixo da primeira tela
    style: { marginTop: `${-y}px`, marginLeft: `${-win.scrollX}px`, overflow: 'visible' },
    filter: (n) => (n as Element).id !== 'grf-frame-style',
  });
}

export function pageHeight(frame: HTMLIFrameElement): number {
  const doc = frame.contentDocument!;
  return Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0);
}

/** Limite seguro de canvas em todos os navegadores (o Safari é o mais restrito). */
export const MAX_CANVAS_SIDE = 16384;
export const MAX_CANVAS_AREA = 16_000_000;

/** A página inteira, fotografada em faixas do tamanho da tela e emendadas.
    Numa tomada só, seções com 100vh ficariam com a altura da página toda. */
export async function capturePage(
  frame: HTMLIFrameElement,
  scale: number,
  onProgress?: (p: number) => void,
): Promise<{ canvas: HTMLCanvasElement; cssW: number; cssH: number } | null> {
  const win = frame.contentWindow;
  if (!win || !frame.contentDocument) return null;
  const cssW = win.innerWidth;
  const viewH = win.innerHeight;
  const maxCss = Math.floor(Math.min(MAX_CANVAS_SIDE / scale, MAX_CANVAS_AREA / (cssW * scale * scale)));
  const cssH = Math.min(pageHeight(frame), maxCss);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cssW * scale);
  canvas.height = Math.round(cssH * scale);
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < cssH; y += viewH) {
    const tile = await captureViewport(frame, scale, y);
    if (tile) ctx.drawImage(tile, 0, Math.round(y * scale));
    onProgress?.(Math.min(1, (y + viewH) / cssH));
  }
  return { canvas, cssW, cssH };
}

/** a imagem cobre o quadro inteiro, recortando o que sobra (como background-size: cover) */
export function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height);
  const dw = img.width * k;
  const dh = img.height * k;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** pinta o fundo; "opaque" troca o transparente por claro (JPG, vídeo) */
export function paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number, bg: Background, color: string, opaque: boolean) {
  const img = bg === 'image' ? bgImage() : null;
  if (img) return drawCover(ctx, img, w, h);
  if (bg === 'transparent' && !opaque) return;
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

export function backgroundIsDark(bg: Background, color: string): boolean {
  if (bg === 'dark') return true;
  if (bg === 'image') return bgImage() ? bgImageDark() : false;
  if (bg !== 'color') return false;
  const n = parseInt(color.slice(1), 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 128;
}

export function watermark(ctx: CanvasRenderingContext2D, w: number, h: number, dark: boolean) {
  const size = Math.round(Math.max(14, Math.min(w, h) * 0.018));
  ctx.save();
  ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = dark ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.42)';
  ctx.fillText('GR Brands.', w - size * 1.6, h - size * 1.4);
  ctx.restore();
}

/** sombra suave do aparelho, desenhada pelo canvas (sem cortes nas bordas) */
export function drawWithShadow(ctx: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number, dark: boolean) {
  ctx.save();
  ctx.shadowColor = dark ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.28)';
  ctx.shadowBlur = Math.max(w, h) * 0.05;
  ctx.shadowOffsetY = Math.max(w, h) * 0.025;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function canvasBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Imagem grande demais para este navegador.'))), type, 0.92),
  );
}

export const megabytes = (n: number) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1).replace('.', ',') + ' MB';
