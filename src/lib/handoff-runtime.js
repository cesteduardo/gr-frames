/* GR Frames · arquivo de apresentação para o cliente.
   Este código vai dentro do .html exportado. O site inteiro está embutido
   (#grf-data); cada página é montada com os CSS, imagens, fontes e scripts
   do próprio arquivo, e os links navegam dentro do aparelho. Abre com dois
   cliques, sem internet e sem servidor. */
(function () {
  var D = JSON.parse(document.getElementById('grf-data').textContent);
  var fit = document.querySelector('.grf-fit');
  function size() {
    var k = Math.min((innerWidth * 0.9) / D.w, (innerHeight * 0.9) / D.h, 1.25);
    fit.style.transform = 'scale(' + k + ')';
  }
  addEventListener('resize', size);
  size();

  var frame = document.getElementById('grf-site');
  if (D.url) {
    frame.src = D.url;
    return;
  }

  var F = D.files;
  var cache = {};
  var has = function (p) { return Object.prototype.hasOwnProperty.call(F, p); };

  function bytes(p) {
    var s = atob(F[p].b);
    var u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function text(p) { return new TextDecoder().decode(bytes(p)); }
  function norm(path) {
    var out = [];
    path.split('/').forEach(function (seg) {
      if (seg === '..') out.pop();
      else if (seg && seg !== '.') out.push(seg);
    });
    return out.join('/') + (path.endsWith('/') && out.length ? '/' : '');
  }
  function dir(p) { var i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i + 1); }

  /* endereço escrito no site → caminho no projeto, ou null (externo, âncora…) */
  function target(ref, base) {
    if (!ref) return null;
    ref = ref.trim();
    if (/^(#|data:|blob:|mailto:|tel:|sms:|javascript:|about:)/i.test(ref) || /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.indexOf('//') === 0) return null;
    var clean = ref.split('#')[0].split('?')[0];
    if (!clean) return null;
    var p;
    try { p = decodeURIComponent(clean); } catch (e) { p = clean; }
    return norm(p.charAt(0) === '/' ? p.slice(1) : dir(base) + p);
  }

  /* como um servidor: pasta → index.html, "contato" → contato.html */
  function find(p, nav) {
    if (p === null) return null;
    if (p === '' || p.endsWith('/')) {
      if (has(p + 'index.html')) return p + 'index.html';
      if (has(p + 'index.htm')) return p + 'index.htm';
    }
    if (has(p)) return p;
    var low = p.toLowerCase();
    for (var k in F) if (k.toLowerCase() === low) return k;
    if (!/\.[a-z0-9]{1,8}$/i.test(p)) {
      if (has(p + '.html')) return p + '.html';
      if (has(p + '/index.html')) return p + '/index.html';
      if (nav && has('index.html')) return 'index.html';
    }
    return null;
  }

  function css(src, base) {
    return src
      .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (m, q, u) {
        var f = find(target(u, base));
        return f ? 'url("' + url(f) + '")' : m;
      })
      .replace(/@import\s+(['"])([^'"]+)\1/g, function (m, q, u) {
        var f = find(target(u, base));
        return f ? '@import "' + url(f) + '"' : m;
      });
  }

  function url(p) {
    if (cache[p]) return cache[p];
    cache[p] = 'about:blank'; // evita voltas infinitas em @import circular
    var t = F[p].t;
    var blob = /^text\/css/.test(t) ? new Blob([css(text(p), p)], { type: t }) : new Blob([bytes(p)], { type: t });
    return (cache[p] = URL.createObjectURL(blob));
  }

  var ATTRS = [
    ['src', 'img,script,source,video,audio,iframe,embed,track,input'],
    ['href', 'link,image,use'],
    ['poster', 'video'],
    ['data', 'object'],
  ];

  function page(path) {
    var doc = new DOMParser().parseFromString(text(path), 'text/html');
    ATTRS.forEach(function (a) {
      doc.querySelectorAll(a[1]).forEach(function (el) {
        var v = el.getAttribute(a[0]) || (a[0] === 'href' ? el.getAttribute('xlink:href') : null);
        var f = find(target(v, path));
        if (!f) return;
        var hash = el.tagName.toLowerCase() === 'use' && v.indexOf('#') > -1 ? '#' + v.split('#')[1] : '';
        el.setAttribute(a[0], url(f) + hash);
        if (el.hasAttribute('integrity')) el.removeAttribute('integrity');
      });
    });
    doc.querySelectorAll('[srcset]').forEach(function (el) {
      el.setAttribute('srcset', el.getAttribute('srcset').split(',').map(function (part) {
        var bits = part.trim().split(/\s+/);
        var f = find(target(bits[0], path));
        return (f ? url(f) : bits[0]) + (bits.length > 1 ? ' ' + bits.slice(1).join(' ') : '');
      }).join(', '));
    });
    doc.querySelectorAll('style').forEach(function (el) { el.textContent = css(el.textContent, path); });
    doc.querySelectorAll('[style]').forEach(function (el) { el.setAttribute('style', css(el.getAttribute('style'), path)); });
    doc.querySelectorAll('a[href]').forEach(function (a) {
      var v = a.getAttribute('href');
      var f = find(target(v, path), true);
      if (f) a.setAttribute('data-grf', f + (v.indexOf('#') > -1 ? '#' + v.split('#')[1] : ''));
    });
    var st = doc.createElement('style');
    st.textContent = D.css;
    (doc.head || doc.documentElement).appendChild(st);
    return '<!doctype html>' + doc.documentElement.outerHTML;
  }

  /* claro ou escuro, como estava no GR Frames (vale mesmo se o computador do cliente estiver no outro modo) */
  function scheme(doc) {
    var fix = function (m) {
      if (!m || !/prefers-color-scheme/i.test(m.mediaText)) return;
      m.mediaText = m.mediaText.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, function (x, s) {
        return (s.toLowerCase() === 'dark') === D.dark ? '(min-width: 0px)' : '(max-width: -1px)';
      });
    };
    var walk = function (rules) {
      for (var i = 0; i < rules.length; i++) {
        if (rules[i].media) fix(rules[i].media);
        if (rules[i].cssRules) walk(rules[i].cssRules);
      }
    };
    for (var i = 0; i < doc.styleSheets.length; i++) {
      try { fix(doc.styleSheets[i].media); walk(doc.styleSheets[i].cssRules); } catch (e) {}
    }
  }

  var hist = [];
  var current = null;
  var backs = document.querySelectorAll('.grf-fit [aria-label="Voltar"]');
  var reloads = document.querySelectorAll('.grf-fit [aria-label="Recarregar"]');

  function go(to, push) {
    var parts = to.split('#');
    if (push && current) hist.push(current);
    current = parts[0];
    frame.dataset.hash = parts[1] || '';
    frame.srcdoc = page(current);
    backs.forEach(function (b) { b.disabled = !hist.length; });
  }

  function jump(doc, id) {
    var el = id && doc.getElementById(decodeURIComponent(id));
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  frame.addEventListener('load', function () {
    var doc = frame.contentDocument;
    if (!doc) return;
    scheme(doc);
    jump(doc, frame.dataset.hash);
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button) return;
      var to = a.getAttribute('data-grf');
      var href = a.getAttribute('href') || '';
      if (to) {
        e.preventDefault();
        if (to.split('#')[0] === current && to.indexOf('#') > -1) jump(doc, to.split('#')[1]);
        else go(to, true);
      } else if (href.charAt(0) === '#') {
        e.preventDefault();
        jump(doc, href.slice(1));
      } else if (/^https?:/i.test(href)) {
        e.preventDefault();
        window.open(href, '_blank', 'noopener');
      }
    }, true);
  });

  backs.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!hist.length) return;
      current = null;
      go(hist.pop(), false);
    });
  });
  reloads.forEach(function (b) { b.addEventListener('click', function () { if (current) go(current, false); }); });

  go(D.start, false);
})();
