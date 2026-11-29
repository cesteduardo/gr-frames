/* Exportar imagem.
   1. Fotografa a parte visível de cada site (mesma origem: o servidor de pastas).
   2. Põe a foto no lugar do iframe e fotografa o aparelho inteiro.
   3. Compõe no canvas: fundo, sombra (desenhada pelo canvas, sem cortes), marca. */
import { domToCanvas } from 'modern-screenshot';
import { app, prefs, stage, toast } from './state.svelte';
import {
  SIZES, backgroundIsDark, canvasBlob, captureViewport, capturePage, drawWithShadow, paintBackground, saveBlob, slug, wait, watermark,
} from './capture';

export { SIZES, BACKGROUNDS } from './capture';

/** nome-base dos arquivos: domínio e aparelho */
export const fileBase = () =>
  `${slug(app.project?.domain || 'site')}-${app.layout === 'single' ? app.spec.device + '-' + app.spec.model : app.layout}`;

/** confere se dá para fotografar o que está no aparelho */
export function canCapture(): boolean {
  const p = app.project;
  if (!stage.api || app.folding) return false;
  if (!p) {
    toast('Abra um site primeiro: uma pasta ou o exemplo.', 'info');
    return false;
  }
  if (p.mode === 'url') {
    toast('Sites de outros endereços não podem ser fotografados pelo navegador. Abra a pasta do site no app para exportar.', 'error', 7000);
    return false;
  }
  return true;
}

export async function exportImage() {
  const api = stage.api;
  if (app.exporting || app.recording >= 0 || !canCapture() || !api) return;

  const { format, size, scale: userScale, bg, color, watermark: mark } = prefs.exp;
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
    const base = fileBase();

    if (size === 'page') {
      const shot = await capturePage(frames[0], userScale);
      if (!shot) throw new Error('página');
      const out = shot.canvas;
      if (mark) watermark(out.getContext('2d')!, out.width, out.height, false);
      saveBlob(await canvasBlob(out, type), `${base}-pagina-inteira.${ext}`);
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
    paintBackground(ctx, W, H, bg, color, format === 'jpeg');
    const fit = preset.w ? Math.min((W * (1 - margin * 2)) / shot.width, (H * (1 - margin * 2)) / shot.height) : 1;
    const dw = shot.width * fit;
    const dh = shot.height * fit;
    drawWithShadow(ctx, shot, (W - dw) / 2, (H - dh) / 2, dw, dh, backgroundIsDark(bg, color));
    if (mark) watermark(ctx, W, H, backgroundIsDark(bg, color));

    saveBlob(await canvasBlob(out, type), `${base}${preset.w ? '-' + preset.id : '@' + scale + 'x'}.${ext}`);
    toast(`Imagem salva: ${W} × ${H}.`, 'ok');
  } catch (err) {
    console.error(err);
    toast('Não foi possível gerar a imagem. ' + ((err as Error)?.message || ''), 'error', 6000);
  } finally {
    for (const o of overlays) o.classList.contains('grf-shot') ? o.remove() : o.classList.remove('capturing');
    app.exporting = false;
  }
}
