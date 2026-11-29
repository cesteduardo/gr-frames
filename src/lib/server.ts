/* Ponte com o service worker (public/sw.js): a página guarda os projetos abertos
   e entrega cada arquivo quando o aparelho pede. */
import { readRef, resolvePath, type Project } from './project';

const open = new Map<string, Project>();
/** arquivos pedidos por cada projeto desde a última carga (para a pasta ao vivo) */
const touched = new Map<string, Set<string>>();

let ready: Promise<boolean> | null = null;

export function supportsServer(): boolean {
  return 'serviceWorker' in navigator && window.isSecureContext;
}

export function startServer(): Promise<boolean> {
  if (ready) return ready;
  ready = (async () => {
    if (!supportsServer()) return false;
    navigator.serviceWorker.addEventListener('message', onMessage);
    navigator.serviceWorker.startMessages?.();
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      return true;
    } catch (err) {
      console.warn('GR Frames: service worker indisponível', err);
      return false;
    }
  })();
  return ready;
}

async function onMessage(ev: MessageEvent) {
  const msg = ev.data;
  if (msg?.type !== 'grf-file') return;
  const port = ev.ports[0];
  const project = open.get(msg.id);
  if (!project) return port.postMessage({ status: 'unknown' });
  const r = resolvePath(project.files, msg.path, msg.navigate);
  if (r.kind === 'redirect') return port.postMessage({ status: 'redirect', to: r.to });
  if (r.kind === 'missing') return port.postMessage({ status: 'missing' });
  try {
    const blob = await readRef(project.files.get(r.path)!);
    touched.get(project.id)?.add(r.path);
    port.postMessage({ status: 'ok', path: r.path, body: blob });
  } catch {
    // o arquivo sumiu do disco (pasta ao vivo)
    port.postMessage({ status: 'missing' });
  }
}

export function serve(p: Project) {
  open.set(p.id, p);
  if (!touched.has(p.id)) touched.set(p.id, new Set());
}

export function unserve(id: string) {
  open.delete(id);
  touched.delete(id);
}

export function touchedFiles(id: string): Set<string> {
  return touched.get(id) ?? new Set();
}

export function resetTouched(id: string) {
  touched.get(id)?.clear();
}

/** endereço do arquivo no servidor de pastas */
export function siteUrl(p: Project, path = ''): string {
  const clean = path.replace(/^\/+/, '');
  return new URL(`__site__/${p.id}/${clean.split('/').map(encodeURIComponent).join('/')}`, document.baseURI).href;
}

export function siteBase(p: Project): string {
  return new URL(`__site__/${p.id}/`, document.baseURI).href;
}

/** caminho dentro do projeto, a partir do endereço do aparelho */
export function pathInSite(p: Project, href: string): string | null {
  const base = siteBase(p);
  if (!href.startsWith(base)) return null;
  try {
    return decodeURIComponent(href.slice(base.length).replace(/[?#].*$/, ''));
  } catch {
    return href.slice(base.length);
  }
}
