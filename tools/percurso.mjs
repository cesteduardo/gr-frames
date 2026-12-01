// GR Frames · roda o percurso de 60 s num Chromium e grava o relatório.
// node tools/percurso.mjs [pasta do app=app] [saida.json]
// GPU de verdade: rode no seu computador (Chrome com aceleração). Aqui, sem placa
// de vídeo, CHROMIUM_GL=swiftshader usa o modo software (tempos não comparáveis).
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { serve } from './serve.mjs';

const dir = path.resolve(process.argv[2] || 'app');
const outFile = process.argv[3] || 'percurso.json';
const port = 4860;
const srv = await serve(dir, port);
// CHROMIUM_GL=swiftshader: GL em software; =vulkan: Vulkan em software, que dá WebGPU
// com tela (use com PALCO=gpu e um X virtual: xvfb-run, HEADLESS=0)
const gl = process.env.CHROMIUM_GL;
const sw = gl === 'swiftshader';
const vk = gl === 'vulkan';
const browser = await chromium.launch({
  headless: process.env.HEADLESS !== '0',
  args: ['--enable-unsafe-webgpu', ...(vk ? ['--enable-features=Vulkan', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader'] : sw ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist']), '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...(process.env.GPU_ARGS || '').split(' ').filter(Boolean)],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
const errors = [];
// experimento: CSS a mais só neste percurso (EXP_CSS="seletor{...}"), para medir o peso de um efeito
if (process.env.EXP_CSS)
  await page.addInitScript((css) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }), process.env.EXP_CSS);
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${port}/?percurso${process.env.PALCO ? '&palco=' + process.env.PALCO : ''}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.grfPercurso?.done, null, { timeout: 180000, polling: 1000 });
const res = await page.evaluate(() => window.grfPercurso.result);
res.errors = errors;
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
const f = res.frames, g = res.gpu;
console.log(`quadros: média ${f.avg} ms · p99 ${f.p99} ms · máx ${f.max} ms · acima de 16,7 ms: ${f.over16}/${f.n}`);
console.log(`GPU: ${g.n ? `média ${g.avg} ms · p99 ${g.p99} ms · máx ${g.max} ms` : 'sem medida'}`);
console.log(`quadros longos do processador: ${res.longFrames} · ${res.longFramesMs.total} ms no total, ${res.longFramesMs.script} ms de script, ${res.longFramesMs.styleLayout} ms de estilo, layout e pintura`);
for (const s of res.steps) console.log(`  ${String(s.at).padStart(6)} ms  ${s.step} (${s.frames} quadros)`);
console.log('piores quadros longos:', res.longFramesTop.slice(0, 8).map((l) => `${l.duration} ms (script ${l.scriptMs}, estilo/layout ${l.styleLayoutMs}) @${l.at} ${l.script}`).join(' | '));
if (errors.length) console.log('erros:', errors.join(' | '));
await browser.close();
srv.close();
