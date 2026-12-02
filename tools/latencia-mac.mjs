// GR Frames · clique até o movimento ao escolher o MacBook Pro com o motor 3D (?mac=3d):
// a tampa abre ao entrar. node tools/latencia-mac.mjs [firefox|chromium] [--vezes N]
// Serve app/ (nunca o ../GRB). Começa no iPhone com o MacBook já pronto na memória
// (o app o prepara num momento ocioso) e, a cada vez, clica no botão do MacBook e mede:
//   clique: quanto o clique segura o thread principal (até o click() voltar);
//   canvas: até o 1º quadro com a canvas do motor viva no MacBook;
//   movimento: até o 1º quadro desenhado com a tampa saindo do lugar (grfMotor.lid > 0,
//     o motor desenhando);
//   matrix3d: até o 1º quadro com a .mb-screen presa à tela do modelo;
//   fim: até a imagem parada da tampa aberta à mostra;
//   quadroDoFim: o maior quadro do fim da abertura (do último quadro com a tampa
//     se mexendo até 100 ms depois da imagem parada à mostra): a volta à densidade
//     da imagem parada e o congelamento.
// O tempo de cada quadro é lido logo depois dele (um setTimeout 0 dentro do
// requestAnimationFrame: os desenhos do quadro já rodaram). Volta ao iPhone entre uma
// vez e outra. Firefox: com janela (DISPLAY=:0), FF=caminho do binário. Chromium:
// CHROMIUM_PATH e GPU_ARGS; HEADLESS=0 abre janela. Imprime JSON com as medianas.
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const usaFirefox = args.includes('firefox');
const iV = args.indexOf('--vezes');
const vezes = iV >= 0 ? Math.max(1, parseInt(args[iV + 1], 10) || 1) : 5;
const gpu = (process.env.GPU_ARGS || '').split(' ').filter(Boolean);
const headless = usaFirefox ? process.env.HEADLESS === '1' : process.env.HEADLESS !== '0';
if (!headless) process.env.DISPLAY ||= ':0';

const IPHONE = '.dev.iphone img.motor-parado[data-desc="iphone"]:not([hidden])';
const MAC = '.dev.macbook img.motor-parado[data-desc="macbook"][data-lid="1"]:not([hidden])';
const srv = await serve(path.join(raiz, 'app'), 4834);
const b = usaFirefox
  ? await firefox.launch({ headless, ...(process.env.FF ? { executablePath: process.env.FF } : {}) })
  : await chromium.launch({ headless, executablePath: process.env.CHROMIUM_PATH, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...gpu] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto('http://localhost:4834/?mac=3d');
  await p.waitForTimeout(1500);
  await p.evaluate(() => openSample());
  await p.waitForSelector(IPHONE, { timeout: 40000 });
  // o MacBook fica pronto num momento ocioso depois da imagem parada do iPhone
  await p.waitForTimeout(4000);
  const backend = await p.evaluate(() => window.grfMotor.backend);
  const vs = [];
  for (let k = 0; k < vezes; k++) {
    await p.evaluate(() => {
      const r = (window.__mac = { clique: 0, canvas: 0, movimento: 0, matrix3d: 0, fim: 0, ultimoMov: 0, quadros: [], tempos: [] });
      const t0 = performance.now();
      document.querySelector('#deviceSeg [data-device="macbook"]').click();
      r.clique = performance.now() - t0;
      let ant = t0;
      const olhar = () => {
        const t = performance.now() - t0, d = devEl, c = d.querySelector('canvas.motor'), s = d.querySelector('.mb-screen'), i = d.querySelector('img.motor-parado');
        if (!d.classList.contains('macbook')) return;
        if (!r.canvas && c && !c.hidden) r.canvas = t;
        const mexe = window.grfMotor.desenhando && window.grfMotor.lid > 0 && window.grfMotor.lid < 1;
        if (!r.movimento && mexe) r.movimento = t;
        if (mexe) r.ultimoMov = t;
        if (!r.matrix3d && s && /matrix3d/.test(s.style.transform)) r.matrix3d = t;
        if (!r.fim && r.movimento && i && !i.hidden && i.dataset.lid === '1') r.fim = t;
      };
      const f = (agora) => {
        r.quadros.push(Math.round(agora - ant));
        r.tempos.push(agora - t0);
        ant = agora;
        setTimeout(olhar, 0);
        if (performance.now() - t0 < 2500) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await p.waitForTimeout(2700);
    vs.push(await p.evaluate(() => {
      const r = window.__mac;
      const doFim = r.quadros.filter((d, i) => i > 0 && r.tempos[i] >= r.ultimoMov && r.tempos[i] <= r.fim + 100);
      return { clique: +r.clique.toFixed(1), canvas: Math.round(r.canvas), movimento: Math.round(r.movimento), matrix3d: Math.round(r.matrix3d), fim: Math.round(r.fim), quadroDoFim: doFim.length ? Math.max(...doFim) : null, quadrosAcima20: r.quadros.slice(1).filter((d) => d > 20).length, maiorQuadro: Math.max(...r.quadros.slice(1)) };
    }));
    await p.click('#deviceSeg [data-device="iphone"]');
    await p.waitForSelector(IPHONE, { timeout: 40000 });
    await p.waitForTimeout(1200);
  }
  const med = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  console.log(JSON.stringify({
    navegador: usaFirefox ? 'firefox' : 'chromium', headless, backend, vezes: vs,
    mediana: Object.fromEntries(['clique', 'canvas', 'movimento', 'matrix3d', 'fim', 'quadroDoFim'].map((k) => [k, med(vs.map((v) => v[k]))])),
    erros,
  }));
} finally {
  await b.close();
  srv.close();
}
