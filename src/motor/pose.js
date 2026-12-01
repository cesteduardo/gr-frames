// Funções puras do motor 3D: pose, interpolação e a matriz CSS que leva o iframe
// à tela do modelo. Sem three.js, sem DOM.

// Pose: ângulos em graus; lid 0..1 (tampa do Mac, 1 = aberta); fold 0..1 (Duo, 1 = aberto).
export const FRENTE = Object.freeze({ yaw: 0, pitch: 0, roll: 0, land: false, lid: 1, fold: 1 });

const mix = (a, b, t) => a + (b - a) * t;
// interpola ângulos pelo caminho mais curto (de 350 a 10 passa por 0)
const mixAngulo = (a, b, t) => a + (((b - a + 540) % 360 + 360) % 360 - 180) * t;

// out: objeto reaproveitado (o motor passa o mesmo a cada quadro, sem criar outro)
export function lerpPose(a, b, t, out = {}) {
  out.yaw = mixAngulo(a.yaw, b.yaw, t);
  out.pitch = mixAngulo(a.pitch, b.pitch, t);
  out.roll = mixAngulo(a.roll, b.roll, t);
  out.land = t > 0.5 ? b.land : a.land;
  out.lid = mix(a.lid, b.lid, t);
  out.fold = mix(a.fold, b.fold, t);
  return out;
}

// Resolve A·x = b (n×n) por eliminação de Gauss com pivô parcial.
function resolve(A, b) {
  const n = b.length;
  const M = A.map((l, i) => [...l, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  if (M.some((_, i) => Math.abs(M[i][i]) < 1e-9)) return null; // sistema singular
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

// matrix3d que leva o retângulo (0,0)-(w,h) aos quatro pontos de q (homografia de 4 pontos).
// x' = (a·x + b·y + c) / (g·x + h·y + 1), y' = (d·x + e·y + f) / (g·x + h·y + 1)
export function quadMatrix3d(w, h, q) {
  const origem = [[0, 0], [w, 0], [w, h], [0, h]];
  const destino = [q.tl, q.tr, q.br, q.bl];
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = origem[i], [X, Y] = destino[i];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
  }
  const sol = resolve(A, b);
  if (!sol || !sol.every(Number.isFinite)) return 'none'; // quadrilátero degenerado
  const [a, bb, c, d, e, f, g, hh] = sol;
  // ordem coluna a coluna do matrix3d. Resto numérico (|v| < 1e-12) vira 0: com a
  // câmera ortográfica a tela é um paralelogramo e a perspectiva (g, h) sai ~1e-19;
  // com zero exato o navegador trata a matriz como 2D (camada mais barata)
  const m = [a, d, 0, g, bb, e, 0, hh, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => (Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(12))).join(',')})`;
}

// Verdadeiro se o quadrilátero está no sentido horário na tela (y para baixo), ou seja, o site é visível.
export function voltadoParaFrente(q) {
  const p = [q.tl, q.tr, q.br, q.bl];
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % 4];
    area += x1 * y2 - x2 * y1;
  }
  return area > 0;
}

// curva cubic-bezier(x1, y1, x2, y2) do CSS como função t → valor (0..1), para o
// motor seguir a mesma curva das animações do app (EASE_IO). Newton e, se ele não
// convergir, bisseção.
export function curvaBezier(x1, y1, x2, y2) {
  const ax = 3 * x1 - 3 * x2 + 1, bx = 3 * x2 - 6 * x1, cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1, by = 3 * y2 - 6 * y1, cy = 3 * y1;
  const X = (s) => ((ax * s + bx) * s + cx) * s;
  const Y = (s) => ((ay * s + by) * s + cy) * s;
  const dX = (s) => (3 * ax * s + 2 * bx) * s + cx;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) {
      const e = X(s) - t;
      if (Math.abs(e) < 1e-7) return Y(s);
      const d = dX(s);
      if (Math.abs(d) < 1e-6) break;
      s -= e / d;
      if (s < 0 || s > 1) break;
    }
    let lo = 0, hi = 1;
    s = t;
    for (let i = 0; i < 50; i++) {
      const x = X(s);
      if (Math.abs(x - t) < 1e-7) break;
      if (x < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return Y(s);
  };
}
