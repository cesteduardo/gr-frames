// Filma (screencast quadro a quadro, GPU) a abertura dos menus, dicas e janelas,
// em resolução cheia, para achar cantos quadrados que só aparecem animando.
import fs from 'fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const OUT = process.argv[2]; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const srv = await serve('../GRB/frames', 4828);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: (process.env.GPU_ARGS || '').split(' ').filter(Boolean) });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
await p.goto('http://localhost:4828/'); await p.waitForTimeout(1500);
await p.evaluate(() => openSample()); await p.waitForTimeout(2500);
if (process.argv[3] === 'escuro') { await p.evaluate(() => document.querySelector('#darkTog').click()); await p.waitForTimeout(900); }
async function film(name, fn, ms = 700) {
  const frames = [];
  const on = ({ data, metadata, sessionId }) => { frames.push({ t: metadata.timestamp, data }); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); };
  cdp.on('Page.screencastFrame', on);
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 1600, maxHeight: 1000, everyNthFrame: 1 });
  await p.waitForTimeout(120); await fn(); await p.waitForTimeout(ms);
  await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', on);
  const d = `${OUT}/${name}`; fs.mkdirSync(d); const t0 = frames[0]?.t || 0;
  frames.forEach((f, i) => fs.writeFileSync(`${d}/${String(i).padStart(3, '0')}_${Math.round((f.t - t0) * 1000)}.png`, Buffer.from(f.data, 'base64')));
  console.log(name, frames.length);
}
const box = async s => { const r = await p.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
await film('dica', async () => { const [x, y] = await box('#loupeBtn'); await p.mouse.move(x, y); }, 1200);
await p.mouse.move(800, 600); await p.waitForTimeout(500);
await film('atalhos', () => p.keyboard.press('?'));
await film('atalhos-fechar', () => p.keyboard.press('Escape'));
await film('menu-aparelho', async () => { const [x, y] = await box('#device [data-act="more"] >> visible=true'); await p.mouse.click(x, y); });
await p.mouse.click(1500, 950); await p.waitForTimeout(600);
await p.click('#deviceSeg [data-device="macbook"]'); await p.waitForTimeout(1800);
await film('menu-res', () => p.click('#scaleBtn'));
await p.mouse.click(1500, 950); await p.waitForTimeout(600);
await film('menu-mac', async () => { const [x, y] = await box('#device .mm[data-menu="arquivo"]'); await p.mouse.click(x, y); });
await p.mouse.click(1500, 950); await p.waitForTimeout(600);
await film('troca', () => p.click('#deviceSeg [data-device="ipad"]'), 1500);
await film('painel', () => p.keyboard.press('p'), 900);
await film('painel-volta', () => p.keyboard.press('p'), 900);
await b.close(); srv.close();
