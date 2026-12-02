// Testes das funções puras do motor 3D: node --test tests/motor.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FRENTE, lerpPose, quadMatrix3d, voltadoParaFrente, curvaBezier } from '../src/motor/pose.js';

const numeros = (s) => s.match(/matrix3d\((.*)\)/)[1].split(',').map(Number);
const aplica = (m, x, y) => {
  // matrix3d é coluna a coluna: m[0..3] é a primeira coluna
  const w = m[3] * x + m[7] * y + m[15];
  return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w];
};

test('retângulo só deslocado dá translação pura', () => {
  const m = numeros(quadMatrix3d(100, 50, { tl: [10, 20], tr: [110, 20], br: [110, 70], bl: [10, 70] }));
  const esperado = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 20, 0, 1];
  assert.equal(m.length, 16);
  m.forEach((v, i) => assert.ok(Math.abs(v - esperado[i]) < 1e-9, `índice ${i}: ${v}`));
});

test('quadrilátero em perspectiva leva os cantos aos quatro pontos', () => {
  const q = { tl: [0, 0], tr: [200, 20], br: [200, 180], bl: [0, 200] };
  const [w, h] = [100, 50];
  const m = numeros(quadMatrix3d(w, h, q));
  const pares = [[0, 0, q.tl], [w, 0, q.tr], [w, h, q.br], [0, h, q.bl]];
  for (const [x, y, alvo] of pares) {
    const [px, py] = aplica(m, x, y);
    assert.ok(Math.abs(px - alvo[0]) < 1e-6 && Math.abs(py - alvo[1]) < 1e-6, `(${x},${y}) caiu em ${px},${py}`);
  }
});

test('lerpPose pelo caminho mais curto', () => {
  const y = lerpPose({ ...FRENTE, yaw: 350 }, { ...FRENTE, yaw: 10 }, 0.5).yaw;
  assert.ok(Math.abs(y) < 1e-9 || Math.abs(y - 360) < 1e-9, `yaw ${y}`);
});

test('land muda quando t passa de 0,5', () => {
  const b = { ...FRENTE, land: true };
  assert.equal(lerpPose(FRENTE, b, 0.49).land, false);
  assert.equal(lerpPose(FRENTE, b, 0.51).land, true);
});

test('voltadoParaFrente separa o quadrilátero de frente do espelhado', () => {
  const frente = { tl: [0, 0], tr: [100, 0], br: [100, 50], bl: [0, 50] };
  const espelhado = { ...frente, tl: frente.tr, tr: frente.tl };
  assert.equal(voltadoParaFrente(frente), true);
  assert.equal(voltadoParaFrente(espelhado), false);
});

test('quadrilátero degenerado (quatro pontos numa reta) devolve none', () => {
  const q = { tl: [0, 0], tr: [10, 10], br: [20, 20], bl: [30, 30] };
  assert.equal(quadMatrix3d(100, 50, q), 'none');
});

test('curvaBezier segue o cubic-bezier do CSS', () => {
  const ease = curvaBezier(0.25, 0.1, 0.25, 1); // "ease" do CSS
  assert.ok(Math.abs(ease(0.5) - 0.8024033877) < 1e-6, `ease(0,5) = ${ease(0.5)}`);
  const linear = curvaBezier(0, 0, 1, 1);
  for (const t of [0.1, 0.37, 0.9]) assert.ok(Math.abs(linear(t) - t) < 1e-6);
  const io = curvaBezier(0.77, 0, 0.175, 1); // EASE_IO do app
  assert.equal(io(0), 0);
  assert.equal(io(1), 1);
  let ant = 0;
  for (let i = 1; i <= 100; i++) { const v = io(i / 100); assert.ok(v >= ant - 1e-9, `não monótona em ${i}`); ant = v; }
  assert.ok(io(0.25) < 0.1 && io(0.75) > 0.9, `EASE_IO sai e chega devagar: ${io(0.25)}, ${io(0.75)}`);
});

test('paralelogramo (câmera ortográfica) sai sem perspectiva: g e h exatamente 0', () => {
  // retângulo girado 30° e escalado: imagem afim, como a tela do modelo na ortográfica
  const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6), k = 0.9;
  const P = (x, y) => [k * (c * x - s * y) + 300.123, k * (s * x + c * y) + 41.7];
  const m = numeros(quadMatrix3d(402, 874, { tl: P(0, 0), tr: P(402, 0), br: P(402, 874), bl: P(0, 874) }));
  assert.equal(m[3], 0);
  assert.equal(m[7], 0);
  const [x, y] = aplica(m, 402, 874), alvo = P(402, 874);
  assert.ok(Math.abs(x - alvo[0]) < 1e-6 && Math.abs(y - alvo[1]) < 1e-6);
});

// versões de pré-lançamento (3.0.0-a1): o vnum do app.js e o ?v= do build.
// O vnum mora no app.js (script comum, sem export): lido do texto da fonte
const fonte = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const vnum = new Function(fonte('src/app.js').match(/const vnum = [\s\S]*?(?=\nasync function checkUpdate)/)[0] + '\nreturn vnum;')();
test('vnum: a1 < a2 < final, e 2.6.6 < 3.0.0-a1', () => {
  const ordem = ['2.6.5', '2.6.6', '2.10.0', '3.0.0-a1', '3.0.0-a2', '3.0.0-a10', '3.0.0-b1', '3.0.0-rc1', '3.0.0', '3.0.1-a1', '3.0.1'];
  for (let i = 1; i < ordem.length; i++) assert.ok(vnum(ordem[i - 1]) < vnum(ordem[i]), `${ordem[i - 1]} devia ser menor que ${ordem[i]}`);
  assert.equal(vnum('3.0.0-a1'), vnum('3.0.0-a1'));
  assert.ok(vnum(undefined) < vnum('0.0.1'));
});
test('build: o ?v= do index.html troca a versão inteira, com pré-lançamento', () => {
  const re = new Function('return ' + fonte('tools/build.mjs').match(/\.replace\((\/\\\?v=[^/]*\/g),/)[1])();
  const html = '<script src="app.min.js?v=3.0.0-a1"></script><link href="style.min.css?v=2.6.6">';
  assert.equal(html.replace(re, '?v=3.0.0-a2'), '<script src="app.min.js?v=3.0.0-a2"></script><link href="style.min.css?v=3.0.0-a2">');
});

// MacBook Pro 14" (Fase 2): as cores do corpo saem de DEVICES.macbook.finishes (m0 a m3)
const { MACBOOK, ACABAMENTOS } = await import('../src/motor/aparelhos/macbook.js').catch(() => ({}));
test('MACBOOK: as cores m0 a m3 são as de DEVICES.macbook.finishes', () => {
  assert.ok(MACBOOK && ACABAMENTOS, 'src/motor/aparelhos/macbook.js não exporta MACBOOK e ACABAMENTOS');
  const bloco = fonte('src/app.js').match(/macbook: \{\s*name: 'MacBook Pro 14"',\s*finishes: \{([\s\S]*?)\n {6}\},\n {4}\},/)[1];
  const css = {};
  for (const [, nome, corpo] of bloco.matchAll(/(?:"([^"]+)"|(\w+)): \{([^}]*)\}/g).map((m) => [m[0], m[1] || m[2], m[3]]))
    css[nome] = Object.fromEntries([...corpo.matchAll(/(m[0-3]): "(#[0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(Object.keys(css), ['Prateado', 'Preto espacial']);
  assert.deepEqual(ACABAMENTOS, css);
  assert.deepEqual(MACBOOK.cores, ['Prateado', 'Preto espacial']);
  // cada cor pinta o corpo com tons do próprio acabamento, e só com eles
  for (const fin of MACBOOK.cores) {
    const tons = new Set(Object.values(css[fin]));
    const usados = Object.values(MACBOOK.materiais(fin)).map((p) => p.color);
    assert.ok(usados.length >= 2, `${fin}: poucos materiais pintados`);
    for (const c of usados) assert.ok(tons.has(c), `${fin}: ${c} não é m0 a m3`);
  }
  // cor desconhecida cai na primeira
  assert.deepEqual(MACBOOK.materiais('???'), MACBOOK.materiais('Prateado'));
});
test('MACBOOK: aberto de frente (lid 1) e fechado (lid 0)', () => {
  assert.ok(MACBOOK, 'sem MACBOOK');
  assert.deepEqual(MACBOOK.poses.aberto, { ...FRENTE, lid: 1 });
  assert.deepEqual(MACBOOK.poses.fechado, { ...FRENTE, lid: 0 });
  assert.equal(MACBOOK.glb, 'modelos/macbook-pro-14.glb');
  assert.ok(MACBOOK.tela.no && MACBOOK.tampa.no && MACBOOK.tampa.dobradica, 'nós da tela, da tampa e da dobradiça');
  // a tela do modelo cai no retângulo da .mb-screen da 2.6 dentro do host
  const { w, h, tela: [x, y, tw, th] } = MACBOOK.quadro;
  assert.deepEqual([tw, th], [1512, 982]);
  assert.ok(x > 0 && y > 0 && x + tw < w && y + th < h);
});
