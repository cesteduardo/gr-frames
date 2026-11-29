// atalhos (?) e menu de resolução: abrir, fechar, reabrir no meio da saída; nada pode ficar preso
import { chromium, firefox } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4822);
for (const [n, t, o] of [['chromium', chromium, { executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') }], ['firefox', firefox, { executablePath: process.env.FF }]]) {
  const b = await t.launch(o); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4822/'); await p.waitForTimeout(1500);
  await p.evaluate(() => openSample()); await p.waitForTimeout(2000);
  const st = () => p.evaluate(() => { const k = document.getElementById('keys'), r = document.getElementById('resMenu'); return { keys: k.hasAttribute('hidden') ? 'fechado' : 'aberto', keysOp: getComputedStyle(k.querySelector('.keys__box')).opacity, res: r.hasAttribute('hidden') ? 'fechado' : 'aberto', resOp: getComputedStyle(r).opacity, anims: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('#keys,#resMenu')).length }; });
  const out = {};
  await p.mouse.click(1500, 600);
  await p.keyboard.press('?'); await p.waitForTimeout(400); out.abre = await st();
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); out.fecha = await st();
  await p.keyboard.press('?'); await p.waitForTimeout(30); await p.keyboard.press('Escape'); await p.waitForTimeout(40); await p.keyboard.press('?'); await p.waitForTimeout(400); out.reabreNoMeio = await st();
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.click('#deviceSeg [data-device="macbook"]'); await p.waitForTimeout(1800);
  await p.click('#scaleBtn'); await p.waitForTimeout(400); out.resAbre = await st();
  await p.click('#scaleBtn'); await p.waitForTimeout(400); out.resFechaNoBotao = await st();
  await p.click('#scaleBtn'); await p.waitForTimeout(300); await p.click('#resMenu [data-w]:not(.on)'); await p.waitForTimeout(1500); out.resEscolhe = await st();
  out.escolheuRes = await p.evaluate(() => deskRes('macbook')[0]);
  const ok = out.abre.keys === 'aberto' && out.abre.keysOp === '1' && out.fecha.keys === 'fechado' && out.reabreNoMeio.keys === 'aberto' && out.reabreNoMeio.keysOp === '1' && out.resAbre.res === 'aberto' && out.resAbre.resOp === '1' && out.resFechaNoBotao.res === 'fechado' && out.resEscolhe.res === 'fechado';
  console.log(n, ok ? 'ok' : 'PROBLEMA', JSON.stringify(out), 'erros:', errs);
  await b.close();
}
srv.close();
