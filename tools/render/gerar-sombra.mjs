// GR Frames · assa a sombra do iPhone numa imagem (app/assets/frames/iphone-sombra*.webp).
// node tools/render/gerar-sombra.mjs   (depois de gerar-iphone.mjs)
// Antes a sombra era um filter: drop-shadow() vivo na foto do aparelho, e o
// navegador refazia os dois desfoques a cada quadro do giro e da troca. Aqui o
// mesmo drop-shadow é desenhado uma vez, a partir do contorno da foto, e vira
// uma camada de fundo comum (ver .ip-photo em src/style.css).
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { serve } from '../serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const frames = path.resolve(here, '../../app/assets/frames');
// medidas da .ip-photo no CSS (px) e a folga em volta, onde a sombra cabe
const W = 446.7, H = 911.48, PAD = 80, SCALE = 2;
const SHADOWS = {
  // em pé: luz de cima; deitado, o corpo gira -90° e a sombra local vai para a esquerda
  'iphone-sombra.webp': [[0, 1, 1.5, 0.22], [0, 22, 26, 0.2]],
  'iphone-sombra-deitado.webp': [[-1, 0, 1.5, 0.22], [-22, 0, 26, 0.2]],
};

const server = await serve(frames, 4931);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
await page.goto('http://localhost:4931/iphone-silver.webp');
for (const [file, shadows] of Object.entries(SHADOWS)) {
  const data = await page.evaluate(async ({ W, H, PAD, SCALE, shadows }) => {
    const img = new Image();
    img.src = '/iphone-silver.webp';
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round((W + PAD * 2) * SCALE);
    c.height = Math.round((H + PAD * 2) * SCALE);
    const g = c.getContext('2d');
    g.scale(SCALE, SCALE);
    g.filter = shadows.map(([x, y, b, a]) => `drop-shadow(${x}px ${y}px ${b}px rgba(0,0,0,${a}))`).join(' ');
    g.drawImage(img, PAD, PAD, W, H);
    // a foto em si sai: fica só a sombra (a foto vem por cima, na outra camada)
    g.filter = 'none';
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(img, PAD, PAD, W, H);
    return c.toDataURL('image/webp', 0.85);
  }, { W, H, PAD, SCALE, shadows });
  const buf = Buffer.from(data.split(',')[1], 'base64');
  fs.writeFileSync(path.join(frames, file), buf);
  console.log(file, Math.round(buf.length / 1024) + ' KB');
}
await browser.close();
server.close();
