// congela animações no meio e fotografa em 2x, para achar cantos quadrados
import fs from 'fs';
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve('../GRB/frames', 4824);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:4824/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  const freeze = async (frac) => { await p.evaluate(f => document.getAnimations().forEach(a => { try { const d = a.effect.getComputedTiming().duration; a.pause(); a.currentTime = d * f; } catch {} }), frac); await p.waitForTimeout(120); };
  const thaw = () => p.evaluate(() => document.getAnimations().forEach(a => { try { a.play(); } catch {} }));
  // 1. parado
  await p.screenshot({ path: `${OUT}/${n}-0-parado.png` });
  // 2. painel saindo
  await p.mouse.click(1300, 500); await p.keyboard.press('p'); await p.waitForTimeout(40); await freeze(0.4);
  await p.screenshot({ path: `${OUT}/${n}-1-painel.png` }); await thaw(); await p.waitForTimeout(600); await p.keyboard.press('p'); await p.waitForTimeout(700);
  // 3. menu do aparelho abrindo
  const m = await p.locator('#device [data-act="more"] >> visible=true').first().boundingBox();
  await p.mouse.click(m.x + m.width / 2, m.y + m.height / 2); await p.waitForTimeout(30); await freeze(0.5);
  await p.screenshot({ path: `${OUT}/${n}-2-menu.png` }); await thaw(); await p.waitForTimeout(300); await p.mouse.click(1300, 900); await p.waitForTimeout(500);
  // 4. troca de aparelho no meio do cruzamento
  await p.click('#deviceSeg [data-device="ipad"]'); 
  for (let i = 0; i < 60; i++) { const r = await p.evaluate(() => !!document.querySelector('.old-dev') && devEl.style.opacity !== '0'); if (r) break; await p.waitForTimeout(25); }
  await p.waitForTimeout(60); await freeze(0.5);
  await p.screenshot({ path: `${OUT}/${n}-3-troca.png` }); await thaw(); await p.waitForTimeout(800);
  await b.close();
}
srv.close();
