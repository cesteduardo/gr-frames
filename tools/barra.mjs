// barra de cima com o iPhone em 1280, 1366, 1440 e 1920: nada pode transbordar
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2];
const srv = await serve('../GRB/frames', 4826);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const w of [1280, 1366, 1440, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:4826/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const bar = document.querySelector('.bar'); const items = [...bar.querySelectorAll(':scope > *, .bar__end > *')].filter(e => e.offsetParent); const br = bar.getBoundingClientRect(); const over = items.filter(e => { const r = e.getBoundingClientRect(); return r.right > br.right + 1 || r.left < br.left - 1; }).map(e => e.id || e.className); let overlap = 0; const rs = items.map(e => e.getBoundingClientRect()).sort((a, b) => a.left - b.left); for (let i = 1; i < rs.length; i++) if (rs[i].left < rs[i - 1].right - 1 && Math.abs(rs[i].top - rs[i - 1].top) < 5) overlap++; return { scroll: bar.scrollWidth > bar.clientWidth + 1, over, overlap }; });
  await p.screenshot({ path: `${OUT}/barra-${w}.png`, clip: { x: 0, y: 0, width: w, height: 60 } });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close(); srv.close();
