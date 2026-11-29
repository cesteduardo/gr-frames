// Servidor local simples (só para testar): node tools/serve.mjs [pasta] [porta]
import http from 'http';
import fs from 'fs';
import path from 'path';
const root = path.resolve(process.argv[2] || '.'), port = +(process.argv[3] || 4747);
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', webp: 'image/webp', woff2: 'font/woff2', md: 'text/plain; charset=utf-8' };
export function serve(dir = root, p = port) {
  const srv = http.createServer((req, res) => {
    let f = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': T[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(p, '127.0.0.1', () => ok(srv)));
}
if (import.meta.url === 'file://' + process.argv[1]) serve().then(() => console.log(`GR Frames em http://localhost:${port}/ (Ctrl+C para parar)`));
