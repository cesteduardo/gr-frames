// GR Frames · palco 3D (3.0): liga o motor ao app ("3D em movimento, foto parada").
//
// Parado: a imagem congelada do motor (img.motor-parado) fica no lugar da foto da
// .ip-photo (iPhone) ou da arte de CSS do corpo (.mb-photo, MacBook Pro com
// ?mac=3d) e a canvas dorme. Rolar o site fica igual à 2.6: uma imagem e o iframe.
//
// Girando: a canvas acorda, maior que o aparelho (girado, ele sai da caixa), e a
// tela do HTML inteira (barra de status, site, Safari, ilha) fica presa à tela do
// modelo por matrix3d, quadro a quadro. A tela inteira, e não só o iframe: o modelo
// tem a tela recortada (transparente), então o que aparece por ela tem de ser a tela
// toda, senão as barras ficariam paradas em pé. De costas (ou de perfil), a tela
// some. No fim, o app troca o CSS (deitado ou em pé) no mesmo quadro em que o motor
// volta à pose de frente, a tela volta ao lugar sem transform, a imagem parada
// volta e a canvas dorme.
//
// O palco acompanha o aparelho de agora: o app remonta o .dev ao trocar de
// aparelho e chama prender() com o novo; o host do motor (com a canvas e a imagem)
// muda de lugar, sem canvas nem contexto novo.
//
// Tampa (MacBook, aparelho com `tampa`): abre ao entrar (trocar com { abrir }) de
// fechada a aberta em TAMPA_MS com a EASE_IO, e a faixa de cima dela (a alça,
// .motor-alca, acima da tela) arrasta o ângulo. Como no giro, a tampa se mexendo é a
// canvas viva com a .mb-screen presa à tela do modelo; parada, a imagem congelada
// daquele ângulo (img[data-lid]). Parada abaixo de 1, a tela continua presa (o site
// acompanha a tampa baixada) e o .dev leva .motor-tampa (o CSS tira a moldura preta
// e o filete, que ficariam parados no lugar da tampa em pé).
import { FRENTE, quadMatrix3d, voltadoParaFrente, curvaBezier } from './pose.js';

// a EASE_IO do app.js (cubic-bezier(.77,0,.175,1)) e a duração do giro
export const EASE_IO = curvaBezier(0.77, 0, 0.175, 1);
export const GIRO_MS = 620;
// tampa: abrir (de fechada a aberta), fechar ao soltar abaixo do mínimo, e o
// ângulo mínimo do arrasto (abaixo dele, soltar fecha e abre de novo)
export const TAMPA_MS = 700;
const FECHA_MS = 350;
export const TAMPA_MIN = 0.35;
// abaixo disso (abertura, ou altura da tela em px do host), a tela do HTML some
const LID_VISIVEL = 0.05, ALTURA_MIN = 4;
// o arrasto só começa depois de 4 px (px da página): um clique na alça não mexe
const ARRASTO_MIN = 4;
const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
// no meio do giro, o aparelho inclina um pouco (yaw), como quem gira na mão: mostra
// o aro e os botões e volta de frente no fim
const INCLINA = 9;
const CANTOS = ['tl', 'tr', 'br', 'bl'];

// posição (left, top) de el no espaço de ate, somando as caixas no caminho
export function posicao(el, ate) {
  let x = 0, y = 0;
  for (let e = el; e && e !== ate; e = e.parentElement) {
    const s = getComputedStyle(e);
    x += (parseFloat(s.left) || 0) + (e.parentElement?.clientLeft || 0);
    y += (parseFloat(s.top) || 0) + (e.parentElement?.clientTop || 0);
  }
  return [x, y];
}

// criarPalco3d(devEl, frame, motor, { dpr, aoFalhar }): devEl e frame podem vir
// null (aparelho que não é do motor); prender() liga depois. dpr = densidade da
// imagem parada (a mesma do criarMotor). aoFalhar(e): congelar falhou (o app volta à 2.6).
export function criarPalco3d(devEl, frame, motor, { dpr = 2, aoFalhar = (e) => console.warn('palco 3D', e) } = {}) {
  const host = motor.host;
  host.className = 'motor-host';
  const img = new Image();
  img.className = 'motor-parado';
  img.alt = '';
  img.hidden = true;
  host.append(img);

  let dev = null, tela = null, corpo = null, sombra = null, foto = null;
  let desc = null, fin = null, escuro = false;
  let vez = 0; // congelamentos: só o último vale
  let trocas = 0; // trocas de aparelho: só a última vale
  let semTamanho = false; // um congelamento ficou para quando o host tiver tamanho
  let giro = null; // o giro em curso
  let desc0 = [0, 0]; // do host à tela, no espaço do .ip-body
  let tw = 0, th = 0; // tamanho da tela (lido no começo do giro, não a cada quadro)
  const q = { tl: [0, 0], tr: [0, 0], br: [0, 0], bl: [0, 0] }; // reaproveitado a cada quadro
  const temaDe = (e) => (e ? 'escuro' : 'claro');
  // tampa: a abertura parada (1 = aberta; a imagem parada é dela), a desenhada no
  // quadro de agora (no meio de um movimento), a abertura pedida para quando o
  // modelo chegar, e o arrasto em curso
  let lid = 1, lidVisto = 1, abrirPend = false, arrasto = null;
  const parada = () => ({ ...FRENTE, lid });
  // desenha a tampa parada (e o quadro de agora passa a ser dela)
  const posar = () => {
    motor.pose(parada());
    lidVisto = lid;
  };
  // a alça: a faixa de cima da tampa, acima da tela (fora do site e das barras)
  const alca = document.createElement('i');
  alca.className = 'motor-alca';
  alca.setAttribute('aria-hidden', 'true');

  // a imagem parada é a desta cor, deste tema, deste aparelho e desta abertura?
  const pronta = () => !!desc && img.dataset.cor === fin && img.dataset.tema === temaDe(escuro) && img.dataset.desc === desc.id && +img.dataset.lid === lid && !!img.src;

  // parado: a imagem, se é a de agora; senão, a canvas mostra o quadro novo já
  // (sem a foto da 2.6 piscar no meio) e a imagem entra quando fica pronta.
  // O motor já está na cor, no tema e de frente (quem muda chama o motor antes).
  // semDesenho: a canvas já mostra este quadro (o último de um movimento, na
  // densidade dele); o congelamento abaixo faz o único desenho na densidade da imagem
  function mostrar({ semDesenho = false } = {}) {
    if (!dev || !desc || !fin || giro) return;
    marcarTampa();
    if (pronta()) {
      img.hidden = false;
      dev.classList.add('motor3d');
      motor.dormir();
      return;
    }
    if (!semDesenho) motor.acordar(); // um desenho só no clique
    img.hidden = true;
    dev.classList.add('motor3d');
    // congela depois que o quadro novo foi para a tela: ler a canvas espera a placa
    // terminar e, no clique, segurava o quadro seguinte (até 180 ms na troca de cor)
    const minha = ++vez;
    requestAnimationFrame(() => setTimeout(() => minha === vez && !giro && congelar(minha).catch(aoFalhar), 0));
  }

  async function congelar(minha) {
    // host sem tamanho (o aparelho escondido, como no Comparar aberto): não congela
    // nem falha; tenta de novo quando o host ganhar tamanho (o ResizeObserver abaixo)
    if (!host.clientWidth || !host.clientHeight) return void (semTamanho = true);
    semTamanho = false;
    const cor = fin, tema = temaDe(escuro), id = desc.id, l = lid;
    const b = await motor.congelar();
    // PNG por uma canvas 2D à parte: a ImageBitmap fica com o motor (os testes a leem)
    const k = new OffscreenCanvas(b.width, b.height);
    k.getContext('2d').drawImage(b, 0, 0);
    const blob = await k.convertToBlob({ type: 'image/png' });
    if (minha !== vez) return;
    const url = URL.createObjectURL(blob), pre = new Image();
    pre.src = url;
    await pre.decode();
    if (minha !== vez) return URL.revokeObjectURL(url);
    const velha = img.src;
    img.src = url;
    // tela recortada: o tema não entra na imagem, ela vale para o tema de agora
    Object.assign(img.dataset, { cor, tema: desc?.tela?.recorte ? temaDe(escuro) : tema, desc: id, lid: l });
    velha && URL.revokeObjectURL(velha);
    mostrar();
  }

  // prende a tela do HTML à tela do modelo, no quadro de agora
  function prenderTela() {
    const c = motor.cantosDaTela();
    let m = 'none';
    if (c) {
      for (const k of CANTOS) {
        q[k][0] = c[k][0] + desc0[0];
        q[k][1] = c[k][1] + desc0[1];
      }
      // a tampa quase fechada (no começo lento da abertura): a tela vira uma faixa
      // fina por cima da base fechada; com menos de 0,05 ou menos de 4 px de altura
      // (px do host), ela some
      const alta = Math.min(q.bl[1] - q.tl[1], q.br[1] - q.tr[1]) >= ALTURA_MIN;
      if (lidVisto >= LID_VISIVEL && alta && voltadoParaFrente(q)) m = quadMatrix3d(tw, th, q);
    }
    // de costas, de perfil (quadrilátero degenerado), quase fechada ou sem cantos: a tela some
    if (m === 'none') tela.style.visibility = 'hidden';
    else {
      tela.style.visibility = '';
      tela.style.transform = m;
    }
  }

  function soltarTela(t = tela) {
    if (!t) return;
    t.style.transform = t.style.transformOrigin = t.style.visibility = '';
  }

  // começa a prender a tela (lê o tamanho dela uma vez, não a cada quadro). Com o
  // quadro do aparelho (MacBook), o tamanho da tela vem dele (é o da .mb-screen): ler
  // offsetWidth no clique forçava o layout do aparelho novo (2 a 4 ms no Firefox)
  function fixarTela() {
    const qt = desc?.quadro?.tela;
    tw = qt ? qt[2] : tela.offsetWidth;
    th = qt ? qt[3] : tela.offsetHeight;
    tela.style.transformOrigin = '0 0';
    prenderTela();
  }

  // a tela e a alça no lugar da abertura parada: em pé, a tela solta; baixada, presa
  function assentarTampa() {
    if (!desc?.tampa) return;
    if (lid < 1) fixarTela();
    else soltarTela();
    marcarTampa();
    porAlca();
  }

  // .motor-tampa: a tampa se mexendo ou parada abaixo de 1 (o CSS tira a moldura
  // preta e o filete de CSS, que ficariam parados atrás dela)
  function marcarTampa() {
    dev?.classList.toggle('motor-tampa', !!desc?.tampa && (lid < 1 || !!giro?.tampa));
    if (!desc?.tampa) return void alca.remove();
    if (alca.parentNode !== foto) foto.append(alca);
    porAlca();
  }

  // a alça acompanha a borda de cima da tela do modelo: a faixa acima dela, da
  // largura da tampa (px do host, que tem o tamanho da .mb-photo)
  function porAlca() {
    const a = desc?.alca, c = a && alca.isConnected && motor.cantosDaTela();
    if (!c) return void (alca.style.display = 'none');
    const y = Math.min(c.tl[1], c.tr[1]), x0 = Math.min(c.tl[0], c.bl[0]) - a.lado, x1 = Math.max(c.tr[0], c.br[0]) + a.lado;
    alca.style.cssText = `left:${x0}px;top:${y - a.altura}px;width:${x1 - x0}px;height:${a.altura}px`;
  }

  // acaba com o giro em curso sem assentar (o aparelho foi trocado ou o motor caiu)
  function cancelarGiro() {
    if (!giro) return;
    const tampa = giro.tampa;
    giro = null;
    soltarArrasto();
    motor.dormir(); // rejeita a animação; o girar() vê que não é mais o dele
    motor.margem(0, 0, dpr);
    posar(); // parado é sempre de frente (a imagem parada sai daqui)
    if (tampa) assentarTampa();
    else soltarTela();
    sombra?.remove();
    sombra = null;
    dev?.classList.remove('motor-girando');
  }

  // a tampa se mexe: de etapa em etapa ([de, para, ms]), a canvas viva e a tela
  // presa; no fim, a abertura parada é a última e a imagem dela assume. Devolve
  // false se foi cancelada (outro movimento, troca de aparelho)
  async function moverTampa(etapas, g = null) {
    if (!g) {
      cancelarGiro();
      vez++; // uma imagem que ainda estava a caminho não entra no meio
      // sem desenho agora: o 1º quadro da animação desenha (e já um passo adiante)
      g = comecarTampa(etapas[0][0], true);
    }
    lid = etapas.at(-1)[1];
    try {
      for (const [de, para, ms] of etapas) {
        await motor.animar({ ...FRENTE, lid: de }, { ...FRENTE, lid: para }, ms, EASE_IO, (e, p) => {
          if (giro !== g) return;
          lidVisto = p.lid;
          prenderTela();
          porAlca();
        }, { adiantada: true });
        if (giro !== g) return false;
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        if (giro === g) cancelarGiro();
        aoFalhar(e);
      }
      return false;
    }
    if (giro !== g) return false;
    pararTampa();
    return true;
  }

  // a canvas acorda (na densidade do giro) com a tampa em l e a tela presa.
  // semDesenho: a animação que vem em seguida desenha no 1º quadro dela
  function comecarTampa(l, semDesenho = false) {
    const g = (giro = { tampa: true });
    lidVisto = l;
    motor.margem(0, 0, densidadeDoGiro(host.clientWidth, host.clientHeight));
    motor.cor(fin);
    motor.tema(escuro);
    motor.acordar({ ...FRENTE, lid: l }, { semDesenho }); // desenha antes de mostrar (um desenho só)
    dev.classList.add('motor3d');
    marcarTampa();
    fixarTela();
    img.hidden = true;
    return g;
  }

  // a tampa para na abertura lid: de volta à densidade da imagem parada, e ela assume
  // O último quadro do movimento fica na tela (na densidade do giro): a densidade
  // da imagem parada volta sem desenhar, e o congelamento do mostrar() (depois de um
  // quadro) faz o único redimensionamento e desenho a 2×. Antes eram três desenhos a
  // 2× no fim (83 ms de quadro no Chromium, ~500 ms no Firefox)
  function pararTampa() {
    giro = null;
    // a pose parada ainda não desenhada (soltar com reduced motion volta a 1): desenha
    if (lidVisto !== lid) posar();
    motor.margem(0, 0, dpr, { semDesenho: true });
    assentarTampa();
    mostrar({ semDesenho: true });
  }

  // abre a tampa (ao entrar no aparelho), de fechada; com reduced motion, já aberta
  function abrirTampa() {
    abrirPend = false;
    if (!dev || !desc?.tampa) return mostrar();
    if (reduzir.matches) {
      cancelarGiro();
      lid = 1;
      posar();
      assentarTampa();
      return mostrar();
    }
    moverTampa([[0, 1, TAMPA_MS]]);
  }

  // arrasto da alça: a borda de cima da tela segue o ponteiro na vertical. A tabela
  // dá a altura (px do host) da borda de cima da tela para cada abertura, de 0 a 1;
  // perto de 1 a perspectiva a faz subir um pouco ao baixar, então ela é forçada a
  // ser crescente ao fechar, para dar para inverter
  const PASSOS = 50;
  function tabelaDaTampa() {
    const ys = [];
    for (let i = 0; i <= PASSOS; i++) {
      const c = motor.cantosDaTela({ ...FRENTE, lid: i / PASSOS });
      ys.push(c ? (c.tl[1] + c.tr[1]) / 2 : 0);
    }
    for (let i = PASSOS - 1; i >= 0; i--) ys[i] = Math.max(ys[i], ys[i + 1]);
    return ys;
  }
  const topoDa = (ys, l) => {
    const k = Math.min(PASSOS, Math.max(0, l * PASSOS)), i = Math.min(PASSOS - 1, Math.floor(k));
    return ys[i] + (ys[i + 1] - ys[i]) * (k - i);
  };
  function aberturaNo(ys, y) {
    if (y <= ys[PASSOS]) return 1;
    if (y >= ys[0]) return 0;
    let i = PASSOS - 1;
    while (i > 0 && ys[i] < y) i--;
    const d = ys[i] - ys[i + 1];
    return (i + (d > 0 ? (ys[i] - y) / d : 1)) / PASSOS;
  }
  // y do ponteiro em px do host (o .dev pode estar ampliado ou reduzido)
  const yNoHost = (e) => {
    const r = host.getBoundingClientRect();
    return ((e.clientY - r.top) * host.offsetHeight) / (r.height || 1);
  };

  // apertar a alça só guarda o ponto; o arrasto começa (canvas viva) depois de
  // ARRASTO_MIN px na vertical
  function pegar(e) {
    if (e.button !== 0 || arrasto || !dev || !desc?.tampa || !fin || (giro && !giro.tampa)) return;
    e.preventDefault();
    arrasto = { id: e.pointerId, y0: e.clientY, yh0: yNoHost(e), g: null, raf: 0 };
    alca.classList.add('pegando');
    try {
      alca.setPointerCapture(e.pointerId);
    } catch {}
  }

  // começa o arrasto: pega a tampa onde ela está (no meio da abertura, inclusive)
  function comecarArrasto(a) {
    if (!dev || !desc?.tampa || (giro && !giro.tampa)) return false;
    const l0 = giro ? lidVisto : lid;
    vez++;
    const emCurso = !!giro;
    a.g = emCurso ? (giro = { tampa: true }) : comecarTampa(l0);
    // para a animação em curso (o moverTampa dela vê que não é mais o dele e desiste)
    if (emCurso) motor.pose({ ...FRENTE, lid: l0 });
    lid = lidVisto = l0;
    a.ys = tabelaDaTampa();
    a.dy = a.yh0 - topoDa(a.ys, l0);
    a.pedido = l0;
    a.min = Math.min(TAMPA_MIN, l0);
    return true;
  }

  function arrastar(e) {
    const a = arrasto;
    if (!a || e.pointerId !== a.id) return;
    if (!a.g) {
      if (Math.abs(e.clientY - a.y0) < ARRASTO_MIN) return;
      if (!comecarArrasto(a)) return soltarArrasto();
    }
    a.pedido = aberturaNo(a.ys, yNoHost(e) - a.dy);
    a.raf ||= requestAnimationFrame(() => {
      a.raf = 0;
      if (arrasto !== a || giro !== a.g) return;
      lid = lidVisto = Math.min(1, Math.max(a.min, a.pedido));
      motor.pose(parada());
      prenderTela();
      porAlca();
    });
  }

  function largar(e) {
    const a = arrasto;
    if (!a || e.pointerId !== a.id) return;
    soltarArrasto();
    // um clique (sem arrasto), ou o arrasto foi cancelado por fora
    if (!a.g || giro !== a.g) return;
    lid = Math.min(1, Math.max(a.min, a.pedido));
    // abaixo do mínimo, ela fecha e abre de novo (com reduced motion, só volta a 1)
    if (a.pedido < TAMPA_MIN) {
      if (reduzir.matches) {
        lid = 1;
        return pararTampa();
      }
      return void moverTampa([[lid, 0, FECHA_MS], [0, 1, TAMPA_MS]], a.g);
    }
    pararTampa();
  }

  function soltarArrasto() {
    const a = arrasto;
    if (!a) return;
    arrasto = null;
    if (a.raf) cancelAnimationFrame(a.raf);
    alca.classList.remove('pegando');
    try {
      alca.releasePointerCapture(a.id);
    } catch {}
  }
  alca.addEventListener('pointerdown', pegar);
  alca.addEventListener('pointermove', arrastar);
  alca.addEventListener('pointerup', largar);
  alca.addEventListener('pointercancel', largar);
  alca.addEventListener('lostpointercapture', largar);

  // densidade da canvas no giro: a da tela de agora (zoom do app × dpr), com folga
  // de 1,5×, até a da imagem parada
  function densidadeDoGiro(w, h) {
    const r = host.getBoundingClientRect();
    const escala = Math.hypot(r.width, r.height) / Math.hypot(w, h) || 1;
    return Math.min(dpr, Math.max(1, Math.ceil(escala * (devicePixelRatio || 1) * 1.5 * 4) / 4));
  }

  const ro = new ResizeObserver(() => {
    if (semTamanho && host.clientWidth && host.clientHeight) (semTamanho = false), mostrar();
  });
  ro.observe(host);

  const palco = {
    get parado() {
      return !giro;
    },
    // o palco está no .dev d, com a imagem ou a canvas no lugar da foto
    preso: (d) => !!d && d === dev && d.classList.contains('motor3d'),

    // liga o palco ao aparelho de agora; devolve true se mudou de aparelho. Aparelho
    // novo: a imagem e a canvas ficam escondidas (o corpo de CSS dele à mostra) até
    // o trocar() de quem chamou: a imagem de agora ainda é a do aparelho velho
    prender(d, f) {
      const t = d?.querySelector('.screen') || f?.closest('.screen'), f2 = d?.querySelector('.ip-photo, .mb-photo');
      if (!d || !t || !f2) return palco.soltar(), false;
      if (d === dev && t === tela && host.parentNode === f2) return false;
      cancelarGiro();
      // o aparelho velho (ainda na tela durante a troca cruzada) volta à foto da 2.6,
      // com a tela solta e a tampa aberta
      const novo = dev !== d;
      if (dev && novo) {
        soltarArrasto();
        dev.classList.remove('motor3d', 'motor-tampa');
        soltarTela();
        alca.remove();
        lid = lidVisto = 1;
      }
      dev = d;
      tela = t;
      foto = f2;
      corpo = foto.parentElement;
      foto.prepend(host);
      const a = posicao(host, corpo), b = posicao(tela, corpo);
      desc0 = [a[0] - b[0], a[1] - b[1]];
      if (!novo) return mostrar(), true;
      vez++; // um congelamento do aparelho velho não entra no novo
      img.hidden = true;
      motor.dormir();
      return true;
    },
    // o aparelho de agora não é do motor
    soltar() {
      cancelarGiro();
      vez++;
      abrirPend = false;
      soltarArrasto();
      dev?.classList.remove('motor3d', 'motor-tampa');
      soltarTela();
      alca.remove();
      lid = lidVisto = 1;
      host.remove();
      dev = tela = corpo = foto = null;
      motor.dormir();
    },

    // deita (land) ou põe em pé, em GIRO_MS com a EASE_IO. assentar(): o app troca o
    // CSS (deitado ou em pé) e o zoom, no mesmo quadro em que o motor volta de
    // frente. Devolve false se o giro foi cancelado (assentar não roda).
    async girar(land, { assentar } = {}) {
      if (!dev || !desc) return false;
      cancelarGiro();
      vez++; // uma imagem que ainda estava a caminho não entra no meio do giro
      const g = (giro = {});
      const w = host.clientWidth, h = host.clientHeight, raio = Math.hypot(w, h) / 2;
      // deitar gira para a esquerda (o CSS deitado é rotate(-90deg)); o motor gira no
      // espaço do .ip-body, que deitado já está girado: voltar é -90 ali dentro
      const de = { ...FRENTE }, para = { ...FRENTE, roll: land ? 90 : -90 };
      motor.margem(Math.ceil(raio - w / 2) + 2, Math.ceil(raio - h / 2) + 2, densidadeDoGiro(w, h));
      motor.cor(fin);
      motor.tema(escuro);
      motor.pose(de); // desenha antes de mostrar
      // a sombra assada gira junto (como o .dev inteiro girava na 2.6)
      sombra = document.createElement('i');
      sombra.className = 'motor-sombra' + (dev.classList.contains('land') ? ' deitado' : '');
      corpo.prepend(sombra);
      dev.classList.add('motor-girando');
      tw = tela.offsetWidth;
      th = tela.offsetHeight;
      tela.style.transformOrigin = '0 0';
      prenderTela();
      motor.acordar();
      img.hidden = true;
      let completo = true;
      try {
        await motor.animar(de, para, GIRO_MS, EASE_IO, (e, p) => {
          p.yaw = INCLINA * Math.sin(Math.PI * e);
          if (giro !== g) return;
          prenderTela();
          sombra.style.transform = `rotate(${-p.roll}deg)`;
        });
      } catch (e) {
        completo = false;
        // erro de verdade (não cancelamento): arruma e avisa o app (volta à 2.6)
        if (e?.name !== 'AbortError') {
          if (giro === g) cancelarGiro();
          aoFalhar(e);
          return false;
        }
      }
      if (giro !== g) return false; // cancelado por fora: prender/soltar já arrumou
      giro = null;
      // assenta: de frente no host (o CSS deitado faz o resto), tudo no mesmo quadro
      motor.margem(0, 0, dpr);
      motor.pose(FRENTE);
      soltarTela();
      sombra.remove();
      sombra = null;
      dev.classList.remove('motor-girando');
      if (completo) assentar?.();
      mostrar();
      return completo;
    },

    // outro aparelho do motor (ou o mesmo, remontado): cancela o giro e mostra.
    // abrir: aparelho com tampa, que abre (agora, ou quando o modelo chegar; uma vez)
    async trocar(d, f, { abrir = false } = {}) {
      cancelarGiro();
      fin = f;
      const minha = ++trocas;
      // abrir fica pedido até a abertura rodar (ou ir para um aparelho sem tampa): uma
      // remontagem do MacBook enquanto o modelo carrega (trocar sem abrir) não o apaga
      if (!d.tampa) abrirPend = false;
      else if (abrir) abrirPend = true;
      if (d !== desc) {
        vez++;
        desc = null;
        // até o modelo novo carregar, fica o corpo de CSS (nem a imagem nem a
        // canvas do aparelho velho, esticadas no lugar do novo)
        img.hidden = true;
        dev?.classList.remove('motor3d');
        motor.dormir();
        await motor.carregar(d);
        // outra troca começou enquanto este modelo carregava (iPhone e MacBook
        // trocados depressa): o motor já carrega o outro, este não vale mais
        if (minha !== trocas) return;
        desc = d;
      }
      motor.cor(fin);
      motor.tema(escuro);
      if (abrirPend) return void abrirTampa();
      // com tampa, parada (sem abrir): na abertura de agora
      if (d.tampa) posar(), assentarTampa();
      mostrar();
    },
    // a cor muda direto: girando, no próximo quadro; parado, a canvas mostra a cor
    // nova na hora e a imagem parada entra quando fica pronta
    cor(f) {
      if (f === fin) return;
      fin = f;
      motor.cor(f);
      mostrar();
    },
    // fundo da tela do motor (por baixo do site): o tema do aparelho. Com a tela
    // recortada (iPhone), esse fundo não aparece na imagem parada (medido: 0 px
    // diferentes entre claro e escuro): a imagem de agora continua valendo e só
    // ganha a marca do tema novo, sem congelar de novo
    tema(e) {
      e = !!e;
      if (e === escuro) return;
      escuro = e;
      motor.tema(e);
      if (desc?.tela?.recorte && img.dataset.cor === fin && img.dataset.desc === desc.id && +img.dataset.lid === lid) img.dataset.tema = temaDe(e);
      mostrar();
    },
    // resolve quando o aparelho está parado com a imagem parada de agora à mostra
    // (ou não há aparelho do motor): a exportação copia a imagem, não a canvas viva
    async esperar(ms = 4000) {
      const t0 = performance.now();
      while (dev && desc && dev.isConnected && (giro || !pronta() || img.hidden) && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 16));
    },
    descartar() {
      ro.disconnect();
      palco.soltar();
      alca.remove();
      vez++;
      img.src && URL.revokeObjectURL(img.src);
      img.removeAttribute('src');
    },
  };
  if (devEl) palco.prender(devEl, frame);
  return palco;
}
