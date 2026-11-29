/* Imagem de fundo da exportação: escolhida uma vez, guardada no navegador. */
import { getFile, putFile } from './recents';
import { app, prefs, toast } from './state.svelte';

const KEY = 'export-background';
let img: HTMLImageElement | null = null;
let dark = false;

export const bgImage = () => img;
export const bgImageDark = () => dark;

/** luminância média, para a marca d'água escolher entre clara e escura */
function luma(im: HTMLImageElement): number {
  const c = document.createElement('canvas');
  c.width = c.height = 12;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(im, 0, 0, 12, 12);
  const d = ctx.getImageData(0, 0, 12, 12).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return sum / (d.length / 4);
}

async function use(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const im = new Image();
  im.src = url;
  await im.decode();
  if (app.bgThumb) URL.revokeObjectURL(app.bgThumb);
  img = im;
  dark = luma(im) < 128;
  app.bgThumb = url;
}

export async function loadBgImage() {
  const blob = await getFile(KEY);
  if (blob) {
    await use(blob).catch(() => {});
  }
  if (prefs.exp.bg === 'image' && !img) prefs.exp.bg = 'light';
}

export async function setBgImage(file: File | undefined) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return toast('Escolha um arquivo de imagem (JPG, PNG, WebP…).', 'error');
  try {
    await use(file);
  } catch {
    return toast('Não foi possível abrir esta imagem.', 'error');
  }
  prefs.exp.bg = 'image';
  try {
    await putFile(KEY, file);
  } catch {
    toast('A imagem vale nesta visita, mas o navegador não deixou guardá-la.', 'info');
  }
}

/** a imagem como data: URL, reduzida, para embutir no arquivo do cliente */
export function bgImageDataUrl(max = 2400): string | null {
  if (!img) return null;
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}
