// GR Frames · gera as molduras do iPhone (app/assets/frames/iphone-*.webp).
// Antes, uma vez: tools/render/baixar.sh   Depois: node tools/render/gerar-iphone.mjs
// O corpo vem do modelo 3D do iPhone 17 Pro (mesmas medidas e botões do 18 Pro);
// a tela, a ilha e as barras continuam as do app (src/app.js e src/style.css).
// A foto fica POR CIMA da tela: o vão do vidro do modelo define o formato da tela
// (cantos e borda preta exatos); a ilha do app aparece pelo vão da ilha.
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';
import { chromium } from 'playwright';
import { serve } from '../serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../app/assets/frames');

// cores do acabamento: as mesmas de DEVICES.iphone (swatch), em src/app.js
const FINISHES = { Silver: '#dbdbd9', Black: '#1d1d1f', Glacier: '#97a4b5', Burgundy: '#5e2a33', 'Cosmic Orange': '#f0894f', 'Deep Blue': '#3c4356' };

// faixa de antena: o mesmo tom, um pouco mais escuro e menos saturado, com brilho
// quase de metal (como o aro em volta). Clara demais, parece listra colada.
const antenna = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  return '#' + [r, g, b].map((v) => Math.round((v + (l - v) * 0.25) * 0.88).toString(16).padStart(2, '0')).join('');
};

await esbuild.build({ entryPoints: [path.join(here, 'render.ts')], bundle: true, format: 'esm', target: 'chrome110', outfile: path.join(here, 'render.js'), logLevel: 'warning' });
const server = await serve(here, 4930);
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
const page = await browser.newPage();
await page.goto('http://localhost:4930/index.html');
await page.waitForFunction(() => window.grfRender);
fs.mkdirSync(out, { recursive: true });
for (const [name, color] of Object.entries(FINISHES)) {
  const r = await page.evaluate((job) => window.grfRender(job), {
    model: '/models/iphone-17-pro.glb',
    screen: ['OLED'],
    height: 2724, // 3× a altura do iPhone no app (908 px)
    hdri: '/hdri/studio_small_09.hdr',
    envRotate: 90,
    exposure: 1.1,
    envIntensity: 1.4,
    format: 'webp',
    fillHoles: true, // a ilha do modelo sai; fica a do app, por baixo da foto
    evenBottomBezel: true, // a antena de baixo não entra na borda preta
    tints: [
      { materials: ['Anodized_aluminum'], color },
      { materials: ['Plastic_antena'], color: antenna(color), metalness: 0.85, roughness: 0.55 },
    ],
  });
  // a tela da foto precisa cair na .ip-screen (ver .ip-photo em src/style.css)
  console.log(r.info.filter((l) => l.startsWith('borda')).join(' '));
  if (r.rect.w !== 1205 || r.rect.h !== 2612) console.warn(`${name}: tela em ${JSON.stringify(r.rect)}; ajuste .ip-photo no CSS`);
  const file = path.join(out, `iphone-${name.toLowerCase().replace(/\s+/g, '-')}.webp`);
  fs.writeFileSync(file, Buffer.from(r.frame.split(',')[1], 'base64'));
  console.log(`${name}: ${path.relative(process.cwd(), file)} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
}
await browser.close();
server.close();
