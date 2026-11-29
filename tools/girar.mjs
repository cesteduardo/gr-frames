// gira iPhone, iPad e Duo aberto ida e volta nos dois navegadores e confere o estado final
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4815);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4815/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  const out = [];
  for (const d of ['iphone', 'ipad', 'duo']) {
    await p.click(`#deviceSeg [data-device="${d}"]`); await p.waitForTimeout(1800);
    if (d === 'duo') { await p.click('#foldBtn'); await p.waitForTimeout(2500); }
    for (let k = 0; k < 2; k++) {
      await p.click('#rotateBtn'); await p.waitForTimeout(2200);
      out.push(await p.evaluate(() => ({ d: prefs.device, devs: document.querySelectorAll('#device .dev').length, old: document.querySelectorAll('.old-dev,.scr-off').length, moving: document.body.classList.contains('moving'), iw: document.querySelector('.dev iframe').contentWindow.innerWidth, vp: VP(), h1: !!document.querySelector('.dev iframe').contentDocument?.querySelector('h1') })));
    }
  }
  const bad = out.filter(r => r.devs !== 1 || r.old || r.moving || r.iw !== r.vp || !r.h1);
  console.log(n, bad.length ? 'PROBLEMAS ' + JSON.stringify(bad) : 'ok (' + out.map(r => r.d + ':' + r.iw).join(' ') + ')', 'erros:', errs);
  await b.close();
}
srv.close();
