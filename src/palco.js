/* GR Frames · palco em WebGPU.
   Desenha o estúdio atrás dos aparelhos: o mesmo fundo do CSS (cor do palco e
   quatro manchas de luz), sem degraus no gradiente (dither), mais uma piscina de
   luz atrás de cada aparelho e uma sombra de contato bem leve embaixo dele.
   Os aparelhos continuam no HTML, intactos; o palco só acompanha onde eles estão.
   - desenha sob demanda: só quando algo muda (troca, giro, zoom, arrasto, tema);
   - nenhum objeto novo por quadro: uniforms num Float32Array fixo;
   - sem WebGPU, ou com placa em modo software, nada muda (fica o fundo do CSS);
   - com window.grfMeasureGpu, mede o tempo de GPU (timestamp-query) e grava em
     window.grfGpuTime, que o percurso (?percurso) lê. */

const WGSL = /* wgsl */ `
struct U {
  size: vec2f,      // tamanho do palco em px (CSS)
  dpr: f32,
  dark: f32,        // 0 claro, 1 escuro (com transição)
  a: vec4f,         // aparelho 1: centro x, centro y, largura, altura (px)
  b: vec4f,         // aparelho 2 (comparar); largura 0 = não há
  lit: vec2f,       // intensidade da luz do aparelho 1 e 2 (entra e sai suave)
  pad: vec2f,
};
@group(0) @binding(0) var<uniform> u: U;

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array(vec2f(-1, -3), vec2f(-1, 1), vec2f(3, 1));
  return vec4f(p[i], 0, 1);
}

// radial-gradient(Rx% Ry% at Cx% Cy%, cor, transparent 70%) do CSS
fn spot(p: vec2f, c: vec2f, r: vec2f, col: vec4f) -> vec4f {
  let t = length((p - c * u.size) / (r * u.size)) / 0.7;
  let a = col.a * clamp(1.0 - t, 0.0, 1.0);
  return vec4f(col.rgb, a);
}
fn over(dst: vec3f, s: vec4f) -> vec3f { return mix(dst, s.rgb, s.a); }

// ruído de meio tom, para o gradiente não fazer degrau
fn hash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.1030));
  let r = q + dot(q, q.yx + 33.33);
  return fract((r.x + r.y) * r.x);
}

fn studio(p: vec2f, d: vec4f, k: f32, dark: f32) -> vec3f {
  // luz de estúdio: elipse larga e alta, bem acima do centro, muito suave;
  // clareia o fundo sem encostar branco na borda do aparelho
  let c = d.xy - vec2f(0.0, d.w * 0.22);
  let r = vec2f(d.z * 1.35 + 320.0, d.w * 0.95 + 260.0);
  let t = length((p - c) / r);
  let pool = (1.0 - smoothstep(0.0, 1.0, t)) * k;
  // sombra de contato: elipse achatada rente à base do aparelho
  let f = vec2f(d.x, d.y + d.w * 0.5 + 4.0);
  let fr = vec2f(d.z * 0.46 + 24.0, 12.0 + d.w * 0.03);
  let ft = length((p - f) / fr);
  let floor = (1.0 - smoothstep(0.1, 1.0, ft)) * k;
  // claro: luz branca e sombras cinza; escuro: luz fria bem discreta
  let light = mix(vec3f(1.0) * 0.065, vec3f(0.55, 0.6, 0.75) * 0.06, dark) * pool;
  let shade = mix(0.05, 0.2, dark) * floor;
  return light - vec3f(shade);
}

@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let p = fp.xy / u.dpr;
  let dark = u.dark;
  // cor do palco: --stage
  var c = mix(vec3f(0.9608, 0.9608, 0.9686), vec3f(0.0471, 0.0471, 0.0549), dark);
  // as quatro manchas, na ordem do CSS (a primeira fica por cima)
  c = over(c, spot(p, vec2f(0.30, 1.00), vec2f(0.45, 0.40), mix(vec4f(1.0, 0.745, 0.431, 0.12), vec4f(1.0, 0.588, 0.235, 0.12), dark)));
  c = over(c, spot(p, vec2f(0.92, 1.00), vec2f(0.60, 0.55), mix(vec4f(1.0, 0.471, 0.588, 0.14), vec4f(0.863, 0.235, 0.471, 0.20), dark)));
  c = over(c, spot(p, vec2f(0.96, 0.10), vec2f(0.50, 0.45), mix(vec4f(0.353, 0.824, 0.745, 0.14), vec4f(0.157, 0.745, 0.667, 0.16), dark)));
  c = over(c, spot(p, vec2f(0.08, 0.04), vec2f(0.60, 0.50), mix(vec4f(0.431, 0.588, 1.0, 0.20), vec4f(0.275, 0.431, 1.0, 0.30), dark)));
  // estúdio: luz e sombra de cada aparelho
  if (u.a.z > 0.0) { c += studio(p, u.a, u.lit.x, dark); }
  if (u.b.z > 0.0) { c += studio(p, u.b, u.lit.y, dark); }
  c += (hash(fp.xy) + hash(fp.xy + 17.0) - 1.0) / 255.0;
  return vec4f(clamp(c, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

// estado: alvo e valor atual de cada número animado
const N = 14; // dark, a(4), b(4), lit(2), sobra
const cur = new Float32Array(N);
const goal = new Float32Array(N);
const uni = new Float32Array(16); // layout da struct U (64 bytes)

let device, ctx, pipe, bind, ubuf, canvas, qset, qbuf, qread, qpending = false;
let running = false, lastT = 0, dirty = true, w = 0, h = 0, dpr = 1;
let stage, devBox;

const $ = (s) => document.querySelector(s);

/** onde estão os aparelhos agora (lido só em eventos, nunca por quadro) */
function readTargets() {
  // comparar: os dois aparelhos ficam num recipiente próprio (.compare), e o
  // aparelho de sempre fica escondido
  const cmp = stage.querySelector(".compare");
  const units = cmp ? cmp.querySelectorAll(".dev") : devBox ? devBox.querySelectorAll(".dev.unit") : [];
  const off = stage.getBoundingClientRect();
  goal[0] = document.body.classList.contains("dark") ? 1 : 0;
  for (let i = 0; i < 2; i++) {
    const e = units[i];
    const o = 1 + i * 4;
    if (!e || e.closest(".old-dev")) {
      goal[9 + i] = 0;
      continue;
    }
    const r = e.getBoundingClientRect();
    goal[o] = r.left + r.width / 2;
    goal[o + 1] = r.top + r.height / 2;
    goal[o + 2] = r.width;
    goal[o + 3] = r.height;
    goal[9 + i] = r.width > 0 && r.right > off.left ? 1 : 0;
    // aparelho que acabou de aparecer: a luz nasce no lugar, sem viajar da origem
    if (cur[o + 2] === 0) for (let k = 0; k < 4; k++) cur[o + k] = goal[o + k];
  }
  kick();
}

// várias mudanças no mesmo quadro: uma leitura só, antes do desenho
let queued = false;
function soon() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    readTargets();
  });
}

function kick() {
  dirty = true;
  if (!running) {
    running = true;
    lastT = 0;
    requestAnimationFrame(frame);
  }
}

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  w = innerWidth;
  h = innerHeight;
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  readTargets();
}

function frame(t) {
  // tempo real desde o último quadro: a suavização não depende do ritmo da tela
  const dt = lastT ? Math.min(0.5, (t - lastT) / 1000) : 1 / 60;
  lastT = t;
  // aproximação exponencial (~0,3 s para chegar), igual em 60, 75 ou 144 Hz
  const f = 1 - Math.exp(-dt / 0.1);
  let moving = false;
  for (let i = 0; i < 11; i++) {
    const g = goal[i];
    cur[i] += (g - cur[i]) * f;
    const near = i === 0 || i >= 9 ? 0.003 : 0.3;
    if (Math.abs(g - cur[i]) > near) moving = true;
    else cur[i] = g;
  }
  if (moving || dirty) draw();
  dirty = false;
  if (moving || window.grfMeasureGpu) requestAnimationFrame(frame);
  else running = false;
}

function draw() {
  uni[0] = w; uni[1] = h; uni[2] = dpr; uni[3] = cur[0];
  for (let i = 0; i < 8; i++) uni[4 + i] = cur[1 + i];
  uni[12] = cur[9]; uni[13] = cur[10];
  device.queue.writeBuffer(ubuf, 0, uni);
  const enc = device.createCommandEncoder();
  // o descritor é sempre o mesmo objeto; só a textura do quadro muda
  ATT.view = ctx.getCurrentTexture().createView();
  PASS.timestampWrites = qset && window.grfMeasureGpu ? TSW : undefined;
  const pass = enc.beginRenderPass(PASS);
  pass.setPipeline(pipe);
  pass.setBindGroup(0, bind);
  pass.draw(3);
  pass.end();
  const measure = qset && window.grfMeasureGpu && !qpending;
  if (measure) {
    enc.resolveQuerySet(qset, 0, 2, qbuf, 0);
    enc.copyBufferToBuffer(qbuf, 0, qread, 0, 16);
  }
  device.queue.submit([enc.finish()]);
  if (measure) {
    qpending = true;
    qread.mapAsync(GPUMapMode.READ).then(() => {
      const v = new BigUint64Array(qread.getMappedRange());
      window.grfGpuTime = Number(v[1] - v[0]) / 1e6;
      qread.unmap();
      qpending = false;
    }, () => (qpending = false));
  }
}
const ATT = { view: null, loadOp: "clear", storeOp: "store", clearValue: { r: 0, g: 0, b: 0, a: 1 } };
const PASS = { colorAttachments: [ATT], timestampWrites: undefined };
let TSW;

let started = null;
export function start(opts) {
  return (started ||= boot(opts));
}
async function boot({ force = false } = {}) {
  if (!navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return false;
    // placa em modo software (sem GPU de verdade): o CSS é mais barato
    const fallback = adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter || /swiftshader/i.test(adapter.info?.vendor + adapter.info?.architecture + adapter.info?.description);
    if (fallback && !force) return false;
    const ts = adapter.features.has("timestamp-query");
    device = await adapter.requestDevice({ requiredFeatures: ts ? ["timestamp-query"] : [] });
    canvas = document.createElement("canvas");
    canvas.id = "palco";
    canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("webgpu");
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: "opaque" });
    const mod = device.createShaderModule({ code: WGSL });
    pipe = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: mod, entryPoint: "vs" },
      fragment: { module: mod, entryPoint: "fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    });
    ubuf = device.createBuffer({ size: uni.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubuf } }] });
    if (ts) {
      qset = device.createQuerySet({ type: "timestamp", count: 2 });
      qbuf = device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      qread = device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      TSW = { querySet: qset, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 };
    }
    device.lost.then(() => stop());
  } catch (e) {
    console.warn("palco WebGPU indisponível", e);
    return false;
  }
  stage = $("#stage");
  devBox = $("#device");
  document.body.prepend(canvas);
  cur[0] = goal[0] = document.body.classList.contains("dark") ? 1 : 0;
  resize();
  draw();
  // só depois do primeiro quadro o fundo do CSS sai (sem piscar)
  await device.queue.onSubmittedWorkDone();
  document.documentElement.classList.add("gpu-stage");
  addEventListener("resize", resize);
  stage.addEventListener("scroll", soon, { passive: true });
  // só interessam o #device (zoom), os aparelhos (.dev: classe, estilo) e a
  // entrada e saída deles; o que muda dentro da tela (barras, relógio) não
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      const t = m.target;
      if (t === document.body || t === devBox || t === stage || t.id === "holder" || t.classList?.contains("dev") || t.classList?.contains("compare") || t.classList?.contains("cmp-in")) return soon();
    }
  });
  mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  mo.observe(stage, { attributes: true, childList: true, subtree: true, attributeFilter: ["class", "style", "hidden"] });
  // fim de animação (troca, giro, dobra): confere a posição final
  document.addEventListener("transitionend", (e) => e.target.classList?.contains("dev") && soon(), true);
  // o que mudou enquanto o palco ligava (tema, aparelho) entra agora
  readTargets();
  window.grfPalco = { redraw: readTargets };
  return true;
}

function stop() {
  document.documentElement.classList.remove("gpu-stage");
  canvas?.remove();
  running = false;
}
