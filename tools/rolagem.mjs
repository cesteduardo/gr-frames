// GR Frames · mede a fluidez da rolagem do site dentro do aparelho.
// node tools/rolagem.mjs <url> [--firefox|--chromium]
// Abre a URL e o site de exemplo, espera 2 s, rola o iframe com a roda do mouse por 4 s
// e conta, por requestAnimationFrame dentro do app, os quadros com mais de 50 ms.
// Imprime JSON { longos, max }. Firefox: FF=caminho do binário (se o do Playwright não bater);
// Chromium: CHROMIUM_PATH e GPU_ARGS="--use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu".
import { chromium, firefox } from 'playwright';

const url = process.argv[2];
if (!url) { console.error('uso: node tools/rolagem.mjs <url> [--firefox|--chromium]'); process.exit(1); }
const usaFirefox = process.argv.includes('--firefox');
const gpu = (process.env.GPU_ARGS || '').split(' ').filter(Boolean);
const browser = usaFirefox
  ? await firefox.launch({ headless: process.env.HEADLESS !== '0', ...(process.env.FF ? { executablePath: process.env.FF } : {}) })
  : await chromium.launch({
      headless: process.env.HEADLESS !== '0',
      args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...gpu],
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.evaluate(() => openSample());
await page.waitForTimeout(2000);
const r = await page.locator('.dev iframe').first().boundingBox();
await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
await page.evaluate(() => {
  const m = (window.__rolagem = { longos: 0, max: 0, parar: false });
  let ant = performance.now();
  const f = (t) => {
    const d = t - ant; ant = t;
    if (d > 50) m.longos++;
    if (d > m.max) m.max = d;
    if (!m.parar) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const t0 = Date.now();
while (Date.now() - t0 < 4000) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16); }
const res = await page.evaluate(() => { window.__rolagem.parar = true; const { longos, max } = window.__rolagem; return { longos, max: Math.round(max) }; });
console.log(JSON.stringify(res));
await browser.close();
