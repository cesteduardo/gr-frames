// GR Frames · clique até o movimento no giro do iPhone com o motor 3D (?motor=3d).
// Adaptado do latencia-duo.mjs. node tools/latencia-iphone.mjs [firefox|chromium] [--vezes N]
// Serve app/ (nunca o ../GRB). Mede, a partir do clique no botão de girar (o atalho R
// do app recarrega o site; girar é o botão):
//   clique: quanto o clique segura o thread principal (até o click() voltar);
//   inicio: até o 1º quadro (requestAnimationFrame) com a tela presa por matrix3d;
//   movimento: até o 1º quadro em que a matrix3d já mudou (o modelo saiu do lugar);
// e, na troca de cor: clique, quadro com a cor nova na canvas, e a imagem parada nova.
// Firefox: com janela (DISPLAY=:0), FF=caminho do binário. Chromium: CHROMIUM_PATH e
// GPU_ARGS; HEADLESS=0 abre janela. Imprime JSON com as execuções e as medianas.
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const usaFirefox = args.includes('firefox');
const iV = args.indexOf('--vezes');
const vezes = iV >= 0 ? Math.max(1, parseInt(args[iV + 1], 10) || 1) : 6;
const gpu = (process.env.GPU_ARGS || '').split(' ').filter(Boolean);
const headless = usaFirefox ? process.env.HEADLESS === '1' : process.env.HEADLESS !== '0';
if (!headless) process.env.DISPLAY ||= ':0';

const srv = await serve(path.join(raiz, 'app'), 4833);
const b = usaFirefox
  ? await firefox.launch({ headless, ...(process.env.FF ? { executablePath: process.env.FF } : {}) })
  : await chromium.launch({ headless, executablePath: process.env.CHROMIUM_PATH, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...gpu] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto('http://localhost:4833/?motor=3d');
  await p.waitForTimeout(1500);
  await p.evaluate(() => openSample());
  await p.waitForSelector('.dev img.motor-parado[data-cor]:not([hidden])', { timeout: 40000 });
  await p.waitForTimeout(2000);
  const backend = await p.evaluate(() => window.grfMotor.backend);
  // o registro fica na página (um requestAnimationFrame por quadro) e é lido depois:
  // esperar dentro do evaluate atrasava os quadros no Firefox do Playwright
  const giros = [];
  for (let k = 0; k < vezes; k++) {
    await p.evaluate(() => {
      const s = document.querySelector('.dev .screen'), r = (window.__giro = { clique: 0, inicio: 0, movimento: 0, quadros: [] });
      const t0 = performance.now();
      document.querySelector('#rotateBtn').click();
      r.clique = performance.now() - t0;
      let m0 = null, ant = t0;
      const f = (agora) => {
        const t = performance.now() - t0, m = s.style.transform;
        r.quadros.push(Math.round(agora - ant));
        ant = agora;
        if (/matrix3d/.test(m)) {
          if (!r.inicio) (r.inicio = t), (m0 = m);
          else if (!r.movimento && m !== m0) r.movimento = t;
        }
        if (t < 1500) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await p.waitForTimeout(1700);
    giros.push(await p.evaluate(() => {
      const r = window.__giro;
      return { clique: +r.clique.toFixed(1), inicio: Math.round(r.inicio), movimento: Math.round(r.movimento), quadrosAcima20: r.quadros.slice(1).filter((d) => d > 20).length, land: prefs.iphoneLand, moving: document.body.classList.contains('moving') };
    }));
    await p.waitForTimeout(500);
  }
  // troca de cor: a canvas mostra a cor nova direto; a imagem parada entra depois
  const cores = [];
  for (const cor of ['Black', 'Cosmic Orange', 'Silver', 'Deep Blue']) {
    cores.push(await p.evaluate(async (cor) => {
      const c = document.querySelector('.dev canvas.motor');
      const t0 = performance.now();
      document.querySelector(`#swatches button[title="${cor}"]`).click();
      const clique = performance.now() - t0;
      let quadro = 0;
      await new Promise((r) => requestAnimationFrame(() => ((quadro = performance.now() - t0), r())));
      const visivel = !c.hidden;
      while (document.querySelector('.dev img.motor-parado').dataset.cor !== cor || document.querySelector('.dev img.motor-parado').hidden) {
        if (performance.now() - t0 > 5000) break;
        await new Promise((r) => setTimeout(r, 5));
      }
      return { cor, clique: +clique.toFixed(1), quadro: Math.round(quadro), canvasNaHora: visivel, imagem: Math.round(performance.now() - t0) };
    }, cor));
    await p.waitForTimeout(800);
  }
  const med = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  console.log(JSON.stringify({
    navegador: usaFirefox ? 'firefox' : 'chromium', headless, backend, giros,
    mediana: { clique: med(giros.map((g) => g.clique)), inicio: med(giros.map((g) => g.inicio)), movimento: med(giros.map((g) => g.movimento)) },
    cores, erros,
  }));
} finally {
  await b.close();
  srv.close();
}
