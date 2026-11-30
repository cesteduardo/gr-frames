/* GR Frames · percurso roteirizado de 60 s (abra o app com ?percurso).
   Passa pelos sete aparelhos e seus modelos, gira o iPhone e o iPad, abre e
   fecha o Duo, dá zoom, arrasta, compara e rola o site, usando os mesmos
   atalhos e botões de quem usa o app. Mede:
   - o intervalo entre quadros (requestAnimationFrame), num buffer pré-alocado;
   - os quadros longos do processador (Long Animation Frames, no Chrome);
   - o tempo de GPU do palco, quando o palco em WebGPU informa (window.grfGpuTime).
   No fim mostra média, percentil 99 e máximo, e deixa copiar ou baixar o relatório. */

const MAX = 16384;
const frames = new Float64Array(MAX); // intervalo de cada quadro, em ms
const gpu = new Float64Array(MAX); // tempo de GPU do quadro, em ms (0 = sem medida)
let n = 0;
let last = 0;
let running = false;
const loaf = [];

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (k) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
const click = (sel) => $(sel)?.click();

function tick(now) {
  if (!running) return;
  if (last && n < MAX) {
    frames[n] = now - last;
    const g = window.grfGpuTime; // o palco escreve aqui o último tempo medido
    gpu[n] = typeof g === "number" ? g : 0;
    n++;
  }
  last = now;
  requestAnimationFrame(tick);
}

/** rola o site do aparelho principal de cima a baixo e volta, com curva suave */
async function scrollSite(ms) {
  const f = document.querySelector("#device iframe");
  const w = f?.contentWindow;
  if (!w) return wait(ms);
  let max = 0;
  try {
    max = w.document.documentElement.scrollHeight - w.innerHeight;
  } catch {
    return wait(ms);
  }
  const t0 = performance.now();
  await new Promise((done) => {
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 2 * k : 2 - 2 * k; // desce e sobe
      const s = e * e * (3 - 2 * e);
      try {
        w.scrollTo(0, s * max);
      } catch {}
      k < 1 ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  });
}

/** arrasta o fundo do palco, como o mouse */
async function drag(dx, dy, ms) {
  const stage = $("#stage");
  // ponteiro simulado não pode ser capturado: só no percurso, a captura vira nada
  const cap = Element.prototype.setPointerCapture, rel = Element.prototype.releasePointerCapture;
  Element.prototype.setPointerCapture = Element.prototype.releasePointerCapture = function () {};
  const r = stage.getBoundingClientRect();
  const x0 = r.left + 40, y0 = r.top + r.height - 60;
  const ev = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 7, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "mouse" }));
  ev("pointerdown", x0, y0);
  const t0 = performance.now();
  await new Promise((done) => {
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      ev("pointermove", x0 + dx * k, y0 + dy * k);
      k < 1 ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  });
  ev("pointerup", x0 + dx, y0 + dy);
  Element.prototype.setPointerCapture = cap;
  Element.prototype.releasePointerCapture = rel;
}

const isMax = () => /\bmax\b/.test($(".dev.iphone")?.className || "");

/* o roteiro: 60 s no total */
const STEPS = [
  ["iPhone", async () => { key("1"); await wait(1800); }],
  ["rolar o site", () => scrollSite(4000)],
  ["girar o iPhone", async () => { click("#rotateBtn"); await wait(1800); click("#rotateBtn"); await wait(1800); }],
  ["Pro Max e volta", async () => { click("#modelBtn"); await wait(1800); click("#modelBtn"); await wait(1600); }],
  ["Duo", async () => { key("2"); await wait(1800); }],
  ["abrir e fechar o Duo", async () => { click("#foldBtn"); await wait(3200); click("#foldBtn"); await wait(3400); }],
  ["iPad mini e giro", async () => { key("3"); await wait(1800); click("#rotateBtn"); await wait(1800); click("#rotateBtn"); await wait(1800); }],
  ["MacBook Pro e Neo", async () => { key("4"); await wait(1800); click("#modelBtn"); await wait(1800); click("#modelBtn"); await wait(1600); }],
  ["Mac", async () => { key("5"); await wait(2000); }],
  ["Pixel e Galaxy", async () => { key("6"); await wait(1800); click("#modelBtn"); await wait(1800); click("#modelBtn"); await wait(1600); }],
  ["tela livre", async () => { key("7"); await wait(1800); }],
  ["zoom e arrasto", async () => { key("1"); await wait(1500); key("+"); await wait(700); key("+"); await wait(900); await drag(-260, -180, 1600); await wait(400); key("0"); await wait(1200); }],
  ["comparar", async () => { key("c"); await wait(3600); key("c"); await wait(2200); }],
];

function stats(arr, count) {
  if (!count) return { avg: 0, p99: 0, max: 0, over16: 0, n: 0 };
  const a = Array.from(arr.subarray(0, count)).sort((x, y) => x - y);
  const sum = a.reduce((s, v) => s + v, 0);
  return {
    n: count,
    avg: +(sum / count).toFixed(2),
    p99: +a[Math.min(count - 1, Math.floor(count * 0.99))].toFixed(2),
    max: +a[count - 1].toFixed(2),
    over16: a.filter((v) => v > 16.7).length,
  };
}

function report(marks, t0) {
  const gpuN = [];
  for (let i = 0; i < n; i++) if (gpu[i] > 0) gpuN.push(gpu[i]);
  const g = stats(Float64Array.from(gpuN), gpuN.length);
  const res = {
    app: document.querySelector(".side__foot .linkbtn span")?.textContent || "",
    when: new Date().toISOString(),
    agent: navigator.userAgent,
    screen: `${screen.width}×${screen.height} @${devicePixelRatio}`,
    viewport: `${innerWidth}×${innerHeight}`,
    durationMs: Math.round(performance.now() - t0),
    frames: stats(frames, n),
    gpu: g,
    longFrames: loaf.length,
    longFramesMs: {
      total: loaf.reduce((t, l) => t + l.duration, 0),
      script: loaf.reduce((t, l) => t + l.scriptMs, 0),
      styleLayout: loaf.reduce((t, l) => t + l.styleLayoutMs, 0),
    },
    longFramesTop: loaf.sort((a, b) => b.duration - a.duration).slice(0, 12),
    steps: marks,
  };
  window.grfPercurso = { done: true, result: res };
  showPanel(res);
  return res;
}

function showPanel(res) {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:9999;width:360px;padding:16px 18px;border-radius:16px;background:#fff;color:#1d1d1f;font:13px/1.45 system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.25)";
  const f = res.frames, g = res.gpu;
  box.innerHTML = `<b style="font-size:15px">Percurso de 60 s</b>
    <div style="margin:8px 0;color:#555">Quadros: média <b>${f.avg} ms</b> · p99 <b>${f.p99} ms</b> · máximo <b>${f.max} ms</b><br>
    Acima de 16,7 ms: <b>${f.over16}</b> de ${f.n}<br>
    GPU: ${g.n ? `média <b>${g.avg} ms</b> · p99 <b>${g.p99} ms</b> · máximo <b>${g.max} ms</b>` : "sem medida (palco sem WebGPU)"}<br>
    Quadros longos do processador: <b>${res.longFrames}</b></div>`;
  const b1 = document.createElement("button");
  b1.textContent = "Copiar relatório";
  b1.onclick = () => navigator.clipboard?.writeText(JSON.stringify(res, null, 1));
  const b2 = document.createElement("button");
  b2.textContent = "Baixar";
  b2.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(res, null, 1)], { type: "application/json" }));
    a.download = "gr-frames-percurso.json";
    a.click();
  };
  for (const b of [b1, b2]) {
    b.style.cssText = "margin-right:8px;padding:7px 12px;border-radius:9px;border:0;background:#1d1d1f;color:#fff;font:inherit;cursor:pointer";
    box.append(b);
  }
  document.body.append(box);
}

export async function run() {
  // abre o exemplo se não houver projeto, e espera o site carregar
  if (!document.querySelector("#device iframe")?.src || /inicio\.html/.test(document.querySelector("#device iframe")?.src)) click("#openSample");
  await wait(2500);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        loaf.push({
          at: Math.round(e.startTime),
          duration: Math.round(e.duration),
          blocking: Math.round(e.blockingDuration || 0),
          // onde o tempo foi: script, estilo e layout, e o resto (pintura)
          scriptMs: Math.round((e.scripts || []).reduce((t, x) => t + x.duration, 0)),
          styleLayoutMs: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0,
          script: (e.scripts?.[0]?.sourceFunctionName || e.scripts?.[0]?.invoker || "").slice(0, 60),
        });
    }).observe({ type: "long-animation-frame", buffered: false });
  } catch {}
  const marks = [];
  window.grfMeasureGpu = true; // o palco em WebGPU passa a medir o próprio tempo de GPU
  const t0 = performance.now();
  running = true;
  requestAnimationFrame(tick);
  for (const [name, fn] of STEPS) {
    const at = Math.round(performance.now() - t0), from = n;
    await fn();
    marks.push({ step: name, at, frames: n - from });
  }
  running = false;
  window.grfMeasureGpu = false;
  if (isMax()) click("#modelBtn");
  return report(marks, t0);
}
