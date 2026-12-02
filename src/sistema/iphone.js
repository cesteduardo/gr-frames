// GR Frames · sistema do iPhone (3.0, padrão desde a 3.0.0-a2; ?motor=css desliga): o iPhone do motor se
// comporta como o de verdade. É HTML por cima da tela e dos botões do modelo,
// ligado ao template de hoje (src/app.js, TEMPLATES.iphone) pelas classes dele:
//   .ios-safari  barra do Safari: encolhe numa pílula com o domínio ao rolar para
//                baixo e volta ao rolar para cima (iOS 26); tocar nela a devolve
//   .ios-status  barra de status: tocar leva o site ao topo (topo(), pelo app)
//   .ios-home    barrinha de baixo: arrastar para cima vai para a tela de início
//                (.sis-inicio), com o site como ícone; tocar no ícone volta
//   .ip-island   Ilha Dinâmica: mostra o carregamento enquanto o site abre
// Os botões do aro viram áreas clicáveis (.sis-botao) no lugar em que o modelo os
// mostra (motor.cantosDaPeca): volume mostra o aviso de volume (.sis-volume) e
// o lateral apaga e acende a tela (.scr-off). O de ação fica como está no modelo.
// Site de outro domínio: sem acesso ao scroll dele, a barra fica como está.
//
// ligarSistemaIphone(devEl, frame, { motor, medir }) devolve a função que desliga
// tudo; ela também leva topo(), que o app chama no toque da barra de status.
// medir(): o app mede o iframe de novo (a barra mudou a altura do lugar do site).
// limparCloneIphone(el): tira de uma cópia do aparelho (a apresentação exportada)
// o que é do sistema, e devolve a barra inteira e o site à mostra.
import { posicao } from '../motor/palco3d.js';

const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
// a mola das animações do iOS (sai rápido e assenta devagar) e a saída do app
const MOLA = 'cubic-bezier(.32,.72,0,1)';
const SAIDA = 'cubic-bezier(.3,0,.2,1)';
const BOTOES = ['volume+', 'volume-', 'lateral'];
const ROTULO = { 'volume+': 'Aumentar volume', 'volume-': 'Diminuir volume', lateral: 'Botão lateral' };
// rolagem: quanto o site anda numa direção antes de a barra mudar (px)
const PASSO = 24;
// arrastar a barrinha: a partir de quanto (px na tela) vai para a tela de início
const ARRASTO = 60;
const LUPA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/></svg>';

// marcador de 0 px em el (posicionado), no ponto local (x, y): onde ele cai na página
function naPagina(el, x, y) {
  const k = document.createElement('i');
  k.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:0;height:0;margin:0;padding:0;border:0`;
  el.append(k);
  const r = k.getBoundingClientRect();
  k.remove();
  return [r.left, r.top];
}
// leva um deslocamento da página (dx, dy) ao espaço local de el (ampliado ou girado pelo CSS)
function paraLocal(el) {
  const o = naPagina(el, 0, 0), a = naPagina(el, 100, 0), b = naPagina(el, 0, 100);
  const ex = [(a[0] - o[0]) / 100, (a[1] - o[1]) / 100], ey = [(b[0] - o[0]) / 100, (b[1] - o[1]) / 100];
  const det = ex[0] * ey[1] - ex[1] * ey[0] || 1;
  return (dx, dy) => [(dx * ey[1] - dy * ey[0]) / det, (ex[0] * dy - ex[1] * dx) / det];
}

let regua = null;
function larguraDoTexto(input) {
  const cs = getComputedStyle(input);
  regua ||= new OffscreenCanvas(1, 1).getContext('2d');
  regua.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return regua.measureText(input.value || input.placeholder || '').width;
}

// o que o sistema põe no aparelho, para tirar de uma cópia dele
const DO_SISTEMA = '.sis-inicio, .sis-botoes, .sis-volume, .sis-gira, .sis-off';
const CLASSES = ['sis-iphone', 'sis-em-inicio', 'sis-arrastando'];
export function limparCloneIphone(el) {
  if (!el) return el;
  el.querySelectorAll(DO_SISTEMA).forEach((x) => x.remove());
  el.classList.remove(...CLASSES);
  el.querySelectorAll('.' + CLASSES.join(', .')).forEach((x) => x.classList.remove(...CLASSES));
  el.querySelectorAll('.ip-island.carregando').forEach((x) => x.classList.remove('carregando'));
  // a barra do Safari inteira (a pílula encolhida tem a largura do domínio)
  el.querySelectorAll('.ios-safari.compacta').forEach((b) => {
    b.classList.remove('compacta');
    b.querySelectorAll('.addr').forEach((a) => a.style.removeProperty('width'));
  });
  // o site no meio do arrasto ou da volta: no lugar
  el.querySelectorAll('.scr-in').forEach((x) => { for (const k of ['translate', 'scale', 'opacity', 'border-radius', 'overflow']) x.style.removeProperty(k); });
  return el;
}

export function ligarSistemaIphone(devEl, frame0, { motor, medir } = {}) {
  const tela = devEl?.querySelector('.ip-screen'), scrIn = tela?.querySelector('.scr-in'), corpo = devEl?.querySelector('.ip-body'), foto = devEl?.querySelector('.ip-photo');
  const nada = () => { };
  nada.topo = () => false;
  if (!tela || !scrIn || !corpo || !foto) return nada;
  const ilha = tela.querySelector('.ip-island'), home = scrIn.querySelector('.ios-home');
  const safari = () => scrIn.querySelector('.ios-safari');
  const quadro = () => devEl.querySelector('.viewport iframe') || frame0;
  const ac = new AbortController(), sinal = { signal: ac.signal };
  const timers = new Set();
  const depois = (ms, f) => { const t = setTimeout(() => (timers.delete(t), f()), ms); timers.add(t); return t; };
  const cancelar = (t) => (clearTimeout(t), timers.delete(t));
  devEl.classList.add('sis-iphone');

  // ---- barra do Safari que encolhe -------------------------------------------
  let janela = null, ultimoY = 0, andou = 0, compacta = false, quieto = 0;
  // posição de el no espaço da .scr-in (sem as transformações do CSS)
  const local = (el) => {
    let x = 0, y = 0;
    for (let e = el; e && e !== scrIn; e = e.offsetParent) (x += e.offsetLeft), (y += e.offsetTop);
    return [x, y, el.offsetWidth, el.offsetHeight];
  };
  // forcar (ao desligar): a barra volta inteira mesmo no meio do giro, sem animar
  function compactar(sim, forcar = false) {
    const b = safari();
    if (!b || (!forcar && (sim === compacta || devEl.classList.contains('motor-girando')))) return;
    compacta = sim;
    const pilula = b.querySelector('.ios-pill'), antes = pilula && local(pilula), addr = b.querySelector('.addr');
    b.classList.toggle('compacta', sim);
    // encolhida, a pílula abraça o domínio: a largura do campo vem do texto
    if (addr) addr.style.width = sim ? `${Math.ceil(larguraDoTexto(addr)) + 2}px` : '';
    // o iframe tem tamanho próprio (em pt do aparelho): o app o mede de novo
    medir?.();
    if (forcar) return;
    // o iframe muda de altura: o scroll que isso causa não conta como rolagem
    quieto = performance.now() + 150;
    if (!pilula || reduzir.matches || !antes[2]) return;
    // a pílula vai do tamanho de antes ao de agora (FLIP), sem animar a altura do iframe
    const agora = local(pilula);
    if (!agora[2] || !agora[3]) return;
    const t = `translate(${antes[0] - agora[0]}px,${antes[1] - agora[1]}px) scale(${antes[2] / agora[2]},${antes[3] / agora[3]})`;
    pilula.animate([{ transformOrigin: '0 0', transform: t }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: MOLA });
    if (!sim) for (const c of b.querySelectorAll('.circ')) c.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: MOLA });
  }
  function aoRolar() {
    let y;
    try { y = janela.scrollY; } catch { return; }
    const d = y - ultimoY;
    ultimoY = y;
    if (performance.now() < quieto) return;
    if (y <= 0) return (andou = 0), compactar(false);
    if (d && d > 0 !== andou > 0) andou = 0;
    andou += d;
    if (andou > PASSO && y > 44) compactar(true);
    else if (andou < -PASSO) compactar(false);
  }
  // pílula compacta: tocar nela devolve a barra inteira (sem abrir o endereço)
  scrIn.addEventListener('pointerdown', (e) => {
    if (compacta && safari()?.contains(e.target)) (e.preventDefault(), compactar(false));
  }, { capture: true, signal: ac.signal });

  // ---- a janela do site (só do mesmo domínio) ---------------------------------
  function ligarJanela() {
    soltarJanela();
    let w = null;
    try {
      w = quadro()?.contentWindow;
      void w?.document.documentElement; // outro domínio: lança
    } catch { w = null; }
    if (!w) return;
    janela = w;
    ultimoY = w.scrollY;
    andou = 0;
    const o = { passive: true };
    w.addEventListener('scroll', aoRolar, o);
    w.addEventListener('wheel', pararTopo, o);
    w.addEventListener('touchstart', pararTopo, o);
    w.addEventListener('beforeunload', saindo);
    w.addEventListener('pagehide', saindo);
  }
  function soltarJanela() {
    const w = janela;
    janela = null;
    if (!w) return;
    try {
      w.removeEventListener('scroll', aoRolar);
      w.removeEventListener('wheel', pararTopo);
      w.removeEventListener('touchstart', pararTopo);
      w.removeEventListener('beforeunload', saindo);
      w.removeEventListener('pagehide', saindo);
    } catch { }
  }

  // ---- Ilha Dinâmica: carregando ---------------------------------------------
  const gira = document.createElement('i');
  gira.className = 'sis-gira';
  gira.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';
  ilha?.append(gira);
  let limite = 0;
  function carregando(sim) {
    if (!ilha) return;
    ilha.classList.toggle('carregando', sim);
    cancelar(limite);
    // um site que nunca termina de abrir não deixa a ilha presa
    if (sim) limite = depois(15000, () => carregando(false));
  }
  // beforeunload: a página vai sair (a navegação começou); pagehide: saiu, e a
  // página nova traz outra janela
  function saindo(e) {
    carregando(true);
    sairDoInicio();
    if (e?.type === 'pagehide') soltarJanela();
  }
  // o app troca o endereço do iframe (src ou srcdoc): começou a abrir
  const mo = new MutationObserver((ms) => {
    if (ms.some((m) => m.target === quadro())) (carregando(true), sairDoInicio());
  });
  mo.observe(devEl, { subtree: true, attributes: true, attributeFilter: ['src', 'srcdoc'] });
  devEl.addEventListener('load', (e) => {
    if (e.target !== quadro()) return;
    carregando(false);
    sairDoInicio(); // página nova abre à mostra, mesmo vinda da tela de início
    compactar(false); // e com a barra inteira
    ligarJanela();
  }, { capture: true, signal: ac.signal });
  try {
    if (quadro()?.contentDocument?.readyState === 'complete') ligarJanela();
  } catch { }

  // ---- toque na barra de status: o site volta ao topo -------------------------
  let rafTopo = 0;
  function pararTopo() {
    if (rafTopo) cancelAnimationFrame(rafTopo);
    rafTopo = 0;
  }
  // depressa e assentando, como no iOS, seja qual for a distância (o scroll
  // suave do navegador cresce com ela). false = sem acesso ao site
  function topo() {
    const w = janela;
    let y0;
    try { y0 = w?.scrollY; } catch { y0 = undefined; }
    if (y0 == null) return false;
    pararTopo();
    if (y0 <= 0) return true;
    const ir = (y) => { try { w.scrollTo({ top: y, behavior: 'instant' }); } catch { pararTopo(); } };
    if (reduzir.matches) return ir(0), true;
    const ms = 260 + Math.min(190, y0 / 20), t0 = performance.now();
    const passo = (t) => {
      const e = Math.min(1, (t - t0) / ms);
      rafTopo = e < 1 ? requestAnimationFrame(passo) : 0;
      ir(Math.round(y0 * Math.pow(1 - e, 3)));
    };
    rafTopo = requestAnimationFrame(passo);
    return true;
  }

  // ---- tela de início ---------------------------------------------------------
  const inicio = document.createElement('div');
  inicio.className = 'sis-inicio';
  inicio.hidden = true;
  inicio.innerHTML = `<div class="sis-status"><span class="ios-time" data-clock="ios"></span><span class="ios-icons"></span></div>
    <div class="sis-grade"><button class="app-site" type="button"><span class="sis-icone"></span><span class="sis-nome"></span></button></div>
    <div class="sis-busca">${LUPA}<span>Buscar</span></div>`;
  tela.insertBefore(inicio, scrIn); // atrás do site: aparece quando ele encolhe
  const appSite = inicio.querySelector('.app-site');
  let naInicio = false, arr = null, animInicio = null;

  // o ícone do site: o ícone dele (apple-touch-icon ou favicon) ou a inicial do
  // domínio na cor do topo do site; o nome é o do site
  function prepararInicio() {
    const st = scrIn.querySelector('.ios-status');
    inicio.querySelector('.ios-time').textContent = st?.querySelector('.ios-time')?.textContent || '';
    inicio.querySelector('.ios-icons').innerHTML = st?.querySelector('.ios-icons')?.innerHTML || '';
    const addr = scrIn.querySelector('.addr'), dominio = (addr?.value || '').replace(/^www\./, '');
    let nome = '', img = '';
    try {
      const d = quadro()?.contentDocument;
      if (d) {
        nome = d.querySelector('meta[name="apple-mobile-web-app-title"]')?.content || d.querySelector('meta[property="og:site_name"]')?.content || (d.title || '').split(/\s[\u00b7|\-\u2013\u2014]\s/).pop().trim();
        img = (d.querySelector('link[rel~="apple-touch-icon"]') || d.querySelector('link[rel~="icon"]'))?.href || '';
      }
    } catch { }
    if (!nome) nome = dominio.split('.')[0].replace(/^./, (c) => c.toUpperCase()) || 'Site';
    inicio.querySelector('.sis-nome').textContent = nome;
    const ic = inicio.querySelector('.sis-icone'), cs = st && getComputedStyle(st);
    ic.textContent = (nome.match(/[\p{L}\p{N}]/u) || ['S'])[0].toUpperCase();
    ic.style.setProperty('--ic-bg', cs?.backgroundColor || '#fff');
    ic.style.setProperty('--ic-fg', cs?.color || '#000');
    ic.style.backgroundImage = '';
    ic.classList.remove('com-imagem');
    if (img) {
      const i = new Image();
      i.onload = () => { if (i.naturalWidth >= 16) (ic.style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`), ic.classList.add('com-imagem'); };
      i.src = img;
    }
  }
  // site (a .scr-in) em escala s, com o centro em c e deslocado em d, no espaço
  // da tela; pelas propriedades translate/scale, que somam à transform do CSS
  // (deitado, a .scr-in já vem girada)
  function geometria() {
    const cs = getComputedStyle(scrIn), [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat);
    return { o: [scrIn.offsetLeft + ox, scrIn.offsetTop + oy], c: [tela.clientWidth / 2, tela.clientHeight / 2], baixo: [tela.clientWidth / 2, tela.clientHeight] };
  }
  // escala s em volta do ponto (cx, cy) e deslocamento (dx, dy): com a origem o da
  // transform, p' = o + t + s·(p − o), então t = (c − o)·(1 − s) + d
  const pose = (g, s, cx, cy, dx = 0, dy = 0) => ({ translate: `${(cx - g.o[0]) * (1 - s) + dx}px ${(cy - g.o[1]) * (1 - s) + dy}px`, scale: String(s) });
  // o site encolhido até o ícone: o centro da tela vai ao centro do ícone
  function noIcone(g) {
    const ic = appSite.querySelector('.sis-icone');
    let x = 0, y = 0;
    for (let e = ic; e && e !== tela; e = e.offsetParent) (x += e.offsetLeft), (y += e.offsetTop);
    const s = ic.offsetWidth / tela.clientWidth;
    // ponto fixo da escala em c; depois o centro c vai ao ícone
    return { s, d: [x + ic.offsetWidth / 2 - g.c[0], y + ic.offsetHeight / 2 - g.c[1]] };
  }
  const limparSite = () => {
    scrIn.style.translate = scrIn.style.scale = scrIn.style.opacity = '';
    scrIn.style.borderRadius = scrIn.style.overflow = '';
  };
  function animarSite(de, para, ms, ease, fim) {
    animInicio?.cancel();
    if (reduzir.matches) return fim();
    const a = (animInicio = scrIn.animate([de, para], { duration: ms, easing: ease }));
    a.onfinish = () => { if (animInicio === a) (animInicio = null), fim(); };
  }
  function irParaInicio(de) {
    naInicio = true;
    const g = geometria(), n = noIcone(g);
    const para = { ...pose(g, n.s, g.c[0], g.c[1], n.d[0], n.d[1]), opacity: 0, borderRadius: '62px' };
    if (!reduzir.matches) inicio.animate([{ scale: '1.08', opacity: 0.4 }, { scale: '1', opacity: 1 }], { duration: 420, easing: MOLA });
    animarSite(de, para, 380, MOLA, () => {
      limparSite();
      devEl.classList.add('sis-em-inicio');
      devEl.classList.remove('sis-arrastando');
    });
  }
  function voltarAoSite(de) {
    naInicio = false;
    devEl.classList.remove('sis-em-inicio');
    devEl.classList.add('sis-arrastando');
    animarSite(de, { translate: '0px 0px', scale: '1', opacity: 1, borderRadius: '62px' }, 420, MOLA, () => {
      limparSite();
      inicio.hidden = true;
      devEl.classList.remove('sis-arrastando');
    });
  }
  // uma navegação nova (outro endereço, R) volta ao site na hora, sem animar
  function sairDoInicio() {
    if (!naInicio && !animInicio) return;
    animInicio?.cancel();
    animInicio = null;
    naInicio = false;
    limparSite();
    inicio.hidden = true;
    devEl.classList.remove('sis-em-inicio', 'sis-arrastando');
  }
  appSite.addEventListener('click', () => {
    if (!naInicio || animInicio) return;
    const g = geometria(), n = noIcone(g);
    if (!reduzir.matches) inicio.animate([{ scale: '1' }, { scale: '1.06', opacity: 0.6 }], { duration: 420, easing: MOLA });
    voltarAoSite({ ...pose(g, n.s, g.c[0], g.c[1], n.d[0], n.d[1]), opacity: 0, borderRadius: '62px' });
  }, sinal);

  // arrastar a barrinha de baixo: o site encolhe e segue o dedo
  home?.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || naInicio || arr || animInicio || devEl.classList.contains('motor-girando')) return;
    e.preventDefault();
    try { home.setPointerCapture(e.pointerId); } catch { }
    prepararInicio();
    inicio.hidden = false;
    devEl.classList.add('sis-arrastando');
    arr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), sobe: 0, vel: 0, conteudo: paraLocal(scrIn), tela: paraLocal(tela), g: geometria(), atual: null };
  }, sinal);
  home?.addEventListener('pointermove', (e) => {
    if (!arr || e.pointerId !== arr.id) return;
    const dx = e.clientX - arr.x, dy = e.clientY - arr.y, agora = performance.now();
    const sobe = Math.max(0, -arr.conteudo(dx, dy)[1]);
    arr.vel = (sobe - arr.sobe) / Math.max(1, agora - arr.t);
    arr.sobe = sobe;
    arr.t = agora;
    let [tx, ty] = arr.tela(dx, dy);
    // para baixo, quase não sai do lugar
    const [, cy] = arr.conteudo(dx, dy);
    if (cy > 0) {
      const f = 0.15;
      tx *= f;
      ty *= f;
    }
    // encolhe em volta da borda de baixo, que acompanha o dedo (como no iOS)
    const s = 1 - Math.min(0.5, sobe / 700);
    arr.atual = { ...pose(arr.g, s, arr.g.baixo[0], arr.g.baixo[1], tx, ty), opacity: 1, borderRadius: Math.min(62, 40 + sobe) + 'px' };
    Object.assign(scrIn.style, arr.atual, { overflow: 'hidden' });
  }, sinal);
  const soltarArrasto = (e) => {
    if (!arr || e.pointerId !== arr.id) return;
    const a = arr;
    arr = null;
    const de = a.atual || { translate: '0px 0px', scale: '1', opacity: 1 };
    if (a.sobe >= ARRASTO || (a.vel > 0.5 && a.sobe > 20 && e.type === 'pointerup')) irParaInicio(de);
    else voltarAoSite(de);
  };
  home?.addEventListener('pointerup', soltarArrasto, sinal);
  home?.addEventListener('pointercancel', soltarArrasto, sinal);

  // ---- botões do aro ----------------------------------------------------------
  const botoes = document.createElement('div');
  botoes.className = 'sis-botoes';
  foto.append(botoes);
  const volume = document.createElement('div');
  volume.className = 'sis-volume';
  volume.hidden = true;
  volume.innerHTML = '<i class="sis-nivel"></i>';
  tela.append(volume);
  let nivel = 0.5, tVolume = 0, apagada = null, tentativas = 0, tBotoes = 0;
  const girando = () => devEl.classList.contains('motor-girando');
  // as áreas saem da pose de agora: no giro ficam para o fim dele (o observador
  // abaixo as refaz quando o aparelho assenta)
  function porBotoes() {
    cancelar(tBotoes);
    if (girando()) return;
    botoes.textContent = '';
    const c = Object.fromEntries(BOTOES.map((n) => [n, motor?.cantosDaPeca?.(n)]));
    // o modelo ainda não carregou: tenta de novo
    if (!c.lateral && tentativas++ < 40) return (tBotoes = depois(250, porBotoes));
    for (const nome of BOTOES) {
      const r = c[nome];
      if (!r) continue;
      const b = document.createElement('i');
      b.className = 'sis-botao';
      b.dataset.peca = nome;
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', ROTULO[nome]);
      // de frente o botão é um filete de 3 a 4 px (deitado, na altura): a área de
      // toque tem pelo menos 18 px nos dois sentidos
      const cx = (r.tl[0] + r.br[0]) / 2, cy = (r.tl[1] + r.br[1]) / 2;
      const w = Math.max(18, r.br[0] - r.tl[0]), h = Math.max(18, r.br[1] - r.tl[1]);
      b.style.cssText = `left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px`;
      botoes.append(b);
    }
    // o aviso de volume fica rente à tela, na altura dos botões de volume
    const up = c['volume+'], dn = c['volume-'];
    if (up && dn) {
      const a = posicao(botoes, corpo), t = posicao(tela, corpo);
      const meio = (up.tl[1] + dn.br[1]) / 2 + a[1] - t[1], esquerda = up.tl[0] < botoes.offsetWidth / 2;
      volume.style.top = `${meio}px`;
      volume.classList.toggle('direita', !esquerda);
    }
  }
  porBotoes();
  let giravaAntes = girando();
  const moGiro = new MutationObserver(() => {
    const g = girando();
    if (g === giravaAntes) return;
    giravaAntes = g;
    if (!g) (tentativas = 0), porBotoes();
  });
  moGiro.observe(devEl, { attributes: true, attributeFilter: ['class'] });
  function mostrarVolume() {
    volume.style.setProperty('--nivel', nivel);
    volume.hidden = false;
    requestAnimationFrame(() => volume.classList.add('aberto'));
    cancelar(tVolume);
    tVolume = depois(1500, () => {
      volume.classList.remove('aberto');
      tVolume = depois(reduzir.matches ? 0 : 220, () => (volume.hidden = true));
    });
  }
  // lateral: a tela apaga; de novo (ou um toque na tela, como no iPhone), acende
  // o estado segue o DOM: o lightUp da 2.6 tira todo .scr-off do aparelho, e a
  // referência ficaria num nó fora da página (o próximo toque precisaria de dois)
  const apagadaAgora = () => (apagada?.isConnected ? apagada : (apagada = null));
  function lateral() {
    if (apagadaAgora()) {
      const a = apagada;
      apagada = null;
      a.getAnimations().forEach((x) => x.cancel());
      if (reduzir.matches) return a.remove();
      a.style.opacity = 1;
      a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: SAIDA, fill: 'forwards' }).finished.then(() => a.remove(), () => a.remove());
      return;
    }
    const a = (apagada = document.createElement('i'));
    a.className = 'scr-off sis-off';
    a.addEventListener('click', lateral);
    tela.append(a);
    a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduzir.matches ? 0 : 140, easing: SAIDA, fill: 'forwards' });
  }
  botoes.addEventListener('click', (e) => {
    const nome = e.target.closest('.sis-botao')?.dataset.peca;
    if (nome === 'volume+' || nome === 'volume-') {
      nivel = Math.min(1, Math.max(0, Math.round((nivel + (nome === 'volume+' ? 1 : -1) / 16) * 16) / 16));
      if (!apagadaAgora()) mostrarVolume();
    } else if (nome === 'lateral') lateral();
  }, sinal);

  // ---- desligar ---------------------------------------------------------------
  function desligar() {
    ac.abort();
    mo.disconnect();
    moGiro.disconnect();
    soltarJanela();
    pararTopo();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    animInicio?.cancel();
    animInicio = arr = null;
    limparSite();
    apagada?.remove();
    apagada = null;
    for (const el of [gira, inicio, botoes, volume]) el.remove();
    ilha?.classList.remove('carregando');
    // a placa pode cair no meio do giro: a barra volta inteira assim mesmo
    compactar(false, true);
    devEl.classList.remove('sis-iphone', 'sis-em-inicio', 'sis-arrastando');
  }
  desligar.topo = topo;
  return desligar;
}
