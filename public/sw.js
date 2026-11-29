/* GR Frames · service worker.

   1. Servidor de pastas. Tudo o que o aparelho pede em <app>/__site__/<id>/<caminho>
      é respondido aqui. O SW não guarda arquivo nenhum: pergunta às janelas do
      GR Frames, e a que tem o projeto <id> lê o arquivo (do disco, ao vivo, no
      Chrome; da cópia, no Firefox e no Safari). Caminhos absolutos do site
      ("/style.css") também chegam ao projeto certo, pelo endereço de quem pediu.

   2. Uso sem internet. Os arquivos do app vêm sempre da rede quando há rede; sem
      rede, da última cópia guardada. */

const VERSION = 'grf-3';
const SCOPE = new URL(self.registration.scope);
const SITE = new URL('__site__/', SCOPE).pathname;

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
const mime = (p) => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(['./', 'index.html'])).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

/** "<id>/<caminho>" de um endereço do servidor de pastas, ou null */
function siteParts(url) {
  if (!url.pathname.startsWith(SITE)) return null;
  const rest = url.pathname.slice(SITE.length);
  const i = rest.indexOf('/');
  if (i < 1) return { id: rest, path: '' };
  return { id: rest.slice(0, i), path: rest.slice(i + 1) };
}

/** pergunta às janelas do app; a primeira que tiver o projeto responde */
async function ask(id, path, navigate) {
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const apps = wins.filter((c) => !new URL(c.url).pathname.startsWith(SITE));
  const tries = apps.map(
    (client) =>
      new Promise((ok, fail) => {
        const ch = new MessageChannel();
        const timer = setTimeout(() => fail(new Error('sem resposta')), 8000);
        ch.port1.onmessage = (ev) => {
          clearTimeout(timer);
          ev.data && ev.data.status !== 'unknown' ? ok(ev.data) : fail(new Error('projeto desconhecido'));
        };
        client.postMessage({ type: 'grf-file', id, path, navigate }, [ch.port2]);
      }),
  );
  if (!tries.length) return { status: 'unknown' };
  try {
    return await Promise.any(tries);
  } catch {
    return { status: 'unknown' };
  }
}

const page = (title, text, status) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
      `<body style="font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;text-align:center;color:#6e6e73;background:#fff">` +
      `<div><p style="font-size:44px;margin:0 0 8px;color:#1d1d1f;font-weight:600">${status}</p><p style="margin:0">${text}</p></div>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );

async function serveSite(req, id, path) {
  const navigate = req.mode === 'navigate';
  const r = await ask(id, path, navigate);
  if (r.status === 'ok') {
    return new Response(r.body, {
      status: 200,
      headers: { 'Content-Type': mime(r.path), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }
  if (r.status === 'redirect') return Response.redirect(new URL(SITE + id + '/' + r.to, SCOPE).href, 301);
  if (r.status === 'unknown')
    return page('Projeto fechado', 'Este projeto não está aberto no GR Frames. Abra a pasta de novo.', 410);
  return page('Não encontrado', `O arquivo <b>/${path.replace(/</g, '&lt;')}</b> não existe na pasta.`, 404);
}

/** o site pediu "/style.css" (caminho absoluto): descobre de qual projeto veio */
async function siteOfRequester(e) {
  const fromRef = e.request.referrer && siteParts(new URL(e.request.referrer));
  if (fromRef && fromRef.id) return fromRef.id;
  if (e.clientId) {
    const c = await self.clients.get(e.clientId);
    const p = c && siteParts(new URL(c.url));
    if (p && p.id) return p.id;
  }
  return null;
}

async function shell(req) {
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok && req.method === 'GET') {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req.url.replace(/[?#].*$/, ''), copy)).catch(() => {});
    }
    return res;
  } catch (err) {
    const hit =
      (await caches.match(req.url.replace(/[?#].*$/, ''), { ignoreSearch: true })) ||
      (req.mode === 'navigate' ? await caches.match(new URL('index.html', SCOPE).href) : null);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || req.method !== 'GET') return;

  const parts = siteParts(url);
  if (parts) {
    if (!parts.id) return;
    e.respondWith(serveSite(req, parts.id, parts.path));
    return;
  }

  e.respondWith(
    (async () => {
      // pedidos do próprio site com caminho absoluto
      const id = await siteOfRequester(e);
      if (id) {
        // só responde se o projeto tiver o arquivo; senão o pedido segue para a rede
        // (o projeto pode ter sido fechado, ou o endereço é do próprio domínio)
        const r = await ask(id, url.pathname.slice(1), req.mode === 'navigate');
        if (r.status === 'ok') {
          return new Response(r.body, {
            status: 200,
            headers: { 'Content-Type': mime(r.path), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
          });
        }
        if (r.status === 'redirect') return Response.redirect(new URL(SITE + id + '/' + r.to, SCOPE).href, 301);
      }
      return shell(req);
    })(),
  );
});
