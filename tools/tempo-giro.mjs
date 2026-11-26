import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4817);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://localhost:4817/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  await p.click('#deviceSeg [data-device="duo"]'); await p.waitForTimeout(1800);
  await p.click('#foldBtn'); await p.waitForTimeout(3000);
  const ms = [];
  for (let k = 0; k < 2; k++) {
    ms.push(await p.evaluate(async () => { const t0 = performance.now(); document.querySelector('#rotateBtn').click(); await new Promise(r => setTimeout(r, 50)); while (document.body.classList.contains('moving')) await new Promise(r => setTimeout(r, 20)); return Math.round(performance.now() - t0); }));
    await p.waitForTimeout(800);
  }
  console.log(n, 'girar o Duo aberto (ms):', ms.join(' / '));
  await b.close();
}
srv.close();
