// GR Frames · build: compacta src/app.js e src/style.css para ../GRB/frames.
// A versão vem do version.json publicado; o build confere se APP_VERSION bate.
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';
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
fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/\?v=[\d.]+/g, `?v=${version}`));
// palco em WebGPU: módulo à parte, carregado depois do app quando há WebGPU
fs.writeFileSync(path.join(out, 'assets/palco.js'), (await esbuild.transform(fs.readFileSync(path.join(root, 'src/palco.js'), 'utf8'), { ...opts, loader: 'js', format: 'esm' })).code);
// percurso roteirizado (?percurso): módulo à parte, carregado só quando pedido
fs.writeFileSync(path.join(out, 'assets/percurso.js'), (await esbuild.transform(fs.readFileSync(path.join(root, 'src/percurso.js'), 'utf8'), { ...opts, loader: 'js', format: 'esm' })).code);
for (const f of ['liquid-glass.js']) fs.writeFileSync(path.join(out, 'assets', f), (await esbuild.transform(fs.readFileSync(path.join(root, 'src', f), 'utf8'), { ...opts, loader: 'js' })).code);
// Duo em 3D: three.js empacotado num módulo só, carregado quando o botão 3D é usado
const d3 = await esbuild.build({ entryPoints: [path.join(root, 'src/duo3d.js')], bundle: true, format: 'esm', write: false, ...opts });
fs.writeFileSync(path.join(out, 'assets/duo3d.js'), `/* GR Frames ${version} · Duo 3D · three.js (MIT) */\n` + d3.outputFiles[0].text);
console.log(`duo3d.js ${(d3.outputFiles[0].text.length / 1024).toFixed(0)} KB`);
console.log(`build ${version}: app.min.js ${(minJs.length / 1024).toFixed(0)} KB · style.min.css ${(minCss.length / 1024).toFixed(0)} KB`);
