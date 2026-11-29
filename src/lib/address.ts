/* O campo de endereço aceita um site (site.com.br), um servidor local
   (localhost:5173) ou uma pesquisa, que abre o Google dentro do aparelho. */

// igu=1: o modo do Google que pode aparecer dentro de outra página
const SEARCH = 'https://www.google.com/search?igu=1&hl=pt-BR&q=';
const FILE = /\.(html?|php|css|m?js|json|xml|txt|md|png|jpe?g|gif|svg|webp|avif|ico|pdf|mp4|webm)$/i;

export function isAddress(t: string): boolean {
  const s = t.trim();
  if (/^(https?:)?\/\//i.test(s)) return true;
  if (/\s/.test(s) || !s) return false;
  if (/^(localhost|127\.0\.0\.1|\[::1\]|\d+\.\d+\.\d+\.\d+)(:\d+)?([/?#]|$)/i.test(s)) return true;
  return /^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.[\p{L}]{2,}(:\d+)?([/?#]|$)/iu.test(s) && !FILE.test(s.split(/[?#]/)[0]);
}

/** endereço completo, ou a pesquisa no Google */
export function toUrl(t: string): { url: string; search: boolean } {
  const s = t.trim();
  if (!isAddress(s)) return { url: SEARCH + encodeURIComponent(s), search: true };
  if (/^https?:\/\//i.test(s)) return { url: s, search: false };
  if (s.startsWith('//')) return { url: 'https:' + s, search: false };
  const local = /^(localhost|127\.0\.0\.1|\[::1\]|\d+\.\d+\.\d+\.\d+)/i.test(s);
  return { url: (local ? 'http://' : 'https://') + s, search: false };
}

export function hostOf(url: string): string {
  try {
    const u = new URL(url);
    if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === '/search') return 'google.com';
    return u.host.replace(/^www\./, '');
  } catch {
    return url;
  }
}
