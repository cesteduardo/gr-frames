// fotografa o iPhone em cada acabamento (2x) para comparar com a foto oficial
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2];
const srv = await serve('../GRB/frames', 4825);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await p.goto('http://localhost:4825/'); await p.waitForTimeout(1500);
await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
const n = await p.evaluate(() => document.querySelectorAll('#swatches button').length);
for (let i = 0; i < n; i++) {
  await p.evaluate(i => document.querySelectorAll('#swatches button')[i].click(), i); await p.waitForTimeout(1200);
  const name = await p.evaluate(() => document.getElementById('swName').textContent);
  await p.locator('#device .dev').screenshot({ path: `${OUT}/${i}-${name.replace(/\s+/g, '_')}.png` });
}
await b.close(); srv.close();
