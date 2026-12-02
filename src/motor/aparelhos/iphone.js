// GR Frames · iPhone 18 Pro e Pro Max no motor 3D.
// O corpo é o modelo 3D do iPhone 17 Pro (Ranguel, CC BY, ver app/CREDITOS.md),
// que tem as mesmas medidas e botões do 18 Pro. O Pro Max é o mesmo modelo em
// escala MODELS.iphone.max.k: o CSS (zoom do .ip-body) amplia o lugar dele.
// As contas de cor são as mesmas das molduras de foto da 2.6
// (tools/render/gerar-iphone.mjs, que importa CORES e antenna daqui).
//
// Nós do GLB (npx gltf-transform inspect app/assets/modelos/iphone-17-pro.glb):
//   tela: nó Object_23, malha Object_18, material "OLED" (a tela acesa). Por cima
//   dela há o vidro (Object_21, material "Glass") e, por dentro, a ilha e uma peça
//   clara (Object_8, material "material"): tudo isso cai dentro do recorte.
//   corpo: "Anodized_aluminum" (aro e traseira), faixas de antena "Plastic_antena",
//   borda preta "Display_Frame".
//   botões: o GLB não tem nó à parte para eles; são parte da malha do aro (nó
//   Object_4, malha Object_0, "Anodized_aluminum"). As caixas de PECAS foram
//   medidas nos vértices dessa malha que saem da face do aro (|x| > 0,03595 m),
//   no espaço da cena do GLB (tools/.tmp/botoes.mjs): de frente, o lado +x fica à
//   esquerda (ação, volume + e volume −) e o -x à direita (lateral). O Controle da
//   Câmera é rente ao aro e não sai da face, então não entra.
// Sem three.js aqui: este arquivo também roda no Node (gerador das molduras).

// cores do acabamento: as mesmas de DEVICES.iphone (swatch), em src/app.js
export const CORES = {
  Silver: '#dbdbd9',
  Black: '#1d1d1f',
  Glacier: '#97a4b5',
  Burgundy: '#5e2a33',
  'Cosmic Orange': '#f0894f',
  'Deep Blue': '#3c4356',
};

// faixa de antena: o mesmo tom, um pouco mais escuro e menos saturado, com brilho
// quase de metal (como o aro em volta). Clara demais, parece listra colada.
export const antenna = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  return '#' + [r, g, b].map((v) => Math.round((v + (l - v) * 0.25) * 0.88).toString(16).padStart(2, '0')).join('');
};

// metal e rugosidade da antena: os do gerar-iphone.mjs
export const ANTENA = { metalness: 0.85, roughness: 0.55 };

// botões do aro: caixa [mín, máx] em metros, espaço da cena do GLB (ver acima)
export const PECAS = {
  acao: { caixa: [[0.03595, 0.03742, -0.00135], [0.03655, 0.04407, 0.00145]] },
  'volume+': { caixa: [[0.03595, 0.02114, -0.00135], [0.03655, 0.03204, 0.00145]] },
  'volume-': { caixa: [[0.03595, 0.00696, -0.00135], [0.03655, 0.01784, 0.00145]] },
  lateral: { caixa: [[-0.03655, 0.01059, -0.00135], [-0.03595, 0.0286, 0.00145]] },
};

export const IPHONE = {
  id: 'iphone',
  glb: 'modelos/iphone-17-pro.glb', // relativo ao motor (assets/)
  // recorte: a tela (com os furos da ilha e da câmera preenchidos) sai
  // transparente, como o vão da moldura de foto; o site, a ilha e as barras do
  // HTML aparecem por baixo. bordaDeBaixo: a faixa de antena de baixo sobe ~0,1 mm
  // para dentro da borda preta e fazia um degrau claro no meio (a 2.6.3 tirou o
  // degrau da foto). Aqui a borda fica preta até 0,1 mm abaixo da borda de baixo
  // do Display_Frame: medido na imagem a 2×, é onde o aro começa nas colunas sem
  // degrau (com 0 e 0,05 mm o degrau ainda aparece; com 0,1 mm, nenhuma coluna).
  tela: { no: 'OLED', recorte: true, bordaDeBaixo: { material: 'Display_Frame', alem: 0.0001 } },
  // a caixa do modelo (com a folga do render.ts) ocupa o host inteiro, como a
  // foto de 1339 × 2724 esticada em 446,7 × 911,48 px pelo CSS da .ip-photo
  esticar: true,
  pecas: PECAS,
  cores: Object.keys(CORES),
  materiais(fin) {
    const hex = CORES[fin] || CORES.Silver;
    return {
      Anodized_aluminum: { color: hex },
      Plastic_antena: { color: antenna(hex), ...ANTENA },
    };
  },
};
