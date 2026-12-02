// GR Frames · motor 3D (3.0): desenha um aparelho em WebGPU (ou WebGL2) com three.js.
// Só desenha sob demanda (pose, animar, congelar): sem laço de quadros vivo, a
// canvas não pesa na rolagem do site. Nasce dormindo (canvas escondida); quem
// usa chama acordar() para mostrar. Sem placa de vídeo de verdade, criarMotor
// devolve null e o app fica com o aparelho de CSS da 2.6.
//
// Aparelho = { id, glb, tela: { no, w, h, recorte? }, esticar?, materiais: (fin) => { [material]: props }, poses?, pecas? }
//   glb: relativo a este arquivo (assets/); vazio = aparelho mínimo de teste, só o
//     plano da tela (tela.w × tela.h).
//   tela.recorte: a tela sai transparente, com os furos dela (ilha, câmera)
//     preenchidos, como o vão das molduras de foto da 2.6; o HTML aparece por baixo.
//   tela.bordaDeBaixo: { material, alem }: no trecho reto de baixo, a borda fica
//     preta da tela até a borda de baixo desse material, mais `alem` metros (o
//     evenBottomBezel do render.ts: a antena de baixo não entra na borda).
//   esticar: a caixa do modelo ocupa o host inteiro, nos dois eixos (a moldura de
//     foto da 2.6 também é esticada pelo CSS); senão, a caixa cabe no host.
//   pecas: { [nome]: { no } | { caixa: [[x, y, z], [x, y, z]] } }: botões e outras
//     peças que o sistema do aparelho (src/sistema/) torna clicáveis. no = nó do GLB;
//     caixa = caixa medida no modelo (espaço da cena do GLB), quando o botão não
//     é um nó à parte. cantosDaPeca(nome) devolve onde ela aparece no host.
//   tampa: { no, dobradica, base }: o grupo da tampa (MacBook) gira no eixo x que
//     passa pelo centro do nó `dobradica`, conforme pose.lid (1 = em pé, a 90° da
//     base; 0 = fechada sobre ela). A tela olha para o lado do nó `base`. De frente
//     é sempre lid 1.
//   paisagem: a tela fica com o lado maior na horizontal (sem isso, ele fica em pé).
//   perspectiva: { distancia, altura }: câmera em perspectiva (e não ortográfica),
//     olhando reto para a tela de frente, a `distancia` m dela e com o olho a
//     `altura` m acima do fundo do aparelho. Com `quadro`: { w, h, tela: [x, y, tw, th] }
//     (px de um host de w × h), a tela do modelo cai exatamente nesse retângulo.
//   densidadeMax: densidade máxima da canvas (e da imagem parada) deste aparelho.
import { WebGPURenderer, Scene, Group, Mesh, PlaneGeometry, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, Box3, Vector2, Vector3, Quaternion, Matrix4, BufferGeometry, Float32BufferAttribute, ShapeUtils, NoBlending, DoubleSide } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FRENTE, lerpPose } from './pose.js';
import { carregarEstudio, luzDoRenderizador, luzDaCena } from './estudio.js';

export { FRENTE };
export { IPHONE } from './aparelhos/iphone.js';
export { MACBOOK } from './aparelhos/macbook.js';
export { criarPalco3d, EASE_IO, GIRO_MS } from './palco3d.js';
export { ligarSistemaIphone, limparCloneIphone } from '../sistema/iphone.js';

const GRAU = Math.PI / 180;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cancelada = () => new DOMException('animação cancelada', 'AbortError');
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
const CANTOS = ['tl', 'tr', 'br', 'bl'];

// Placa de vídeo: WebGPU de hardware; senão WebGL2 de hardware; senão null.
// O mesmo teste de software do palco.js (isFallbackAdapter, SwiftShader).
async function acharPlaca() {
  if (navigator.gpu) {
    // no Chrome headless o primeiro pedido pode vir null (ou um adapter que já
    // não serve para pedir o device): mais uma vez, e só
    for (let i = 0; i < 2; i++) {
      if (i) await espera(250);
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) continue;
        if (adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter || /swiftshader/i.test(adapter.info?.vendor + adapter.info?.architecture + adapter.info?.description)) break;
        return { tipo: 'webgpu', device: await adapter.requestDevice({ requiredFeatures: [...adapter.features] }) };
      } catch (e) {
        if (i) console.warn('motor: WebGPU indisponível', e);
      }
    }
  }
  return acharWebgl2();
}

// failIfMajorPerformanceCaveat recusa o WebGL2 de software (SwiftShader, llvmpipe)
function acharWebgl2() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const nome = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // a do teste não fica viva
  return /swiftshader|llvmpipe|softpipe|software/i.test(nome) ? null : { tipo: 'webgl2' };
}

// malhas da tela: pelo nome do nó, do pai ou do material (como o render.ts)
function malhasDaTela(raiz, no) {
  const out = [];
  raiz.traverse((o) => {
    if (o.isMesh && (o.name === no || o.parent?.name === no || [].concat(o.material).some((m) => m.name === no))) out.push(o);
  });
  return out;
}

// caixa no mundo; exata: pelos vértices (a do three transforma a caixa local de
// cada malha e cresce quando a malha está girada, como a tela inclinada do MacBook)
const caixa = (objs, b = new Box3(), exata = false) => {
  b.makeEmpty();
  for (const o of objs) b.expandByObject(o, exata);
  return b;
};

// normal da tela no mundo (soma das normais dos triângulos), para fora do corpo:
// o sentido sai do centro de `corpo` (o aparelho) para a tela. rumo: em vez disso, a
// tela olha para o lado do centro de `rumo` (a base do MacBook: a tampa é fina
// demais, e a dobradiça põe o centro dela na frente da tela)
function normalDaTela(telas, corpo, rumo = null) {
  corpo.updateMatrixWorld(true);
  const n = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3();
  for (const m of telas) {
    const pos = m.geometry.attributes.position, idx = m.geometry.index;
    const tri = (idx ? idx.count : pos.count) / 3, passo = Math.max(1, Math.floor(tri / 400));
    for (let t = 0; t < tri; t += passo) {
      const i = (k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
      a.fromBufferAttribute(pos, i(0)).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, i(1)).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, i(2)).applyMatrix4(m.matrixWorld);
      n.add(ab.subVectors(b, a).cross(ac.subVectors(c, a)));
    }
  }
  if (n.lengthSq() === 0) return null;
  n.normalize();
  const centro = caixa([corpo]).getCenter(new Vector3()), tela = caixa(telas).getCenter(new Vector3());
  const lado = rumo ? caixa([rumo]).getCenter(new Vector3()).sub(tela) : tela.sub(centro);
  if (lado.dot(n) < 0) n.negate();
  return n;
}

// gira o modelo para a tela olhar para a câmera (+Z), em pé (o render.ts faz igual);
// paisagem: o lado maior da tela fica na horizontal
function deFrente(raiz, telas, { rumo = null, paisagem = false } = {}) {
  raiz.updateMatrixWorld(true);
  const n = normalDaTela(telas, raiz, rumo);
  if (!n) return;
  raiz.quaternion.premultiply(new Quaternion().setFromUnitVectors(n, new Vector3(0, 0, 1)));
  raiz.updateMatrixWorld(true);
  // lado maior da tela em pé (ou deitado, na paisagem)
  const s = caixa(telas).getSize(new Vector3());
  if (paisagem ? s.y > s.x : s.x > s.y) {
    raiz.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2));
    raiz.updateMatrixWorld(true);
  }
}

// recorte da tela: o contorno de fora das malhas da tela, cheio (os furos da ilha e
// da câmera entram), como o fillHoles do render.ts. Com o aparelho de frente, a
// tela olha para +Z: o contorno é achado no plano XY e o recorte fica em z, rente
// à frente do vidro (com teste de profundidade: de costas, o corpo o esconde), no
// espaço da 1ª malha da tela.
// ajuste { x, y, k }: o contorno encolhe (k < 1) em volta do ponto x, y; na câmera em
// perspectiva, o recorte à frente da tela cai em cima dela
function recorteDaTela(telas, z, ajuste = null) {
  const pontos = new Map(), arestas = new Map(), p = new Vector3();
  const chave = (x, y) => Math.round(x * 1e6) + ',' + Math.round(y * 1e6);
  for (const m of telas) {
    const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const ks = [0, 1, 2].map((k) => {
        p.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m.matrixWorld);
        const c = chave(p.x, p.y);
        if (!pontos.has(c)) pontos.set(c, new Vector2(p.x, p.y));
        return c;
      });
      if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
      for (let k = 0; k < 3; k++) {
        const a = ks[k], b = ks[(k + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a;
        arestas.set(e, (arestas.get(e) || 0) + 1);
      }
    }
  }
  // arestas de borda (de um triângulo só) encadeadas em voltas; fica a de maior área
  const viz = new Map();
  for (const [e, c] of arestas) {
    if (c !== 1) continue;
    const [a, b] = e.split('|');
    (viz.get(a) || viz.set(a, []).get(a)).push(b);
    (viz.get(b) || viz.set(b, []).get(b)).push(a);
  }
  const visto = new Set();
  let melhor = null, area = 0;
  for (const ini of viz.keys()) {
    if (visto.has(ini)) continue;
    const volta = [];
    for (let v = ini; v && !visto.has(v); v = viz.get(v).find((u) => !visto.has(u))) {
      visto.add(v);
      volta.push(pontos.get(v));
    }
    const a = Math.abs(ShapeUtils.area(volta));
    if (volta.length > 2 && a > area) (melhor = volta), (area = a);
  }
  if (!melhor) return null;
  const tris = ShapeUtils.triangulateShape(melhor, []);
  const inv = new Matrix4().copy(telas[0].matrixWorld).invert();
  const xyz = [];
  const { x: ax = 0, y: ay = 0, k = 1 } = ajuste || {};
  for (const tri of tris) for (const i of tri) {
    p.set(ax + (melhor[i].x - ax) * k, ay + (melhor[i].y - ay) * k, z).applyMatrix4(inv);
    xyz.push(p.x, p.y, p.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  // escreve transparente por cima do vidro e da ilha do modelo: sem mistura e
  // depois de tudo (o vidro também é transparente)
  const mat = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: NoBlending, depthWrite: false });
  const r = new Mesh(g, mat);
  r.name = 'recorte da tela';
  r.renderOrder = 1e9;
  r.frustumCulled = false;
  return r;
}

// o z mais à frente do que fica na frente da tela (vidro, borda, câmera do entalhe):
// os vértices de todas as malhas cujo x, y cai dentro da caixa bt da tela
function frenteDaTela(raiz, bt) {
  const v = new Vector3();
  let z = bt.max.z;
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.z > z && v.x > bt.min.x && v.x < bt.max.x && v.y > bt.min.y && v.y < bt.max.y) z = v.z;
    }
  });
  return z;
}

// borda preta de baixo igual em todo o trecho reto (20% a 80% da largura da tela):
// uma faixa preta, rente à frente do vidro, do fim da tela até a borda de baixo
// do material da borda. bt = caixa da tela no mundo.
function faixaDeBaixo(raiz, telas, { material, alem = 0 }, bt, z) {
  const b = new Box3(), v = new Vector3();
  raiz.traverse((o) => {
    if (!o.isMesh || ![].concat(o.material).some((m) => m.name === material)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
  });
  if (b.isEmpty() || b.min.y >= bt.min.y) return null;
  const w = bt.max.x - bt.min.x, x0 = bt.min.x + w * 0.2, x1 = bt.max.x - w * 0.2;
  const y0 = b.min.y - alem, y1 = bt.min.y + (bt.min.y - b.min.y); // entra um pouco na tela: o recorte passa por cima
  const inv = new Matrix4().copy(telas[0].matrixWorld).invert();
  const xyz = [];
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) {
    v.set(x, y, z).applyMatrix4(inv);
    xyz.push(v.x, v.y, v.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  const f = new Mesh(g, new MeshBasicMaterial({ color: 0x000000, side: DoubleSide }));
  f.name = 'borda de baixo';
  f.frustumCulled = false;
  return f;
}

// tampa do MacBook: um grupo no eixo da dobradiça (x, pelo centro do nó da
// dobradiça), no espaço do pai da tampa, com a tampa dentro. A tela olha para o
// lado da base (nó `base`). zero = o ângulo do grupo com a tampa em pé (lid 1): o
// quanto ela está inclinada para trás no modelo.
// Fechar (lid 0) gira mais 90°, para a frente, até a tela olhar para baixo.
function montarTampa(raiz, telas, { no, dobradica, base }) {
  const tampa = raiz.getObjectByName(no), eixo = raiz.getObjectByName(dobradica), corpo = raiz.getObjectByName(base);
  if (!tampa?.parent || !eixo || !corpo) throw new Error('motor: tampa não achada: ' + [no, dobradica, base].join(' / '));
  raiz.updateMatrixWorld(true);
  const pai = tampa.parent, grupo = new Group();
  grupo.name = 'eixo da tampa';
  grupo.position.copy(pai.worldToLocal(caixa([eixo]).getCenter(new Vector3())));
  pai.add(grupo);
  grupo.updateMatrixWorld(true);
  grupo.attach(tampa);
  // a normal da tela no espaço do pai: (0, sen a, cos a), a = inclinação para trás
  const n = normalDaTela(telas, tampa, corpo).transformDirection(new Matrix4().copy(pai.matrixWorld).invert());
  return { grupo, base: corpo, zero: Math.atan2(n.y, n.z) };
}
// ângulo do eixo da tampa para a abertura lid (1 = em pé, 0 = fechada)
const anguloDaTampa = (t, lid) => t.zero + (1 - lid) * (Math.PI / 2);

function liberarMaterial(m) {
  for (const k in m) if (m[k]?.isTexture) m[k].dispose();
  m.dispose();
}
// solta da placa o que o modelo usava (menos o material da tela, que é do motor)
function liberar(raiz, fica) {
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [].concat(o.material)) if (m !== fica) liberarMaterial(m);
  });
}

export async function criarMotor(host, { dpr = 1 } = {}) {
  const placa = await acharPlaca();
  if (!placa) return null;

  // estado que os testes e o percurso leem; em produção, só leitura inofensiva
  const grf = (window.grfMotor = { backend: null, desenhando: false, tema: 'claro', lid: 1 });
  // a última imagem congelada (a anterior é solta a cada congelamento)
  let ultimaImagem = null;
  // ganchos de teste: só com window.grfTeste === true (o runner de testes define
  // antes de a página carregar). clicar(peca): clica no ponto da página onde a peça
  // do modelo aparece (o que estiver ali recebe o clique, como um dedo); devolve
  // { x, y, alvo }
  if (window.grfTeste === true)
    Object.defineProperties(grf, {
      _ultimaImagem: { get: () => ultimaImagem, enumerable: true },
      _perder: { value: () => perder(), enumerable: true },
      _descartar: { value: () => motor.descartar(), enumerable: true },
      clicar: { value: (nome) => clicar(nome), enumerable: true },
    });

  const scene = new Scene();
  const pivo = new Group(); // gira em torno do centro do aparelho
  scene.add(pivo);
  const orto = new OrthographicCamera(), persp = new PerspectiveCamera();
  // a câmera do aparelho de agora: ortográfica, ou em perspectiva (desc.perspectiva)
  let camera = orto;
  // perspectiva: o olho, a tela de frente (mundo) e onde ela cai no host (frações);
  // a do aparelho de agora (cada montagem tem a sua)
  let vista = { olho: new Vector3(), tela: new Box3(), alvo: [0, 0, 1, 1] };
  // fundo da tela (por baixo do site): branco no claro, preto no escuro. O
  // WebGPURenderer faz o tone mapping no quadro inteiro (toneMapped não vale),
  // então o branco vai acima de 1 para o ACES devolver 255.
  const BRANCO = 20;
  const telaMat = new MeshBasicMaterial();
  telaMat.color.setScalar(BRANCO);
  const atual = { ...FRENTE }; // a pose desenhada; reaproveitada a cada quadro
  let cantosLocais = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const cantos = { tl: [0, 0], tr: [0, 0], br: [0, 0], bl: [0, 0] };
  const v = new Vector3();
  let meia = { x: 1, y: 1, raio: 1 };
  let renderer = null, device = null, canvas = null;
  // tampa: a do aparelho de agora (montarTampa), ou null
  let desc = null, raiz = null, telas = [], fin = null, tampa = null;
  // modelos já montados (descritor → montagem): o modelo fica na memória e voltar a
  // ele (iPhone ⇄ MacBook) é imediato, sem ler o GLB nem compilar de novo
  const montagens = new Map(), preparando = new Map();
  let dormindo = true, descartado = false, recuperando = false, vez = 0;
  let w = 0, h = 0, anim = null, raf = 0;
  // margem da canvas em volta do host (px CSS), para o aparelho caber nela girando;
  // pr = densidade da canvas (parado: dpr; girando, o palco pode pedir outra)
  let mx = 0, my = 0, pr = dpr;
  // o tamanho da canvas de agora (largura x altura @ densidade), para não refazê-la à toa
  let tamanho = '';
  // a densidade usada: pr, até o máximo do aparelho (densidadeMax: o MacBook tem
  // um host de 1922 × 1216 px; a 3× a canvas passaria de 20 milhões de pixels)
  const densidadeUsada = () => Math.min(pr, desc?.densidadeMax || Infinity);

  async function montar(p) {
    const r = new WebGPURenderer({ antialias: true, alpha: true, device: p.device, forceWebGL: p.tipo === 'webgl2', powerPreference: 'high-performance' });
    try {
      await r.init();
    } catch (e) {
      try { r.dispose(); } catch { }
      p.device?.destroy(); // o device é nosso: o three não o destrói
      throw e;
    }
    // descartado enquanto o init rodava: nada de canvas nem contexto vivo
    if (descartado) {
      try { r.dispose(); } catch { }
      p.device?.destroy();
      throw new Error('motor descartado');
    }
    // o three caiu sozinho para o WebGL2 (o WebGPU falhou no init): sem o nosso
    // teste de software; volta pelo nosso caminho do WebGL2, que tem o teste
    if (p.tipo === 'webgpu' && !r.backend.isWebGPUBackend) {
      try { r.dispose(); } catch { }
      p.device?.destroy();
      const gl = acharWebgl2();
      if (!gl) throw new Error('sem placa');
      return montar(gl);
    }
    renderer = r;
    tamanho = '';
    device = p.device ?? null;
    luzDoRenderizador(r);
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(densidadeUsada());
    // WebGL: contexto perdido (o three avisa por aqui); WebGPU: device.lost abaixo
    r.onDeviceLost = () => r === renderer && perdeu();
    device?.lost.then(() => device === p.device && renderer === r && perdeu());
    canvas = r.domElement;
    canvas.className = 'motor';
    canvas.hidden = dormindo;
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    estilo();
    medir();
    grf.backend = r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  }

  function desmontar() {
    const r = renderer, d = device;
    renderer = device = null;
    grf.backend = null;
    canvas?.remove();
    canvas = null;
    try { r?.dispose(); } catch { }
    try { d?.destroy(); } catch { }
  }

  // a placa sumiu: recria o renderizador uma vez; se não der, avisa o app
  async function perdeu() {
    if (recuperando || descartado) return;
    recuperando = true;
    parar();
    const congelada = !!ultimaImagem;
    desmontar();
    try {
      const p = await acharPlaca();
      if (descartado) p?.device?.destroy();
      if (!p || descartado) throw new Error('sem placa');
      await montar(p);
      if (descartado) return desmontar();
      desenhar();
      if (congelada) await motor.congelar();
    } catch (e) {
      desmontar();
      if (!descartado) host.dispatchEvent(new CustomEvent('motor:perdido', { detail: String(e?.message || e) }));
    } finally {
      recuperando = false;
    }
  }

  // só para teste (grfTeste): derruba a placa de propósito
  function perder() {
    if (device) device.destroy();
    else renderer?.backend.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // a canvas cobre o host e a margem (mx, my) em volta
  function estilo() {
    if (canvas) canvas.style.cssText = `position:absolute;left:${-mx}px;top:${-my}px;width:calc(100% + ${2 * mx}px);height:calc(100% + ${2 * my}px);pointer-events:none`;
  }

  function medir() {
    w = host.clientWidth;
    h = host.clientHeight;
    if (!renderer || !w || !h) return;
    if (camera === persp) return medirPerspectiva();
    // ortográfica de frente, justa no aparelho, no formato do host; a margem
    // estende a vista sem mudar a escala (o aparelho fica no mesmo lugar)
    const aspecto = w / h;
    const hx0 = desc?.esticar ? meia.x : Math.max(meia.x, meia.y * aspecto), hy0 = desc?.esticar ? meia.y : hx0 / aspecto;
    const hx = (hx0 * (w + 2 * mx)) / w, hy = (hy0 * (h + 2 * my)) / h;
    orto.left = -hx; orto.right = hx; orto.top = hy; orto.bottom = -hy;
    // profundidade justa na esfera do aparelho: com 0,01 a 20 m, o recorte e a faixa
    // de baixo (planos quase no mesmo z) brigavam ("z-fighting") com o aparelho inclinado
    const dist = meia.raio * 2 + 10;
    orto.near = dist - meia.raio * 1.2; orto.far = dist + meia.raio * 1.2;
    orto.position.set(0, 0, dist);
    orto.lookAt(0, 0, 0);
    orto.updateProjectionMatrix();
    orto.updateMatrixWorld();
  }

  // perspectiva: o olho fica parado, olhando para -Z; o frustum (assimétrico) é o
  // que leva a tela de frente (vista.tela, no plano dela) ao retângulo vista.alvo do
  // host, nos dois eixos (a razão do painel do modelo pode ser um pouco outra). A
  // margem estende o frustum na mesma escala. Profundidade justa na esfera do aparelho.
  function medirPerspectiva() {
    const o = vista.olho, t = vista.tela, [fx, fy, fw, fh] = vista.alvo;
    const near = Math.max(0.01, o.z - meia.raio * 1.2), far = o.z + meia.raio * 1.2, k = near / (o.z - t.max.z);
    // no plano near: u = (X - olho) · k; no host (NDC): ndc = A · u + B
    const u0 = (t.min.x - o.x) * k, u1 = (t.max.x - o.x) * k, v0 = (t.min.y - o.y) * k, v1 = (t.max.y - o.y) * k;
    const a0 = 2 * fx - 1, a1 = 2 * (fx + fw) - 1, b0 = 1 - 2 * (fy + fh), b1 = 1 - 2 * fy;
    const Ax = (a1 - a0) / (u1 - u0), Bx = a0 - Ax * u0, Ay = (b1 - b0) / (v1 - v0), By = b0 - Ay * v0;
    let l = -(1 + Bx) / Ax, r = (1 - Bx) / Ax, b = -(1 + By) / Ay, tp = (1 - By) / Ay;
    const ex = ((r - l) * mx) / w, ey = ((tp - b) * my) / h;
    l -= ex; r += ex; b -= ey; tp += ey;
    // frustum assimétrico pelo setViewOffset: é o caminho do próprio three (o
    // renderizador refaz a matriz por ele quando troca o sistema de coordenadas)
    const W = Math.max(-l, r), H = Math.max(-b, tp);
    persp.near = near;
    persp.far = far;
    persp.zoom = 1;
    persp.fov = (2 * Math.atan(H / near)) / GRAU;
    persp.aspect = W / H;
    persp.setViewOffset(2 * W, 2 * H, l + W, H - tp, r - l, tp - b);
    persp.position.copy(o);
    persp.quaternion.identity();
    persp.updateMatrixWorld();
  }
  const ro = new ResizeObserver(() => {
    medir();
    if (!dormindo && !anim) desenhar();
  });
  ro.observe(host);

  function aplicarPose(p) {
    if (tampa) tampa.grupo.rotation.x = anguloDaTampa(tampa, p.lid ?? 1);
    pivo.rotation.set(p.pitch * GRAU, p.yaw * GRAU, (p.roll + (p.land ? 90 : 0)) * GRAU, 'YXZ');
    pivo.updateMatrixWorld(true);
  }

  // a canvas só muda de tamanho (e de densidade) no desenho e quando um dos dois mudou,
  // numa vez só: cada mudança refaz o buffer de desenho. Na troca para o MacBook,
  // a densidade da imagem parada (3844 × 2432) seguida da do giro custava ~10 ms no clique
  function ajustarCanvas() {
    const W = w + 2 * mx, H = h + 2 * my, P = densidadeUsada(), k = W + 'x' + H + '@' + P;
    if (k === tamanho) return;
    tamanho = k;
    renderer.setDrawingBufferSize(W, H, P);
  }

  function desenhar() {
    if (!renderer || !w || !h) return;
    ajustarCanvas();
    aplicarPose(atual);
    renderer.render(scene, camera);
    grf.lid = atual.lid; // a abertura da tampa no último quadro desenhado
  }

  function parar() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    grf.desenhando = false;
    const a = anim;
    anim = null;
    a?.rej(cancelada());
  }

  function quadro(agora) {
    const a = anim;
    // adiantada: o 1º quadro já é um passo da animação (a pose de partida não foi
    // desenhada, ou já está na tela): no mínimo um quadro (1/60 s) depois do começo
    if (a.adiantada && !a.andou) {
      a.andou = true;
      a.t0 = Math.min(a.t0, agora - 1000 / 60);
    }
    const t = Math.min(1, Math.max(0, (agora - a.t0) / a.ms));
    const e = a.ease(t);
    lerpPose(a.de, a.para, e, atual);
    // quem anima ajusta a pose deste quadro e acompanha (o palco prende a tela)
    a.aCada?.(e, atual);
    desenhar();
    if (t < 1) return void (raf = requestAnimationFrame(quadro));
    raf = 0;
    anim = null;
    grf.desenhando = false;
    a.res();
  }

  function pintar() {
    if (!desc || !raiz || !fin) return;
    const tabela = desc.materiais(fin) || {};
    raiz.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        const props = tabela[m.name];
        if (!props) continue;
        for (const k in props) {
          if (m[k]?.isColor) m[k].set(props[k]);
          else m[k] = props[k];
        }
      }
    });
  }

  function preparar(d) {
    const m = montagens.get(d);
    if (m) return Promise.resolve(m);
    let p = preparando.get(d);
    if (!p) {
      p = montarModelo(d).finally(() => preparando.delete(d));
      preparando.set(d, p);
    }
    return p;
  }

  // lê o GLB de d e monta fora da cena (de frente, centrado, com os cantos da tela,
  // a vista e o recorte); compila os shaders já, sem travar a página no 1º quadro
  async function montarModelo(d) {
    const [hdr, nova] = await Promise.all([
      carregarEstudio(),
      d.glb ? lerGlb(d.glb) : planoDaTela(d.tela),
    ]);
    if (descartado) return void liberar(nova, telaMat);
    luzDaCena(scene, hdr);
    const ts = malhasDaTela(nova, d.tela.no);
    if (!ts.length) {
      liberar(nova, telaMat);
      throw new Error('motor: tela não achada: ' + d.tela.no);
    }
    let tp = null;
    try {
      tp = d.tampa ? montarTampa(nova, ts, d.tampa) : null;
    } catch (e) {
      liberar(nova, telaMat);
      throw e;
    }
    const m = { d, raiz: nova, telas: ts, tampa: tp, meia: { x: 1, y: 1, raio: 1 }, cantos: [new Vector3(), new Vector3(), new Vector3(), new Vector3()], vista: null };
    // de frente é com a tampa em pé (fora do pivô: a montagem não depende da pose
    // do aparelho que está na tela)
    if (tp) tp.grupo.rotation.x = anguloDaTampa(tp, 1);
    deFrente(nova, ts, { rumo: tp?.base, paisagem: !!d.paisagem });
    // centro do aparelho na origem; a câmera fica justa nele (folga do render.ts).
    // Com a tampa (MacBook), caixas exatas: as malhas da tampa estão giradas
    const exata = !!tp;
    const b = caixa([nova], undefined, exata), s = b.getSize(new Vector3());
    nova.position.sub(b.getCenter(new Vector3()));
    nova.updateMatrixWorld(true);
    const folga = s.y * 0.004;
    m.meia.x = s.x / 2 + folga;
    m.meia.y = s.y / 2 + folga;
    m.meia.raio = s.length() / 2;
    // os quatro cantos da tela de frente, guardados no espaço da 1ª malha da tela
    for (const t of ts) {
      for (const mt of [].concat(t.material)) if (mt !== telaMat) liberarMaterial(mt);
      t.material = telaMat;
    }
    const bt = caixa(ts, undefined, exata), c = m.cantos;
    c[0].set(bt.min.x, bt.max.y, bt.max.z);
    c[1].set(bt.max.x, bt.max.y, bt.max.z);
    c[2].set(bt.max.x, bt.min.y, bt.max.z);
    c[3].set(bt.min.x, bt.min.y, bt.max.z);
    for (const v of c) ts[0].worldToLocal(v);
    // rente à frente do aparelho (o vidro), um pouco à frente para vencer a profundidade
    let zFrente = b.max.z - b.getCenter(new Vector3()).z + s.z * 0.002, ajuste = null;
    if (d.perspectiva) {
      // na perspectiva o recorte fica rente à frente da tela (e não do aparelho: a
      // base vem 22 cm para a frente), e encolhe o tanto que fica mais perto do
      // olho, para cair em cima da tela
      const bc = caixa([nova], undefined, true), { distancia, altura } = d.perspectiva, q = d.quadro;
      const vi = (m.vista = { olho: new Vector3(), tela: new Box3().copy(bt), alvo: [q.tela[0] / q.w, q.tela[1] / q.h, q.tela[2] / q.w, q.tela[3] / q.h] });
      vi.olho.set((bt.min.x + bt.max.x) / 2, bc.min.y + altura, bt.max.z + distancia);
      zFrente = frenteDaTela(nova, bt) + 0.0002;
      ajuste = { x: vi.olho.x, y: vi.olho.y, k: (vi.olho.z - zFrente) / (vi.olho.z - bt.max.z) };
    }
    if (d.tela.recorte) {
      const r = recorteDaTela(ts, zFrente, ajuste);
      if (!r) {
        liberar(nova, telaMat);
        throw new Error('motor: contorno da tela não achado: ' + d.tela.no);
      }
      ts[0].add(r);
    }
    if (d.tela.bordaDeBaixo) {
      // um pouco atrás do recorte (que passa por cima dela) e ainda à frente do vidro
      const f = faixaDeBaixo(nova, ts, d.tela.bordaDeBaixo, bt, zFrente - s.z * 0.001);
      f ? ts[0].add(f) : console.warn('motor: borda de baixo não achada: ' + d.tela.bordaDeBaixo.material);
    }
    if (renderer) await renderer.compileAsync(nova, d.perspectiva ? persp : orto, scene);
    if (descartado) return void liberar(nova, telaMat);
    montagens.set(d, m);
    return m;
  }

  // põe a montagem m na tela, no lugar do aparelho de agora (que fica na memória)
  function usar(m) {
    if (raiz && raiz !== m.raiz) pivo.remove(raiz);
    desc = m.d;
    raiz = m.raiz;
    telas = m.telas;
    tampa = m.tampa;
    meia = m.meia;
    cantosLocais = m.cantos;
    if (m.vista) vista = m.vista;
    camera = m.vista ? persp : orto;
    pivo.rotation.set(0, 0, 0);
    pivo.add(raiz);
    pivo.updateMatrixWorld(true);
    pintar();
    medir(); // a densidade é a do aparelho (densidadeMax)
  }

  const motor = {
    host,
    // o aparelho d na tela (lendo o modelo, se ainda não estiver na memória)
    async carregar(d) {
      const minha = ++vez;
      parar();
      const m = await preparar(d);
      // outra carga começou enquanto este lia (ou o motor foi descartado): este fica
      // na memória para quando vier, mas não entra
      if (!m || minha !== vez || descartado) return;
      usar(m);
    },
    // lê e monta o modelo de d sem pôr na tela (para trocar depois sem esperar)
    preparar: (d) => preparar(d).then(() => {}),
    cor(f) {
      fin = f;
      pintar();
      if (!dormindo && !anim) desenhar();
    },
    tema(escuro) {
      grf.tema = escuro ? 'escuro' : 'claro';
      telaMat.color.setScalar(escuro ? 0 : BRANCO);
      if (!dormindo && !anim) desenhar();
    },
    pose(p) {
      parar();
      Object.assign(atual, p);
      desenhar();
    },
    // cancelável: uma chamada nova (ou pose, dormir, descartar) rejeita a anterior com AbortError.
    // aCada(e, pose): a cada quadro, depois da interpolação e antes do desenho (e = ease(t)).
    // adiantada: o 1º quadro já sai um passo adiante da pose de partida
    animar(de, para, ms, ease, aCada, { adiantada = false } = {}) {
      parar();
      if (reduzir.matches || !(ms > 0)) {
        motor.pose(para); // sem giro animado: troca num quadro só
        aCada?.(1, atual);
        return Promise.resolve();
      }
      return new Promise((res, rej) => {
        anim = { de, para, ms, ease, aCada, adiantada, t0: performance.now(), res, rej };
        grf.desenhando = true;
        raf = requestAnimationFrame(quadro);
      });
    },
    async congelar() {
      if (!renderer) throw new Error('motor sem placa');
      // o host pode ter acabado de entrar na página (o ResizeObserver ainda não rodou)
      if (host.clientWidth !== w || host.clientHeight !== h) medir();
      if (!w || !h) throw new Error('motor: host sem tamanho');
      desenhar();
      // no mesmo passo do desenho (depois a imagem da canvas pode não estar mais lá),
      // por drawImage, que copia na hora. Atenção: no Chromium do Linux com
      // --enable-features=Vulkan, toda leitura de canvas 2D volta transparente
      // (até putImageData); com só --enable-unsafe-webgpu, funciona.
      let k;
      if (!mx && !my) {
        k = new OffscreenCanvas(canvas.width, canvas.height);
        k.getContext('2d').drawImage(canvas, 0, 0);
      } else {
        // com margem: só a parte do host
        const s = canvas.width / (w + 2 * mx);
        k = new OffscreenCanvas(Math.round(w * s), Math.round(h * s));
        k.getContext('2d').drawImage(canvas, mx * s, my * s, w * s, h * s, 0, 0, k.width, k.height);
      }
      const img = k.transferToImageBitmap();
      ultimaImagem?.close(); // a anterior já foi usada (o palco copia na hora)
      ultimaImagem = img;
      return img;
    },
    // px CSS relativos ao host; o mesmo objeto a cada chamada (copie se for guardar).
    // p: os cantos numa outra pose (sem desenhar; a de agora volta depois)
    cantosDaTela(p = atual) {
      if (!telas.length || !w || !h) return null;
      aplicarPose(p);
      for (let i = 0; i < 4; i++) {
        v.copy(cantosLocais[i]).applyMatrix4(telas[0].matrixWorld).project(camera);
        const q = cantos[CANTOS[i]];
        q[0] = ((v.x + 1) / 2) * (w + 2 * mx) - mx;
        q[1] = ((1 - v.y) / 2) * (h + 2 * my) - my;
      }
      if (p !== atual) aplicarPose(atual);
      return cantos;
    },
    // retângulo (px CSS relativos ao host) onde a peça `nome` do aparelho aparece,
    // na pose de agora: os 8 cantos da caixa dela projetados, { tl, tr, br, bl }.
    // null se o aparelho não tem a peça (ou ainda não carregou)
    cantosDaPeca(nome) {
      const p = desc?.pecas?.[nome];
      if (!p || !raiz || !w || !h) return null;
      aplicarPose(atual);
      const b = new Box3();
      let m = null;
      if (p.no) {
        const o = raiz.getObjectByName(p.no);
        if (!o) return null;
        b.setFromObject(o); // já no mundo
      } else {
        b.min.fromArray(p.caixa[0]);
        b.max.fromArray(p.caixa[1]);
        m = raiz.matrixWorld; // a caixa está no espaço da cena do GLB
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
        if (m) v.applyMatrix4(m);
        v.project(camera);
        const x = ((v.x + 1) / 2) * (w + 2 * mx) - mx, y = ((1 - v.y) / 2) * (h + 2 * my) - my;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { tl: [x0, y0], tr: [x1, y0], br: [x1, y1], bl: [x0, y1] };
    },
    // margem da canvas em volta do host (px CSS) e densidade; 0, 0 = só o host.
    // Redimensiona a canvas (ela fica em branco): desenhe antes de mostrar.
    // semDesenho: a canvas fica com o quadro de agora (o tamanho novo entra no
    // próximo desenho)
    margem(x = 0, y = 0, densidade = dpr, { semDesenho = false } = {}) {
      if (x === mx && y === my && densidade === pr) return;
      mx = x;
      my = y;
      pr = densidade;
      estilo();
      medir();
      if (!dormindo && !anim && !semDesenho) desenhar();
    },
    dormir() {
      parar();
      dormindo = true;
      if (canvas) canvas.hidden = true;
    },
    // p: acorda já nessa pose (um desenho só). semDesenho: quem chama anima em
    // seguida, e o 1º quadro da animação desenha (o redimensionamento da canvas e o
    // desenho ficam no quadro, e não no clique, que já segura o thread)
    acordar(p, { semDesenho = false } = {}) {
      if (p) {
        parar();
        Object.assign(atual, p);
      }
      dormindo = false;
      if (canvas) canvas.hidden = false;
      if (!semDesenho) desenhar();
    },
    descartar() {
      descartado = true;
      parar();
      ro.disconnect();
      for (const m of montagens.values()) liberar(m.raiz, telaMat);
      montagens.clear();
      raiz = null;
      telas = [];
      tampa = null;
      telaMat.dispose();
      desmontar();
    },
  };

  // ponto da peça na página (o host pode estar ampliado ou girado pelo CSS): um
  // marcador de 0 px no host diz onde; o que estiver ali recebe o clique
  function clicar(nome) {
    const c = motor.cantosDaPeca(nome);
    if (!c) return null;
    const k = document.createElement('i');
    k.style.cssText = `position:absolute;left:${(c.tl[0] + c.br[0]) / 2}px;top:${(c.tl[1] + c.br[1]) / 2}px;width:0;height:0`;
    host.append(k);
    const r = k.getBoundingClientRect();
    k.remove();
    const x = r.left, y = r.top, alvo = document.elementFromPoint(x, y);
    if (alvo) {
      const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, pointerType: 'mouse', isPrimary: true };
      alvo.dispatchEvent(new PointerEvent('pointerdown', o));
      alvo.dispatchEvent(new PointerEvent('pointerup', o));
      alvo.dispatchEvent(new MouseEvent('click', o));
    }
    return { x, y, alvo: alvo ? alvo.dataset?.peca || alvo.className || alvo.tagName : null };
  }

  // aparelho mínimo de teste (sem glb): só o plano da tela
  async function planoDaTela(tela) {
    const m = new Mesh(new PlaneGeometry(tela.w, tela.h), telaMat);
    m.name = tela.no;
    return m;
  }

  async function lerGlb(url) {
    const ktx2 = new KTX2Loader().setTranscoderPath(new URL('basis/', import.meta.url).href).detectSupport(renderer);
    try {
      const gltf = await new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(url, import.meta.url).href);
      return gltf.scene;
    } finally {
      ktx2.dispose();
    }
  }

  try {
    await montar(placa);
  } catch (e) {
    console.warn('motor: o renderizador não ligou', e);
    motor.descartar();
    return null;
  }
  return motor;
}
