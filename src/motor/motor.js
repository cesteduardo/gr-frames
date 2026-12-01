// GR Frames · motor 3D (3.0): desenha um aparelho em WebGPU (ou WebGL2) com three.js.
// Só desenha sob demanda (pose, animar, congelar): sem laço de quadros vivo, a
// canvas não pesa na rolagem do site. Nasce dormindo (canvas escondida); quem
// usa chama acordar() para mostrar. Sem placa de vídeo de verdade, criarMotor
// devolve null e o app fica com o aparelho de CSS da 2.6.
//
// Aparelho = { id, glb, tela: { no, w, h }, materiais: (fin) => { [material]: props }, poses? }
//   glb vazio: aparelho mínimo de teste, só o plano da tela (tela.w × tela.h).
import { WebGPURenderer, Scene, Group, Mesh, PlaneGeometry, MeshBasicMaterial, OrthographicCamera, Box3, Vector3, Quaternion } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FRENTE, lerpPose } from './pose.js';
import { carregarEstudio, luzDoRenderizador, luzDaCena } from './estudio.js';

export { FRENTE };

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

  // estado que os testes e o percurso leem
  const grf = (window.grfMotor = { backend: null, desenhando: false, _ultimaImagem: null, _perder: () => perder(), _descartar: () => motor.descartar() });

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
    r.setPixelRatio(dpr);
    // WebGL: contexto perdido (o three avisa por aqui); WebGPU: device.lost abaixo
    r.onDeviceLost = () => r === renderer && perdeu();
    device?.lost.then(() => device === p.device && renderer === r && perdeu());
    canvas = r.domElement;
    canvas.className = 'motor';
    canvas.hidden = dormindo;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    host.append(canvas);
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
    const congelada = !!grf._ultimaImagem;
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

  // só para teste: derruba a placa de propósito
  function perder() {
    if (device) device.destroy();
    else renderer?.backend.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  function medir() {
    w = host.clientWidth;
    h = host.clientHeight;
    if (!renderer || !w || !h) return;
    renderer.setSize(w, h, false);
    // ortográfica de frente, justa no aparelho, no formato do host
    const aspecto = w / h;
    const hx = Math.max(meia.x, meia.y * aspecto), hy = hx / aspecto;
    camera.left = -hx; camera.right = hx; camera.top = hy; camera.bottom = -hy;
    camera.near = 0.01; camera.far = meia.raio * 4 + 20;
    camera.position.set(0, 0, meia.raio * 2 + 10);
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
    lerpPose(a.de, a.para, a.ease(t), atual);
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
      pintar();
      medir();
    },
    cor(f) {
      fin = f;
      pintar();
      if (!dormindo && !anim) desenhar();
    },
    tema(escuro) {
      telaMat.color.setScalar(escuro ? 0 : BRANCO);
      if (!dormindo && !anim) desenhar();
    },
    pose(p) {
      parar();
      Object.assign(atual, p);
      desenhar();
    },
    // cancelável: uma chamada nova (ou pose, dormir, descartar) rejeita a anterior com AbortError
    animar(de, para, ms, ease) {
      parar();
      if (reduzir.matches || !(ms > 0)) {
        motor.pose(para); // sem giro animado: troca num quadro só
        return Promise.resolve();
      }
      return new Promise((res, rej) => {
        anim = { de, para, ms, ease, t0: performance.now(), res, rej };
        grf.desenhando = true;
        raf = requestAnimationFrame(quadro);
      });
    },
    async congelar() {
      if (!renderer) throw new Error('motor sem placa');
      desenhar();
      // no mesmo passo do desenho: depois a imagem da canvas pode não estar mais lá
      const img = await createImageBitmap(canvas);
      grf._ultimaImagem = img;
      return img;
    },
    // px CSS relativos ao host; o mesmo objeto a cada chamada (copie se for guardar)
    cantosDaTela() {
      if (!telas.length || !w || !h) return null;
      aplicarPose(atual);
      for (let i = 0; i < 4; i++) {
        v.copy(cantosLocais[i]).applyMatrix4(telas[0].matrixWorld).project(camera);
        const q = cantos[CANTOS[i]];
        q[0] = ((v.x + 1) / 2) * w;
        q[1] = ((1 - v.y) / 2) * h;
      }
      return cantos;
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

  // aparelho mínimo de teste (sem glb): só o plano da tela
  async function planoDaTela(tela) {
    const m = new Mesh(new PlaneGeometry(tela.w, tela.h), telaMat);
    m.name = tela.no;
    return m;
  }

  async function lerGlb(url) {
    const ktx2 = new KTX2Loader().setTranscoderPath(new URL('basis/', import.meta.url).href).detectSupport(renderer);
    try {
      const gltf = await new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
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
