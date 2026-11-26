/* GR Frames · pesquisa no Google dentro do aparelho.
   O campo "Abrir" da lateral e a barra de endereço do aparelho aceitam tanto um
   endereço (site.com, localhost:5173) quanto uma pesquisa ("pastelaria fuji").
   A pesquisa abre o Google DENTRO do aparelho; o resultado clicado carrega ali
   mesmo, no tamanho do aparelho escolhido.

   igu=1 é o modo do Google que pode aparecer dentro de outra página; sem ele o
   Google manda X-Frame-Options e o aparelho fica em branco. Alguns sites dos
   resultados também proíbem aparecer dentro de outra página; nesses o aparelho
   mostra o aviso do navegador (vale para qualquer endereço, não só a pesquisa).

   Carregado depois do app.min.js: troca openExternal, go e updateAddr, que são
   funções globais do app, mantendo o comportamento antigo para endereços. */
(() => {
  if (typeof openExternal !== 'function' || typeof go !== 'function') return;

  const SEARCH = 'https://www.google.com/search?igu=1&hl=pt-BR&q=';
  const searchUrl = q => SEARCH + encodeURIComponent(q.trim());
  // arquivos de um projeto aberto (contato.html, style.css) não são domínios
  const FILE = /\.(html?|php|css|m?js|json|xml|txt|md|png|jpe?g|gif|svg|webp|avif|ico|pdf|mp4|webm)$/i;

  /** Parece endereço? (com protocolo, localhost/IP, ou nome.tld sem espaços) */
  function isAddress(t) {
    if (/^(https?:)?\/\//i.test(t)) return true;
    if (/\s/.test(t)) return false;
    if (/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?([/?#]|$)/i.test(t)) return true;
    return /^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.[\p{L}]{2,}(:\d+)?([/?#]|$)/iu.test(t) && !FILE.test(t.split(/[?#]/)[0]);
  }

  /** Caminho no projeto aberto, ou null. "cardapio" e "/sobre" viram o
      arquivo de verdade (cardapio.html, sobre/index.html). */
  function projectPath(t) {
    if (!active || active.needsPermission) return null;
    if (t.toLowerCase().startsWith(active.domain.toLowerCase())) return t;
    const want = t.replace(/^\/+|\/+$/g, '').replace(/\.html?$/i, '').toLowerCase();
    const page = active.pages.find(p => p.replace(/(^|\/)index\.html?$/i, '').replace(/\.html?$/i, '').replace(/\/+$/, '').toLowerCase() === want);
    if (page !== undefined) return page;
    if (!/\s/.test(t) && (t.startsWith('/') || FILE.test(t.split(/[?#]/)[0]))) return t;
    return null;
  }

  const openAddress = openExternal, goAddress = go, updateAddress = updateAddr;

  // lateral ("Abrir"): endereço abre como antes, o resto vira pesquisa
  openExternal = text => {
    const t = String(text || '').trim();
    if (!t) return;
    openAddress(isAddress(t) ? t : searchUrl(t));
  };

  // barra do aparelho: com projeto aberto, páginas do projeto continuam
  // abrindo no projeto; endereços de fora e pesquisas saem dele
  go = (text, unit) => {
    const t = String(text || '').trim();
    if (!t) return;
    const page = projectPath(t);
    if (page !== null) return goAddress(page, unit);
    openAddress(isAddress(t) ? t : searchUrl(t));
  };

  updateAddr = (...a) => {
    updateAddress(...a);
    document.querySelectorAll('#device .addr').forEach(i => { i.placeholder = 'Pesquisar ou digitar endereço'; });
  };

  window.GRF_SEARCH = { isAddress, projectPath, searchUrl };
})();
