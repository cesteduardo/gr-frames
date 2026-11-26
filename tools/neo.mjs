// fotografa o MacBook Neo em cada cor (2x) para comparar com a foto oficial
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2], MODEL = process.argv[3] || 'neo';
const srv = await serve('../GRB/frames', 4826);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: (process.env.GPU_ARGS || '').split(' ').filter(Boolean) });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
p.on('pageerror', e => console.log('ERRO', e.message));
await p.addInitScript(m => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('grframes:prefs', JSON.stringify({ device: 'macbook', model: { macbook: m }, finish: {} })); } }, MODEL);
await p.goto('http://localhost:4826/'); await p.waitForTimeout(1500);
await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
const n = await p.evaluate(() => document.querySelectorAll('#swatches button').length);
for (let i = 0; i < n; i++) {
  await p.evaluate(i => document.querySelectorAll('#swatches button')[i].click(), i); await p.waitForTimeout(1000);
  const name = await p.evaluate(() => document.getElementById('swName').textContent);
  await p.locator('#device .dev').screenshot({ path: `${OUT}/${MODEL}-${i}-${name.replace(/\s+/g, '_')}.png` });
}
console.log(await p.evaluate(() => [devName(), VP(), $('#scaleBtn span').textContent, $('#modelBtn span').textContent].join(' | ')));
await b.close(); srv.close();
