/* O que o GR Frames faz dentro da página aberta no aparelho (mesma origem). */

/* ---------- modo escuro do site ----------
   O navegador não deixa forçar prefers-color-scheme num iframe. Então as regras
   @media (prefers-color-scheme: …) do próprio site são reescritas para valer
   (ou não) conforme o botão de modo escuro. O texto original fica guardado. */

const ORIGINAL = new WeakMap<object, string>();
const ON = '(min-width: 0px)';
const OFF = '(max-width: -1px)';

function adjust(media: MediaList, dark: boolean) {
  const orig = ORIGINAL.get(media) ?? media.mediaText;
  if (!/prefers-color-scheme/i.test(orig)) return;
  ORIGINAL.set(media, orig);
  const next = orig.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, (_m, s: string) =>
    (s.toLowerCase() === 'dark') === dark ? ON : OFF,
  );
  if (media.mediaText !== next) media.mediaText = next;
}

function walk(rules: CSSRuleList, dark: boolean) {
  for (const r of Array.from(rules)) {
    const rule = r as CSSRule & { media?: MediaList; cssRules?: CSSRuleList; styleSheet?: CSSStyleSheet };
    if (rule.media && 'mediaText' in rule.media) adjust(rule.media, dark);
    if (rule.styleSheet) applySheet(rule.styleSheet, dark); // @import
    if (rule.cssRules) walk(rule.cssRules, dark);
  }
}

function applySheet(sheet: CSSStyleSheet, dark: boolean) {
  try {
    if (sheet.media) adjust(sheet.media, dark);
    walk(sheet.cssRules, dark);
  } catch {
    /* folha de outro domínio (Google Fonts…): não dá para ler, e não precisa */
  }
}

const SCHEME = new WeakMap<Document, string>();

export function applyScheme(doc: Document, dark: boolean) {
  for (const s of Array.from(doc.styleSheets)) applySheet(s, dark);
  for (const el of Array.from(doc.querySelectorAll<HTMLSourceElement>('picture source[media]'))) {
    const orig = el.dataset.grfMedia ?? el.media;
    if (!/prefers-color-scheme/i.test(orig)) continue;
    el.dataset.grfMedia = orig;
    el.media = orig.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, (_m, s: string) =>
      (s.toLowerCase() === 'dark') === dark ? ON : OFF,
    );
  }
  // color-scheme: só se o site declarou que aceita os dois
  const root = doc.documentElement;
  if (!SCHEME.has(doc)) SCHEME.set(doc, doc.defaultView?.getComputedStyle(root).colorScheme ?? 'normal');
  const declared = SCHEME.get(doc)!;
  if (/dark/.test(declared) && /light/.test(declared)) root.style.colorScheme = dark ? 'dark' : 'light';
}

/* ---------- cores do topo e do pé do site ---------- */

function opaqueBg(win: Window, el: Element | null): string | null {
  for (let e = el; e; e = e.parentElement) {
    const c = win.getComputedStyle(e).backgroundColor;
    if (c && !/^(transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))$/.test(c) && !/,\s*0\)$/.test(c)) return c;
  }
  return null;
}

export function siteColors(doc: Document): { top: string; bottom: string } {
  const win = doc.defaultView!;
  const root = opaqueBg(win, doc.body) ?? opaqueBg(win, doc.documentElement) ?? 'rgb(255, 255, 255)';
  const meta = Array.from(doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')).find(
    (m) => !m.media || win.matchMedia(m.media).matches,
  );
  const w = win.innerWidth;
  const h = win.innerHeight;
  const at = (y: number) => opaqueBg(win, doc.elementFromPoint(Math.min(24, w / 2), y)) ?? root;
  return { top: meta?.content || at(2), bottom: at(h - 2) };
}

/** a cor é escura? aceita #hex, rgb() e rgba() */
export function colorIsDark(c: string): boolean {
  let r = 255, g = 255, b = 255;
  const m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) [r, g, b] = [+m[1], +m[2], +m[3]];
  else if (/^#[0-9a-f]{3,8}$/i.test(c)) {
    const hex = c.length <= 5 ? c.slice(1, 4).split('').map((x) => x + x).join('') : c.slice(1, 7);
    const n = parseInt(hex, 16);
    [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  }
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/* ---------- preparar a página ---------- */

const TOUCH_CURSOR =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='30'%3E%3Ccircle cx='15' cy='15' r='12' fill='rgba(120,120,128,.35)' stroke='rgba(255,255,255,.85)' stroke-width='1.5'/%3E%3C/svg%3E\") 15 15, auto";

export interface FrameHooks {
  /** base do projeto, para caminhos absolutos ("/sobre") ficarem no projeto */
  siteBase: string | null;
  touch: boolean;
  hideScrollbars: boolean;
  dark: boolean;
  onZoomWheel(deltaY: number, clientX: number, clientY: number): void;
  onKey(e: KeyboardEvent): void;
  onNavigate(url: string): void;
  /** uma pasta está sendo arrastada por cima do site */
  onDrag?(): void;
}

const STYLE_ID = 'grf-frame-style';

export function styleFrame(doc: Document, h: Pick<FrameHooks, 'touch' | 'hideScrollbars'>) {
  const host = doc.head || doc.documentElement;
  if (!host) return; // documento sendo descarregado
  let el = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = doc.createElement('style');
    el.id = STYLE_ID;
    host.appendChild(el);
  }
  el.textContent = frameCss(h);
}

/** CSS de aparelho: sem barra de rolagem e cursor de toque nos celulares */
export function frameCss(h: Pick<FrameHooks, 'touch' | 'hideScrollbars'>): string {
  return (
    (h.hideScrollbars ? 'html{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}' : '') +
    (h.touch ? `html,html *{cursor:${TOUCH_CURSOR}!important}` : '')
  );
}

const HOOKED = new WeakSet<Document>();

export function prepareFrame(doc: Document, h: FrameHooks) {
  if (!doc.documentElement || !doc.defaultView) return;
  styleFrame(doc, h);
  setFrameDark(doc, h.dark);
  if (HOOKED.has(doc)) return;
  HOOKED.add(doc);
  const win = doc.defaultView!;

  // folhas que chegam depois (carregadas por script) também seguem o modo escuro
  new win.MutationObserver(() => applyScheme(doc, currentDark.get(doc) ?? h.dark)).observe(doc.head || doc.documentElement, {
    childList: true,
    subtree: true,
  });
  doc.addEventListener('load', (e) => {
    if ((e.target as Element)?.tagName === 'LINK') applyScheme(doc, currentDark.get(doc) ?? h.dark);
  }, true);

  doc.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const raw = a.getAttribute('href') || '';
      if (raw.startsWith('#') || /^(mailto|tel|sms|javascript):/i.test(raw) || a.hasAttribute('download')) return;
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        return;
      }
      const leaves = a.target && a.target !== '_self';
      // caminho absoluto do site ("/contato"): fica dentro do projeto
      if (h.siteBase && url.origin === win.location.origin && !url.href.startsWith(h.siteBase)) {
        e.preventDefault();
        h.onNavigate(h.siteBase + url.pathname.replace(/^\/+/, '') + url.search + url.hash);
        return;
      }
      if (leaves) {
        e.preventDefault();
        h.onNavigate(url.href);
      }
    },
    true,
  );

  doc.addEventListener(
    'wheel',
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      h.onZoomWheel(e.deltaY, e.clientX, e.clientY);
    },
    { passive: false },
  );

  doc.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types.includes('Files')) h.onDrag?.();
  });

  doc.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    h.onKey(e);
  });
}

const currentDark = new WeakMap<Document, boolean>();
export function setFrameDark(doc: Document, dark: boolean) {
  currentDark.set(doc, dark);
  applyScheme(doc, dark);
}
