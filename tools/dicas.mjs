// dicas: a primeira espera ~0,35 s; a vizinha logo depois abre na hora
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const srv = await serve('../GRB/frames', 4828);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('http://localhost:4828/'); await p.waitForTimeout(1500);
const tips = p.locator('.itog[data-tip]');
const op = i => tips.nth(i).evaluate(e => getComputedStyle(e, '::after').opacity);
const box = async i => { const r = await tips.nth(i).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
await p.mouse.move(...await box(0)); await p.waitForTimeout(120); const a = await op(0); await p.waitForTimeout(500); const b1 = await op(0);
await p.mouse.move(...await box(1)); await p.waitForTimeout(60); const c = await op(1);
console.log(JSON.stringify({ primeira_120ms: a, primeira_620ms: b1, vizinha_60ms: c }));
await b.close(); srv.close();
