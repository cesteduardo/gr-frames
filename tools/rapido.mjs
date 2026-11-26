import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4812);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4812/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  await p.click('#deviceSeg [data-device="macbook"]'); await p.waitForTimeout(80);
  await p.click('#deviceSeg [data-device="ipad"]'); await p.waitForTimeout(40);
  await p.click('#deviceSeg [data-device="android"]'); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => ({ device: prefs.device, devs: document.querySelectorAll('#device .dev').length, old: document.querySelectorAll('.old-dev').length, moving: document.body.classList.contains('moving'), opac: devEl.style.opacity, site: document.querySelector('.dev iframe').contentDocument?.querySelector('h1')?.textContent }));
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(2500);
  r.depois = await p.evaluate(() => [prefs.device, document.querySelectorAll('#device .dev').length]);
  console.log(n, JSON.stringify(r), 'erros:', errs);
  await b.close();
}
srv.close();
