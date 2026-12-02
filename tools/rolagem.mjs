// GR Frames · mede a fluidez da rolagem do site dentro do aparelho.
// node tools/rolagem.mjs <url> [--firefox|--chromium] [--vezes N] [--aparelho ID]
// Abre a URL e o site de exemplo, espera 2 s, rola o iframe com a roda do mouse por 4 s
// e conta, por requestAnimationFrame dentro do app, os quadros com mais de 50 ms.
// Imprime JSON { longos, max, rolou } (rolou = pixels que o iframe de fato rolou);
// com --vezes N imprime { execucoes: [...], mediana: { longos, max } }.
// --aparelho ID: antes de abrir o site, escolhe o aparelho (botão #deviceSeg
// [data-device=ID], ex.: macbook com ?mac=3d) e espera a imagem parada do motor dele
// (até 30 s; sem motor, segue depois de 3 s).
// Sai com código 1 se o iframe rolou menos de 200 px (a medida não valeria).
// Firefox: com janela por padrão (DISPLAY=:0 se não houver), pois o headless usa
// renderização por software; HEADLESS=1 força headless e avisa que não vale para o limite.
// FF=caminho do binário se o do Playwright não bater. Chromium: CHROMIUM_PATH e
// GPU_ARGS="--use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu" (HEADLESS=0 abre janela).
import { chromium, firefox } from 'playwright';

const args = process.argv.slice(2);
const iV = args.indexOf('--vezes'), iA = args.indexOf('--aparelho');
const aparelho = iA >= 0 ? args[iA + 1] : null;
const url = args.find((a, i) => !a.startsWith('--') && !(iV >= 0 && i === iV + 1) && !(iA >= 0 && i === iA + 1));
if (!url) { console.error('uso: node tools/rolagem.mjs <url> [--firefox|--chromium] [--vezes N]'); process.exit(1); }
const usaFirefox = args.includes('--firefox');
const vezes = iV >= 0 ? Math.max(1, parseInt(args[iV + 1], 10) || 1) : 1;
const gpu = (process.env.GPU_ARGS || '').split(' ').filter(Boolean);
const headless = usaFirefox ? process.env.HEADLESS === '1' : process.env.HEADLESS !== '0';
if (usaFirefox) {
  if (headless) console.error('aviso: Firefox headless mede renderização por software; o resultado NÃO vale para o limite.');
  else process.env.DISPLAY ||= ':0';
}

async function uma() {
  const browser = usaFirefox
    ? await firefox.launch({ headless, ...(process.env.FF ? { executablePath: process.env.FF } : {}) })
    : await chromium.launch({
        headless,
        args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...gpu],
        ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
      });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    if (aparelho) {
      await page.click(`#deviceSeg [data-device="${aparelho}"]`);
      await page.waitForSelector(`.dev.${aparelho} img.motor-parado:not([hidden])`, { timeout: 30000 }).catch(() => page.waitForTimeout(3000));
    }
    await page.evaluate(() => openSample());
    await page.waitForTimeout(2000);
    const r = await page.locator('.dev iframe').first().boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    const scrollY = () => page.evaluate(() => document.querySelector('.dev iframe').contentWindow.scrollY);
    const antes = await scrollY();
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
    const depois = await scrollY();
    const res = await page.evaluate(() => { window.__rolagem.parar = true; const { longos, max } = window.__rolagem; return { longos, max: Math.round(max) }; });
    res.rolou = Math.round(depois - antes);
    return res;
  } finally {
    await browser.close();
  }
}

const mediana = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const execucoes = [];
for (let i = 0; i < vezes; i++) execucoes.push(await uma());
console.log(JSON.stringify(vezes === 1 ? execucoes[0] : { execucoes, mediana: { longos: mediana(execucoes.map((e) => e.longos)), max: mediana(execucoes.map((e) => e.max)) } }));
const parado = execucoes.find((e) => e.rolou < 200);
if (parado) { console.error(`erro: o iframe rolou só ${parado.rolou} px (< 200); a medida não vale.`); process.exit(1); }
