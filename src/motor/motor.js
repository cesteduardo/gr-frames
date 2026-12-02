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
import { WebGPURenderer, Scene, Group, Mesh, PlaneGeometry, MeshBasicMaterial, OrthographicCamera, Box3, Vector2, Vector3, Quaternion, Matrix4, BufferGeometry, Float32BufferAttribute, ShapeUtils, NoBlending, DoubleSide } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FRENTE, lerpPose } from './pose.js';
import { carregarEstudio, luzDoRenderizador, luzDaCena } from './estudio.js';

export { FRENTE };
export { IPHONE } from './aparelhos/iphone.js';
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

const caixa = (objs, b = new Box3()) => {
  b.makeEmpty();
  for (const o of objs) b.expandByObject(o);
  return b;
};

// gira o modelo para a tela olhar para a câmera (+Z), em pé (o render.ts faz igual)
function deFrente(raiz, telas) {
  raiz.updateMatrixWorld(true);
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
  if (n.lengthSq() === 0) return;
  n.normalize();
  // o sentido certo sai do aparelho: do centro do modelo para a tela
  const centro = caixa([raiz]).getCenter(new Vector3());
  if (caixa(telas).getCenter(new Vector3()).sub(centro).dot(n) < 0) n.negate();
  raiz.quaternion.premultiply(new Quaternion().setFromUnitVectors(n, new Vector3(0, 0, 1)));
  raiz.updateMatrixWorld(true);
  // lado maior da tela em pé
  const s = caixa(telas).getSize(new Vector3());
  if (s.x > s.y) {
    raiz.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2));
    raiz.updateMatrixWorld(true);
  }
}

// recorte da tela: o contorno de fora das malhas da tela, cheio (os furos da ilha e
// da câmera entram), como o fillHoles do render.ts. Com o aparelho de frente, a
// tela olha para +Z: o contorno é achado no plano XY e o recorte fica em z, rente
// à frente do vidro (com teste de profundidade: de costas, o corpo o esconde), no
// espaço da 1ª malha da tela.
function recorteDaTela(telas, z) {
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
  for (const tri of tris) for (const i of tri) {
    p.set(melhor[i].x, melhor[i].y, z).applyMatrix4(inv);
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
  const grf = (window.grfMotor = { backend: null, desenhando: false, tema: 'claro' });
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
  const camera = new OrthographicCamera();
  // fundo da tela (por baixo do site): branco no claro, preto no escuro. O
  // WebGPURenderer faz o tone mapping no quadro inteiro (toneMapped não vale),
  // então o branco vai acima de 1 para o ACES devolver 255.
  const BRANCO = 20;
  const telaMat = new MeshBasicMaterial();
  telaMat.color.setScalar(BRANCO);
  const atual = { ...FRENTE }; // a pose desenhada; reaproveitada a cada quadro
  const cantosLocais = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const cantos = { tl: [0, 0], tr: [0, 0], br: [0, 0], bl: [0, 0] };
  const v = new Vector3();
  const meia = { x: 1, y: 1, raio: 1 };
  let renderer = null, device = null, canvas = null;
  let desc = null, raiz = null, telas = [], fin = null;
  let dormindo = true, descartado = false, recuperando = false, vez = 0;
  let w = 0, h = 0, anim = null, raf = 0;
  // margem da canvas em volta do host (px CSS), para o aparelho caber nela girando;
  // pr = densidade da canvas (parado: dpr; girando, o palco pode pedir outra)
  let mx = 0, my = 0, pr = dpr;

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
    device = p.device ?? null;
    luzDoRenderizador(r);
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(pr);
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
    renderer.setSize(w + 2 * mx, h + 2 * my, false);
    // ortográfica de frente, justa no aparelho, no formato do host; a margem
    // estende a vista sem mudar a escala (o aparelho fica no mesmo lugar)
    const aspecto = w / h;
    const hx0 = desc?.esticar ? meia.x : Math.max(meia.x, meia.y * aspecto), hy0 = desc?.esticar ? meia.y : hx0 / aspecto;
    const hx = (hx0 * (w + 2 * mx)) / w, hy = (hy0 * (h + 2 * my)) / h;
    camera.left = -hx; camera.right = hx; camera.top = hy; camera.bottom = -hy;
    // profundidade justa na esfera do aparelho: com 0,01 a 20 m, o recorte e a faixa
    // de baixo (planos quase no mesmo z) brigavam ("z-fighting") com o aparelho inclinado
    const dist = meia.raio * 2 + 10;
    camera.near = dist - meia.raio * 1.2; camera.far = dist + meia.raio * 1.2;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  const ro = new ResizeObserver(() => {
    medir();
    if (!dormindo && !anim) desenhar();
  });
  ro.observe(host);

  function aplicarPose(p) {
    pivo.rotation.set(p.pitch * GRAU, p.yaw * GRAU, (p.roll + (p.land ? 90 : 0)) * GRAU, 'YXZ');
    pivo.updateMatrixWorld(true);
  }

  function desenhar() {
    if (!renderer || !w || !h) return;
    aplicarPose(atual);
    renderer.render(scene, camera);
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

  const motor = {
    host,
    async carregar(d) {
      const minha = ++vez;
      parar();
      const [hdr, nova] = await Promise.all([
        carregarEstudio(),
        d.glb ? lerGlb(d.glb) : planoDaTela(d.tela),
      ]);
      if (minha !== vez || descartado) return liberar(nova, telaMat);
      luzDaCena(scene, hdr);
      const ts = malhasDaTela(nova, d.tela.no);
      if (!ts.length) {
        liberar(nova, telaMat);
        throw new Error('motor: tela não achada: ' + d.tela.no);
      }
      if (raiz) {
        pivo.remove(raiz);
        liberar(raiz, telaMat);
      }
      desc = d;
      raiz = nova;
      telas = ts;
      pivo.rotation.set(0, 0, 0);
      pivo.updateMatrixWorld(true);
      pivo.add(raiz);
      deFrente(raiz, telas);
      // centro do aparelho na origem; a câmera fica justa nele (folga do render.ts)
      const b = caixa([raiz]), s = b.getSize(new Vector3());
      raiz.position.sub(b.getCenter(new Vector3()));
      raiz.updateMatrixWorld(true);
      const folga = s.y * 0.004;
      meia.x = s.x / 2 + folga;
      meia.y = s.y / 2 + folga;
      meia.raio = s.length() / 2;
      // os quatro cantos da tela de frente, guardados no espaço da 1ª malha da tela
      for (const t of telas) {
        for (const m of [].concat(t.material)) if (m !== telaMat) liberarMaterial(m);
        t.material = telaMat;
      }
      const bt = caixa(telas);
      cantosLocais[0].set(bt.min.x, bt.max.y, bt.max.z);
      cantosLocais[1].set(bt.max.x, bt.max.y, bt.max.z);
      cantosLocais[2].set(bt.max.x, bt.min.y, bt.max.z);
      cantosLocais[3].set(bt.min.x, bt.min.y, bt.max.z);
      for (const c of cantosLocais) telas[0].worldToLocal(c);
      // rente à frente do aparelho (o vidro), um pouco à frente para vencer a profundidade
      const zFrente = b.max.z - b.getCenter(new Vector3()).z + s.z * 0.002;
      if (d.tela.recorte) {
        const r = recorteDaTela(telas, zFrente);
        if (!r) throw new Error('motor: contorno da tela não achado: ' + d.tela.no);
        telas[0].add(r);
      }
      if (d.tela.bordaDeBaixo) {
        // um pouco atrás do recorte (que passa por cima dela) e ainda à frente do vidro
        const f = faixaDeBaixo(raiz, telas, d.tela.bordaDeBaixo, bt, zFrente - s.z * 0.001);
        f ? telas[0].add(f) : console.warn('motor: borda de baixo não achada: ' + d.tela.bordaDeBaixo.material);
      }
      pintar();
      medir();
      // compila os shaders já, sem travar a página no 1º quadro
      if (renderer) await renderer.compileAsync(scene, camera);
    },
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
    // aCada(e, pose): a cada quadro, depois da interpolação e antes do desenho (e = ease(t))
    animar(de, para, ms, ease, aCada) {
      parar();
      if (reduzir.matches || !(ms > 0)) {
        motor.pose(para); // sem giro animado: troca num quadro só
        aCada?.(1, atual);
        return Promise.resolve();
      }
      return new Promise((res, rej) => {
        anim = { de, para, ms, ease, aCada, t0: performance.now(), res, rej };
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
    // px CSS relativos ao host; o mesmo objeto a cada chamada (copie se for guardar)
    cantosDaTela() {
      if (!telas.length || !w || !h) return null;
      aplicarPose(atual);
      for (let i = 0; i < 4; i++) {
        v.copy(cantosLocais[i]).applyMatrix4(telas[0].matrixWorld).project(camera);
        const q = cantos[CANTOS[i]];
        q[0] = ((v.x + 1) / 2) * (w + 2 * mx) - mx;
        q[1] = ((1 - v.y) / 2) * (h + 2 * my) - my;
      }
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
    margem(x = 0, y = 0, densidade = dpr) {
      if (x === mx && y === my && densidade === pr) return;
      mx = x;
      my = y;
      pr = densidade;
      renderer?.setPixelRatio(pr);
      estilo();
      medir();
      if (!dormindo && !anim) desenhar();
    },
    dormir() {
      parar();
      dormindo = true;
      if (canvas) canvas.hidden = true;
    },
    acordar() {
      dormindo = false;
      if (canvas) canvas.hidden = false;
      desenhar();
    },
    descartar() {
      descartado = true;
      parar();
      ro.disconnect();
      if (raiz) liberar(raiz, telaMat);
      raiz = null;
      telas = [];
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
