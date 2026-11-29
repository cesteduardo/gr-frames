/* GR Frames: service worker.
   Tudo que o iframe pede em /__site__/<id>/<caminho> vem daqui. O SW não guarda
   arquivo nenhum: pergunta à janela do GR Frames, que lê da pasta (ao vivo, no
   Chromium) ou da cópia guardada no IndexedDB (Firefox). Assim um site local
   funciona como se estivesse num servidor, com caminhos relativos e absolutos. */

// os sites ficam em <pasta do app>/__site__/<id>/..., funciona na raiz do
// domínio ou numa subpasta
const P = new URL('__site__/', self.registration.scope).pathname;

const MIME = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8', cjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', map: 'application/json; charset=utf-8',
  webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8',
  md: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon',
  bmp: 'image/bmp', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
  otf: 'font/otf', eot: 'application/vnd.ms-fontobject',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
  pdf: 'application/pdf', wasm: 'application/wasm', glb: 'model/gltf-binary',
  gltf: 'model/gltf+json', csv: 'text/csv; charset=utf-8',
};
const mime = p => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

/* Uso sem internet: cada arquivo do app que chega da rede é guardado numa
   cópia local. Com internet, sempre vale a versão do servidor (nada de app
   velho); sem internet, a cópia guardada. A janela também manda a lista de
   tudo o que usou (grf-warm), para a cópia ficar completa já na primeira visita. */
const SHELL = 'grframes-app';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['./', 'index.html', 'inicio.html'].map(u => new Request(u, { cache: 'reload' })))).catch(() => { }));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  if (e.data?.type !== 'grf-warm') return;
  e.waitUntil(caches.open(SHELL).then(async c => {
    for (const u of e.data.urls || []) {
      try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(u.replace(/[?#].*$/, ''), r); } catch { }
    }
  }));
});
async function shell(req) {
  const key = req.url.replace(/[?#].*$/, '');
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r.ok && req.method === 'GET' && !/version\.json$/.test(key)) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(key, copy)).catch(() => { }); }
    return r;
  } catch (err) {
    const hit = await caches.match(key, { ignoreSearch: true }) || (req.mode === 'navigate' ? await caches.match(new URL('index.html', self.registration.scope).href) || await caches.match(self.registration.scope) : null);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' && req.method !== 'HEAD') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.startsWith(P)) {
    const rest = url.pathname.slice(P.length);
    const i = rest.indexOf('/');
    if (i < 0) { e.respondWith(Response.redirect(url.pathname + '/' + url.search, 302)); return; }
    e.respondWith(serve(req, rest.slice(0, i), rest.slice(i + 1), url));
    return;
  }

  // Caminho absoluto ("/style.css") pedido de dentro de um site: é do site, não do app.
  let ref = null;
  try { ref = req.referrer ? new URL(req.referrer) : null; } catch { }
  if (ref && ref.origin === location.origin && ref.pathname.startsWith(P)) {
    const id = ref.pathname.slice(P.length).split('/')[0];
    if (req.mode === 'navigate') {
      // Navegar para "/" tem que continuar dentro do site, senão os próximos
      // caminhos relativos saem da pasta.
      e.respondWith(Response.redirect(P + id + url.pathname + url.search, 302));
    } else {
      e.respondWith(serve(req, id, url.pathname.slice(1), url));
    }
    return;
  }
  // Arquivos do próprio app: sempre confere com o servidor (um style.css velho
  // junto com um app.js novo desmontava os aparelhos); sem internet, a cópia.
  e.respondWith(shell(req));
});

async function serve(req, id, raw, url) {
  let path = raw;
  try { path = decodeURIComponent(raw); } catch { }
  const nav = req.mode === 'navigate';
  const r = await ask({ type: 'grf-get', id, path, nav });

  if (!r) return page(503, 'O GR Frames está fechado',
    'Este endereço só funciona com a janela do GR Frames aberta.');
  if (r.reason === 'perm') return page(403, 'Permissão para ler a pasta',
    'Volte ao GR Frames e clique em <b>Reabrir</b> para liberar a pasta de novo.');
  if (r.reason === 'gone') return page(404, 'Projeto não encontrado',
    'Esse projeto foi removido do GR Frames.');
  if (r.redirect) return Response.redirect(url.pathname + '/' + url.search, 301);
  if (!r.found) return page(404, 'Arquivo não encontrado', '<code>' + esc(path || '/') + '</code>');

  let body = r.blob;
  // Publicado numa subpasta, um link "/pagina.html" sairia da pasta do app (o
  // service worker não alcança). Nas páginas HTML entra um ajudante que leva
  // esses links para dentro do site aberto.
  if (P !== '/__site__/' && /\.html?$/i.test(r.path) && req.method !== 'HEAD') body = await withLinkFix(r.blob, P + id + '/');
  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: { 'Content-Type': mime(r.path), 'Cache-Control': 'no-store' },
  });
}

async function ask(msg) {
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const apps = all.filter(c => !new URL(c.url).pathname.startsWith(P));
  for (const c of apps) {
    const r = await askOne(c, msg);
    if (r && (r.found || r.redirect || r.reason === 'perm')) return r;
    if (r && c === apps[apps.length - 1]) return r;
  }
  return null;
}

function askOne(client, msg) {
  return new Promise(res => {
    const ch = new MessageChannel();
    const t = setTimeout(() => res(null), 8000);
    ch.port1.onmessage = ev => { clearTimeout(t); res(ev.data); };
    client.postMessage(msg, [ch.port2]);
  });
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page(status, title, body) {
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html,body{height:100%;margin:0}
  body{display:grid;place-items:center;background:#fff;color:#0E0E10;font:15px/1.5 Inter,system-ui,sans-serif;padding:24px;box-sizing:border-box;text-align:center}
  b{font-weight:600} h1{font-size:20px;font-weight:600;margin:0 0 6px;letter-spacing:-.01em}
  p{margin:0;color:#6b6b70} code{font:13px ui-monospace,monospace;background:#f2f2f0;padding:2px 6px;border-radius:6px;color:#0E0E10;word-break:break-all}
  small{display:block;margin-top:18px;color:#a3a3a8;font-size:12px}
</style>
<div><h1>${title}</h1><p>${body}</p><small>${status} · GR Frames</small></div>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

async function withLinkFix(blob, base) {
  const html = await blob.text();
  const js = `<script>(function(){var B=${JSON.stringify(base)};function fix(h){return h&&h.charAt(0)==='/'&&h.charAt(1)!=='/'&&h.indexOf(B)!==0?B+h.slice(1):null}document.addEventListener('click',function(e){if(e.defaultPrevented||e.button)return;var a=e.target.closest&&e.target.closest('a[href]');if(!a||(a.target&&a.target!=='_self'))return;var u=fix(a.getAttribute('href'));if(u){e.preventDefault();location.href=u}},true);document.addEventListener('submit',function(e){var f=e.target,u=fix(f.getAttribute('action'));if(u)f.setAttribute('action',u)},true)})();<\/script>`;
  const m = html.match(/<head[^>]*>/i) || html.match(/<html[^>]*>/i) || html.match(/<!doctype[^>]*>/i);
  const out = m ? html.slice(0, m.index + m[0].length) + js + html.slice(m.index + m[0].length) : js + html;
  return new Blob([out], { type: 'text/html' });
}
