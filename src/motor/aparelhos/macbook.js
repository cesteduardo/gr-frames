// GR Frames · MacBook Pro 14" no motor 3D (Fase 2, só com ?mac=3d).
// O corpo é o modelo "2021 Macbook Pro 14" (M1 Pro / M1 Max)" de akshatmittal
// (Sketchfab, CC BY, ver app/CREDITOS.md), o mesmo arquivo do projeto mok, sem
// mudança (já vem com meshopt e texturas KTX2, 1,3 MB).
//
// Nós do GLB (nomes embaralhados; node tools/.tmp/mac-nos.mjs lista a árvore):
//   Sketchfab_model > USDRoot (escala 0,01) > tracking_node_placeholder, com dois grupos:
//   tampa BLWpxSqmmLNyfOl: no modelo ela está aberta a ~110° (a tela inclinada
//     19,9° para trás). Dentro dela:
//     tela: nó abgVijaHVNRUvcc, material UpOvKwLUUXPmnPU (branco, emissivo 1): o
//       painel aceso, 303,5 × 196,0 mm (razão 1,548; a .mb-screen tem 1,540).
//     vidro e borda preta: fiqlelggeOoTUAw (SELuppcPLrlTpBi), JtnJKXAEPaOoepM
//       (lbGSuJJwEsUTzIm) e a borda de borracha NhThIZELXlNUoIr (mpJhsaJJZPPWMEX).
//     alumínio da tampa: zlRXoydEgBQgFUa, material zqeFZcIteZtOShc.
//     dobradiça: ehiyYGFzDbgxhiD (LJSCtLIrHNHZnIH), o cilindro de 208 mm no pé
//       da tampa; o eixo passa pelo centro dela (y −5,5 mm, z −115,3 mm na cena
//       do GLB), na direção x.
//     câmera: FnbkdmFKVeCCxTX e o grupo lLOSixszvaKxbYb (lentes), no entalhe.
//   base kLmxbAbySfQoEaw: alumínio hPcehRUjcLAosED (o casco), trackpad
//     NWErafhynAfYQEz (pZbDFXVUkfRwjmQ), fundo e laterais escuras BMKLbAPYqPmfArt,
//     teclado (zWLcvvnJhbcTEtJ, IlNnjEDxsExlBOr, NQXltfOcKPZPQdI) e grades dos
//     alto-falantes (SKOFticEGTqECbB, com textura).
//
// Enquadramento: o MacBook da 2.6 é desenhado em CSS como numa foto de frente da
// Apple: a tampa em pé e a base mais larga que ela (1842 contra 1556 px), porque a
// frente da base está mais perto da câmera. Aqui é igual: câmera em perspectiva,
// olhando reto para a tela (a tela sai um retângulo), na altura da base (o teclado
// fica de lado, só a frente da base aparece), a 1,43 m da tela. Com isso a base
// sai 1,18× mais larga que a tampa, como no CSS. A tela do modelo cai exatamente
// no retângulo da .mb-screen (o motor estica 0,5% na altura: a razão do painel do
// modelo é 1,548, a da tela do app 1,540).
// Sem three.js aqui (roda no Node nos testes).
import { FRENTE } from '../pose.js';

// as cores de DEVICES.macbook.finishes (src/app.js), m0 (mais escura) a m3
export const ACABAMENTOS = {
  Prateado: { m0: '#8d8f93', m1: '#b8babd', m2: '#dcdde0', m3: '#f2f2f3' },
  'Preto espacial': { m0: '#141416', m1: '#26272a', m2: '#3a3b3f', m3: '#5c5d61' },
};

// folga do host em volta da caixa do .macbook (1842 × 1136): o modelo passa um
// pouco da caixa do CSS (até ~3 px em cima e ~14 px embaixo) e não pode ser cortado
const FOLGA = 40;

export const MACBOOK = {
  id: 'macbook',
  glb: 'modelos/macbook-pro-14.glb', // relativo ao motor (assets/)
  // recorte: o painel sai transparente; o site (a .mb-screen, com o entalhe e a
  // barra de menus do app) aparece por baixo
  tela: { no: 'abgVijaHVNRUvcc', recorte: true },
  // a tampa gira no eixo da dobradiça: lid 1 = em pé (90° da base), lid 0 = fechada
  tampa: { no: 'BLWpxSqmmLNyfOl', dobradica: 'ehiyYGFzDbgxhiD', base: 'kLmxbAbySfQoEaw' },
  // a tela fica deitada (o lado maior na horizontal), não em pé como no iPhone
  paisagem: true,
  // câmera em perspectiva: distância da tela (m) e altura do olho acima do fundo
  // do aparelho (m). A base tem 13 mm; o olho fica 4,3 mm abaixo do teclado, que
  // assim não aparece (de cima, ele apareceria como uma faixa)
  perspectiva: { distancia: 1.43, altura: 0.0087 },
  // o host (px CSS) e onde a tela do modelo cai nele: o retângulo da .mb-screen
  // (165, 24, 1512 × 982 no .macbook) mais a folga
  quadro: { w: 1842 + 2 * FOLGA, h: 1136 + 2 * FOLGA, tela: [165 + FOLGA, 24 + FOLGA, 1512, 982] },
  folga: FOLGA,
  // a alça que arrasta a tampa (src/motor/palco3d.js): a faixa acima da borda de
  // cima da tela, com `altura` px do host (a moldura de 24 px acima da tela e os 40
  // da folga: ~6% da tampa) e `lado` px além da tela de cada lado (a tampa de CSS
  // tem 1556 px, a tela 1512)
  alca: { altura: 24 + FOLGA, lado: 22 },
  // a imagem parada a até 2× (3844 × 2432 px): o MacBook aparece com menos da
  // metade disso na tela; a 3× seria uma canvas de 21 milhões de pixels
  densidadeMax: 2,
  poses: {
    aberto: { ...FRENTE, lid: 1 },
    fechado: { ...FRENTE, lid: 0 },
  },
  cores: Object.keys(ACABAMENTOS),
  // o alumínio (tampa, base e trackpad) em m2; a dobradiça e o fundo em m0
  materiais(fin) {
    const c = ACABAMENTOS[fin] || ACABAMENTOS.Prateado;
    return {
      zqeFZcIteZtOShc: { color: c.m2 },
      hPcehRUjcLAosED: { color: c.m2 },
      pZbDFXVUkfRwjmQ: { color: c.m2 },
      LJSCtLIrHNHZnIH: { color: c.m0 },
      BMKLbAPYqPmfArt: { color: c.m0 },
    };
  },
};
