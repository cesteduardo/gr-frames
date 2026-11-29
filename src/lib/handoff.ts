/* Arquivo para o cliente: um .html só, com o aparelho e o site navegável dentro.
   Leva a moldura como está na tela (aparelho, cor, giro, barras), o CSS do app
   e todos os arquivos do site; o código de handoff-runtime.js monta as páginas. */
import RUNTIME from './handoff-runtime.js?raw';
import { app, prefs, stage, toast } from './state.svelte';
import { readRef } from './project';
import { frameCss } from './frame';
import { bgImageDataUrl } from './bgimage';
import { megabytes, saveBlob } from './capture';
import { fileBase } from './export';

const MIME: Record<string, string> = {
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff',
  woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', pdf: 'application/pdf', txt: 'text/plain', xml: 'application/xml',
};
const mime = (p: string) => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

/** arquivos que um site não usa: ficam fora do pacote */
const SKIP = /\.(map|md|ts|tsx|jsx|scss|sass|less|psd|ai|sketch|fig|zip|gz|rar|7z|log|lock)$|(^|\/)(package(-lock)?\.json|tsconfig\.json|README[^/]*)$/i;
const WARN_BYTES = 40 * 1024 * 1024;
const MAX_BYTES = 120 * 1024 * 1024;

function base64(blob: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
}

/** todo o CSS do app (as regras da moldura), sem as fontes, que não viajam */
function appCss(): string {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const r of Array.from(sheet.cssRules)) {
        if (r instanceof CSSFontFaceRule) continue;
        out.push(r.cssText);
      }
    } catch {
      /* folha de outro domínio */
    }
  }
  return out.join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function pageBackground(): string {
  const { bg, color } = prefs.exp;
  if (bg === 'image') {
    const data = bgImageDataUrl();
    if (data) return `#ddd url("${data}") center / cover no-repeat`;
  }
  if (bg === 'dark') return '#111113';
  if (bg === 'color') return color;
  if (bg === 'studio') return 'radial-gradient(120% 90% at 50% 35%, #fbfbfd, #dcdce2)';
  return '#f5f5f7';
}

export async function exportClientFile() {
  const api = stage.api;
  const p = app.project;
  if (app.exporting || app.recording >= 0 || !api || app.folding) return;
  if (!p) return toast('Abra um site primeiro: uma pasta ou o exemplo.', 'info');
  if (app.layout !== 'single') return toast('O arquivo leva um aparelho só. Saia da comparação ou da composição (Esc) e tente de novo.', 'info', 6000);
  const node = api.captureNodes()[0];
  if (!node) return;

  app.exporting = true;
  app.busy = 'Montando o arquivo para o cliente…';
  try {
    /* 1. o site */
    const files: Record<string, { t: string; b: string }> = {};
    let total = 0;
    if (p.mode !== 'url') {
      for (const [path, ref] of p.files) {
        if (SKIP.test(path)) continue;
        const blob = await readRef(ref);
        total += blob.size;
        if (total > MAX_BYTES)
          throw new Error(`o site passa de ${megabytes(MAX_BYTES)}. Tire da pasta vídeos e imagens que ele não usa.`);
        files[path] = { t: mime(path), b: await base64(blob) };
      }
    }
    const start = p.mode !== 'url' && files[app.page] ? app.page : p.pages[0] ?? '';

    /* 2. a moldura, como está na tela */
    const clone = node.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.leaf, .empty, .grf-shot').forEach((el) => el.remove());
    clone.classList.remove('capturing', 'capturing-video', 'leafing');
    clone.style.removeProperty('transform');
    const old = clone.querySelector('iframe');
    const iframe = document.createElement('iframe');
    iframe.id = 'grf-site';
    iframe.title = 'Site';
    iframe.setAttribute('style', 'display:block;width:100%;height:100%;border:0;background:transparent');
    old?.replaceWith(iframe);

    const spec = app.spec;
    const data = {
      w: node.offsetWidth,
      h: node.offsetHeight,
      dark: app.dark,
      start,
      url: p.mode === 'url' ? p.url : null,
      css: frameCss({ touch: ['phone', 'tablet', 'fold'].includes(spec.kind), hideScrollbars: spec.kind !== 'window' }),
      files,
    };

    /* 3. a página */
    const title = `${p.name} · ${spec.name}`;
    const mark = prefs.exp.watermark
      ? `<a class="grf-mark" href="https://grbrands.com.br" target="_blank" rel="noopener">Apresentado com GR Frames · <b>GR Brands<span>.</span></b></a>`
      : '';
    const html = `<!doctype html>
<html lang="pt-BR" data-theme="${app.dark ? 'dark' : 'light'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="GR Frames ${__APP_VERSION__}">
<title>${esc(title)}</title>
<style>
${appCss()}
html,body{margin:0;height:100%;overflow:hidden}
body{background:${pageBackground()};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif}
.grf-stage{position:fixed;inset:0;display:grid;place-items:center}
.grf-fit{transform-origin:center;flex:none}
.grf-mark{position:fixed;right:20px;bottom:16px;font:500 12px/1 system-ui,sans-serif;color:${app.dark || prefs.exp.bg === 'dark' ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.45)'};text-decoration:none}
.grf-mark span{color:#ff5a1f}
</style>
</head>
<body>
<div class="grf-stage"><div class="grf-fit">${clone.outerHTML}</div></div>
${mark}
<script type="application/json" id="grf-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>${RUNTIME}</script>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    saveBlob(blob, `${fileBase()}-apresentacao.html`);
    toast(
      `Arquivo salvo (${megabytes(blob.size)}). Abre com dois cliques em qualquer computador; mande por e-mail, WhatsApp ou publique.` +
        (total > WARN_BYTES ? ' É um arquivo grande: o site tem muitas imagens ou vídeos.' : ''),
      'ok',
      8000,
    );
  } catch (err) {
    console.error(err);
    toast('Não foi possível montar o arquivo: ' + ((err as Error)?.message || ''), 'error', 7000);
  } finally {
    app.exporting = false;
    app.busy = '';
  }
}

