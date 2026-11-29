// aperta P rápido (2, 3 e 5 vezes) e confere se painel, aparelho e barra terminam coerentes
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4818);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4818/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  await p.mouse.click(1500, 600); // foco no palco
  const out = [];
  for (const k of [1, 2, 3, 5]) {
    for (let i = 0; i < k; i++) { await p.keyboard.press('p'); await p.waitForTimeout(90); }
    await p.waitForTimeout(900);
    out.push(await p.evaluate(() => { const s = document.getElementById('side'), r = s.getBoundingClientRect(), st = getComputedStyle(s); return { closed: prefs.sideClosed, cls: document.body.classList.contains('side-closed'), leaving: s.classList.contains('side-leaving'), inline: s.getAttribute('style') || '', vis: st.visibility, op: st.opacity, sideW: Math.round(r.width), anims: document.getAnimations().filter(a => a.playState === 'running').length, devCenter: Math.round(devEl.getBoundingClientRect().left + devEl.getBoundingClientRect().width / 2) }; }));
  }
  const bad = out.filter(r => r.closed !== r.cls || r.leaving || r.inline || (r.closed ? r.vis !== 'hidden' : (r.vis !== 'visible' || r.op !== '1')));
  console.log(n, bad.length ? 'PROBLEMAS ' + JSON.stringify(bad) : 'ok ' + JSON.stringify(out.map(r => [r.closed ? 'fechado' : 'aberto', r.devCenter])), 'erros:', errs);
  await b.close();
}
srv.close();
