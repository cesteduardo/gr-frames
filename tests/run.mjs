// GR Frames · testes automáticos no navegador (Chromium, pelo Playwright).
//   npm test            testa o código de src/ (o que está no index.html)
//   npm run test:dist   testa a pasta dist/ gerada pelo build
// Na primeira vez: npm install && npx playwright install chromium
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');  // fonte
const dir = path.join(root, process.argv[2] || '.');
const PORT = 4801, BASE = `http://localhost:${PORT}/`;
const SITE = path.join(root, 'tests/fixtures/site');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'grf-'));
const results = [];
const srv = await serve(dir, PORT);
// CHROMIUM_PATH: usar um Chromium já instalado em vez do baixado pelo Playwright
const browser = await chromium.launch({ args: ['--auto-accept-this-tab-capture', ...(process.env.GPU_ARGS||'').split(' ').filter(Boolean)], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

// ganchos: window.grfTeste = true antes de a página carregar, para o motor expor os
// ganchos de teste (grfMotor._perder, _descartar, clicar, _ultimaImagem); em
// produção eles não existem
async function page({ ganchos = true, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...opts });
  if (ganchos) await ctx.addInitScript(() => { window.grfTeste = true; });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errors.push(m.text().slice(0, 200)); });
  return p;
}
// SO=trecho: roda só os testes cujo nome tem o trecho (ex.: SO=motor npm test)
async function test(name, fn) {
  if (process.env.SO && !name.includes(process.env.SO)) return;
  // COMECA=trecho: só os que começam com o trecho (ex.: COMECA="iPhone:")
  if (process.env.COMECA && !name.startsWith(process.env.COMECA)) return;
  const t0 = Date.now();
  try { await fn(); results.push([true, name, Date.now() - t0]); console.log(`  ✓ ${name}`); }
  catch (e) { results.push([false, name, Date.now() - t0, e.message]); console.log(`  ✗ ${name}\n      ${e.message.split('\n')[0]}`); }
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const leftovers = p => p.evaluate(() => ({ off: document.querySelectorAll('#device .scr-off').length, rig: document.querySelectorAll('.fold-rig').length, ghost: document.querySelectorAll('.switch-ghost, .fold3d-edge, .fold3d-cast, #device .old-dev').length + [...document.querySelectorAll('.fold3d-ghost')].filter(g => getComputedStyle(g).visibility !== 'hidden').length, moving: document.body.classList.contains('moving') }));
// as animações terminam em até ~2 s; numa máquina lenta, espera até 6 s
const noLeftovers = async p => {
  let l; for (let i = 0; i < 30; i++) { l = await leftovers(p); if (!l.off && !l.rig && !l.ghost && !l.moving) return; await p.waitForTimeout(200); }
  ok(false, 'sobras de animação: ' + JSON.stringify(l));
};
const frameFits = p => p.evaluate(() => { const f = document.querySelector('.dev iframe'), v = f.closest('.viewport'); return { iw: f.contentWindow.innerWidth, vp: VP(), fw: f.offsetWidth * 0 + Math.round(f.getBoundingClientRect().width), vw: Math.round(v.getBoundingClientRect().width) }; });
async function download(p, click) { const d = p.waitForEvent('download', { timeout: 120000 }); await click(); const x = await d; const f = path.join(tmp, x.suggestedFilename()); await x.saveAs(f); return f; }

console.log(`GR Frames · testes em ${path.relative(root, dir) || 'src'} (${BASE})\n`);
const p = await page();

// os testes da 2.6 abaixo pressupõem o iPhone de CSS: abrem com ?motor=css (o
// padrão, desde a 3.0.0-a2, é o iPhone no motor 3D)
await test('abre sem erros e mostra o aparelho', async () => {
  await p.goto(BASE + '?motor=css'); await p.waitForTimeout(1500);
  ok(await p.$('.dev iframe'), 'sem aparelho');
  ok(!p.errors.length, p.errors.join(' | '));
});
await test('site de exemplo abre', async () => {
  await p.evaluate(() => openSample()); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => active?.domain) === 'auroracafe.com.br', 'exemplo não abriu');
});
for (const d of ['iphone', 'duo', 'ipad', 'macbook', 'mac', 'android', 'livre']) {
  await test(`aparelho ${d}: o site ocupa a tela certa`, async () => {
    await p.click(`#deviceSeg [data-device="${d}"]`); await p.waitForTimeout(1600);
    const f = await frameFits(p);
    ok(f.iw === f.vp, `o site recebe ${f.iw} pt, devia ser ${f.vp}`);
    ok(Math.abs(f.fw - f.vw) <= 2, `iframe ${f.fw}px numa tela de ${f.vw}px`);
    await noLeftovers(p);
  });
}
await test('modelos: Pro Max e Galaxy', async () => {
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1200);
  await p.click('#modelBtn'); await p.waitForTimeout(1500);
  ok((await frameFits(p)).iw === 440, 'Pro Max não tem 440 pt');
  await p.click('#modelBtn'); await p.waitForTimeout(1500);
  await p.click('#deviceSeg [data-device="android"]'); await p.waitForTimeout(1200);
  const a = await p.evaluate(() => modelId());
  await p.click('#modelBtn'); await p.waitForTimeout(1500);
  const b = await p.evaluate(() => [modelId(), document.querySelector('.dev iframe').contentWindow.innerWidth]);
  ok(a !== b[0] && (b[1] === 360 || b[1] === 412), 'troca de modelo Android: ' + JSON.stringify([a, b]));
  await noLeftovers(p);
});
await test('MacBook Neo: modelo, tela de 1408 e as quatro cores', async () => {
  await p.click('#deviceSeg [data-device="macbook"]'); await p.waitForTimeout(1500);
  await p.click('#modelBtn'); await p.waitForTimeout(1800);
  const r = await p.evaluate(() => [modelId(), devEl.classList.contains('neo'), document.querySelector('.dev iframe').contentWindow.innerWidth, document.querySelectorAll('#swatches button').length, !!document.querySelector('.dev .mb-notch')]);
  ok(r[0] === 'neo' && r[1] && r[2] === 1408 && r[3] === 4 && !r[4], 'Neo: ' + JSON.stringify(r));
  await p.evaluate(() => setRes(1204)); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => document.querySelector('.dev iframe').contentWindow.innerWidth) === 1204, 'Neo a 1204');
  await p.click('#modelBtn'); await p.waitForTimeout(1800);
  const q = await p.evaluate(() => [modelId(), document.querySelector('.dev iframe').contentWindow.innerWidth]);
  ok(q[0] === 'pro' && q[1] === 1512, 'volta ao Pro 14: ' + JSON.stringify(q));
  await noLeftovers(p);
});
await test('girar o iPhone mantém a página e a rolagem', async () => {
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.dev iframe').contentWindow.scrollTo(0, 300)); await p.waitForTimeout(200);
  await p.click('#rotateBtn'); await p.waitForTimeout(1600);
  const r = await p.evaluate(() => [prefs.iphoneLand, document.querySelector('.dev iframe').contentWindow.scrollY]);
  ok(r[0] === true && r[1] > 200, 'depois de girar: ' + JSON.stringify(r));
  await noLeftovers(p);
  await p.click('#rotateBtn'); await p.waitForTimeout(1600);
});
await test('Android deita (Pixel e Galaxy) com a largura certa e sem sobras', async () => {
  await p.click('#deviceSeg [data-device="android"]'); await p.waitForTimeout(1500);
  for (const [m, w] of [['pixel', 877], ['galaxy', 746]]) {
    await p.evaluate(m => { prefs.model = { ...(prefs.model || {}), android: m }; prefs.androidLand = false; buildDevice(); }, m); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => !document.querySelector('#rotateBtn').hidden), 'sem botão de girar no Android');
    await p.click('#rotateBtn'); await p.waitForTimeout(1600);
    const r = await p.evaluate(() => { const b = devEl.getBoundingClientRect(); return [prefs.androidLand, devEl.classList.contains('land'), document.querySelector('.dev iframe').contentWindow.innerWidth, b.width > b.height, [...devEl.querySelectorAll('.land-only')].some(e => e.offsetWidth > 0), devEl.querySelector('.sbr-bar')?.offsetHeight ?? 0]; });
    ok(r[0] && r[1] && r[2] === w && r[3], `${m} deitado: ` + JSON.stringify(r));
    ok(m === 'galaxy' ? r[4] && r[5] === 0 : !r[4], `${m}: barra do navegador deitada ` + JSON.stringify(r));
    await noLeftovers(p);
    await p.click('#rotateBtn'); await p.waitForTimeout(1600);
    ok(await p.evaluate(() => !prefs.androidLand && !devEl.classList.contains('land')), `${m} não voltou a ficar em pé`);
  }
});
await test('aparência: site escuro com o app claro, e tecla A', async () => {
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1500);
  // regra de teste no site: o app reescreve as @media (prefers-color-scheme) do site
  await p.evaluate(() => { const d = document.querySelector('.dev iframe').contentDocument, e = d.createElement('style'); e.textContent = '@media (prefers-color-scheme: dark){html{--grf-t:1}}@media (prefers-color-scheme: light){html{--grf-t:0}}'; d.head.append(e); applyScheme(focused); });
  const st = () => p.evaluate(() => { const f = document.querySelector('.dev iframe'); return [document.body.classList.contains('dark'), devEl.classList.contains('os-dark'), f.contentWindow.getComputedStyle(f.contentDocument.documentElement).getPropertyValue('--grf-t').trim() === '1', prefs.scheme]; });
  await p.click('#themeBtn'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector('#resMenu').hidden && !!document.querySelector('#devTheme')), 'menu de aparência não abriu');
  await p.click('#devTheme .lg-opt[data-value="escuro"]'); await p.waitForTimeout(400);
  let r = await st();
  ok(!r[0] && r[1] && r[2] && r[3] === 'escuro', 'aparelho escuro, app claro: ' + JSON.stringify(r));
  await p.click('#appTheme .lg-opt[data-value="escuro"]'); await p.waitForTimeout(800);
  await p.click('#devTheme .lg-opt[data-value="claro"]'); await p.waitForTimeout(400);
  r = await st();
  ok(r[0] && !r[1] && !r[2] && r[3] === 'claro', 'app escuro, aparelho claro: ' + JSON.stringify(r));
  await p.mouse.click(5, 450); await p.waitForTimeout(300);
  await p.keyboard.press('a'); await p.waitForTimeout(400);
  r = await st();
  ok(r[1] && r[2] && r[3] === 'escuro', 'tecla A: ' + JSON.stringify(r));
  await p.evaluate(() => { setScheme('sistema'); const d = document.querySelector('#darkTog'); d.checked = false; d.dispatchEvent(new Event('change')); }); await p.waitForTimeout(800);
});
await test('Duo abre e fecha, em pé e deitado, sem sobras', async () => {
  await p.click('#deviceSeg [data-device="duo"]'); await p.waitForTimeout(1500);
  for (const land of [false, true]) {
    await p.evaluate(l => { prefs.duoOpen = false; prefs.duoLand = l; buildDevice(); }, land); await p.waitForTimeout(1200);
    await p.click('#foldBtn'); await p.waitForTimeout(2200);
    ok(await p.evaluate(() => devEl.classList.contains('open')), 'não abriu');
    await noLeftovers(p);
    await p.click('#foldBtn'); await p.waitForTimeout(2200);
    ok(await p.evaluate(() => !devEl.classList.contains('open')), 'não fechou');
    await noLeftovers(p);
  }
});
await test('pesquisa: endereço × pesquisa', async () => {
  const r = await p.evaluate(() => ['pastelaria fuji', 'grbrands.com.br', 'localhost:5173', 'https://x.com/a b', 'são paulo', 'café.com.br/menu', 'gr', 'contato.html', '192.168.0.2:8080'].map(t => [t, GRF_SEARCH.isAddress(t)]));
  const want = [false, true, true, true, false, true, false, false, true];
  ok(r.every((x, i) => x[1] === want[i]), JSON.stringify(r));
});
await test('pesquisa pela lateral abre o Google no aparelho', async () => {
  await p.fill('#urlInput', 'pastelaria fuji rio preto'); await p.press('#urlInput', 'Enter'); await p.waitForTimeout(800);
  const ext = await p.evaluate(() => document.querySelector('.dev iframe').dataset.ext);
  ok(ext === 'https://www.google.com/search?igu=1&hl=pt-BR&q=pastelaria%20fuji%20rio%20preto', 'abriu ' + ext);
  await p.fill('#urlInput', 'grbrands.com.br'); await p.press('#urlInput', 'Enter'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelector('.dev iframe').dataset.ext) === 'https://grbrands.com.br/', 'endereço virou pesquisa');
});
await test('barra do aparelho: página do projeto fica no projeto, o resto pesquisa', async () => {
  await p.evaluate(() => openSample()); await p.waitForTimeout(2000);
  await p.evaluate(() => go('cardapio')); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => curPage()) === 'cardapio.html', 'cardapio: ' + await p.evaluate(() => curPage()));
  await p.evaluate(() => go('melhores cafés de rio preto')); await p.waitForTimeout(600);
  ok(/google\.com\/search\?igu=1.*caf%C3%A9s/.test(await p.evaluate(() => document.querySelector('.dev iframe').dataset.ext)), 'não pesquisou');
  ok(await p.evaluate(() => document.querySelector('#device .addr')?.placeholder) === 'Pesquisar ou digitar endereço', 'placeholder');
  await p.evaluate(() => openSample()); await p.waitForTimeout(1500);
});
await test('salvar PNG', async () => {
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1500);
  const f = await download(p, () => p.click('#sidePng'));
  ok(f.endsWith('.png') && fs.statSync(f).size > 50000, 'PNG pequeno ou ausente');
});
await test('feed 4:5 em JPG com fundo escuro', async () => {
  await p.click('#sideBg [data-value="dark"]'); await p.selectOption('#sideSize', 'feed'); await p.click('#sideFmt [data-value="jpg"]');
  const f = await download(p, () => p.click('#sidePng'));
  ok(f.endsWith('-feed.jpg'), 'nome: ' + path.basename(f));
  ok(await p.evaluate(() => /1080 × 1350/.test(document.getElementById('notice').textContent)), 'tamanho errado');
});
await test('página inteira', async () => {
  await p.selectOption('#sideSize', 'page'); await p.click('#sideFmt [data-value="png"]');
  const f = await download(p, () => p.click('#sidePng'));
  ok(/pagina-inteira/.test(f), 'nome: ' + path.basename(f));
  await p.selectOption('#sideSize', 'device'); await p.click('#sideBg [data-value="none"]');
});
await test('composição com iPhone e Android', async () => {
  await p.click('#sideCombo'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll('#resMenu input').forEach(i => { i.checked = ['iphone', 'android'].includes(i.value); i.onchange(); }));
  const f = await download(p, () => p.click('#comboGo'));
  ok(/composicao-.*iphone/.test(f) && /android/.test(f), 'nome: ' + path.basename(f));
  await p.waitForTimeout(1500); await noLeftovers(p);
});
await test('apresentação em arquivo abre e navega', async () => {
  await p.click('#deviceSeg [data-device="android"]'); await p.waitForTimeout(1500);
  await p.click('#sidePresent'); await p.waitForTimeout(300);
  const f = await download(p, () => p.click('#prFile'));
  const q = await page({ viewport: { width: 390, height: 844 } });
  await q.goto('file://' + f); await q.waitForTimeout(1200);
  await q.frameLocator('iframe').locator('a.btn[href="cardapio.html"]').first().click(); await q.waitForTimeout(800);
  const h1 = await q.evaluate(() => document.querySelector('iframe').contentDocument.querySelector('h1')?.textContent);
  ok(h1 === 'Cardápio', 'não navegou: ' + h1);
  ok(!q.errors.length, q.errors.join(' | '));
});
await test('abrir pasta e navegar (links relativos e com /)', async () => {
  await p.click('#deviceSeg [data-device="iphone"]'); await p.waitForTimeout(1200);
  await p.setInputFiles('#dirInput', SITE); await p.waitForTimeout(2000);
  await p.frameLocator('.dev iframe').locator('a[href="/contato.html"]').click(); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => document.querySelector('.dev iframe').contentDocument.querySelector('h1')?.textContent) === 'Contato', 'link com / falhou');
});
await test('sem internet: o app recarrega e o projeto volta', async () => {
  await p.waitForTimeout(3500);
  await p.context().setOffline(true);
  await p.reload(); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => [!!document.querySelector('.dev'), active?.name]);
  await p.context().setOffline(false);
  ok(r[0] && r[1] === 'site', 'offline: ' + JSON.stringify(r));
});
await test('leitura direta (sem service worker)', async () => {
  const q = await page();
  await q.goto(BASE + "?direto"); await q.waitForTimeout(1500);
  await q.setInputFiles('#dirInput', SITE); await q.waitForTimeout(2000);
  await q.frameLocator('.dev iframe').locator('a[href="sobre/"]').click(); await q.waitForTimeout(1200);
  ok(await q.evaluate(() => document.querySelector('.dev iframe').contentDocument.querySelector('h1')?.textContent) === 'Sobre', 'navegação direta falhou');
  ok(!q.errors.length, q.errors.join(' | '));
});
await test('vídeo de 8 s, só o aparelho', async () => {
  const vb = await chromium.launch({ args: ['--auto-accept-this-tab-capture', '--use-fake-ui-for-media-stream', ...(process.env.GPU_ARGS||'').split(' ').filter(Boolean)], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  try {
    const v = await (await vb.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage();
    await v.goto(BASE); await v.waitForTimeout(1500);
    await v.evaluate(() => openSample()); await v.waitForTimeout(1500);
    await v.click('#sideVideo'); await v.waitForTimeout(300);
    await v.click('#vidSecs [data-value="8"]');
    const f = await download(v, () => v.click('#vidGo'));
    ok(/\.(mp4|webm)$/.test(f) && fs.statSync(f).size > 20000, 'vídeo ausente');
  } finally { await vb.close().catch(() => { }); }
});
await test('Duo em 3D: abre, dobra e sai sem sobras', async () => {
  await p.click('#deviceSeg [data-device="duo"]'); await p.waitForTimeout(1800);
  await p.click('#d3Btn');
  await p.waitForSelector('.d3.ready', { timeout: 30000 });
  ok(await p.$('.d3-canvas'), 'sem canvas do 3D');
  const antes = await p.evaluate(() => d3.open);
  await p.click('#foldBtn'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => d3.open) !== antes, 'o botão não dobrou o 3D');
  await p.keyboard.press('Escape'); await p.waitForTimeout(2600);
  ok(!(await p.$('#d3')), 'o 3D não saiu');
  ok(await p.evaluate(() => !!prefs.duoOpen) !== antes, 'o aparelho não voltou no estado do 3D');
  await noLeftovers(p);
});
// motor 3D (3.0): desde a 3.0.0-a2 o iPhone abre nele por padrão; ?motor=css volta
// ao aparelho de CSS da 2.6 (nada do motor baixa); sem placa, fica a 2.6
const pediuMotor = (u) => /assets\/(motor\.js|estudio\.hdr)|\.glb(\?|$)/.test(u);
await test('padrão: iPhone abre no motor sem parâmetro', async () => {
  const q = await page();
  try {
    await q.goto(BASE);
    ok(await q.evaluate(() => prefs.device === 'iphone' && !location.search && !prefs.motor), 'perfil não está limpo ou a URL tem parâmetro');
    await q.waitForFunction(() => window.grfMotor?.backend, null, { timeout: 15000 }).catch(() => { });
    await q.waitForSelector('.dev img.motor-parado[data-cor]:not([hidden])', { timeout: 30000 }).catch(() => { });
    const r = await q.evaluate(() => { const i = document.querySelector('.dev img.motor-parado'); return { backend: window.grfMotor?.backend ?? null, img: !!i && !i.hidden && i.offsetWidth > 0 && getComputedStyle(i).visibility !== 'hidden' && i.complete && i.naturalWidth > 0 }; });
    ok(r.backend && r.img, 'sem parâmetro, o iPhone devia abrir no motor: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('?motor=css: nada do motor', async () => {
  const q = await page(), pedidos = [];
  try {
    q.on('request', r => pedidos.push(r.url()));
    await q.goto(BASE + '?motor=css'); await q.waitForTimeout(3000);
    const motor = pedidos.filter(pediuMotor);
    ok(!motor.length, 'com ?motor=css baixou o motor: ' + motor.join(', '));
    const r = await q.evaluate(() => { const f = document.querySelector('.dev .ip-photo'); return { foto: !!f && f.offsetWidth > 0 && getComputedStyle(f).visibility !== 'hidden', img: !!document.querySelector('.dev img.motor-parado'), grfMotor: 'grfMotor' in window }; });
    ok(r.foto && !r.img && !r.grfMotor, 'com ?motor=css devia ficar o iPhone de CSS: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('produção sem ganchos', async () => {
  const q = await page({ ganchos: false });
  try {
    await q.goto(BASE);
    await q.waitForFunction(() => window.grfMotor?.backend, null, { timeout: 15000 }).catch(() => { });
    const r = await q.evaluate(() => { const g = window.grfMotor; return { grfTeste: window.grfTeste, backend: g?.backend ?? null, leitura: !!g && 'desenhando' in g && 'tema' in g, ganchos: g ? ['_perder', '_descartar', 'clicar', '_ultimaImagem'].filter((k) => g[k] !== undefined) : null }; });
    ok(r.grfTeste === undefined && r.backend && r.leitura, 'o motor devia estar ligado, com a leitura de sempre: ' + JSON.stringify(r));
    ok(r.ganchos && !r.ganchos.length, 'em produção sobraram ganchos de teste: ' + JSON.stringify(r.ganchos));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor: liga com ?motor=3d', async () => {
  const q = await page();
  await q.goto(BASE + '?motor=3d');
  await q.waitForFunction(() => window.grfMotor?.backend, null, { timeout: 15000 }).catch(() => { });
  const b = await q.evaluate(() => window.grfMotor?.backend);
  ok(b === 'webgpu' || b === 'webgl2', 'backend: ' + b);
  ok(!q.errors.length, q.errors.join(' | '));
  await q.context().close();
});
await test('motor: sem placa, fica a 2.6', async () => {
  const nb = await chromium.launch({ args: ['--disable-gpu', '--disable-software-rasterizer'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  try {
    const ctx = await nb.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    const q = await ctx.newPage(), erros = [], pedidos = [];
    q.on('pageerror', e => erros.push(e.message));
    q.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text().slice(0, 200)); });
    q.on('request', r => pedidos.push(r.url()));
    await q.goto(BASE); await q.waitForTimeout(3000);
    ok(pedidos.some(u => /assets\/motor\.js/.test(u)), 'o motor nem foi tentado');
    const r = await q.evaluate(() => ['gpu' in navigator, !!document.querySelector('.dev canvas.motor'), (() => { const f = document.querySelector('.dev .ip-photo'); return !!f && f.offsetWidth > 0 && getComputedStyle(f).visibility !== 'hidden'; })()]);
    ok(!r[0] && !r[1] && r[2], 'sem placa: ' + JSON.stringify(r));
    ok(!erros.length, erros.join(' | '));
  } finally { await nb.close().catch(() => { }); }
});
await test('motor: placa perdida volta sozinha', async () => {
  const q = await page();
  await q.goto(BASE);
  // o app desenha um quadro e congela: a primeira imagem parada diz que já desenhou
  await q.waitForFunction(() => window.grfMotor?._ultimaImagem && document.querySelector('.dev canvas.motor'), null, { timeout: 15000 });
  // pixel da canvas do motor (a nova, não a da placa perdida): o mais opaco da
  // linha do meio (no iPhone o meio é a tela, recortada e transparente)
  const centro = () => q.evaluate(async () => {
    const c = document.querySelector('.dev canvas.motor:not([data-velha])');
    if (!c || !c.width || !window.grfMotor.backend) return null;
    const b = await createImageBitmap(c), k = new OffscreenCanvas(b.width, b.height).getContext('2d');
    k.drawImage(b, 0, 0);
    const d = k.getImageData(0, b.height >> 1, b.width, 1).data;
    let m = 0;
    for (let i = 7; i < d.length; i += 4) if (d[i] > d[m + 3]) m = i - 3;
    return [...d.slice(m, m + 4)];
  });
  // antes de perder, o motor desenhou: a imagem congelada (a canvas já foi mostrada
  // na tela e o navegador pode ter limpado o quadro dela depois)
  const congelada = await q.evaluate(() => {
    const b = window.grfMotor._ultimaImagem, k = new OffscreenCanvas(b.width, b.height).getContext('2d');
    k.drawImage(b, 0, 0);
    const d = k.getImageData(0, b.height >> 1, b.width, 1).data;
    let m = 0;
    for (let i = 3; i < d.length; i += 4) m = Math.max(m, d[i]);
    return m;
  });
  ok(congelada > 0, 'antes de perder, o motor não desenhou: ' + congelada);
  await q.evaluate(() => { document.querySelector('.dev canvas.motor').dataset.velha = '1'; grfMotor._perder(); });
  let px = null;
  for (let i = 0; i < 20 && !(px?.[3] > 0); i++) { await q.waitForTimeout(100); px = await centro(); }
  ok(px?.[3] > 0, 'em 2 s não voltou: ' + JSON.stringify([px, await q.evaluate(() => grfMotor.backend)]));
  ok(await q.evaluate(() => document.querySelectorAll('.dev canvas.motor').length) === 1, 'sobrou canvas da placa perdida');
  ok(!q.errors.length, q.errors.join(' | '));
  await q.context().close();
});
await test('motor: descartado no meio da volta, não sobra nada', async () => {
  const q = await page();
  await q.goto(BASE);
  await q.waitForFunction(() => window.grfMotor?._ultimaImagem, null, { timeout: 15000 });
  // derruba a placa e descarta no meio da volta: quando o renderizador novo pede o
  // contexto da canvas (dentro do init), que é a janela em que a volta ainda não terminou
  await q.evaluate(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    let armado = true;
    HTMLCanvasElement.prototype.getContext = function (tipo, o) {
      const c = orig.call(this, tipo, o);
      if (armado && tipo !== '2d' && !o?.failIfMajorPerformanceCaveat) { armado = false; grfMotor._descartar(); }
      return c;
    };
    grfMotor._perder();
  });
  await q.waitForTimeout(2000);
  const r = await q.evaluate(() => [document.querySelectorAll('canvas.motor').length, grfMotor.backend]);
  ok(r[0] === 0 && r[1] === null, 'sobrou: ' + JSON.stringify(r));
  ok(!q.errors.length, q.errors.join(' | '));
  await q.context().close();
});
// iPhone no motor (3.0): parado e de frente, a imagem congelada tem que bater com a
// moldura de foto da 2.6 (assets/frames/iphone-*.webp) na área do corpo
const motorIphone = async () => {
  const q = await page();
  await q.goto(BASE);
  await q.waitForSelector('.dev img.motor-parado[data-cor]', { timeout: 30000 });
  return q;
};
// diferença média por canal (0 a 255) entre a imagem congelada e a moldura, as duas
// na escala da congelada e sobre o mesmo fundo cinza; máscara: alfa da moldura > 0
// e fora do retângulo da tela (1205 × 2612 em 67,56 na moldura de 1339 × 2724)
const difMoldura = (q, cor) => q.evaluate(async (cor) => {
  const b = window.grfMotor._ultimaImagem, W = b.width, H = b.height;
  const img = new Image();
  img.src = 'assets/frames/iphone-' + cor.toLowerCase().replace(/\s+/g, '-') + '.webp';
  await img.decode();
  const ler = (fundo, src) => {
    const k = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    if (fundo) { k.fillStyle = '#808080'; k.fillRect(0, 0, W, H); }
    k.drawImage(src, 0, 0, W, H);
    return k.getImageData(0, 0, W, H).data;
  };
  const m = ler(true, b), f = ler(true, img), a = ler(false, img);
  const sx = W / 1339, sy = H / 2724, x0 = (67 - 3) * sx, x1 = (67 + 1205 + 3) * sx, y0 = (56 - 3) * sy, y1 = (56 + 2612 + 3) * sy;
  let soma = 0, n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!a[i + 3] || (x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue;
    soma += Math.abs(m[i] - f[i]) + Math.abs(m[i + 1] - f[i + 1]) + Math.abs(m[i + 2] - f[i + 2]);
    n++;
  }
  return { dif: +(soma / n / 3).toFixed(2), px: n, tam: [W, H], backend: window.grfMotor.backend };
}, cor);
// o vão da tela na imagem parada (alfa < 50% a partir do meio, na linha e na coluna do
// meio), em px da página, menos o retângulo da .ip-screen (4 lados) e o do iframe
// (lados: o iframe fica entre a barra de status e a do Safari, a tela inteira não)
const vaoDaTela = () => {
  const i = document.querySelector('.dev img.motor-parado'), W = i.naturalWidth, H = i.naturalHeight;
  const k = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  k.drawImage(i, 0, 0);
  const cx = W >> 1, cy = H >> 1, lin = k.getImageData(0, cy, W, 1).data, col = k.getImageData(cx, 0, 1, H).data;
  let l = cx, r = cx, t = cy, b = cy;
  while (l > 0 && lin[(l - 1) * 4 + 3] < 128) l--;
  while (r < W && lin[r * 4 + 3] < 128) r++;
  while (t > 0 && col[(t - 1) * 4 + 3] < 128) t--;
  while (b < H && col[b * 4 + 3] < 128) b++;
  const R = i.getBoundingClientRect(), X = (x) => R.left + (x * R.width) / W, Y = (y) => R.top + (y * R.height) / H;
  const v = [X(l), Y(t), X(r), Y(b)], s = document.querySelector('.dev .ip-screen').getBoundingClientRect(), f = document.querySelector('.dev iframe').getBoundingClientRect();
  const d = (x) => +x.toFixed(2);
  return { tela: [v[0] - s.left, v[1] - s.top, v[2] - s.right, v[3] - s.bottom].map(d), iframe: [v[0] - f.left, v[2] - f.right].map(d), img: [W, H], dpr: devicePixelRatio };
};
// borda do vidro na imagem parada: na linha do meio, os px logo depois do vão (o
// fim da tela, que leva a cor do fundo da tela do motor); devolve o mais claro
const bordaDoVidro = () => {
  const i = document.querySelector('.dev img.motor-parado'), W = i.naturalWidth, H = i.naturalHeight;
  const k = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  k.drawImage(i, 0, 0);
  const cx = W >> 1, lin = k.getImageData(0, H >> 1, W, 1).data;
  let l = cx;
  while (l > 0 && lin[(l - 1) * 4 + 3] < 128) l--;
  let lum = 0, px = null;
  for (let x = l - 1; x >= Math.max(0, l - 4); x--) {
    const j = x * 4, y = 0.299 * lin[j] + 0.587 * lin[j + 1] + 0.114 * lin[j + 2];
    if (y >= lum) (lum = y), (px = [x, ...lin.slice(j, j + 4)]);
  }
  return { lum: Math.round(lum), px, tema: i.dataset.tema };
};
await test('motor iPhone: de frente, igual à moldura da 2.6', async () => {
  const q = await motorIphone();
  try {
    for (const cor of ['Silver', 'Black', 'Cosmic Orange']) {
      await q.click(`#swatches button[title="${cor}"]`);
      await q.waitForSelector(`.dev img.motor-parado[data-cor="${cor}"]`, { timeout: 15000 });
      const r = await difMoldura(q, cor);
      console.log(`      ${cor}: ${JSON.stringify(r)}`);
      ok(r.px > 10000 && r.dif <= 4, `${cor}: diferença média ${r.dif} (máximo 4) em ${r.px} px`);
    }
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor iPhone: o site ocupa a tela certa', async () => {
  const q = await motorIphone();
  try {
    const f = await frameFits(q);
    ok(f.iw === f.vp, `o site recebe ${f.iw} pt, devia ser ${f.vp}`);
    ok(Math.abs(f.fw - f.vw) <= 2, `iframe ${f.fw}px numa tela de ${f.vw}px`);
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor iPhone: parado, sem canvas viva', async () => {
  const q = await motorIphone();
  try {
    await q.waitForTimeout(1000);
    const r = await q.evaluate(() => {
      const c = document.querySelector('.dev canvas.motor'), i = document.querySelector('.dev img.motor-parado');
      return [!!c && c.hidden, !!i && !i.hidden && i.offsetWidth > 0 && getComputedStyle(i).visibility !== 'hidden' && i.complete && i.naturalWidth > 0, window.grfMotor?.desenhando];
    });
    ok(r[0] && r[1] && r[2] === false, 'parado: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// giro do iPhone no motor (3.0). No app, a tecla R recarrega o site (atalho da 2.6,
// mantido); girar é o botão #rotateBtn. Acompanha, quadro a quadro por até 300 ms,
// a tela que contém o iframe: presa à tela do modelo por matrix3d.
const girarMotor = (q) => q.evaluate(async () => {
  const f = document.querySelector('.dev iframe'), s = f.closest('.screen');
  document.querySelector('#rotateBtn').click();
  const t0 = performance.now();
  while (performance.now() - t0 < 300) {
    await new Promise((r) => requestAnimationFrame(r));
    if (/matrix3d/.test(s.style.transform)) return { ms: Math.round(performance.now() - t0), desenhando: !!window.grfMotor?.desenhando, canvas: !!document.querySelector('.dev canvas.motor:not([hidden])') };
  }
  return null;
});
// fim do giro: nada se mexendo, a imagem parada de volta e a tela sem transform
const giroAcabou = (q) => q.waitForFunction(() => !document.body.classList.contains('moving') && !window.grfMotor?.desenhando && document.querySelector('.dev img.motor-parado:not([hidden])') && !document.querySelector('.dev .screen').style.transform && !document.querySelector('.motor-girando'), null, { timeout: 5000 });
const motorGirou = (g) => ok(g && g.desenhando && g.canvas, 'o motor não girou (matrix3d em 300 ms, canvas desenhando): ' + JSON.stringify(g));
await test('motor: girar o iPhone deita e o site acompanha', async () => {
  const q = await motorIphone();
  try {
    await q.waitForTimeout(400);
    motorGirou(await girarMotor(q));
    await giroAcabou(q);
    const f = await frameFits(q);
    ok(await q.evaluate(() => prefs.iphoneLand && devEl.classList.contains('land')), 'não deitou');
    ok(f.iw === f.vp && f.vp === 750, `deitado, o site recebe ${f.iw} pt, devia ser ${f.vp} (750)`);
    ok(Math.abs(f.fw - f.vw) <= 2, `iframe ${f.fw}px numa tela de ${f.vw}px`);
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor: trocar de aparelho no meio do giro', async () => {
  const q = await motorIphone();
  try {
    await q.waitForTimeout(400);
    // 1) o aparelho é remontado no meio do giro (abrir outro projeto faz isso): o
    // giro é cancelado e o iPhone novo já vem deitado, com a imagem do motor
    await q.click('#rotateBtn'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => window.grfMotor.desenhando), 'aos 200 ms o motor não estava girando');
    await q.evaluate(() => buildDevice());
    await giroAcabou(q);
    const r = await q.evaluate(() => [prefs.iphoneLand, devEl.classList.contains('land'), document.querySelectorAll('img.motor-parado').length, document.querySelectorAll('.motor-girando, .motor-sombra').length, [...document.querySelectorAll('.screen')].filter((s) => s.style.transform).length, !!devEl.querySelector('.ip-photo .motor-host')]);
    ok(r[0] && r[1] && r[2] === 1 && !r[3] && !r[4] && r[5], 'remontado no meio do giro: ' + JSON.stringify(r));
    await noLeftovers(q);
    // 2) iPad pedido no meio do giro: o giro termina e a troca acontece
    await q.click('#rotateBtn'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => window.grfMotor.desenhando), 'aos 200 ms o motor não estava girando (2)');
    await q.click('#deviceSeg [data-device="ipad"]');
    const sobra = () => q.evaluate(() => ({
      desenhando: window.grfMotor.desenhando,
      canvas: [...document.querySelectorAll('canvas.motor')].filter((c) => c.isConnected && !c.hidden).length,
      imgs: document.querySelectorAll('img.motor-parado').length,
      girando: document.querySelectorAll('.motor-girando, .motor-sombra').length,
      ipad: prefs.device === 'ipad' && !!document.querySelector('#device .dev.ipad') && !document.querySelector('#device .dev.iphone'),
    }));
    let s;
    for (let i = 0; i < 15; i++) { s = await sobra(); if (!s.desenhando && !s.canvas && s.imgs <= 1 && !s.girando && s.ipad) break; await q.waitForTimeout(200); }
    ok(!s.desenhando && !s.canvas && s.imgs <= 1 && !s.girando && s.ipad, 'em 3 s: ' + JSON.stringify(s));
    await noLeftovers(q);
    const f = await frameFits(q);
    ok(f.iw === f.vp, `iPad: o site recebe ${f.iw} pt, devia ser ${f.vp}`);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor: site de outro domínio gira sem foto', async () => {
  const srv2 = await serve(SITE, 4802);
  const q = await motorIphone();
  try {
    await q.fill('#urlInput', 'http://127.0.0.1:4802/'); await q.press('#urlInput', 'Enter');
    await q.waitForFunction(() => { const f = document.querySelector('.dev iframe'); return f.dataset.ext?.startsWith('http://127.0.0.1:4802') && f.style.opacity !== '0'; }, null, { timeout: 10000 });
    await q.waitForTimeout(800);
    const antes = await q.evaluate(() => { const f = document.querySelector('.dev iframe'); f.dataset.marca = '1'; let d = 'nulo'; try { d = f.contentDocument === null ? 'nulo' : 'lido'; } catch { } return { src: f.src, ext: f.dataset.ext, d }; });
    ok(antes.d === 'nulo', 'o iframe devia ser de outra origem: ' + JSON.stringify(antes));
    motorGirou(await girarMotor(q));
    await giroAcabou(q);
    const depois = await q.evaluate(() => { const f = document.querySelector('.dev iframe'); return { src: f.src, ext: f.dataset.ext, marca: f.dataset.marca, land: prefs.iphoneLand }; });
    ok(depois.src === antes.src && depois.ext === antes.ext && depois.marca === '1' && depois.land, 'depois do giro: ' + JSON.stringify([antes, depois]));
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); srv2.close(); }
});
await test('motor: tema trocado no meio do giro', async () => {
  const q = await motorIphone();
  try {
    await q.waitForTimeout(400);
    ok(await q.evaluate(() => !devDark()), 'o aparelho devia começar claro');
    await q.click('#rotateBtn'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => window.grfMotor.desenhando), 'aos 200 ms o motor não estava girando');
    await q.keyboard.press('a');
    await giroAcabou(q);
    await q.waitForSelector('.dev img.motor-parado[data-tema="escuro"]:not([hidden])', { timeout: 5000 });
    const r = await q.evaluate(bordaDoVidro);
    console.log(`      borda do vidro: ${JSON.stringify(r)}`);
    ok(r.lum < 40, 'a imagem parada saiu com o fundo claro: ' + JSON.stringify(r));
    // o fundo da tela do motor (por baixo do site) ficou no tom escuro. No iPhone a
    // tela sai recortada na imagem parada (o HTML aparece por ela), então o pixel
    // acima é a borda preta; isto confere que o tema chegou ao motor no meio do giro
    ok(await q.evaluate(() => window.grfMotor.tema) === 'escuro', 'o motor ficou no tema claro');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor: DPR 1, 1,5 e 2 sem desalinhar', async () => {
  for (const dsf of [1, 1.5, 2]) {
    const q = await page({ deviceScaleFactor: dsf });
    try {
      await q.goto(BASE);
      await q.waitForSelector('.dev img.motor-parado[data-cor]:not([hidden])', { timeout: 30000 });
      await q.waitForTimeout(400);
      // parado ao abrir e depois de deitar e voltar pelo motor (o palco devolve
      // a tela e a imagem ao lugar exato)
      for (const quando of ['ao abrir', 'depois do giro']) {
        if (quando !== 'ao abrir') for (let k = 0; k < 2; k++) { motorGirou(await girarMotor(q)); await giroAcabou(q); }
        const r = await q.evaluate(vaoDaTela);
        console.log(`      DPR ${dsf}, ${quando}: ${JSON.stringify(r)}`);
        ok(r.tela.every((d) => Math.abs(d) <= 1) && r.iframe.every((d) => Math.abs(d) <= 1), `DPR ${dsf}, ${quando}: vão × tela ${JSON.stringify(r)}`);
      }
      ok(await q.evaluate(() => !prefs.iphoneLand), 'não voltou a ficar em pé');
      ok(!q.errors.length, q.errors.join(' | '));
    } finally { await q.context().close(); }
  }
});
// com ?motor=css o app fica igual à 2.6.6: aparelho pedido no meio de um giro fica
// na fila e não troca no fim do giro (a 2.6.6 só esvazia a fila no fim de uma troca)
await test('sem o motor: aparelho pedido no meio do giro fica como na 2.6.6', async () => {
  const q = await page();
  try {
    await q.goto(BASE + '?motor=css'); await q.waitForTimeout(1500);
    await q.click('#deviceSeg [data-device="ipad"]'); await q.waitForTimeout(1800);
    await q.click('#rotateBtn'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => document.body.classList.contains('moving')), 'aos 200 ms o iPad não estava girando');
    await q.click('#deviceSeg [data-device="android"]');
    await q.waitForTimeout(3000);
    const r = await q.evaluate(() => [prefs.device, !!document.querySelector('#device .dev.ipad'), prefs.ipadLand]);
    ok(r[0] === 'ipad' && r[1] && r[2], 'devia continuar no iPad deitado: ' + JSON.stringify(r));
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// exportar com o motor: logo depois de trocar a cor (a imagem parada nova ainda a
// caminho) e no meio de um giro, o PNG sai com o corpo do aparelho na cor nova
const corpoNoPng = (q, f) => q.evaluate(async (b64) => {
  const i = new Image();
  i.src = 'data:image/png;base64,' + b64;
  await i.decode();
  const k = new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true });
  k.drawImage(i, 0, 0);
  const d = k.getImageData(0, i.height >> 1, i.width, 1).data;
  for (let x = 0; x < i.width; x++) if (d[x * 4 + 3] > 200) { const j = (x + 4) * 4; return { x, px: [...d.slice(j, j + 4)], w: i.width, h: i.height }; }
  return { x: -1, w: i.width, h: i.height };
}, fs.readFileSync(f).toString('base64'));
const laranja = (r) => r.px && r.px[3] > 200 && r.px[0] - r.px[2] > 60;
await test('motor: exportar logo depois da cor e no meio do giro sai com o corpo', async () => {
  // site de outro domínio: a cópia da página falha na hora e o aparelho é copiado
  // logo depois do clique (a janela em que a imagem parada nova ainda não chegou)
  const srv2 = await serve(SITE, 4803);
  const q = await motorIphone();
  try {
    await q.click('#sideBg [data-value="none"]'); await q.selectOption('#sideSize', 'device');
    await q.fill('#urlInput', 'http://127.0.0.1:4803/'); await q.press('#urlInput', 'Enter');
    await q.waitForFunction(() => document.querySelector('.dev iframe').dataset.ext?.startsWith('http://127.0.0.1:4803'), null, { timeout: 10000 });
    await q.waitForTimeout(1200);
    await download(q, () => q.click('#sidePng')); // a 1ª carrega o html-to-image
    await q.waitForTimeout(400);
    // o que a exportação espera: logo depois da cor, esperar() só volta com a imagem
    // parada da cor nova à mostra e a canvas dormindo
    const e = await q.evaluate(async () => {
      document.querySelector('#swatches button[title="Black"]').click();
      const logo = !document.querySelector('.dev canvas.motor').hidden;
      await motor3d.esperar();
      const i = document.querySelector('.dev img.motor-parado');
      return { logo, cor: i.dataset.cor, img: !i.hidden && i.complete, canvas: document.querySelector('.dev canvas.motor').hidden };
    });
    ok(e.cor === 'Black' && e.img && e.canvas, 'esperar() voltou antes da imagem parada: ' + JSON.stringify(e));
    await q.waitForTimeout(300);
    const f1 = await download(q, () => q.evaluate(() => { document.querySelector('#swatches button[title="Cosmic Orange"]').click(); document.querySelector('#sidePng').click(); }));
    const r1 = await corpoNoPng(q, f1);
    console.log(`      depois da cor: ${JSON.stringify(r1)}`);
    ok(laranja(r1), 'PNG logo depois da cor sem o corpo laranja: ' + JSON.stringify(r1));
    await q.waitForTimeout(600);
    const f2 = await download(q, async () => { await q.click('#rotateBtn'); await q.waitForTimeout(150); await q.click('#sidePng'); });
    const r2 = await corpoNoPng(q, f2);
    console.log(`      no meio do giro: ${JSON.stringify(r2)}`);
    ok(laranja(r2) && r2.w > r2.h, 'PNG no meio do giro: devia sair deitado e com o corpo: ' + JSON.stringify(r2));
    ok(await q.evaluate(() => !document.querySelector('.motor-girando') && !document.querySelector('.dev .screen').style.transform), 'sobrou giro depois de exportar');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); srv2.close(); }
});
// tema no iPhone (tela recortada): trocar com A não congela de novo (nada muda na imagem)
await test('motor: tecla A no iPhone parado não congela de novo', async () => {
  const q = await motorIphone();
  try {
    await q.waitForTimeout(600);
    const antes = await q.evaluate(() => { const i = document.querySelector('.dev img.motor-parado'); window.__src = i.src; return window.grfMotor._ultimaImagem; });
    await q.keyboard.press('a'); await q.waitForTimeout(500);
    const r = await q.evaluate(() => { const i = document.querySelector('.dev img.motor-parado'); return [i.src === window.__src, i.dataset.tema, i.hidden, document.querySelector('.dev canvas.motor').hidden, window.grfMotor.tema]; });
    ok(r[0] && r[1] === 'escuro' && !r[2] && r[3] && r[4] === 'escuro', 'A congelou de novo ou não marcou o tema: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// Comparar aberto: o aparelho fica no holder escondido (host sem tamanho). Trocar a
// cor ali não pode desligar o motor; ao fechar, congela com a cor nova
await test('motor: cor trocada com o Comparar aberto, o iPhone fica no motor', async () => {
  const q = await motorIphone();
  try {
    await q.waitForSelector('#holder img.motor-parado[data-cor]:not([hidden])', { timeout: 15000 });
    await q.click('#compareBtn');
    await q.waitForFunction(() => document.querySelector('#holder').hidden, null, { timeout: 5000 });
    await q.evaluate(() => document.querySelector('#swatches button[title="Black"]').click());
    await q.waitForTimeout(800);
    ok(await q.evaluate(() => motor3d !== null && !!window.grfMotor.backend), 'trocar a cor com o Comparar aberto desligou o motor');
    await q.click('#compareBtn');
    await q.waitForSelector('#holder img.motor-parado[data-cor="Black"]:not([hidden])', { timeout: 5000 }).catch(() => null);
    const r = await q.evaluate(() => { const i = document.querySelector('#holder img.motor-parado'); return { motor: motor3d !== null, backend: window.grfMotor.backend, cor: i?.dataset.cor, img: !!i && !i.hidden && i.offsetWidth > 0 && i.naturalWidth > 0, motor3d: devEl.classList.contains('motor3d') }; });
    ok(r.motor && r.backend && r.cor === 'Black' && r.img && r.motor3d, 'depois do Comparar, o iPhone devia estar no motor com a cor nova: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// MacBook Pro 14" no motor (Fase 2): só com ?mac=3d. A régua é a da 2.6 de CSS: o
// site no mesmo lugar (1 px) e o contorno do aparelho a até 2% da caixa do corpo CSS
const MAC_IMG = '.dev.macbook img.motor-parado[data-desc="macbook"][data-cor]:not([hidden])';
const abrirMac = async (url) => {
  const q = await page();
  await q.goto(url);
  await q.waitForTimeout(800);
  await q.click('#deviceSeg [data-device="macbook"]');
  await q.waitForTimeout(1600);
  return q;
};
const motorMac = async () => {
  const q = await abrirMac(BASE + '?mac=3d');
  await q.waitForSelector(MAC_IMG, { timeout: 30000 });
  return q;
};
// a tela e o corpo da 2.6 (página com ?motor=css): o iframe, a .mb-screen e a caixa
// que junta a tampa, a base e os pés, em px da página
const reguaMac = () => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const partes = [...document.querySelectorAll('.dev.macbook .mb-lid, .dev.macbook .mb-base, .dev.macbook .mb-feet i')].map(r);
  const corpo = [Math.min(...partes.map((p) => p[0])), Math.min(...partes.map((p) => p[1])), Math.max(...partes.map((p) => p[2])), Math.max(...partes.map((p) => p[3]))];
  return { iframe: r(document.querySelector('.dev iframe')), tela: r(document.querySelector('.dev .mb-screen')), corpo };
};
// a parte não transparente da imagem parada (alfa > 0) e o vão da tela (alfa < 50%
// a partir do meio: na linha do meio e na coluna a 1/4 da largura, longe do entalhe),
// em px da página
const imagemMac = () => {
  const i = document.querySelector('.dev img.motor-parado'), W = i.naturalWidth, H = i.naturalHeight;
  const k = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  k.drawImage(i, 0, 0);
  const d = k.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const a = (x, y) => d[(y * W + x) * 4 + 3];
  const cy = H >> 1, cx = W >> 2;
  let l = W >> 1, r = W >> 1, t = cy, b = cy;
  while (l > 0 && a(l - 1, cy) < 128) l--;
  while (r < W && a(r, cy) < 128) r++;
  while (t > 0 && a(cx, t - 1) < 128) t--;
  while (b < H && a(cx, b) < 128) b++;
  const R = i.getBoundingClientRect(), X = (x) => R.left + (x * R.width) / W, Y = (y) => R.top + (y * R.height) / H;
  return { corpo: [X(x0), Y(y0), X(x1 + 1), Y(y1 + 1)], vao: [X(l), Y(t), X(r), Y(b)], img: [W, H], backend: window.grfMotor?.backend };
};
const fix = (a) => a.map((x) => +x.toFixed(2));
await test('motor MacBook: o site ocupa a tela certa', async () => {
  const c = await abrirMac(BASE + '?motor=css');
  let css;
  try { css = { fits: await frameFits(c), ...(await c.evaluate(reguaMac)) }; } finally { await c.context().close(); }
  const q = await motorMac();
  try {
    const f = await frameFits(q);
    ok(f.iw === f.vp && f.iw === css.fits.iw, `o site recebe ${f.iw} pt, devia ser ${f.vp} (2.6: ${css.fits.iw})`);
    ok(Math.abs(f.fw - f.vw) <= 1 && Math.abs(f.fw - css.fits.fw) <= 1, `iframe ${f.fw}px numa tela de ${f.vw}px (2.6: ${css.fits.fw})`);
    const m = await q.evaluate(reguaMac), im = await q.evaluate(imagemMac);
    const dIframe = m.iframe.map((v, i) => v - css.iframe[i]), dVao = im.vao.map((v, i) => v - css.tela[i]);
    console.log(`      iframe − 2.6: ${JSON.stringify(fix(dIframe))} · vão da imagem − .mb-screen da 2.6: ${JSON.stringify(fix(dVao))} (${im.backend}, ${im.img.join(' × ')})`);
    ok(dIframe.every((v) => Math.abs(v) <= 1), 'o iframe saiu do lugar da 2.6: ' + JSON.stringify(fix(dIframe)));
    ok(dVao.every((v) => Math.abs(v) <= 1), 'o vão da tela do modelo não bate com a .mb-screen da 2.6: ' + JSON.stringify(fix(dVao)));
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor MacBook: contorno a 2% da 2.6', async () => {
  const c = await abrirMac(BASE + '?motor=css');
  let css;
  try { css = await c.evaluate(reguaMac); } finally { await c.context().close(); }
  const q = await motorMac();
  try {
    for (const cor of ['Prateado', 'Preto espacial']) {
      await q.click(`#swatches button[title="${cor}"]`);
      await q.waitForSelector(`${MAC_IMG.replace('[data-cor]', `[data-cor="${cor}"]`)}`, { timeout: 15000 });
      const im = await q.evaluate(imagemMac);
      const L = im.corpo[2] - im.corpo[0], A = im.corpo[3] - im.corpo[1], Lc = css.corpo[2] - css.corpo[0], Ac = css.corpo[3] - css.corpo[1];
      const dl = (L / Lc - 1) * 100, da = (A / Ac - 1) * 100;
      console.log(`      ${cor} (${im.backend}): motor ${L.toFixed(1)} × ${A.toFixed(1)} · 2.6 ${Lc.toFixed(1)} × ${Ac.toFixed(1)} · largura ${dl.toFixed(2)}%, altura ${da.toFixed(2)}% · caixa − 2.6 ${JSON.stringify(fix(im.corpo.map((v, i) => v - css.corpo[i])))}`);
      ok(Math.abs(dl) <= 2 && Math.abs(da) <= 2, `${cor}: contorno fora dos 2% (largura ${dl.toFixed(2)}%, altura ${da.toFixed(2)}%)`);
    }
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor MacBook: parado, sem canvas viva', async () => {
  const q = await motorMac();
  try {
    await q.waitForTimeout(1000);
    const r = await q.evaluate(() => {
      const c = document.querySelector('.dev canvas.motor'), i = document.querySelector('.dev img.motor-parado');
      return [!!c && c.hidden, !!i && !i.hidden && i.offsetWidth > 0 && getComputedStyle(i).visibility !== 'hidden' && i.complete && i.naturalWidth > 0, window.grfMotor?.desenhando, devEl.classList.contains('motor3d')];
    });
    ok(r[0] && r[1] && r[2] === false && r[3], 'parado: ' + JSON.stringify(r));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('?mac=css, MacBook no CSS', async () => {
  const q = await page(), pedidos = [];
  try {
    q.on('request', (r) => pedidos.push(r.url()));
    await q.goto(BASE + '?mac=css');
    await q.waitForSelector('.dev img.motor-parado[data-cor]', { timeout: 30000 });
    await q.click('#deviceSeg [data-device="macbook"]');
    await q.waitForTimeout(3000);
    const glb = pedidos.filter((u) => /macbook-pro-14\.glb/.test(u));
    ok(!glb.length, 'com ?mac=css baixou o modelo do MacBook: ' + glb.join(', '));
    const r = await q.evaluate(() => ({ motor3d: devEl.classList.contains('motor3d'), img: !!document.querySelector('.dev.macbook img.motor-parado'), tampa: getComputedStyle(document.querySelector('.dev .mb-lid')).backgroundImage !== 'none', base: document.querySelector('.dev .mb-base').offsetWidth > 0 }));
    ok(!r.motor3d && !r.img && r.tampa && r.base, 'com ?mac=css o MacBook devia ser o de CSS: ' + JSON.stringify(r));
    ok(!(await q.$('.dev .mb-photo')), 'com ?mac=css sobrou a .mb-photo no MacBook');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
  // ?mac=3d com o motor desligado (?motor=css): a marcação da 2.6, sem a .mb-photo
  const c = await abrirMac(BASE + '?mac=3d&motor=css'), pc = [];
  try {
    c.on('request', (r) => pc.push(r.url()));
    await c.waitForTimeout(1500);
    const r = await c.evaluate(() => ({ foto: !!document.querySelector('.dev .mb-photo'), motor3d: devEl.classList.contains('motor3d'), grfMotor: 'grfMotor' in window }));
    ok(!r.foto && !r.motor3d && !r.grfMotor && !pc.some(pediuMotor), '?mac=3d&motor=css devia ser a 2.6 sem mudança: ' + JSON.stringify(r));
    ok(!c.errors.length, c.errors.join(' | '));
  } finally { await c.context().close(); }
});
await test('a5: quem tinha o Neo guardado abre no MacBook Pro 3D (uma vez só)', async () => {
  const q = await page();
  try {
    await q.addInitScript(() => { if (!sessionStorage.getItem('semeado')) { sessionStorage.setItem('semeado', '1'); localStorage.setItem('grframes:prefs', JSON.stringify({ device: 'macbook', model: { macbook: 'neo' } })); } });
    await q.goto(BASE);
    await q.waitForSelector(MAC_IMG, { timeout: 30000 });
    const r = await q.evaluate(() => ({ modelo: modelId('macbook'), motor3d: devEl.classList.contains('motor3d') }));
    ok(r.modelo === 'pro' && r.motor3d, 'o Neo guardado devia virar o Pro em 3D: ' + JSON.stringify(r));
    // escolher o Neo de novo fica valendo depois de recarregar
    await q.click('#modelBtn');
    await q.waitForTimeout(1800);
    await q.reload();
    await q.waitForTimeout(2500);
    ok(await q.evaluate(() => modelId('macbook')) === 'neo', 'o Neo escolhido depois da a5 devia ficar');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('motor MacBook: o Neo fica no CSS, mesmo com ?mac=3d', async () => {
  const q = await motorMac();
  try {
    await q.click('#modelBtn');
    await q.waitForTimeout(1800);
    const r = await q.evaluate(() => ({ neo: modelId('macbook') === 'neo', motor3d: devEl.classList.contains('motor3d'), img: !!document.querySelector('.dev.macbook img.motor-parado'), iw: document.querySelector('.dev iframe').contentWindow.innerWidth }));
    ok(r.neo && !r.motor3d && !r.img && r.iw === 1408, 'Neo com ?mac=3d: ' + JSON.stringify(r));
    await q.click('#modelBtn');
    await q.waitForSelector(MAC_IMG, { timeout: 15000 });
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// troca iPhone ⇄ MacBook com ?mac=3d: a cada quadro, do clique até a imagem do
// aparelho novo, nunca aparece a imagem parada do outro (pela marca e pelo formato)
// e o .motor3d (que esconde o corpo de CSS) só fica no aparelho com a imagem dele à
// mostra, ou com a canvas acordada no lugar dela
const amostrarTroca = (q, device, id) => q.evaluate(async ({ device, id }) => {
  const erros = [], visto = new Set();
  let n = 0, pronta = false;
  const olhar = () => {
    const d = devEl, i = d?.querySelector('img.motor-parado'), c = d?.querySelector('canvas.motor');
    const imgVisivel = !!i && !i.hidden && !!i.src && i.offsetWidth > 0, canvasVisivel = !!c && !c.hidden;
    const m3 = !!d?.classList.contains('motor3d'), aqui = d?.classList.contains(device);
    n++;
    if (imgVisivel) {
      const h = i.parentElement, fi = i.naturalWidth / i.naturalHeight, fh = h.clientWidth / h.clientHeight;
      if (i.dataset.desc !== (d.classList.contains('macbook') ? 'macbook' : 'iphone') || Math.abs(fi / fh - 1) > 0.02) visto.add(`imagem de outro aparelho: ${i.dataset.desc} (${fi.toFixed(3)}) num host de ${fh.toFixed(3)}, em .${[...d.classList].join('.')}`);
      if (aqui && i.dataset.desc === id) pronta = true;
    }
    if (m3 && !imgVisivel && !canvasVisivel) visto.add('.motor3d sem imagem nem canvas (corpo de CSS escondido à toa)');
  };
  document.querySelector(`#deviceSeg [data-device="${device}"]`).click();
  const t0 = performance.now();
  while (performance.now() - t0 < 15000 && !(pronta && performance.now() - t0 > 800)) {
    olhar();
    await new Promise((r) => requestAnimationFrame(r));
  }
  erros.push(...visto);
  return { erros, quadros: n, pronta, ms: Math.round(performance.now() - t0) };
}, { device, id });
await test('motor MacBook: trocar com o iPhone não mostra a imagem do outro', async () => {
  const q = await page();
  try {
    await q.goto(BASE + '?mac=3d');
    await q.waitForSelector('.dev.iphone img.motor-parado[data-desc="iphone"]:not([hidden])', { timeout: 30000 });
    const a = await amostrarTroca(q, 'macbook', 'macbook');
    console.log(`      iPhone → MacBook: ${a.quadros} quadros em ${a.ms} ms, ${a.erros.length} problemas`);
    ok(a.pronta && !a.erros.length, 'iPhone → MacBook: ' + JSON.stringify(a));
    const b = await amostrarTroca(q, 'iphone', 'iphone');
    console.log(`      MacBook → iPhone: ${b.quadros} quadros em ${b.ms} ms, ${b.erros.length} problemas`);
    ok(b.pronta && !b.erros.length, 'MacBook → iPhone: ' + JSON.stringify(b));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// tampa do MacBook (Fase 2, Tarefa 2): abre ao entrar (lid 0 a 1, 700 ms, EASE_IO), a
// faixa de cima da tampa arrasta o ângulo, e a tela do HTML (.mb-screen) fica presa à
// tela do modelo por matrix3d enquanto a tampa se mexe. grfMotor.lid é a abertura do
// último quadro desenhado; img.motor-parado[data-lid] a da imagem parada.
const MAC_BTN = '#deviceSeg [data-device="macbook"]', IPHONE_BTN = '#deviceSeg [data-device="iphone"]';
const IPHONE_IMG = '.dev.iphone img.motor-parado[data-desc="iphone"]:not([hidden])';
// a cada quadro, do clique (se houver) por ms: a tela presa (matrix3d), a canvas
// viva, o motor desenhando, a abertura desenhada e a imagem parada à mostra
const amostrarTampa = (q, { clicar = null, ms = 2500 } = {}) => q.evaluate(async ({ clicar, ms }) => {
  const quadros = [];
  if (clicar) document.querySelector(clicar).click();
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    await new Promise((r) => requestAnimationFrame(r));
    const s = document.querySelector('.dev .mb-screen'), c = document.querySelector('.dev canvas.motor'), i = document.querySelector('.dev img.motor-parado');
    quadros.push({ t: Math.round(performance.now() - t0), m: !!s && /matrix3d/.test(s.style.transform), v: !!s && s.style.visibility === 'hidden', canvas: !!c && !c.hidden, des: !!window.grfMotor?.desenhando, lid: window.grfMotor?.lid ?? null, img: !!i && !i.hidden });
  }
  return quadros;
}, { clicar, ms });
// gravador desde o carregamento da página (addInitScript): a cada quadro, a abertura
// desenhada e se alguma .mb-screen está presa por matrix3d
const gravarTampa = () => {
  if (window !== window.top) return;
  const g = (window.__tampa = []);
  const f = () => {
    const s = document.querySelector('.dev .mb-screen');
    g.push({ t: Math.round(performance.now()), lid: window.grfMotor?.lid ?? null, m: !!s && /matrix3d/.test(s.style.transform), des: !!window.grfMotor?.desenhando });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
// trechos seguidos com a tampa se mexendo (desenhando e 0 < lid < 1)
const trechosDaTampa = (g) => {
  let n = 0, antes = false;
  for (const f of g) { const agora = f.des && f.lid > 0 && f.lid < 1; if (agora && !antes) n++; antes = agora; }
  return n;
};
// a tampa parada: a imagem parada do MacBook à mostra (da abertura lid, se dada), a
// canvas dormindo e nada desenhando
const tampaParada = (q, lid = null) => q.waitForFunction((lid) => {
  const i = document.querySelector('.dev.macbook img.motor-parado');
  return !!i && !i.hidden && i.dataset.desc === 'macbook' && !!i.dataset.lid && (lid === null || Math.abs(+i.dataset.lid - lid) < 1e-6) && !window.grfMotor?.desenhando && !document.querySelector('.dev canvas.motor:not([hidden])');
}, lid, { timeout: 10000 });
// sobras de tampa: matrix3d ou visibility em alguma .screen, .motor3d em aparelho
// que não é o de agora, .motor-tampa, alça fora do MacBook, canvas viva
const sobrasDaTampa = (q) => q.evaluate(() => ({
  telas: [...document.querySelectorAll('.screen')].filter((s) => s.style.transform || s.style.visibility).length,
  motor3dFora: [...document.querySelectorAll('.motor3d')].filter((d) => d !== devEl).length,
  tampa: document.querySelectorAll('.motor-tampa').length,
  alcaFora: [...document.querySelectorAll('.motor-alca')].filter((a) => !a.closest('.dev.macbook')).length,
  canvas: [...document.querySelectorAll('canvas.motor')].filter((c) => c.isConnected && !c.hidden).length,
  desenhando: !!window.grfMotor?.desenhando,
}));
const semSobras = (s, extra = '') => ok(!s.telas && !s.motor3dFora && !s.tampa && !s.alcaFora && !s.canvas && !s.desenhando, 'sobrou da tampa' + extra + ': ' + JSON.stringify(s));
const umQuadro = (q) => q.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await test('MacBook: tampa abre ao entrar', async () => {
  const q = await page();
  try {
    await q.goto(BASE + '?mac=3d');
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    await q.waitForTimeout(1500);
    const a = await amostrarTampa(q, { clicar: MAC_BTN, ms: 3500 });
    const mov = a.filter((f) => f.des && f.canvas && f.lid > 0 && f.lid < 1);
    const resumo = JSON.stringify(a.filter((_, i) => i % 6 === 0).map((f) => [f.t, f.m ? 1 : 0, f.canvas ? 1 : 0, f.lid === null ? null : +f.lid.toFixed(2)]));
    ok(mov.length >= 10, 'a tampa não abriu animada: ' + resumo);
    const t0 = mov[0].t, dur = mov.at(-1).t - t0;
    console.log(`      abrindo: ${mov.length} quadros em ${dur} ms, de ${mov[0].lid.toFixed(3)} a ${mov.at(-1).lid.toFixed(3)}, 1º quadro em movimento ${t0} ms depois do clique`);
    ok(mov.every((f, i) => !i || f.lid >= mov[i - 1].lid - 1e-9), 'a tampa voltou no meio da abertura: ' + resumo);
    ok(dur >= 500 && dur <= 900, `abertura de ${dur} ms (devia ser ~700): ` + resumo);
    // quase fechada (começo lento da abertura), a tela do HTML não fica por cima da base
    const cedo = a.filter((f) => f.des && f.lid > 0 && f.lid < 0.05);
    ok(cedo.length >= 2 && cedo.every((f) => f.v), 'com a tampa abaixo de 0,05 a .mb-screen devia estar escondida: ' + JSON.stringify(cedo.map((f) => [f.t, +f.lid.toFixed(3), f.v])));
    const meio = a.filter((f) => f.t >= t0 + 300 && f.t <= t0 + 400);
    ok(meio.length && meio.every((f) => f.m && !f.v && f.canvas && f.des && !f.img), 'no meio (~350 ms) a tela não estava presa com a canvas viva: ' + JSON.stringify(meio));
    await tampaParada(q, 1);
    const f = await frameFits(q);
    ok(f.iw === f.vp && Math.abs(f.fw - f.vw) <= 1, 'aberta, o site não ocupa a tela certa: ' + JSON.stringify(f));
    semSobras(await sobrasDaTampa(q), ' (aberta)');
    ok(await q.evaluate(() => { const i = document.querySelector('.dev img.motor-parado'); return !i.hidden && i.offsetWidth > 0 && window.grfMotor.desenhando === false && !document.querySelector('.dev .mb-screen').style.transform; }), 'aberta: a imagem parada não assumiu');
    // recarregar com o MacBook escolhido: a tampa abre uma vez
    await q.addInitScript(gravarTampa);
    await q.reload();
    await tampaParada(q, 1);
    await q.waitForTimeout(1500);
    const g = await q.evaluate(() => window.__tampa);
    const n = trechosDaTampa(g), min = Math.min(...g.map((x) => x.lid ?? 1));
    console.log(`      recarregada no MacBook: ${n} abertura(s), menor abertura desenhada ${min.toFixed(3)}`);
    ok(n === 1 && min < 0.1 && g.some((x) => x.m), `recarregada no MacBook, a tampa devia abrir uma vez: ${n} trechos, mínimo ${min}`);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('MacBook: arrastar a tampa', async () => {
  const q = await motorMac();
  try {
    await tampaParada(q, 1);
    const antes = await q.evaluate(imagemMac);
    let b = await (await q.$('.dev .motor-alca'))?.boundingBox();
    ok(b && b.width > 100 && b.height > 10, 'sem a alça da tampa: ' + JSON.stringify(b));
    // a faixa fica acima da tela (fora do site e das barras)
    const tela = await q.evaluate(() => document.querySelector('.dev .mb-screen').getBoundingClientRect().top);
    ok(b.y + b.height <= tela + 1, `a alça entra na tela: alça até ${b.y + b.height}, tela em ${tela}`);
    // 1) para baixo até ~0,6 e solta: fica em ~0,6
    const x = b.x + b.width / 2;
    let y = b.y + b.height / 2, lid = 1;
    await q.mouse.move(x, y); await q.mouse.down();
    for (let i = 0; i < 300 && lid > 0.6; i++) { y += 2; await q.mouse.move(x, y); await umQuadro(q); lid = await q.evaluate(() => window.grfMotor.lid); }
    const preso = await q.evaluate(() => /matrix3d/.test(document.querySelector('.dev .mb-screen').style.transform));
    await q.mouse.up();
    ok(lid > 0.5 && lid <= 0.6, 'o arrasto não levou a tampa a ~0,6: ' + lid);
    ok(preso, 'arrastando, a tela não acompanhou (sem matrix3d)');
    await tampaParada(q, lid);
    const r = await q.evaluate(() => ({ lid: +document.querySelector('.dev img.motor-parado').dataset.lid, desenhado: window.grfMotor.lid, preso: /matrix3d/.test(document.querySelector('.dev .mb-screen').style.transform) }));
    const depois = await q.evaluate(imagemMac);
    console.log(`      solta em ${lid.toFixed(3)}: imagem parada em ${r.lid.toFixed(3)}; vão da tela de ${antes.vao[1].toFixed(1)} para ${depois.vao[1].toFixed(1)} px (topo)`);
    ok(Math.abs(r.lid - lid) < 0.01 && Math.abs(r.desenhado - lid) < 0.01 && r.preso, 'solta em ~0,6, a tampa não ficou: ' + JSON.stringify(r));
    ok(depois.vao[1] - antes.vao[1] > 40, `a imagem parada não mostra a tampa baixada (topo do vão ${antes.vao[1]} → ${depois.vao[1]})`);
    // 2) abaixo de 0,35 e solta: fecha e abre de novo até 1
    b = await (await q.$('.dev .motor-alca')).boundingBox();
    y = b.y + b.height / 2;
    await q.mouse.move(x, y); await q.mouse.down();
    let menor = 1;
    for (let i = 0; i < 60; i++) { y += 8; await q.mouse.move(x, y); await umQuadro(q); menor = Math.min(menor, await q.evaluate(() => window.grfMotor.lid)); }
    ok(menor >= 0.35 - 1e-6 && menor < 0.4, 'arrastando, a tampa devia parar em 0,35: ' + menor);
    const solta = q.evaluate(async () => {
      const g = [], t0 = performance.now();
      while (performance.now() - t0 < 2500) { await new Promise((r) => requestAnimationFrame(r)); g.push(window.grfMotor.lid); }
      return g;
    });
    await q.mouse.up();
    const g = await solta;
    ok(Math.min(...g) < 0.05, 'solta abaixo de 0,35, a tampa não fechou: mínimo ' + Math.min(...g));
    await tampaParada(q, 1);
    const f = await frameFits(q);
    ok(f.iw === f.vp && Math.abs(f.fw - f.vw) <= 1, 'reaberta, o site não ocupa a tela certa: ' + JSON.stringify(f));
    semSobras(await sobrasDaTampa(q), ' (reaberta)');
    // 3) clique no site e arrasto na barra de menus não mexem na tampa
    const src = await q.evaluate(() => document.querySelector('.dev img.motor-parado').src);
    // um clique na alça (sem arrastar) não acorda a canvas, nem por um instante
    // (cada vez que ela acorda, o atributo hidden muda)
    const al = await (await q.$('.dev .motor-alca')).boundingBox();
    await q.evaluate(() => { const c = document.querySelector('.dev canvas.motor'); window.__acordou = 0; new MutationObserver((l) => (window.__acordou += l.length)).observe(c, { attributes: true, attributeFilter: ['hidden'] }); });
    await q.mouse.click(al.x + al.width / 2, al.y + al.height / 2);
    await q.waitForTimeout(300);
    const w1 = await q.evaluate(() => [window.__acordou, window.grfMotor.desenhando, document.querySelector('.dev canvas.motor').hidden]);
    ok(!w1[0] && !w1[1] && w1[2], 'um clique na alça acordou a canvas: ' + JSON.stringify(w1));
    const fr = await (await q.$('.dev iframe')).boundingBox();
    await q.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2);
    const mm = await (await q.$('.dev .mac-menu')).boundingBox();
    await q.mouse.move(mm.x + mm.width / 2, mm.y + mm.height / 2); await q.mouse.down();
    for (let i = 0; i < 10; i++) { await q.mouse.move(mm.x + mm.width / 2, mm.y + mm.height / 2 + 20 * (i + 1)); await umQuadro(q); }
    await q.mouse.up();
    await q.keyboard.press('Escape');
    await q.waitForTimeout(400);
    const c = await q.evaluate(() => ({ lid: window.grfMotor.lid, des: window.grfMotor.desenhando, img: document.querySelector('.dev img.motor-parado').src, t: document.querySelector('.dev .mb-screen').style.transform }));
    ok(c.lid === 1 && !c.des && c.img === src && !c.t, 'clique no site ou arrasto na barra mexeu na tampa: ' + JSON.stringify(c));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('MacBook: trocar no meio da tampa abrindo', async () => {
  const q = await motorMac();
  try {
    await tampaParada(q, 1);
    await q.click(IPHONE_BTN);
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    // espera a tampa começar a abrir; a 300 ms dela, o iPhone
    const abrindo = () => q.waitForFunction(() => window.grfMotor.desenhando && window.grfMotor.lid > 0 && window.grfMotor.lid < 1 && devEl.classList.contains('macbook'), null, { timeout: 30000, polling: 'raf' });
    await q.click(MAC_BTN);
    await abrindo();
    await q.waitForTimeout(300);
    ok(await q.evaluate(() => window.grfMotor.desenhando && window.grfMotor.lid < 1), 'a 300 ms a tampa não estava abrindo');
    await q.click(IPHONE_BTN);
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    semSobras(await sobrasDaTampa(q), ' (iPhone pedido no meio da abertura)');
    // e de volta: abre inteira
    await q.click(MAC_BTN);
    await abrindo();
    await tampaParada(q, 1);
    semSobras(await sobrasDaTampa(q), ' (de volta ao MacBook)');
    let f = await frameFits(q);
    ok(f.iw === f.vp && Math.abs(f.fw - f.vw) <= 1, 'de volta, o site não ocupa a tela certa: ' + JSON.stringify(f));
    // cor trocada no meio da abertura: abre até o fim, na cor nova
    await q.click(IPHONE_BTN);
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    await q.click(MAC_BTN);
    await abrindo();
    await q.waitForTimeout(300);
    await q.click('#swatches button[title="Preto espacial"]');
    await tampaParada(q, 1);
    await q.waitForSelector(`${MAC_IMG.replace('[data-cor]', '[data-cor="Preto espacial"]')}`, { timeout: 15000 });
    semSobras(await sobrasDaTampa(q), ' (cor no meio da abertura)');
    // iPhone pedido no meio do arrasto (botão apertado): nada sobra, e soltar depois não dá erro
    const b = await (await q.$('.dev .motor-alca')).boundingBox();
    await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await q.mouse.down();
    for (let i = 0; i < 20; i++) { await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 6 * (i + 1)); await umQuadro(q); }
    ok(await q.evaluate(() => window.grfMotor.lid < 1), 'o arrasto não mexeu na tampa');
    await q.evaluate(() => document.querySelector('#deviceSeg [data-device="iphone"]').click());
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    await q.mouse.up();
    await q.waitForTimeout(300);
    semSobras(await sobrasDaTampa(q), ' (iPhone pedido no meio do arrasto)');
    f = await frameFits(q);
    ok(f.iw === f.vp, 'iPhone: o site recebe ' + f.iw);
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('MacBook: reduced motion', async () => {
  const q = await page({ reducedMotion: 'reduce' });
  try {
    await q.addInitScript(gravarTampa);
    await q.goto(BASE + '?mac=3d');
    await q.waitForSelector(IPHONE_IMG, { timeout: 30000 });
    await q.click(MAC_BTN);
    await tampaParada(q, 1);
    await q.waitForTimeout(500);
    let g = await q.evaluate(() => window.__tampa);
    ok(!g.some((x) => x.m), 'com reduced motion a tela ficou presa por matrix3d ao entrar');
    ok(g.every((x) => x.lid === null || x.lid === 1), 'com reduced motion a tampa animou ao entrar: ' + JSON.stringify([...new Set(g.map((x) => x.lid))].slice(0, 12)));
    // arrastar ainda muda o ângulo; soltar abaixo de 0,35 volta a 1 sem fechar
    const b = await (await q.$('.dev .motor-alca')).boundingBox();
    const x = b.x + b.width / 2;
    let y = b.y + b.height / 2;
    await q.mouse.move(x, y); await q.mouse.down();
    let lid = 1;
    for (let i = 0; i < 60; i++) { y += 8; await q.mouse.move(x, y); await umQuadro(q); lid = await q.evaluate(() => window.grfMotor.lid); }
    ok(lid < 0.4, 'com reduced motion o arrasto não mudou o ângulo: ' + lid);
    await q.evaluate(() => (window.__tampa.length = 0));
    await q.mouse.up();
    await tampaParada(q, 1);
    g = await q.evaluate(() => window.__tampa);
    const min = Math.min(...g.map((x) => x.lid ?? 1));
    ok(min >= 0.35 - 1e-6, 'com reduced motion, soltar abaixo de 0,35 fechou a tampa animada: mínimo ' + min);
    semSobras(await sobrasDaTampa(q), ' (reduced motion)');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('MacBook: exportar com a tampa baixada', async () => {
  const q = await motorMac();
  try {
    await q.evaluate(() => openSample());
    await q.waitForFunction(() => { const f = document.querySelector('.dev iframe'); try { return /__site__/.test(f.contentWindow.location.href) && f.contentDocument.readyState === 'complete' && f.style.opacity !== '0'; } catch { return false; } }, null, { timeout: 15000 });
    await tampaParada(q, 1);
    // a tampa parada em ~0,6
    const b = await (await q.$('.dev .motor-alca')).boundingBox();
    const x = b.x + b.width / 2;
    let y = b.y + b.height / 2, lid = 1;
    await q.mouse.move(x, y); await q.mouse.down();
    for (let i = 0; i < 300 && lid > 0.6; i++) { y += 2; await q.mouse.move(x, y); await umQuadro(q); lid = await q.evaluate(() => window.grfMotor.lid); }
    await q.mouse.up();
    await tampaParada(q, lid);
    // PNG (renderDevice): sai, e o vão da tela não sai vazio (o site está nele)
    const png = await download(q, () => q.click('#sidePng'));
    ok(png.endsWith('.png') && fs.statSync(png).size > 50000, 'PNG pequeno ou ausente');
    const lidPng = await q.evaluate(() => +document.querySelector('.dev img.motor-parado').dataset.lid);
    ok(Math.abs(lidPng - lid) < 0.01, `a imagem parada usada no PNG não é a da tampa baixada: ${lidPng} (solta em ${lid})`);
    const r = await page({ viewport: { width: 800, height: 600 } });
    try {
      await r.goto('file://' + png);
      const px = await r.evaluate(async () => {
        const i = document.querySelector('img');
        await i.decode();
        const W = i.naturalWidth, H = i.naturalHeight, k = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
        k.drawImage(i, 0, 0);
        // na tampa a 0,6 a tela vai de ~25% a ~85% da altura: uma grade no meio dela
        let cheios = 0, n = 0;
        const cores = new Set();
        for (let gy = 0.4; gy <= 0.7; gy += 0.05) for (let gx = 0.3; gx <= 0.7; gx += 0.05) {
          const d = k.getImageData(Math.round(W * gx), Math.round(H * gy), 1, 1).data;
          n++;
          if (d[3] > 200) cheios++;
          cores.add(d.slice(0, 3).join(','));
        }
        return { cheios, n, cores: cores.size, tam: [W, H] };
      });
      console.log(`      PNG com a tampa em ${lid.toFixed(3)}: ${JSON.stringify(px)}`);
      ok(px.cheios === px.n && px.cores > 1, 'o PNG saiu vazio no lugar da tela: ' + JSON.stringify(px));
    } finally { await r.context().close(); }
    // apresentação (buildPackage): sai, com a imagem da tampa baixada e sem a alça
    const f = await download(q, () => q.evaluate(() => { buildPackage(); }));
    const t = await page({ viewport: { width: 1000, height: 900 } });
    try {
      await t.goto('file://' + f); await t.waitForTimeout(1500);
      const v = await t.evaluate(() => { const i = document.querySelector('img.motor-parado'); return { alca: document.querySelectorAll('.motor-alca').length, lid: i ? +i.dataset.lid : null, w: i?.naturalWidth || 0 }; });
      console.log(`      pacote: ${JSON.stringify(v)}`);
      ok(!v.alca, 'o pacote levou a alça da tampa: ' + JSON.stringify(v));
      ok(v.w > 0 && Math.abs(v.lid - lid) < 0.01, 'o pacote não levou a imagem da tampa baixada: ' + JSON.stringify(v));
      ok(!t.errors.length, t.errors.join(' | '));
    } finally { await t.context().close(); }
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// iPhone no motor (3.0) funciona como iPhone (src/sistema/iphone.js). Seletores reais
// do template: a barra do Safari é .ios-safari, a de status .ios-status, a barrinha
// de baixo .ios-home e a ilha .ip-island (Ruling D: vale o comportamento)
const motorAmostra = async (opts) => {
  const q = await page(opts);
  await q.goto(BASE);
  await q.waitForSelector('.dev img.motor-parado[data-cor]:not([hidden])', { timeout: 30000 });
  await q.evaluate(() => openSample());
  await q.waitForFunction(() => { const f = document.querySelector('.dev iframe'); try { return /__site__/.test(f.contentWindow.location.href) && f.contentDocument.readyState === 'complete' && f.style.opacity !== '0'; } catch { return false; } }, null, { timeout: 15000 });
  await q.waitForTimeout(500);
  return q;
};
const rolarSite = (q, y) => q.evaluate((y) => document.querySelector('.dev iframe').contentWindow.scrollTo(0, y), y);
const alturaSafari = (q) => q.evaluate(() => document.querySelector('.dev .ios-safari').getBoundingClientRect().height);
await test('iPhone: barra encolhe ao rolar', async () => {
  const srv2 = await serve(SITE, 4804);
  const q = await motorAmostra();
  try {
    const h0 = await alturaSafari(q);
    await rolarSite(q, 400); await q.waitForTimeout(500);
    const h1 = await alturaSafari(q);
    const dominio = await q.evaluate(() => { const a = document.querySelector('.dev .ios-safari .addr'); return a.offsetWidth > 0 && getComputedStyle(a).visibility !== 'hidden' ? a.value : null; });
    console.log(`      Safari: ${h0.toFixed(1)} px, encolhida ${h1.toFixed(1)} px, mostra "${dominio}"`);
    ok(h1 <= h0 * 0.4, `rolando 400 px a barra ficou com ${h1} px (devia ≤ 40% de ${h0})`);
    ok(/auroracafe/.test(dominio || ''), 'encolhida, a barra devia mostrar o domínio: ' + dominio);
    await rolarSite(q, 350); await q.waitForTimeout(500);
    const h2 = await alturaSafari(q);
    ok(Math.abs(h2 - h0) <= 1, `subindo 50 px a barra ficou com ${h2} px (devia voltar a ${h0})`);
    // site de outro domínio: sem o scroll do site, a barra fica como está, sem erro
    await q.fill('#urlInput', 'http://127.0.0.1:4804/'); await q.press('#urlInput', 'Enter');
    await q.waitForFunction(() => { const f = document.querySelector('.dev iframe'); return f.dataset.ext?.startsWith('http://127.0.0.1:4804') && f.style.opacity !== '0'; }, null, { timeout: 10000 });
    await q.waitForTimeout(800);
    const r = await q.locator('.dev iframe').boundingBox();
    await q.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    for (let i = 0; i < 6; i++) { await q.mouse.wheel(0, 150); await q.waitForTimeout(40); }
    await q.waitForTimeout(500);
    const h3 = await alturaSafari(q);
    ok(Math.abs(h3 - h0) <= 1, `outro domínio: a barra devia ficar fixa (${h3} × ${h0})`);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); srv2.close(); }
});
await test('iPhone: toque no relógio sobe ao topo', async () => {
  const q = await motorAmostra();
  try {
    await rolarSite(q, 99999); await q.waitForTimeout(400); // o fim da página: a volta mais longa
    const y0 = await q.evaluate(() => document.querySelector('.dev iframe').contentWindow.scrollY);
    ok(y0 > 500, 'o site não rolou para baixo');
    await q.click('.dev .ios-status');
    const t0 = Date.now();
    let y;
    while (Date.now() - t0 < 800) { y = await q.evaluate(() => document.querySelector('.dev iframe').contentWindow.scrollY); if (y === 0) break; await q.waitForTimeout(30); }
    console.log(`      de ${y0} px ao topo em ${Date.now() - t0} ms`);
    ok(y === 0, `em 800 ms o site ficou em ${y}`);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
const naTela = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; })()`;
await test('iPhone: barrinha vai para a tela de início', async () => {
  const q = await motorAmostra();
  try {
    await rolarSite(q, 600); await q.waitForTimeout(500);
    const y0 = await q.evaluate(() => document.querySelector('.dev iframe').contentWindow.scrollY);
    const b = await q.locator('.dev .ios-home').boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await q.mouse.move(x, y); await q.mouse.down();
    for (let i = 1; i <= 12; i++) { await q.mouse.move(x, y - i * 10); await q.waitForTimeout(16); }
    await q.mouse.up(); await q.waitForTimeout(700);
    const r = await q.evaluate(`[${naTela('.dev .sis-inicio')}, ${naTela('.dev iframe')}, ${naTela('.dev .sis-inicio .app-site')}]`);
    ok(r[0] && !r[1] && r[2], 'arrastar 120 px para cima: tela de início, sem o site: ' + JSON.stringify(r));
    await q.click('.dev .sis-inicio .app-site'); await q.waitForTimeout(700);
    const v = await q.evaluate(`[${naTela('.dev .sis-inicio')}, ${naTela('.dev iframe')}, document.querySelector('.dev iframe').contentWindow.scrollY, document.querySelector('.dev .scr-in').style.cssText]`);
    ok(!v[0] && v[1] && v[2] === y0 && !/scale|translate/.test(v[3]), `tocar no ícone devia voltar ao site em ${y0}: ` + JSON.stringify(v));
    // arrastar pouco não sai do site
    await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(x, y - 15, { steps: 3 }); await q.mouse.up(); await q.waitForTimeout(600);
    ok(await q.evaluate(`!${naTela('.dev .sis-inicio')} && ${naTela('.dev iframe')}`), 'arrastar 15 px não devia ir para a tela de início');
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('iPhone: botões do lado', async () => {
  const q = await motorAmostra();
  try {
    const vis = () => q.evaluate(naTela('.dev .sis-volume'));
    const up = await q.evaluate(() => window.grfMotor.clicar?.('volume+'));
    ok(up?.alvo === 'volume+', 'o clique em volume+ no modelo não achou o botão: ' + JSON.stringify(up));
    await q.waitForTimeout(150);
    ok(await vis(), 'volume+: o aviso de volume não apareceu');
    await q.waitForTimeout(1050);
    ok(await vis(), 'o aviso de volume sumiu antes de 1,5 s');
    await q.waitForTimeout(1000);
    ok(!(await vis()), 'o aviso de volume não sumiu depois de 1,5 s');
    const dn = await q.evaluate(() => window.grfMotor.clicar('volume-'));
    ok(dn?.alvo === 'volume-' && dn.y > up.y, 'volume- abaixo do volume+: ' + JSON.stringify([up, dn]));
    const lat = await q.evaluate(() => window.grfMotor.clicar('lateral'));
    // o botão de ação fica acima do volume e não faz nada (não é um dos comportamentos)
    const ilha0 = await q.evaluate(() => document.querySelector('.dev .ip-island').className);
    const ac = await q.evaluate(() => window.grfMotor.clicar('acao'));
    ok(lat?.alvo === 'lateral' && lat.x > up.x && ac && ac.y < up.y, 'lateral à direita, ação acima do volume: ' + JSON.stringify([up, lat, ac]));
    ok(ac.alvo !== 'acao' && !(await q.$('.dev [data-peca="acao"], .dev .sis-aviso')), 'o botão de ação não devia ter área nem aviso: ' + JSON.stringify(ac));
    await q.waitForTimeout(150);
    ok(await q.evaluate((c) => document.querySelector('.dev .ip-island').className === c, ilha0), 'o botão de ação mudou a ilha');
    await q.waitForTimeout(400);
    ok(await q.evaluate(() => { const e = document.querySelector('.dev .scr-off'); return !!e && +getComputedStyle(e).opacity > 0.9; }), 'lateral: a tela não apagou');
    await q.mouse.click(lat.x, lat.y); await q.waitForTimeout(700);
    ok(await q.evaluate(() => !document.querySelector('.dev .scr-off')), 'lateral de novo: a tela não acendeu');
    await noLeftovers(q);
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// a tela apagada pelo lateral e acesa por fora (o lightUp da 2.6 tira todo .scr-off):
// o lateral segue o que está na tela, um clique só apaga de novo
await test('iPhone: lateral apaga com um clique depois de a tela acender por fora', async () => {
  const q = await motorAmostra();
  const apagada = () => q.evaluate(() => { const e = document.querySelector('.dev .scr-off'); return !!e && +getComputedStyle(e).opacity > 0.9; });
  try {
    await q.evaluate(() => window.grfMotor.clicar('lateral')); await q.waitForTimeout(400);
    ok(await apagada(), 'lateral: a tela não apagou');
    await q.evaluate(() => lightUp(devEl)); await q.waitForTimeout(700);
    ok(await q.evaluate(() => !document.querySelector('.dev .scr-off')), 'o lightUp não acendeu a tela');
    await q.evaluate(() => window.grfMotor.clicar('lateral')); await q.waitForTimeout(400);
    ok(await apagada(), 'depois de acender por fora, um clique no lateral não apagou a tela');
    await q.evaluate(() => window.grfMotor.clicar('lateral')); await q.waitForTimeout(700);
    ok(await q.evaluate(() => !document.querySelector('.dev .scr-off')), 'lateral de novo: a tela não acendeu');
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('iPhone: botões no lugar depois de girar', async () => {
  const q = await motorAmostra();
  const assentar = () => q.waitForFunction(() => !document.querySelector('.dev.motor-girando'), null, { timeout: 8000 }).then(() => q.waitForTimeout(400));
  try {
    // as áreas saem da pose de agora: nunca refeitas no meio do giro
    await q.evaluate(() => { const b = document.querySelector('.dev .sis-botoes'); window.__areas = []; new MutationObserver(() => window.__areas.push(document.querySelector('.dev').classList.contains('motor-girando'))).observe(b, { childList: true }); });
    for (const pose of ['deitado', 'em pé']) {
      await q.click('#rotateBtn'); await q.waitForTimeout(100);
      ok(await q.evaluate(() => !!document.querySelector('.dev.motor-girando')), `${pose}: o giro não começou`);
      await assentar();
      const r = await q.evaluate(() => ['volume+', 'volume-', 'lateral'].map((n) => window.grfMotor.clicar(n)?.alvo));
      ok(r[0] === 'volume+' && r[1] === 'volume-' && r[2] === 'lateral', `${pose}: as áreas dos botões não acompanharam o giro: ` + JSON.stringify(r));
      // o lateral apagou a tela: acende de novo
      await q.evaluate(() => window.grfMotor.clicar('lateral')); await q.waitForTimeout(500);
      ok(await q.evaluate(() => !document.querySelector('.dev .scr-off')), `${pose}: a tela não acendeu`);
    }
    ok(await q.evaluate(() => !window.__areas.includes(true)), 'as áreas dos botões foram refeitas no meio do giro: ' + JSON.stringify(await q.evaluate(() => window.__areas)));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// a placa cai no meio do giro: o app volta à 2.6 com a barra inteira
await test('iPhone: motor cai no meio do giro e a barra volta inteira', async () => {
  const q = await motorAmostra();
  try {
    const ih0 = await q.evaluate(() => document.querySelector('.dev iframe').contentWindow.innerHeight);
    await rolarSite(q, 600); await q.waitForTimeout(500);
    ok(await q.evaluate(() => document.querySelector('.dev .ios-safari').classList.contains('compacta')), 'a barra não encolheu');
    await q.click('#rotateBtn'); await q.waitForTimeout(150);
    ok(await q.evaluate(() => !!document.querySelector('.dev.motor-girando')), 'o giro não começou');
    await q.evaluate(() => document.querySelector('.dev .motor-host').dispatchEvent(new CustomEvent('motor:perdido', { detail: 'teste' })));
    await q.waitForTimeout(2500);
    const r = await q.evaluate(() => { const b = document.querySelector('.dev .ios-safari'); return { compacta: b.classList.contains('compacta'), largura: b.querySelector('.addr').style.width, sis: document.querySelectorAll('.sis-iphone, .sis-botoes, .sis-inicio').length, motor: motor3d === null }; });
    ok(!r.compacta && !r.largura && !r.sis && r.motor, 'depois da queda devia voltar a barra inteira, sem o sistema: ' + JSON.stringify(r));
    // deitado na 2.6, a tela é outra; em pé de novo, o site tem a altura de antes
    await q.click('#rotateBtn'); await q.waitForTimeout(1600);
    const ih1 = await q.evaluate(() => document.querySelector('.dev iframe').contentWindow.innerHeight);
    ok(ih1 === ih0, `em pé de novo, a altura do site devia voltar a ${ih0}: ${ih1}`);
    ok(!q.errors.filter((e) => !/motor 3D/.test(e)).length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
await test('iPhone: ilha mostra carregando', async () => {
  const srv2 = await serve(SITE, 4805);
  const q = await motorAmostra();
  try {
    // registra cada mudança da ilha e o load do iframe, no tempo da página
    await q.evaluate(() => {
      const i = document.querySelector('.dev .ip-island'), f = document.querySelector('.dev iframe'), t0 = performance.now();
      window.__ilha = [];
      new MutationObserver(() => window.__ilha.push([Math.round(performance.now() - t0), i.classList.contains('carregando')])).observe(i, { attributes: true, attributeFilter: ['class'] });
      f.addEventListener('load', () => window.__ilha.push([Math.round(performance.now() - t0), 'load']));
    });
    ok(await q.evaluate(() => !document.querySelector('.dev .ip-island').classList.contains('carregando')), 'parado, a ilha não devia estar carregando');
    for (const destino of ['outra página do site', 'site de outro domínio']) {
      await q.evaluate(() => (window.__ilha.length = 0));
      if (destino === 'outra página do site') await q.evaluate(() => nav(new URL('cardapio.html', document.querySelector('.dev iframe').contentWindow.location.href).href));
      else { await q.fill('#urlInput', 'http://127.0.0.1:4805/'); await q.press('#urlInput', 'Enter'); }
      await q.waitForFunction(() => window.__ilha.some((e) => e[1] === 'load'), null, { timeout: 10000 });
      await q.waitForTimeout(300);
      const l = await q.evaluate(() => window.__ilha.slice());
      const iLoad = l.findIndex((e) => e[1] === 'load'), liga = l.findIndex((e) => e[1] === true), fim = l[l.length - 1];
      console.log(`      ${destino}: ${JSON.stringify(l)}`);
      ok(liga >= 0 && liga < iLoad, `${destino}: a ilha devia ganhar .carregando antes do load: ` + JSON.stringify(l));
      ok(fim[1] === false || (fim[1] === 'load' && l.slice(0, iLoad).reverse().find((e) => e[1] !== 'load')?.[1] === false), `${destino}: a ilha devia parar no load: ` + JSON.stringify(l));
      ok(await q.evaluate(() => !document.querySelector('.dev .ip-island').classList.contains('carregando')), `${destino}: ficou carregando depois do load`);
    }
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); srv2.close(); }
});
// arrasta a barrinha 120 px para cima e espera a tela de início
const paraOInicio = async (q) => {
  const b = await q.locator('.dev .ios-home').boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await q.mouse.move(x, y); await q.mouse.down();
  for (let i = 1; i <= 12; i++) { await q.mouse.move(x, y - i * 10); await q.waitForTimeout(16); }
  await q.mouse.up(); await q.waitForTimeout(700);
  ok(await q.evaluate(`${naTela('.dev .sis-inicio')} && !${naTela('.dev iframe')}`), 'não foi para a tela de início');
};
await test('iPhone: apresentação exportada da tela de início mostra o site', async () => {
  const q = await motorAmostra();
  try {
    await rolarSite(q, 600); await q.waitForTimeout(500);
    ok(await q.evaluate(() => document.querySelector('.dev .ios-safari').classList.contains('compacta')), 'a barra não encolheu antes de exportar');
    await paraOInicio(q);
    await q.click('#sidePresent'); await q.waitForTimeout(300);
    const f = await download(q, () => q.click('#prFile'));
    ok(await q.evaluate(`${naTela('.dev .sis-inicio')} && document.querySelector('.dev').classList.contains('sis-em-inicio')`), 'exportar tirou o app da tela de início');
    const r = await page({ viewport: { width: 390, height: 844 } });
    await r.goto('file://' + f); await r.waitForTimeout(1500);
    const v = await r.evaluate(`({ sobra: [...document.querySelectorAll('.sis-em-inicio, .sis-inicio, .sis-botoes, .sis-volume, .sis-gira, .sis-iphone, .compacta, .carregando')].map((e) => e.className), site: ${naTela('iframe')}, h1: document.querySelector('iframe')?.contentDocument?.querySelector('h1')?.textContent || '' })`);
    console.log(`      pacote: ${JSON.stringify(v)}`);
    ok(!v.sobra.length && v.site && v.h1, 'o pacote devia mostrar o site, sem o sistema: ' + JSON.stringify(v));
    // o corpo do iPhone (a imagem parada do motor) vai dentro do pacote e abre do disco
    const corpo = await r.evaluate(async () => { const i = document.querySelector('img.motor-parado'); if (!i) return null; if (!i.complete) await new Promise((ok) => (i.onload = i.onerror = ok)); return { w: i.naturalWidth, src: i.getAttribute('src').slice(0, 15) }; });
    console.log(`      corpo no pacote: ${JSON.stringify(corpo)}`);
    ok(corpo?.w > 0 && corpo.src.startsWith('data:image/'), 'o corpo do iPhone não abriu no pacote: ' + JSON.stringify(corpo));
    ok(!r.errors.length, r.errors.join(' | '));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); }
});
// apresentação exportada no meio do giro: a cópia do aparelho espera o giro acabar
// (sem .motor-girando nem matrix3d na tela) e o corpo vai junto e abre do disco
await test('motor: apresentação exportada no meio do giro sai parada e com o corpo', async () => {
  const q = await motorAmostra();
  try {
    // o giro começa quando a última página é lida: a cópia do aparelho vem logo depois
    await q.evaluate(() => {
      const ler = readFile, ultima = active.root + active.pages.slice(0, PKG_MAX_PAGES).at(-1);
      window.__giro = null;
      window.readFile = async (u, f) => {
        const r = await ler(u, f);
        if (f === ultima && !window.__giro) { document.querySelector('#rotateBtn').click(); await new Promise((ok) => requestAnimationFrame(ok)); window.__giro = !!document.querySelector('.dev.motor-girando'); }
        return r;
      };
    });
    const f = await download(q, () => q.evaluate(() => { buildPackage(); }));
    ok(await q.evaluate(() => window.__giro), 'o giro não começou durante a exportação');
    const r = await page({ viewport: { width: 1000, height: 900 } });
    await r.goto('file://' + f); await r.waitForTimeout(1500);
    const v = await r.evaluate(async () => {
      const i = document.querySelector('img.motor-parado');
      if (i && !i.complete) await new Promise((ok) => (i.onload = i.onerror = ok));
      return { girando: document.querySelectorAll('.motor-girando, .motor-sombra').length, matrix: [...document.querySelectorAll('.screen')].filter((s) => /matrix3d/.test(s.style.transform) || s.style.visibility).length, corpo: i ? { w: i.naturalWidth, hidden: i.hidden } : null };
    });
    console.log(`      pacote: ${JSON.stringify(v)}`);
    ok(!v.girando && !v.matrix, 'o pacote saiu no meio do giro: ' + JSON.stringify(v));
    ok(v.corpo?.w > 0 && !v.corpo.hidden, 'o corpo do iPhone não abriu no pacote: ' + JSON.stringify(v));
    ok(!r.errors.length, r.errors.join(' | '));
    ok(!q.errors.length, q.errors.join(' | '));
    await r.context().close();
  } finally { await q.context().close(); }
});
await test('iPhone: navegar da tela de início volta ao site', async () => {
  const srv2 = await serve(SITE, 4806);
  const q = await motorAmostra();
  const noSite = () => q.evaluate(`[${naTela('.dev iframe')}, !${naTela('.dev .sis-inicio')}, !document.querySelector('.dev').classList.contains('sis-em-inicio'), !/scale|translate/.test(document.querySelector('.dev .scr-in').style.cssText)]`);
  try {
    // R recarrega o site: volta a ele
    await paraOInicio(q);
    await q.evaluate(() => document.activeElement?.blur());
    await q.keyboard.press('r'); await q.waitForTimeout(1500);
    const b = await noSite();
    ok(b.every(Boolean), 'R na tela de início: o site devia aparecer: ' + JSON.stringify(b));
    // outro endereço
    await paraOInicio(q);
    await q.fill('#urlInput', 'http://127.0.0.1:4806/'); await q.press('#urlInput', 'Enter');
    await q.waitForFunction(() => document.querySelector('.dev iframe').dataset.ext?.startsWith('http://127.0.0.1:4806'), null, { timeout: 10000 });
    await q.waitForTimeout(1200);
    const a = await noSite();
    ok(a.every(Boolean), 'outro endereço na tela de início: o site devia aparecer: ' + JSON.stringify(a));
    // o ícone é o do site novo
    await paraOInicio(q);
    const nome = await q.evaluate(() => [document.querySelector('.dev .sis-nome').textContent, document.querySelector('.dev .sis-icone').textContent, document.querySelector('.dev .addr').value]);
    console.log(`      ícone depois de navegar: ${JSON.stringify(nome)}`);
    // outro domínio: sem acesso ao título, o nome vem do endereço
    ok(nome[2] === '127.0.0.1:4806' && nome[0] === '127' && nome[1] === '1', 'o ícone devia ser o do site novo: ' + JSON.stringify(nome));
    ok(!q.errors.length, q.errors.join(' | '));
  } finally { await q.context().close(); srv2.close(); }
});
await test('sem erros no console durante tudo', async () => { ok(!p.errors.length, p.errors.slice(0, 5).join(' | ')); });

await browser.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
const fail = results.filter(r => !r[0]);
console.log(`\n${results.length - fail.length} de ${results.length} testes passaram${fail.length ? ` · ${fail.length} falharam` : ''}.`);
process.exit(fail.length ? 1 : 0);
