// mede o vidro do seletor de aparelhos: quanto do caminho ele percorreu a cada instante
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const dir = process.argv[2] || '../GRB/frames';
const srv = await serve(dir, 4819);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: process.env.GPU_ARGS.split(' ') });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('http://localhost:4819/'); await p.waitForTimeout(2000);
const r = await p.evaluate(async () => {
  const drop = document.querySelector('#deviceSeg .lg-drop'), seg = document.querySelector('#deviceSeg');
  const x = () => drop.getBoundingClientRect().left;
  const target = seg.querySelector('[data-device="android"]');
  const x0 = x(); const samples = [];
  const t0 = performance.now(); target.click();
  await new Promise(res => { const tick = () => { const t = performance.now() - t0; samples.push([Math.round(t), x()]); t < 700 ? requestAnimationFrame(tick) : res(); }; requestAnimationFrame(tick); });
  const x1 = samples.at(-1)[1], pct = s => Math.round(100 * (s[1] - x0) / (x1 - x0));
  const at = ms => pct(samples.find(s => s[0] >= ms) || samples.at(-1));
  const reach = p => (samples.find(s => pct(s) >= p) || [null])[0];
  return { '50ms': at(50) + '%', '100ms': at(100) + '%', '150ms': at(150) + '%', '50% em': reach(50) + 'ms', '90% em': reach(90) + 'ms', '99% em': reach(99) + 'ms' };
});
console.log(dir.includes('originais') ? 'antes ' : 'depois', JSON.stringify(r));
await b.close(); srv.close();
