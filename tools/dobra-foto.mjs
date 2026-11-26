// congela a dobra 3D do Duo em 30% e 70% e fotografa (Chromium e Firefox)
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2];
const srv = await serve('../GRB/frames', 4827);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.goto('http://localhost:4827/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  await p.click('#deviceSeg [data-device="duo"]'); await p.waitForTimeout(2000);
  for (const [nome, frac] of [['30', 0.3], ['70', 0.7]]) {
    await p.click('#foldBtn');
    let ok = false; for (let i = 0; i < 120 && !ok; i++) { ok = await p.evaluate(() => !!document.querySelector('.fold3d-ghost') && document.querySelector('.fold3d-ghost').style.visibility === '' && document.getAnimations().some(a => a.playState === 'running' && a.effect?.target?.classList?.contains('fold3d-ghost'))); if (!ok) await p.waitForTimeout(20); }
    await p.evaluate(f => document.getAnimations().forEach(a => { try { const d = a.effect.getComputedTiming().duration; if (d >= 900) { a.pause(); a.currentTime = d * f; } } catch {} }), frac);
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/${n}-${nome}.png` });
    await p.evaluate(() => document.getAnimations().forEach(a => { try { a.play(); } catch {} })); await p.waitForTimeout(2500);
    await p.click('#foldBtn'); await p.waitForTimeout(3000);
  }
  console.log(n, 'ok');
  await b.close();
}
srv.close();
