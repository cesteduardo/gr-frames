// GR Frames · build: compacta src/app.js e src/style.css para ../GRB/frames.
// A versão vem do version.json publicado; o build confere se APP_VERSION bate.
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';
import zlib from 'zlib';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// publica em ../GRB/frames (site da GR Brands) quando a pasta existe; senão, em app/
const grb = path.resolve(root, '../GRB/frames');
const out = process.env.OUT ? path.resolve(process.env.OUT) : fs.existsSync(grb) ? grb : path.join(root, 'app');
const version = JSON.parse(fs.readFileSync(path.join(out, 'version.json'), 'utf8')).version;
const js = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
const appVersion = js.match(/APP_VERSION\s*=\s*"([^"]+)"/)?.[1];
if (appVersion !== version) { console.error(`Versões diferentes: version.json ${version} × APP_VERSION ${appVersion}`); process.exit(1); }
const opts = { minify: true, target: ['chrome100', 'firefox110', 'safari16'], legalComments: 'none' };
const minJs = (await esbuild.transform(js, { ...opts, loader: 'js' })).code;
const minCss = (await esbuild.transform(fs.readFileSync(path.join(root, 'src/style.css'), 'utf8'), { ...opts, loader: 'css' })).code;
fs.writeFileSync(path.join(out, 'app.min.js'), `/* GR Frames ${version} · GR Brands */\n` + minJs);
fs.writeFileSync(path.join(out, 'style.min.css'), minCss);
// os ?v= do index.html acompanham a versão (cache de navegador e de CDN)
const html = path.join(out, 'index.html');
fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/\?v=[\w.-]+/g, `?v=${version}`));
// palco em WebGPU: módulo à parte, carregado depois do app quando há WebGPU
fs.writeFileSync(path.join(out, 'assets/palco.js'), (await esbuild.transform(fs.readFileSync(path.join(root, 'src/palco.js'), 'utf8'), { ...opts, loader: 'js', format: 'esm' })).code);
// percurso roteirizado (?percurso): módulo à parte, carregado só quando pedido
fs.writeFileSync(path.join(out, 'assets/percurso.js'), (await esbuild.transform(fs.readFileSync(path.join(root, 'src/percurso.js'), 'utf8'), { ...opts, loader: 'js', format: 'esm' })).code);
for (const f of ['liquid-glass.js']) fs.writeFileSync(path.join(out, 'assets', f), (await esbuild.transform(fs.readFileSync(path.join(root, 'src', f), 'utf8'), { ...opts, loader: 'js' })).code);
// Duo em 3D: three.js empacotado num módulo só, carregado quando o botão 3D é usado
const d3 = await esbuild.build({ entryPoints: [path.join(root, 'src/duo3d.js')], bundle: true, format: 'esm', write: false, ...opts });
fs.writeFileSync(path.join(out, 'assets/duo3d.js'), `/* GR Frames ${version} · Duo 3D · three.js (MIT) */\n` + d3.outputFiles[0].text);
console.log(`duo3d.js ${(d3.outputFiles[0].text.length / 1024).toFixed(0)} KB`);
// motor 3D (3.0, ?motor=3d): three/webgpu num módulo só, carregado só quando pedido.
// Os addons importam 'three'; aqui 'three' vira o build WebGPU, para não levar o
// three duas vezes (o WebGLRenderer clássico fica de fora).
const threeWebgpu = path.join(root, 'node_modules/three/build/three.webgpu.js');
const soWebgpu = { name: 'three-webgpu', setup: (b) => b.onResolve({ filter: /^three$/ }, () => ({ path: threeWebgpu })) };
const mo = await esbuild.build({ entryPoints: [path.join(root, 'src/motor/motor.js')], bundle: true, format: 'esm', write: false, plugins: [soWebgpu], ...opts });
const moJs = `/* GR Frames ${version} · motor 3D · three.js (MIT), meshoptimizer (MIT) */\n` + mo.outputFiles[0].text;
fs.writeFileSync(path.join(out, 'assets/motor.js'), moJs);
// luz de estúdio do motor: HDRI CC0 studio_small_09 (Poly Haven), até 1024 px de largura
const hdr = fs.readFileSync(path.join(root, 'tools/render/hdri/studio_small_09.hdr'));
const hdrW = +hdr.subarray(0, 200).toString('latin1').match(/\+X (\d+)/)?.[1];
if (!(hdrW <= 1024)) { console.error(`estudio.hdr com ${hdrW} px de largura (máximo 1024)`); process.exit(1); }
fs.writeFileSync(path.join(out, 'assets/estudio.hdr'), hdr);
// transcodificador das texturas KTX2 dos modelos (Basis Universal, Apache 2.0)
fs.cpSync(path.join(root, 'tools/render/basis'), path.join(out, 'assets/basis'), { recursive: true });
// modelos do motor (tools/modelos/preparar.mjs grava em app/assets/modelos, até 4 MB cada)
const modelos = path.join(root, 'app/assets/modelos');
for (const f of fs.readdirSync(modelos)) {
  if (fs.statSync(path.join(modelos, f)).size > 4 * 1024 * 1024) { console.error(`modelo ${f} passou de 4 MB`); process.exit(1); }
}
if (path.resolve(out) !== path.join(root, 'app')) fs.cpSync(modelos, path.join(out, 'assets/modelos'), { recursive: true });
console.log(`motor.js ${(moJs.length / 1024).toFixed(0)} KB (gzip ${(zlib.gzipSync(moJs).length / 1024).toFixed(0)} KB)`);
console.log(`build ${version}: app.min.js ${(minJs.length / 1024).toFixed(0)} KB · style.min.css ${(minCss.length / 1024).toFixed(0)} KB`);
