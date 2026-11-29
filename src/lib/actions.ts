/* Ações do GR Frames: abrir, navegar, recarregar. Os componentes só chamam estas
   funções; nenhuma regra de negócio mora dentro da interface. */
import { app, prefs, savePrefs, stage, toast } from './state.svelte';
import {
  buildProject, findPage, fromEntry, fromFileList, fromHandle, readRef,
  type FileRef, type Project,
} from './project';
import { pathInSite, resetTouched, serve, siteUrl, startServer, touchedFiles, unserve } from './server';
import { listRecents, reopen, saveRecent, updateRecentPage, type Recent } from './recents';
import { loadSample } from './sample';
import { hostOf, toUrl } from './address';
import { loadBgImage } from './bgimage';

export const canPickLive = () => typeof (window as any).showDirectoryPicker === 'function';

export async function init() {
  loadBgImage();
  const ok = await startServer();
  app.serverReady = ok;
  app.serverChecked = true;
  app.recents = await listRecents();
  // reabre o último projeto, se não precisar de permissão nova
  const last = app.recents[0];
  if (last && ok) {
    const r = await reopen(last, false).catch(() => null);
    if (r && 'project' in r) await openProject(r.project, last.page, false);
  }
}

function requireServer(): boolean {
  if (app.serverReady) return true;
  toast(
    window.isSecureContext
      ? 'Este navegador bloqueou a leitura de pastas (janela anônima?). Abra numa janela normal.'
      : 'Para abrir pastas, o app precisa estar em https:// ou em localhost.',
    'error',
    7000,
  );
  return false;
}

/* ---------- abrir ---------- */

export async function openProject(p: Project, page?: string, remember = true) {
  if (p.mode !== 'url' && !requireServer()) return;
  if (p.mode !== 'url' && !p.files.size) {
    toast('A pasta está vazia.', 'error');
    return;
  }
  const prev = app.project;
  if (prev && prev.id !== p.id) unserve(prev.id);
  if (p.mode !== 'url') {
    serve(p);
    if (!p.pages.length) toast('Não há nenhum arquivo .html nesta pasta.', 'error', 6000);
  }
  app.project = p;
  app.layout = app.layout === 'single' ? 'single' : app.layout;
  if (p.mode === 'url') {
    request(p.url!);
  } else {
    const start = page && p.files.has(page) ? page : p.pages[0] ?? '';
    request(siteUrl(p, start));
  }
  watchLive();
  if (remember && p.mode !== 'sample') {
    const r = await saveRecent(p, page);
    if (r === 'too-big') toast('A pasta é grande demais para guardar nos recentes; ela fica aberta só agora.', 'info', 6000);
    app.recents = await listRecents();
  }
}

export function request(url: string) {
  app.request = { url, n: (app.request?.n ?? 0) + 1 };
}

export async function openSample() {
  if (!requireServer()) return;
  try {
    await openProject(await loadSample());
  } catch {
    toast('Não foi possível abrir o exemplo.', 'error');
  }
}

export async function openFiles(list: FileList | File[]) {
  if (!list.length) return;
  const { name, entries } = fromFileList(list);
  await openProject(buildProject(name, entries, 'copy'));
}

export async function pickFolder(fallback: () => void) {
  if (!requireServer()) return;
  if (!canPickLive()) return fallback();
  try {
    const dir: FileSystemDirectoryHandle = await (window as any).showDirectoryPicker({ id: 'grframes', mode: 'read' });
    app.busy = 'Lendo a pasta…';
    const entries = await fromHandle(dir);
    await openProject(buildProject(dir.name, entries, 'live', { handle: dir }));
  } catch (err) {
    if ((err as DOMException)?.name !== 'AbortError') fallback();
  } finally {
    app.busy = '';
  }
}

export async function openDrop(dt: DataTransfer) {
  if (!requireServer()) return;
  const item = [...dt.items].find((i) => i.kind === 'file');
  if (!item) return;
  app.busy = 'Lendo a pasta…';
  try {
    // Chrome e Edge: a pasta fica ao vivo
    const getHandle = (item as any).getAsFileSystemHandle?.bind(item);
    const entry = item.webkitGetAsEntry?.();
    if (getHandle) {
      const h = await getHandle();
      if (h?.kind === 'directory') {
        await openProject(buildProject(h.name, await fromHandle(h), 'live', { handle: h }));
        return;
      }
    }
    if (entry?.isDirectory) {
      const entries = await fromEntry(entry as FileSystemDirectoryEntry);
      await openProject(buildProject(entry.name, entries, 'copy'));
      return;
    }
    toast('Solte uma pasta (com o index.html dentro), não um arquivo solto.', 'error');
  } catch {
    toast('Não foi possível ler a pasta.', 'error');
  } finally {
    app.busy = '';
  }
}

/** campo "pesquise ou digite o site" */
export async function openAddress(text: string) {
  const t = text.trim();
  if (!t) return;
  const p = app.project;
  if (p && p.mode !== 'url') {
    const page = findPage(p, t);
    if (page) return goPage(page);
  }
  const { url, search } = toUrl(t);
  const host = hostOf(url);
  const project: Project = { ...buildProject(search ? 'Pesquisa' : host, [], 'url'), url, domain: host };
  await openProject(project, undefined, !search);
  if (!search) toast('Sites de outros endereços aparecem no aparelho, mas não saem na imagem exportada. Alguns sites proíbem aparecer dentro de outra página.', 'info', 7000);
}

export async function openRecent(r: Recent) {
  if (r.mode !== 'url' && !requireServer()) return;
  const res = await reopen(r, true);
  if ('project' in res) return openProject(res.project, r.page);
  if ('needsPermission' in res) return toast('Permita a leitura da pasta para abrir o projeto.', 'info');
  toast(res.error, 'error');
}

export function closeProject() {
  if (app.project) unserve(app.project.id);
  app.project = null;
  app.request = null;
  app.page = '';
  app.title = '';
  app.layout = 'single';
  watchLive();
}

/** cópia (Firefox, Safari): o usuário escolhe a pasta de novo para atualizar */
export async function refreshCopy(list: FileList) {
  const p = app.project;
  if (!p || !list.length) return;
  const { entries } = fromFileList(list);
  const next = buildProject(p.name, entries, 'copy', { id: p.id, domain: p.domain });
  p.files = next.files;
  p.pages = next.pages;
  p.bytes = next.bytes;
  app.project = { ...p };
  serve(app.project);
  reload();
  await saveRecent(app.project, app.page);
  toast('Projeto atualizado.', 'ok');
}

/* ---------- navegar ---------- */

export function goPage(page: string) {
  const p = app.project;
  if (!p) return;
  if (p.mode === 'url') return;
  request(siteUrl(p, page));
}

/** o aparelho carregou uma página (link clicado, voltar…) */
export function frameLoaded(href: string, title: string) {
  const p = app.project;
  app.title = title;
  if (!p) return;
  if (p.mode === 'url') {
    app.page = href;
    return;
  }
  const path = pathInSite(p, href);
  if (path === null) {
    app.page = href;
    return;
  }
  app.page = path;
  if (p.mode !== 'sample') updateRecentPage(p, path);
}

export function reload(keepScroll = true) {
  for (const f of stage.api?.frames() ?? []) {
    try {
      const win = f.contentWindow!;
      const y = win.scrollY;
      if (keepScroll) f.addEventListener('load', () => f.contentWindow?.scrollTo(0, y), { once: true });
      win.location.reload();
    } catch {
      // outro domínio: recarrega pelo endereço
      f.src = f.src;
    }
  }
}

export function setDomain(v: string) {
  const p = app.project;
  if (!p) return;
  p.domain = v.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') || p.domain;
  app.project = { ...p };
  updateRecentPage(app.project, app.page);
}

export function openInTab() {
  const f = stage.api?.frames()[0];
  let href = app.request?.url;
  try {
    href = f?.contentWindow?.location.href ?? href;
  } catch {
    /* outro domínio */
  }
  if (href) window.open(href, '_blank', 'noopener');
}

/* ---------- pasta ao vivo ---------- */

let liveTimer = 0;
let scanTimer = 0;
const stamps = new Map<string, number>();

function watchLive() {
  clearInterval(liveTimer);
  clearInterval(scanTimer);
  stamps.clear();
  const p = app.project;
  if (!p || p.mode !== 'live' || !p.handle) return;
  liveTimer = window.setInterval(() => checkChanges(p), 900);
  scanTimer = window.setInterval(() => rescan(p), 4000);
}

async function checkChanges(p: Project) {
  if (document.hidden || app.project?.id !== p.id) return;
  const changed: string[] = [];
  for (const path of touchedFiles(p.id)) {
    const ref = p.files.get(path) as FileRef | undefined;
    if (!ref || !('getFile' in ref)) continue;
    try {
      const t = (await readRef(ref) as File).lastModified;
      const before = stamps.get(path);
      stamps.set(path, t);
      if (before !== undefined && before !== t) changed.push(path);
    } catch {
      /* apagado: o rescan cuida */
    }
  }
  if (!changed.length) return;
  if (changed.every((c) => /\.css$/i.test(c))) refreshStyles();
  else {
    resetTouched(p.id);
    stamps.clear();
    reload(true);
  }
}

/** só o CSS mudou: troca as folhas sem recarregar a página (a rolagem fica) */
function refreshStyles() {
  for (const f of stage.api?.frames() ?? []) {
    const doc = f.contentDocument;
    if (!doc) continue;
    for (const link of Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]'))) {
      const u = new URL(link.href);
      u.searchParams.set('grf', Date.now().toString(36));
      const next = link.cloneNode() as HTMLLinkElement;
      next.href = u.href;
      next.addEventListener('load', () => link.remove(), { once: true });
      link.after(next);
    }
  }
}

async function rescan(p: Project) {
  if (document.hidden || app.project?.id !== p.id || !p.handle || p.files.size > 4000) return;
  try {
    const next = buildProject(p.name, await fromHandle(p.handle), 'live', { id: p.id, handle: p.handle, domain: p.domain });
    const same = next.files.size === p.files.size && next.pages.join('|') === p.pages.join('|');
    if (same) return;
    p.files = next.files;
    p.pages = next.pages;
    app.project = { ...p };
    serve(app.project);
  } catch {
    /* pasta inacessível por um instante */
  }
}

export function persist() {
  savePrefs();
}

export { prefs };
