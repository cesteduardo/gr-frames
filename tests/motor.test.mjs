// Testes das funções puras do motor 3D: node --test tests/motor.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FRENTE, lerpPose, quadMatrix3d, voltadoParaFrente } from '../src/motor/pose.js';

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
