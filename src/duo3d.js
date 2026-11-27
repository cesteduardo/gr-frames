// GR Frames · iPhone Duo em 3D (2.5.0)
// O mesmo jeito do visualizador do Galaxy Z Fold8 no site da Samsung:
// three.js, as duas metades com a dobra animada na dobradiça, luz de estúdio
// por mapa de ambiente (PMREM), tone mapping ACES, OrbitControls com inércia
// para girar 360°, atalhos de ângulo e a tela como imagem sem tone mapping.
// A Samsung carrega um GLB feito em programa 3D; o Duo não tem modelo
// público, então a geometria é montada aqui, com as medidas do próprio Frames
// (o Duo aberto deitado tem 929 × 665 pt) e a traseira da foto oficial
// "colors" do Newsroom (platô de vidro no topo, duas lentes, flash).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// medidas em pt, como no CSS do Frames
const W = 464.5; // metade: da dobradiça até a borda de fora
const H = 665;
const T = 26; // espessura de cada metade (DUO_THICK)
const R = 54; // canto de fora
const RH = 5; // canto do lado da dobradiça
const BS = 4; // arredondado do metal
const BT = 6;
const SPINE_OUT = 12; // lombada: quanto sai do corpo fechado
const SPINE_SHORT = 13; // mais curta em cima e embaixo

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

/* retângulo com um raio por canto (sup. esq., sup. dir., inf. dir., inf. esq.),
   com arcos de verdade */
function rrectArc(x0, y0, x1, y1, tl, tr, br, bl) {
  const s = new THREE.Shape();
  s.moveTo(x0 + bl, y0);
  s.lineTo(x1 - br, y0);
  if (br) s.absarc(x1 - br, y0 + br, br, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - tr);
  if (tr) s.absarc(x1 - tr, y1 - tr, tr, 0, Math.PI / 2, false);
  s.lineTo(x0 + tl, y1);
  if (tl) s.absarc(x0 + tl, y1 - tl, tl, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + bl);
  if (bl) s.absarc(x0 + bl, y0 + bl, bl, Math.PI, Math.PI * 1.5, false);
  return s;
}

/* forma plana com UV tirado das coordenadas: u = (x - ux0) / uw */
function faceGeo(shape, ux0, uw, vy0, vh, flipU = false) {
  const g = new THREE.ShapeGeometry(shape, 24);
  const p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let u = (p.getX(i) - ux0) / uw;
    if (flipU) u = 1 - u;
    uv.setXY(i, u, (p.getY(i) - vy0) / vh);
  }
  uv.needsUpdate = true;
  return g;
}

function bodyGeo(x0, x1, rl, rr) {
  // corpo de metal de uma metade, de x0 a x1, centrado em z
  const s = rrectArc(x0 + BS, -H / 2 + BS, x1 - BS, H / 2 - BS, rl - BS > 0 ? rl - BS : 0.5, rr - BS > 0 ? rr - BS : 0.5, rr - BS > 0 ? rr - BS : 0.5, rl - BS > 0 ? rl - BS : 0.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: T - 2 * BT,
    bevelEnabled: true,
    bevelThickness: BT,
    bevelSize: BS,
    bevelSegments: 8,
    curveSegments: 40,
  });
  g.translate(0, 0, -(T - 2 * BT) / 2);
  g.computeVertexNormals();
  return g;
}

function screenTex(canvas, renderer) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function blankCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const x = c.getContext('2d');
  x.fillStyle = '#050505';
  x.fillRect(0, 0, 8, 8);
  return c;
}

/* estúdio HDR feito no código (equiretangular em ponto flutuante): fundo
   escuro embaixo, claro em cima e softboxes bem mais fortes que 1. É isso que
   dá ao metal polido as faixas claras e escuras das fotos (a Samsung usa um
   .hdr por material; aqui um só, com contraste de estúdio). */
function studioHDR() {
  const w = 1024,
    h = 512,
    d = new Float32Array(w * h * 4);
  const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // caixas: [longitude central, latitude central, meia largura, meia altura, força] em graus
  const boxes = [
    [0, 62, 70, 14, 4], // faixa de cima, larga
    [180, 58, 50, 12, 3],
    [62, 14, 9, 34, 5], // tira vertical à esquerda
    [298, 18, 7, 30, 3.5], // tira à direita
    [128, 6, 18, 18, 1.4], // rebatedor
    [232, 10, 14, 22, 1],
  ];
  for (let j = 0; j < h; j++) {
    const lat = 90 - (j / (h - 1)) * 180;
    // céu claro, horizonte médio, chão escuro (o escuro faz o metal ter corpo)
    const base = lat > 0 ? 0.2 + 0.2 * sm(0, 70, lat) : 0.04 + 0.16 * sm(-60, 0, lat);
    for (let i = 0; i < w; i++) {
      const lon = (i / w) * 360;
      let v = base;
      for (const [cl, ca, hw, hh, k] of boxes) {
        let dl = Math.abs(lon - cl);
        dl = Math.min(dl, 360 - dl);
        v += k * (1 - sm(hw * 0.75, hw, dl)) * (1 - sm(hh * 0.75, hh, Math.abs(lat - ca)));
      }
      const o = (j * w + i) * 4;
      d[o] = v;
      d[o + 1] = v * 0.995;
      d[o + 2] = v * 0.985;
      d[o + 3] = 1;
    }
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createDuo3d(host, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15; // a Samsung usa 1,2
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'd3-canvas';
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = studioHDR();
  const env = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  scene.environment = env;
  scene.environmentIntensity = 1;
  // um recorte de luz de cima, para o metal ganhar a faixa clara das fotos
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-300, 900, 700);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  rim.position.set(700, -200, -600);
  scene.add(rim);
  // luz de cima e de trás, para o platô e as lentes ganharem borda clara
  const top = new THREE.DirectionalLight(0xffffff, 0.9);
  top.position.set(-200, 900, -700);
  scene.add(top);

  const camera = new THREE.PerspectiveCamera(26, 1, 50, 20000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.rotateSpeed = 0.75;
  controls.enablePan = false;
  controls.zoomSpeed = 0.6;

  /* ---------- materiais ---------- */
  const M = {
    metal: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.15 }),
    polish: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.14 }),
    glass: new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide }),
    plateau: new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x06070a, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
    lensIn: new THREE.MeshPhysicalMaterial({ color: 0x0c0f18, metalness: 0.5, roughness: 0.08, clearcoat: 1 }),
    flash: new THREE.MeshStandardMaterial({ color: 0xd9d2bd, roughness: 0.6, emissive: 0x2a2416 }),
    hole: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 }),
  };
  // tela: a imagem pura, sem tone mapping (como o emissiveMap da Samsung)
  const mkScreen = () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide });
  // vidro por cima da tela: só soma o reflexo do estúdio, fraco. É Basic de
  // propósito: com material que recebe luz, as luzes direcionais viravam uma
  // faixa clara por cima do site
  const glare = new THREE.MeshBasicMaterial({
    color: 0x000000,
    envMap: null, // posto logo abaixo, depois do PMREM
    combine: THREE.AddOperation,
    reflectivity: 0.06,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  glare.envMap = env;
  const innerMat = mkScreen(),
    coverMat = mkScreen();

  /* ---------- modelo ---------- */
  const root = new THREE.Group(); // recentra conforme a dobra
  scene.add(root);

  // metade da câmera (fica parada): x de 0 a W, frente em z = +T/2
  const right = new THREE.Group();
  root.add(right);
  right.add(new THREE.Mesh(bodyGeo(0, W, RH, R), M.metal));

  // tela de dentro (a grande): bezel do Frames aberto deitado, 919 × 655, raio 49
  const IB = { x: 459.5, y: 327.5, r: 49 };
  const innerR = faceGeo(rrectArc(0, -IB.y, IB.x, IB.y, 0, IB.r, IB.r, 0), -IB.x, IB.x * 2, -IB.y, IB.y * 2);
  const innerRMesh = new THREE.Mesh(innerR, innerMat);
  innerRMesh.position.z = T / 2 + 0.25;
  right.add(innerRMesh);
  const glareR = new THREE.Mesh(innerR, glare);
  glareR.position.z = T / 2 + 0.4;
  right.add(glareR);

  // traseira de vidro fosco
  const backShape = rrectArc(2.5, -H / 2 + 2.5, W - 2.5, H / 2 - 2.5, RH, R - 2.5, R - 2.5, RH);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(backShape, 40), M.glass);
  back.rotation.y = Math.PI;
  back.scale.x = -1; // continua em x de 0 a W, virada para trás
  back.position.z = -T / 2 - 0.25;
  right.add(back);

  // platô da câmera: faixa no topo, da borda de fora até perto da dobradiça
  const PL = { x0: 14, x1: W - 9, y1: H / 2 - 9, y0: H / 2 - 172, d: 4.5 };
  const plShape = rrectArc(PL.x0, PL.y0, PL.x1, PL.y1, 9, R - 9, 40, 9);
  const plGeo = new THREE.ExtrudeGeometry(plShape, { depth: PL.d - 3, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 3, bevelSegments: 6, curveSegments: 40 });
  const plateau = new THREE.Mesh(plGeo, M.plateau);
  plateau.scale.z = -1;
  plateau.position.z = -T / 2 - 0.3;
  right.add(plateau);
  const plTop = plateau.position.z - (PL.d - 3) - 1.5; // face do platô (z)

  // duas lentes lado a lado, na ponta de fora, e o flash perto da dobradiça
  const lensY = H / 2 - 90;
  const ringGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(53.6, 0),
      new THREE.Vector2(53.6, 2.2),
      new THREE.Vector2(53, 3.6),
      new THREE.Vector2(51.2, 5.4),
      new THREE.Vector2(49.2, 6.7),
      new THREE.Vector2(47.6, 7.1),
      new THREE.Vector2(46.6, 6.6),
      new THREE.Vector2(46.5, 2),
    ],
    96,
  );
  for (const lx of [W - 116, W - 233]) {
    // anel de metal polido com chanfro (perfil girado): a face inclinada pega
    // a luz do estúdio e faz o brilho claro com borda escura da foto oficial
    const ring = new THREE.Mesh(ringGeo, M.polish);
    ring.rotation.x = -Math.PI / 2; // o eixo do torno (+y) aponta para trás (-z)
    ring.position.set(lx, lensY, plTop);
    right.add(ring);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(46.5, 46.5, 6.6, 96), M.lens);
    glass.rotation.x = Math.PI / 2;
    glass.position.set(lx, lensY, plTop - 3.3);
    right.add(glass);
    const el = new THREE.Mesh(new THREE.SphereGeometry(24, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.lensIn);
    el.rotation.x = -Math.PI / 2;
    el.scale.y = 0.07;
    el.position.set(lx, lensY, plTop - 6.6);
    right.add(el);
  }
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 1.2, 40), M.flash);
  flash.rotation.x = Math.PI / 2;
  flash.position.set(W - 318, H / 2 - 60, plTop - 0.5);
  right.add(flash);
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1, 20), M.hole);
  mic.rotation.x = Math.PI / 2;
  mic.position.set(W - 318, H / 2 - 118, plTop - 0.4);
  right.add(mic);

  // botões: dois em cima (posições do .dz-b1/.dz-b2 no deitado) e um na lateral
  const btn = (w, h, d) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) / 2 - 0.1), M.polish);
  for (const bx of [193.5, 257.5]) {
    const b = btn(36, 7, 9);
    b.position.set(bx, H / 2 + 1.2, 0);
    right.add(b);
  }
  const side = btn(7, 84, 9);
  side.position.set(W + 1.2, H / 2 - 248, 0);
  right.add(side);

  // metade da tela de fora (gira): pivô na dobradiça, rente à frente
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, T / 2);
  root.add(pivot);
  const left = new THREE.Group();
  left.position.z = -T / 2; // no pivô, o corpo fica de z = -T a 0
  pivot.add(left);
  left.add(new THREE.Mesh(bodyGeo(-W, 0, R, RH), M.metal));
  const innerL = faceGeo(rrectArc(-IB.x, -IB.y, 0, IB.y, IB.r, 0, 0, IB.r), -IB.x, IB.x * 2, -IB.y, IB.y * 2);
  const innerLMesh = new THREE.Mesh(innerL, innerMat);
  innerLMesh.position.z = T / 2 + 0.25;
  left.add(innerLMesh);
  const glareL = new THREE.Mesh(innerL, glare);
  glareL.position.z = T / 2 + 0.4;
  left.add(glareL);

  // tela de fora: bezel do Frames fechado (479 × 696, raios 4 e 47) na escala desta metade
  const sx = W / 490,
    sy = H / 706;
  const CB = { x0: 6 * sx, x1: 485 * sx, y: 348 * sy, rh: 4, ro: 47 * sx };
  const coverShape = rrectArc(CB.x0, -CB.y, CB.x1, CB.y, CB.rh, CB.ro, CB.ro, CB.rh);
  const cover = new THREE.Mesh(faceGeo(coverShape, CB.x0, CB.x1 - CB.x0, -CB.y, CB.y * 2), coverMat);
  // forma desenhada com a dobradiça em x = 0 e a borda de fora em +x; girar 180°
  // em y põe a borda de fora em -x e a face virada para trás, como deve
  cover.rotation.y = Math.PI;
  cover.position.z = -T / 2 - 0.25;
  left.add(cover);
  const glareC = new THREE.Mesh(cover.geometry, glare);
  glareC.rotation.y = Math.PI;
  glareC.position.z = -T / 2 - 0.4;
  left.add(glareC);
  // vidro preto em volta da tela de fora (até o metal)
  const coverGlass = new THREE.Mesh(new THREE.ShapeGeometry(rrectArc(2.5, -H / 2 + 2.5, W - 2.5, H / 2 - 2.5, RH, R - 2.5, R - 2.5, RH), 40), new THREE.MeshPhysicalMaterial({ color: 0x040404, roughness: 0.06, clearcoat: 1, side: THREE.DoubleSide }));
  coverGlass.rotation.y = Math.PI;
  coverGlass.position.z = -T / 2 - 0.15;
  left.add(coverGlass);
  // vidro preto atrás das telas de dentro
  for (const [g, x0, x1, rl, rr] of [[right, 2.5, W, RH, R - 2.5], [left, -W, -2.5, R - 2.5, RH]]) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(rrectArc(x0, -H / 2 + 2.5, x1, H / 2 - 2.5, rl, rr, rr, rl), 40), coverGlass.material);
    m.position.z = T / 2 + 0.15;
    g.add(m);
  }

  // lombada: meia elipse que gira na metade do ângulo e sai do corpo ao fechar
  const spine = new THREE.Group();
  spine.position.set(0, 0, T / 2);
  root.add(spine);
  const spGeo = new THREE.CylinderGeometry(1, 1, H - 2 * SPINE_SHORT, 64, 1, false, Math.PI / 2, Math.PI);
  const spMesh = new THREE.Mesh(spGeo, M.metal);
  spMesh.scale.set(T + 0.4, 1, SPINE_OUT + BS);
  spine.add(spMesh);

  /* ---------- estado ---------- */
  let fold = opts.open ? 0 : 1; // 0 aberto, 1 fechado
  let dirty = true;
  const invalidate = () => (dirty = true);
  controls.addEventListener('change', invalidate);

  function pose(f) {
    const phi = Math.PI * f;
    pivot.rotation.y = phi;
    spine.rotation.y = phi / 2;
    // aberto, a ponta fica rente às costas; fechado, sai SPINE_OUT do corpo
    spMesh.position.z = -(T - SPINE_OUT - BS) * Math.cos(phi / 2);
    // fechado, a pilha vai de x 0 a W e z -T/2 a 3T/2: recentra
    root.position.set(-(W / 2) * f, 0, -(T / 2) * f);
    // a tela de dentro some quando as metades se fecham (evita brilho entre elas)
    innerRMesh.visible = innerLMesh.visible = glareR.visible = glareL.visible = f < 0.985;
    invalidate();
  }
  pose(fold);

  /* ---------- câmera ---------- */
  const size = () => {
    const r = host.getBoundingClientRect();
    return [Math.max(1, r.width), Math.max(1, r.height)];
  };
  // distância para o aparelho ocupar ~72% da vista
  function fitDist(f = fold) {
    const [w, h] = size();
    const aspect = w / h;
    const bw = lerp(2 * W, W + SPINE_OUT, f) * 1.08,
      bh = H * 1.08;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const dh = bh / 0.78 / (2 * Math.tan(vfov / 2));
    const dw = bw / 0.78 / (2 * Math.tan(vfov / 2)) / aspect;
    return Math.max(dh, dw) + T;
  }
  function resize() {
    const [w, h] = size();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    controls.minDistance = fitDist(0) * 0.45;
    controls.maxDistance = fitDist(0) * 2.2;
    invalidate();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const sph = new THREE.Spherical();
  const VIEWS = {
    front: [0, 90],
    back: [180, 90],
    left: [-90, 90],
    right: [90, 90],
    top: [0, 8],
    bottom: [0, 172],
    three: [-28, 78],
  };
  function setCam(az, pol, dist) {
    sph.set(dist, THREE.MathUtils.degToRad(pol), THREE.MathUtils.degToRad(az));
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
  }

  /* ---------- animações ---------- */
  let anims = [];
  function animate(dur, step, done) {
    const a = { t0: performance.now(), dur: reduce ? 1 : dur, step, done };
    anims.push(a);
    invalidate();
    return a;
  }
  let camAnim = null;
  function view(name, dur = 900) {
    const v = Array.isArray(name) ? name : VIEWS[name];
    if (!v) return;
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    const az0 = THREE.MathUtils.radToDeg(sph.theta),
      pol0 = THREE.MathUtils.radToDeg(sph.phi),
      d0 = sph.radius;
    let az1 = v[0];
    // pelo caminho mais curto
    while (az1 - az0 > 180) az1 -= 360;
    while (az1 - az0 < -180) az1 += 360;
    const d1 = fitDist();
    if (camAnim) anims = anims.filter((x) => x !== camAnim);
    controls.enabled = false;
    camAnim = animate(dur, (k) => setCam(lerp(az0, az1, k), lerp(pol0, v[1], k), lerp(d0, d1, k)), () => {
      controls.enabled = true;
      camAnim = null;
    });
  }
  let foldAnim = null;
  function setOpen(open, dur = 1150) {
    const from = fold,
      to = open ? 0 : 1;
    if (from === to && !foldAnim) return;
    if (foldAnim) anims = anims.filter((x) => x !== foldAnim);
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    const d0 = sph.radius,
      d1 = fitDist(to) * (sph.radius / fitDist(from));
    foldAnim = animate(Math.abs(to - from) * dur, (k) => {
      fold = lerp(from, to, k);
      pose(fold);
      sph.setFromVector3(camera.position.clone().sub(controls.target));
      sph.radius = lerp(d0, d1, k);
      camera.position.setFromSpherical(sph).add(controls.target);
    }, () => (foldAnim = null));
  }

  /* ---------- acabamento e telas ---------- */
  function setFinish(f) {
    if (!f) return;
    const c = (x) => new THREE.Color(x);
    const dark = c(f.swatch).getHSL({}).l < 0.4;
    M.metal.color.copy(c(f.b3));
    M.polish.color.copy(c(f.b3)).lerp(c(f.b2), 0.35);
    // o vidro escuro pega muita luz do estúdio: compensa para ficar no tom da foto
    M.glass.color.copy(c(f.swatch)).multiplyScalar(dark ? 0.62 : 1);
    M.plateau.color.copy(M.glass.color).offsetHSL(0, 0, dark ? 0.015 : 0.01);
    M.metal.roughness = dark ? 0.26 : 0.18;
    invalidate();
  }
  function setScreens(innerCanvas, coverCanvas) {
    for (const [m, cv] of [[innerMat, innerCanvas], [coverMat, coverCanvas]]) {
      m.map?.dispose();
      m.map = screenTex(cv || blankCanvas(), renderer);
      m.needsUpdate = true;
    }
    invalidate();
  }
  setFinish(opts.finish);
  setScreens(opts.inner, opts.cover);

  /* ---------- laço ---------- */
  resize();
  controls.target.set(0, 0, 0);
  const sv = VIEWS.three;
  // entrada: chega girando de lado até a vista de três quartos
  setCam(sv[0] - (reduce ? 0 : 50), sv[1], fitDist() * (reduce ? 1 : 1.12));
  controls.update();
  let raf = 0,
    alive = true;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (anims.length) {
      for (const a of [...anims]) {
        const k = Math.min(1, (now - a.t0) / a.dur);
        a.step(ease(k));
        if (k >= 1) {
          anims = anims.filter((x) => x !== a);
          a.done?.();
        }
      }
      dirty = true;
    }
    if (controls.enabled && controls.update()) dirty = true;
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  if (!reduce) {
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    const az0 = THREE.MathUtils.radToDeg(sph.theta),
      d0 = sph.radius,
      d1 = fitDist();
    controls.enabled = false;
    animate(1100, (k) => setCam(lerp(az0, sv[0], k), sv[1], lerp(d0, d1, k)), () => (controls.enabled = true));
  }

  /* PNG: desenha de novo num tamanho maior, fundo transparente */
  async function png(scale = 2) {
    const [w, h] = size();
    const pr = renderer.getPixelRatio();
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    // toBlob no mesmo instante do render: o buffer ainda está lá
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    invalidate();
    return blob;
  }

  function dispose() {
    alive = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    controls.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    for (const m of [...Object.values(M), innerMat, coverMat, coverGlass.material, glare]) {
      m.map?.dispose();
      m.dispose();
    }
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss?.();
    canvas.remove();
  }

  return {
    view,
    setOpen,
    get open() {
      return fold < 0.5;
    },
    setFinish,
    setScreens,
    png,
    dispose,
    resize,
  };
}
