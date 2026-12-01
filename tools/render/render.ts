/* GR Frames · gerador das molduras fotorrealistas.
   Renderiza um modelo 3D (glTF, CC BY, ver public/CREDITOS.md) de frente, com luz
   de estúdio (HDRI CC0), e devolve:
   - frame: a foto do aparelho com a tela recortada (transparente);
   - mask:  a forma exata da tela (branco), com os cantos de verdade;
   - rect:  o retângulo da tela na foto, em pixels.
   Roda no navegador (Chromium, pelo Playwright): tools/render/run.mjs. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface Job {
  model: string;
  screen: string[];
  hide?: string[];
  /** materiais pintados com a cor do acabamento */
  tint?: { materials: string[]; color: string; strength?: number };
  /** várias pinturas (ex.: aro na cor do acabamento e antenas num tom mais escuro) */
  tints?: { materials: string[]; color: string; strength?: number; roughness?: number; metalness?: number }[];
  /** altura da saída, em pixels */
  height: number;
  hdri?: string;
  /** giro extra depois de alinhar a tela de frente (graus em Z) */
  roll?: number;
  /** giro em torno do eixo vertical (graus), para olhar as laterais; só diagnóstico */
  yaw?: number;
  exposure?: number;
  /** gira a luz de estúdio em torno do aparelho (graus) */
  envRotate?: number;
  envIntensity?: number;
  /** formato da moldura: png (padrão) ou webp (menor, com transparência) */
  format?: 'png' | 'webp';
  /** preenche furos fechados na tela (ilha, câmera): a ilha do app entra no lugar */
  fillHoles?: boolean;
  /** borda preta de baixo com a mesma altura em todo o trecho reto: no iPhone 17
   *  Pro a faixa de antena de baixo sobe 1 a 2 px para dentro dela e fazia um
   *  degrau claro no meio (x 595 a 743 na foto de 1339) */
  evenBottomBezel?: boolean;
}

export interface Result {
  frame: string;
  mask: string;
  rect: { x: number; y: number; w: number; h: number };
  size: { w: number; h: number };
  info: string[];
}

const info: string[] = [];
const step = (s: string) => console.log('etapa: ' + s + ' ' + Math.round(performance.now()));

/** malhas pelo nome do objeto ou pelo nome do material */
function meshesOf(root: THREE.Object3D, names: string[]): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x.name);
    if (names.some((n) => m.name === n || m.parent?.name === n || mats.includes(n))) out.push(m);
  });
  if (!out.length) info.push('tela não achada: ' + names.join(','));
  return out;
}

function worldBox(objs: THREE.Object3D[]): THREE.Box3 {
  const b = new THREE.Box3();
  for (const o of objs) b.expandByObject(o);
  return b;
}

/** gira o modelo para a tela olhar para a câmera (+Z), com o lado maior em pé */
function faceScreen(root: THREE.Object3D, screens: THREE.Mesh[]) {
  root.updateMatrixWorld(true);
  // normal média da tela, pelos triângulos
  const n = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const m of screens) {
    const g = m.geometry;
    const pos = g.attributes.position;
    const idx = g.index;
    const tri = idx ? idx.count / 3 : pos.count / 3;
    const step = Math.max(1, Math.floor(tri / 400));
    for (let t = 0; t < tri; t += step) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      n.add(new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)));
    }
  }
  n.normalize();
  // o sentido certo é o que sai do aparelho: do centro do modelo para a tela
  const center = worldBox([root]).getCenter(new THREE.Vector3());
  const sc = worldBox(screens).getCenter(new THREE.Vector3());
  if (sc.clone().sub(center).dot(n) < 0) n.negate();
  root.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 0, 1)));
  root.updateMatrixWorld(true);
  info.push('normal da tela: ' + n.toArray().map((v) => v.toFixed(2)).join(','));
}

function standUp(root: THREE.Object3D, screens: THREE.Mesh[], portrait: boolean) {
  const s = worldBox(screens).getSize(new THREE.Vector3());
  const isPortrait = s.y >= s.x;
  if (isPortrait !== portrait) {
    root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    root.updateMatrixWorld(true);
  }
}

function tintMaterials(root: THREE.Object3D, t: NonNullable<Job['tint']> & { roughness?: number }) {
  const target = new THREE.Color(t.color);
  let hit = 0;
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (!t.materials.includes(mat.name)) continue;
      hit++;
      // a cor do acabamento substitui a do modelo; a textura (riscos, brilho) fica
      mat.color = mat.color.clone().lerp(target, t.strength ?? 1);
      if (mat.map && (t.strength ?? 1) >= 1) {
        mat.color = target.clone();
      }
      const tt = t as { roughness?: number; metalness?: number };
      if (tt.roughness !== undefined) mat.roughness = tt.roughness;
      if (tt.metalness !== undefined) mat.metalness = tt.metalness;
      mat.needsUpdate = true;
    }
  });
  info.push(`acabamento ${t.color}: ${hit} materiais`);
}

async function loadModel(url: string, renderer: THREE.WebGLRenderer) {
  const ktx2 = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer);
  const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

function readCanvas(src: HTMLCanvasElement, w: number, h: number): ImageData {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  return ctx.getImageData(0, 0, w, h);
}

export async function render(job: Job): Promise<Result> {
  info.length = 0;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = job.exposure ?? 1;
  renderer.setClearColor(0x000000, 0);

  step('renderer');
  const scene = new THREE.Scene();
  const hdr = await new HDRLoader().loadAsync(job.hdri ?? '/hdri/studio_small_09.hdr');
  step('hdri');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentRotation.set(0, ((job.envRotate ?? 0) * Math.PI) / 180, 0);
  scene.environmentIntensity = job.envIntensity ?? 1;

  step('env');
  const root = await loadModel(job.model, renderer);
  step('modelo');
  scene.add(root);
  for (const n of job.hide ?? []) {
    const o = root.getObjectByName(n);
    if (o) o.visible = false;
  }
  const screens = meshesOf(root, job.screen);
  if (!screens.length) throw new Error('sem tela: ' + job.screen.join(','));
  faceScreen(root, screens);
  standUp(root, screens, worldBox(screens).getSize(new THREE.Vector3()).y >= worldBox(screens).getSize(new THREE.Vector3()).x);
  if (job.roll) {
    root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (job.roll * Math.PI) / 180));
    root.updateMatrixWorld(true);
  }
  if (job.yaw) {
    root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (job.yaw * Math.PI) / 180));
    root.updateMatrixWorld(true);
  }
  if (job.tint) tintMaterials(root, job.tint);
  for (const t of job.tints ?? []) tintMaterials(root, t);

  // câmera ortográfica de frente, justa no aparelho
  const box = worldBox([root]);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const pad = size.y * 0.004;
  const H = job.height;
  const W = Math.round((H * (size.x + pad * 2)) / (size.y + pad * 2));
  renderer.setSize(W, H, false);
  const cam = new THREE.OrthographicCamera(-(size.x / 2 + pad), size.x / 2 + pad, size.y / 2 + pad, -(size.y / 2 + pad), 0.01, size.z * 20 + 1000);
  cam.position.set(center.x, center.y, box.max.z + size.z * 5 + 10);
  cam.lookAt(center.x, center.y, center.z);

  // 1. a foto, com a tela preta
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const original = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  for (const m of screens) {
    original.set(m, m.material);
    m.material = black;
  }
  step('render foto');
  renderer.render(scene, cam);
  step('foto ok');
  const beauty = readCanvas(renderer.domElement, W, H);

  // 2. a máscara: só a tela, branca
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const visible = new Map<THREE.Object3D, boolean>();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      visible.set(o, o.visible);
      o.visible = screens.includes(o as THREE.Mesh);
    }
  });
  for (const m of screens) m.material = white;
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  scene.environment = null;
  renderer.render(scene, cam);
  const mask = readCanvas(renderer.domElement, W, H);
  renderer.toneMapping = tm;
  for (const [o, v] of visible) o.visible = v;
  for (const [m, mat] of original) m.material = mat;

  // 3. furos fechados dentro da tela (a ilha, a câmera) entram no recorte: tudo o
  //    que não se liga à borda da imagem por fora da tela vira tela. A ilha do app
  //    aparece no lugar da do modelo.
  if (job.fillHoles) {
    const outside = new Uint8Array(W * H);
    const stack: number[] = [];
    const push = (p: number) => {
      if (!outside[p] && mask.data[p * 4] < 128) {
        outside[p] = 1;
        stack.push(p);
      }
    };
    for (let x = 0; x < W; x++) push(x), push((H - 1) * W + x);
    for (let y = 0; y < H; y++) push(y * W), push(y * W + W - 1);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % W;
      if (x > 0) push(p - 1);
      if (x < W - 1) push(p + 1);
      if (p >= W) push(p - W);
      if (p < W * (H - 1)) push(p + W);
    }
    for (let p = 0; p < W * H; p++) if (!outside[p]) mask.data[p * 4] = 255;
  }

  // 4. recorta a tela da foto; acha o retângulo da tela
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const m = mask.data[i] / 255;
      if (m > 0.5) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      beauty.data[i + 3] = Math.round(beauty.data[i + 3] * (1 - m));
      mask.data[i + 3] = Math.round(255 * m);
      mask.data[i] = mask.data[i + 1] = mask.data[i + 2] = 255;
    }
  // 5. borda preta de baixo igual em todo o trecho reto (ver Job.evenBottomBezel)
  if (job.evenBottomBezel) {
    const lum = (x: number, y: number) => {
      const i = (y * W + x) * 4;
      return beauty.data[i + 3] < 200 ? -1 : 0.299 * beauty.data[i] + 0.587 * beauty.data[i + 1] + 0.114 * beauty.data[i + 2];
    };
    // trecho reto: longe dos cantos (o raio da tela passa de 180 px nesta escala)
    const xa = x0 + Math.round((x1 - x0) * 0.2), xb = x1 - Math.round((x1 - x0) * 0.2);
    const edge = new Map<number, number>();
    for (let x = xa; x <= xb; x++) {
      let y = y1 + 1;
      while (y < H - 1 && lum(x, y) < 0) y++; // resto do recorte da tela
      // limite relativo: metade do brilho do metal logo abaixo (o metal do Black
      // é quase tão escuro quanto a borda; um limite fixo atravessava o aro)
      let M = 0;
      for (let k = y; k < Math.min(H, y + 60); k++) M = Math.max(M, lum(x, k));
      const T = M / 2;
      while (y < H - 1 && lum(x, y) >= 0 && lum(x, y) <= T) y++;
      edge.set(x, y);
    }
    const count = new Map<number, number>();
    for (const y of edge.values()) count.set(y, (count.get(y) ?? 0) + 1);
    const B = [...count].sort((a, b) => b[1] - a[1])[0][0];
    let fixed = 0;
    for (let x = xa; x <= xb; x++) {
      if (edge.get(x)! >= B) continue;
      // coluna boa mais próxima (mesma borda), copiada da tela até um pouco abaixo da borda
      let d = 1, src = -1;
      while (src < 0 && d < xb - xa) {
        if (edge.get(x - d) === B) src = x - d;
        else if (edge.get(x + d) === B) src = x + d;
        d++;
      }
      if (src < 0) continue;
      for (let y = y1 + 1; y <= B + 4; y++) {
        const a = (y * W + x) * 4, b = (y * W + src) * 4;
        for (let k = 0; k < 4; k++) beauty.data[a + k] = beauty.data[b + k];
      }
      fixed++;
    }
    info.push(`borda de baixo: ${fixed} colunas acertadas (borda em ${B})`);
  }

  const toUrl = (img: ImageData, webp = false) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    c.getContext('2d')!.putImageData(img, 0, 0);
    return webp ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/png');
  };
  renderer.dispose();
  return { frame: toUrl(beauty, job.format === 'webp'), mask: toUrl(mask), rect: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, size: { w: W, h: H }, info: [...info] };
}

(window as any).grfRender = render;

/** lista malhas (com tamanho) e materiais de um modelo, para configurar os trabalhos */
export async function list(url: string) {
  const renderer = new THREE.WebGLRenderer();
  const root = await loadModel(url, renderer);
  root.updateMatrixWorld(true);
  const meshes: { name: string; mat: string; size: number[] }[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => `${x.name}${(x as THREE.MeshStandardMaterial).color ? '#' + (x as THREE.MeshStandardMaterial).color.getHexString() : ''}`);
    meshes.push({ name: m.name + (m.parent?.name ? ' < ' + m.parent.name : ''), mat: mats.join('|'), size: s.toArray().map((v) => +v.toFixed(3)) });
  });
  renderer.dispose();
  return meshes;
}
(window as any).grfList = list;
