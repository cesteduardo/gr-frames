// Caça "quadrados" nos cantos arredondados: fotografa o app em vários estados
// (parado e no meio das animações) no Chromium com GPU e no Firefox, e mede,
// em cada peça com border-radius, o pixel do canto (que deveria ser fundo)
// contra o pixel logo de fora. Grava recortes ampliados dos piores casos.
import fs from 'fs';
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve('../GRB/frames', 4827);
const report = [];
const browsers = [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: (process.env.GPU_ARGS || '').split(' ').filter(Boolean) }], ['firefox', firefox, { executablePath: process.env.FF }]];
for (const [bn, bt, bo] of browsers) {
  const b = await bt.launch(bo);
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:4827/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
  // marca as peças arredondadas visíveis
  const boxes = () => p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('iframe')) continue;
      const cs = getComputedStyle(el); const r = parseFloat(cs.borderTopLeftRadius);
      if (!(r >= 6) || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const bb = el.getBoundingClientRect();
      if (bb.width < 18 || bb.height < 14 || bb.right < 0 || bb.bottom < 0 || bb.left > innerWidth || bb.top > innerHeight) continue;
      const bg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || cs.backdropFilter !== 'none';
      if (!bg) continue;
      out.push({ sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), x: bb.left, y: bb.top, w: bb.width, h: bb.height, r, bf: cs.backdropFilter !== 'none' });
    }
    return out;
  });
  async function shot(name, prep) {
    if (prep) await prep();
    const bx = await boxes();
    const f = `${OUT}/${bn}-${name}.png`;
    await p.screenshot({ path: f });
    report.push({ browser: bn, state: name, file: f, boxes: bx });
  }
  const mid = async (fn, ms) => { await fn(); await p.waitForTimeout(ms); };
  await shot('parado');
  await shot('hover-barra', async () => { const e = await p.locator('.grp >> visible=true').first().boundingBox(); await p.mouse.move(e.x + 12, e.y + e.height / 2); await p.waitForTimeout(400); });
  await shot('escuro', async () => { await p.evaluate(() => document.querySelector('#darkTog').click()); await p.waitForTimeout(900); });
  await shot('cor-meio', () => mid(() => p.evaluate(() => document.querySelectorAll('#swatches button')[1].click()), 90));
  await p.waitForTimeout(800);
  await shot('troca-meio', () => mid(() => p.click('#deviceSeg [data-device="macbook"]'), 160));
  await p.waitForTimeout(1500);
  await shot('macbook');
  await shot('painel-meio', () => mid(() => p.keyboard.press('p'), 120));
  await p.waitForTimeout(800);
  await shot('sem-painel');
  await p.keyboard.press('p'); await p.waitForTimeout(800);
  await shot('menu-res', () => mid(() => p.click('#scaleBtn'), 70));
  await p.waitForTimeout(500); await shot('menu-res-aberto'); await p.mouse.click(1500, 950); await p.waitForTimeout(500);
  await shot('atalhos-meio', () => mid(() => p.keyboard.press('?'), 80));
  await p.waitForTimeout(500); await shot('atalhos'); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1800);
  await shot('girar-meio', () => mid(() => p.click('#rotateBtn'), 200));
  await p.waitForTimeout(1500); await p.click('#rotateBtn'); await p.waitForTimeout(1500);
  await b.close();
}
srv.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report));
