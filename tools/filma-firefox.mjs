// Grava em vídeo (Firefox) trocas, giro, painel, menus e a dobra do Duo,
// para olhar quadro a quadro atrás de cantos quadrados.
import fs from 'fs';
import { firefox } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2]; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const srv = await serve('../GRB/frames', 4829);
const b = await firefox.launch({ executablePath: process.env.FF });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
const p = await ctx.newPage();
const log = []; const t0 = Date.now(); const mark = s => log.push([((Date.now() - t0) / 1000).toFixed(2), s]);
await p.goto('http://localhost:4829/'); await p.waitForTimeout(1500);
await p.evaluate(() => openSample()); await p.waitForTimeout(3000);
if (process.argv[3] === 'escuro') { await p.evaluate(() => document.querySelector('#darkTog').click()); await p.waitForTimeout(1200); }
const box = async s => { const r = await p.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
// sem vídeo nesta versão do Firefox: fotos em sequência, o mais rápido possível
const step = async (name, fn, ms = 1500) => {
  mark(name); fs.mkdirSync(`${OUT}/${name}`); const s0 = Date.now(); let i = 0;
  const go = fn();
  while (Date.now() - s0 < ms) { await p.screenshot({ path: `${OUT}/${name}/${String(i++).padStart(3, '0')}_${Date.now() - s0}.jpg`, type: 'jpeg', quality: 85 }); }
  await go; await p.mouse.move(1590, 990);
};
await step('troca-macbook', () => p.click('#deviceSeg [data-device="macbook"]'), 2200);
await step('troca-ipad', () => p.click('#deviceSeg [data-device="ipad"]'), 2200);
await step('girar-ipad', () => p.click('#rotateBtn'), 2000);
await step('troca-iphone', () => p.click('#deviceSeg [data-device="iphone"]'), 2200);
await step('girar-iphone', () => p.click('#rotateBtn'), 2000);
await step('girar-volta', () => p.click('#rotateBtn'), 2000);
await step('cor', () => p.evaluate(() => document.querySelectorAll('#swatches button')[4].click()), 1200);
await step('painel', () => p.keyboard.press('p'), 1200);
await step('painel-volta', () => p.keyboard.press('p'), 1200);
await step('menu-aparelho', async () => { const [x, y] = await box('#device [data-act="more"] >> visible=true'); await p.mouse.click(x, y); }, 900);
await p.mouse.click(1500, 950); await p.waitForTimeout(700);
await step('atalhos', () => p.keyboard.press('?'), 900);
await step('atalhos-fecha', () => p.keyboard.press('Escape'), 900);
await step('dica', async () => { const [x, y] = await box('#loupeBtn'); await p.mouse.move(x, y); }, 1300);
await step('troca-duo', () => p.click('#deviceSeg [data-device="duo"]'), 2200);
await step('duo-abrir', () => p.click('#foldBtn'), 2600);
await step('duo-fechar', () => p.click('#foldBtn'), 2600);
await ctx.close(); await b.close(); srv.close();
fs.writeFileSync(`${OUT}/marcas.json`, JSON.stringify(log));
console.log(fs.readdirSync(OUT));
