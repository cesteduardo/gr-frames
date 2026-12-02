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
import { FRENTE, quadMatrix3d, voltadoParaFrente, curvaBezier } from './pose.js';

// a EASE_IO do app.js (cubic-bezier(.77,0,.175,1)) e a duração do giro
export const EASE_IO = curvaBezier(0.77, 0, 0.175, 1);
export const GIRO_MS = 620;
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

  let dev = null, tela = null, corpo = null, sombra = null;
  let desc = null, fin = null, escuro = false;
  let vez = 0; // congelamentos: só o último vale
  let trocas = 0; // trocas de aparelho: só a última vale
  let semTamanho = false; // um congelamento ficou para quando o host tiver tamanho
  let giro = null; // o giro em curso
  let desc0 = [0, 0]; // do host à tela, no espaço do .ip-body
  let tw = 0, th = 0; // tamanho da tela (lido no começo do giro, não a cada quadro)
  const q = { tl: [0, 0], tr: [0, 0], br: [0, 0], bl: [0, 0] }; // reaproveitado a cada quadro
  const temaDe = (e) => (e ? 'escuro' : 'claro');

  // a imagem parada é a desta cor, deste tema e deste aparelho?
  const pronta = () => !!desc && img.dataset.cor === fin && img.dataset.tema === temaDe(escuro) && img.dataset.desc === desc.id && !!img.src;

  // parado: a imagem, se é a de agora; senão, a canvas mostra o quadro novo já
  // (sem a foto da 2.6 piscar no meio) e a imagem entra quando fica pronta.
  // O motor já está na cor, no tema e de frente (quem muda chama o motor antes).
  function mostrar() {
    if (!dev || !desc || !fin || giro) return;
    if (pronta()) {
      img.hidden = false;
      dev.classList.add('motor3d');
      motor.dormir();
      return;
    }
    motor.acordar(); // um desenho só no clique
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
    const cor = fin, tema = temaDe(escuro), id = desc.id;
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
    Object.assign(img.dataset, { cor, tema: desc?.tela?.recorte ? temaDe(escuro) : tema, desc: id });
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
      if (voltadoParaFrente(q)) m = quadMatrix3d(tw, th, q);
    }
    // de costas, de perfil (quadrilátero degenerado) ou sem cantos: a tela some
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

  // acaba com o giro em curso sem assentar (o aparelho foi trocado ou o motor caiu)
  function cancelarGiro() {
    if (!giro) return;
    giro = null;
    motor.dormir(); // rejeita a animação; o girar() vê que não é mais o dele
    motor.margem(0, 0, dpr);
    motor.pose(FRENTE); // parado é sempre de frente (a imagem parada sai daqui)
    soltarTela();
    sombra?.remove();
    sombra = null;
    dev?.classList.remove('motor-girando');
  }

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
      const t = d?.querySelector('.screen') || f?.closest('.screen'), foto = d?.querySelector('.ip-photo, .mb-photo');
      if (!d || !t || !foto) return palco.soltar(), false;
      if (d === dev && t === tela && host.parentNode === foto) return false;
      cancelarGiro();
      // o aparelho velho (ainda na tela durante a troca cruzada) volta à foto da 2.6
      const novo = dev !== d;
      if (dev && novo) dev.classList.remove('motor3d');
      dev = d;
      tela = t;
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
      dev?.classList.remove('motor3d');
      host.remove();
      dev = tela = corpo = null;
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

    // outro aparelho do motor (ou o mesmo, remontado): cancela o giro e mostra
    async trocar(d, f) {
      cancelarGiro();
      fin = f;
      const minha = ++trocas;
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
      if (desc?.tela?.recorte && img.dataset.cor === fin && img.dataset.desc === desc.id) img.dataset.tema = temaDe(e);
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
      vez++;
      img.src && URL.revokeObjectURL(img.src);
      img.removeAttribute('src');
    },
  };
  if (devEl) palco.prender(devEl, frame);
  return palco;
}
