// GR Frames · filma o Duo em 3D no app de verdade (GPU), para conferir a olho.
//   node tools/duo3d.mjs ../GRB/frames <pasta de saída>
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(root, process.argv[2] || '../GRB/frames');
const out = path.resolve(process.argv[3] || '/tmp/duo3d');
fs.mkdirSync(out, { recursive: true });
const srv = await serve(dir, 4802);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',
  args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text().slice(0, 200)));
const shot = (n) => p.screenshot({ path: path.join(out, n + '.png') });
await p.goto('http://localhost:4802/');
await p.waitForTimeout(1500);
await p.evaluate(() => openSample());
await p.waitForTimeout(2000);
await p.click('#deviceSeg [data-device="duo"]');
await p.waitForTimeout(2500);
await shot('0-duo-2d');
const t0 = Date.now();
await p.click('#d3Btn');
await p.waitForSelector('.d3.ready', { timeout: 30000 });
console.log('3D pronto em', Date.now() - t0, 'ms');
await p.waitForTimeout(1500);
await shot('1-fechado');
// arrastar para girar
const c = await p.$('.d3-canvas');
const b = await c.boundingBox();
await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
await p.mouse.down();
for (let i = 0; i < 25; i++) { await p.mouse.move(b.x + b.width / 2 + i * 16, b.y + b.height / 2 + i * 2); await p.waitForTimeout(16); }
await p.mouse.up();
await p.waitForTimeout(1500);
await shot('2-arrastado');
await p.click('.d3-views [data-v="back"]');
await p.waitForTimeout(1300);
await shot('3-tras');
await p.click('#foldBtn');
await p.waitForTimeout(500);
await shot('4-abrindo');
await p.waitForTimeout(1200);
await p.click('.d3-views [data-v="front"]');
await p.waitForTimeout(1300);
await shot('5-aberto-frente');
await p.evaluate(() => [...document.querySelectorAll('#swatches button')].at(-1).click());
await p.waitForTimeout(400);
await p.click('.d3-views [data-v="back"]');
await p.waitForTimeout(1300);
await shot('6-nightsky-tras');
const dl = p.waitForEvent('download', { timeout: 60000 });
await p.keyboard.press('e');
const d = await dl;
await d.saveAs(path.join(out, d.suggestedFilename()));
console.log('PNG:', d.suggestedFilename());
await p.keyboard.press('Escape');
await p.waitForTimeout(2600);
await shot('7-saiu');
console.log('estado depois de sair:', await p.evaluate(() => ({ open: prefs.duoOpen, d3: !!document.querySelector('#d3'), btn: document.querySelector('#foldBtn span').textContent })));
console.log('erros:', errs.length ? errs : 'nenhum');
await browser.close();
srv.close?.();
