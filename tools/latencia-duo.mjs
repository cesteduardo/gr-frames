import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4831);
const b = process.argv[2] === 'firefox' ? await firefox.launch({ executablePath: process.env.FF }) : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: (process.env.GPU_ARGS || '').split(' ').filter(Boolean) });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', e => console.log('ERRO', e.message));
await p.goto('http://localhost:4831/'); await p.waitForTimeout(1500);
await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
await p.click('#deviceSeg [data-device="duo"]'); await p.waitForTimeout(3000);
for (let k = 0; k < 2; k++) {
  const r = await p.evaluate(async () => {
    const warm = !!duoWarm; const t0 = performance.now();
    document.querySelector('#foldBtn').click();
    let tStart = 0; await new Promise(ok => { const f = () => { const e = document.querySelector('.fold3d-edge'); if (e && e.getAnimations().length && !tStart) { tStart = performance.now() - t0; } if ((!document.querySelector('.fold3d-ghost') && tStart) || performance.now() - t0 > 8000) return ok(); setTimeout(f, 8); }; f(); });
    return { warm, startMs: Math.round(tStart), totalMs: Math.round(performance.now() - t0), open: prefs.duoOpen, ghosts: document.querySelectorAll('.fold3d-ghost').length, units: units.length };
  });
  console.log(JSON.stringify(r)); await p.waitForTimeout(3000);
}
await b.close(); srv.close();
