/* Projeto: um site aberto no GR Frames.
   Três origens: pasta ao vivo (Chrome e Edge, lida do disco a cada pedido),
   cópia (Firefox e Safari, ou pasta arrastada sem permissão de leitura contínua)
   e endereço (um site na internet ou um servidor local). */

export type FileRef = File | Blob | FileSystemFileHandle;
export type Mode = 'live' | 'copy' | 'sample' | 'url';

export interface Project {
  id: string;
  name: string;
  domain: string;
  mode: Mode;
  /** caminho relativo → arquivo */
  files: Map<string, FileRef>;
  pages: string[];
  /** pasta ao vivo */
  handle?: FileSystemDirectoryHandle;
  /** subpasta escolhida como raiz (dist/, build/…) */
  root?: string;
  /** endereço, no modo url */
  url?: string;
  bytes: number;
  /** guardado nos recentes com este id */
  savedAt?: number;
}

const IGNORED_DIRS = new Set(['node_modules', '.git', '.svn', '.hg', '.cache', '.parcel-cache', '.next', '.nuxt', '.vercel', '.netlify', '.idea', '.vscode', '__MACOSX']);
const IGNORED_FILES = /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i;
const PREFERRED_ROOTS = ['dist', 'build', 'out', 'public', 'site', 'www', 'docs', '_site'];
export const MAX_FILES = 20000;

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

const isHtml = (p: string) => /\.html?$/i.test(p);

export function skipPath(path: string): boolean {
  const parts = path.split('/');
  const name = parts[parts.length - 1];
  if (IGNORED_FILES.test(name)) return true;
  return parts.slice(0, -1).some((d) => IGNORED_DIRS.has(d) || (d.startsWith('.') && d !== '.well-known'));
}

/** index primeiro, depois por profundidade e por nome */
export function sortPages(paths: string[]): string[] {
  const depth = (p: string) => p.split('/').length;
  const isIndex = (p: string) => /(^|\/)index\.html?$/i.test(p);
  return [...paths].sort((a, b) => {
    if (a === 'index.html') return -1;
    if (b === 'index.html') return 1;
    const da = depth(a) - (isIndex(a) ? 0.5 : 0);
    const db = depth(b) - (isIndex(b) ? 0.5 : 0);
    return da - db || a.localeCompare(b, 'pt-BR');
  });
}

/** Onde está o site dentro da pasta: a própria pasta, ou dist/, build/… */
export function pickRoot(paths: string[]): string {
  if (paths.some((p) => /^index\.html?$/i.test(p))) return '';
  const dirs = paths.filter((p) => /(^|\/)index\.html?$/i.test(p)).map((p) => p.replace(/\/?index\.html?$/i, ''));
  if (!dirs.length) return '';
  for (const name of PREFERRED_ROOTS) {
    const hit = dirs.find((d) => d.toLowerCase() === name);
    if (hit) return hit + '/';
  }
  dirs.sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length);
  return dirs[0] + '/';
}

export function domainFrom(name: string): string {
  const clean = name.trim().toLowerCase();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(clean)) return clean;
  const slug = clean
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (slug || 'meusite') + '.com.br';
}

/** Monta o projeto a partir de uma lista de caminhos → arquivos. */
export function buildProject(name: string, entries: [string, FileRef][], mode: Mode, extra: Partial<Project> = {}): Project {
  const kept = entries.filter(([p]) => !skipPath(p)).slice(0, MAX_FILES);
  const root = pickRoot(kept.map(([p]) => p));
  const files = new Map<string, FileRef>();
  let bytes = 0;
  for (const [p, f] of kept) {
    if (root && !p.startsWith(root)) continue;
    files.set(p.slice(root.length), f);
    if ('size' in f) bytes += f.size;
  }
  return {
    id: uid(),
    name,
    domain: domainFrom(name),
    mode,
    files,
    pages: sortPages([...files.keys()].filter(isHtml)),
    root,
    bytes,
    ...extra,
  };
}

/* ---------- ler pastas ---------- */

/** <input webkitdirectory>: cada arquivo traz "pasta/sub/arquivo" */
export function fromFileList(list: FileList | File[]): { name: string; entries: [string, FileRef][] } {
  const files = [...list];
  const first = files[0]?.webkitRelativePath || files[0]?.name || 'site';
  const name = first.includes('/') ? first.split('/')[0] : 'site';
  const entries: [string, FileRef][] = files.map((f) => {
    const rel = f.webkitRelativePath || f.name;
    return [rel.includes('/') ? rel.slice(rel.indexOf('/') + 1) : rel, f];
  });
  return { name, entries };
}

/** Pasta ao vivo (File System Access): guarda os "handles", lidos a cada pedido */
export async function fromHandle(dir: FileSystemDirectoryHandle): Promise<[string, FileRef][]> {
  const out: [string, FileRef][] = [];
  async function walk(d: FileSystemDirectoryHandle, prefix: string) {
    for await (const [name, h] of (d as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      if (out.length >= MAX_FILES) return;
      const path = prefix + name;
      if (h.kind === 'directory') {
        if (IGNORED_DIRS.has(name) || (name.startsWith('.') && name !== '.well-known')) continue;
        await walk(h as FileSystemDirectoryHandle, path + '/');
      } else if (!IGNORED_FILES.test(name)) {
        out.push([path, h as FileSystemFileHandle]);
      }
    }
  }
  await walk(dir, '');
  return out;
}

/** Pasta arrastada sem File System Access (Firefox, Safari) */
export async function fromEntry(entry: FileSystemDirectoryEntry): Promise<[string, FileRef][]> {
  const out: [string, FileRef][] = [];
  const readAll = (r: FileSystemDirectoryReader) =>
    new Promise<FileSystemEntry[]>((ok, fail) => {
      const acc: FileSystemEntry[] = [];
      const next = () => r.readEntries((batch) => (batch.length ? (acc.push(...batch), next()) : ok(acc)), fail);
      next();
    });
  async function walk(d: FileSystemDirectoryEntry, prefix: string) {
    for (const e of await readAll(d.createReader())) {
      if (out.length >= MAX_FILES) return;
      if (e.isDirectory) {
        if (IGNORED_DIRS.has(e.name) || (e.name.startsWith('.') && e.name !== '.well-known')) continue;
        await walk(e as FileSystemDirectoryEntry, prefix + e.name + '/');
      } else if (!IGNORED_FILES.test(e.name)) {
        const file = await new Promise<File>((ok, fail) => (e as FileSystemFileEntry).file(ok, fail));
        out.push([prefix + e.name, file]);
      }
    }
  }
  await walk(entry, '');
  return out;
}

export async function readRef(ref: FileRef): Promise<Blob> {
  return 'getFile' in ref ? await ref.getFile() : ref;
}

/* ---------- caminhos, como um servidor ---------- */

export type Resolved =
  | { kind: 'file'; path: string }
  | { kind: 'redirect'; to: string }
  | { kind: 'missing' };

const hasExt = (p: string) => /\.[a-z0-9]{1,8}$/i.test(p.split('/').pop() || '');

export function resolvePath(files: Map<string, FileRef>, raw: string, navigate: boolean): Resolved {
  let path: string;
  try {
    path = decodeURIComponent(raw);
  } catch {
    path = raw;
  }
  path = path.replace(/^\/+/, '').replace(/[?#].*$/, '');
  const has = (p: string) => files.has(p);
  const ci = (p: string) => {
    const low = p.toLowerCase();
    for (const k of files.keys()) if (k.toLowerCase() === low) return k;
    return null;
  };

  if (path === '' || path.endsWith('/')) {
    for (const idx of ['index.html', 'index.htm']) if (has(path + idx)) return { kind: 'file', path: path + idx };
  } else {
    if (has(path)) return { kind: 'file', path };
    const exact = ci(path);
    if (exact) return { kind: 'file', path: exact };
    if (!hasExt(path)) {
      // "contato" → contato.html; "sobre" → sobre/ (para os links relativos funcionarem)
      if (has(path + '.html')) return { kind: 'file', path: path + '.html' };
      if (has(path + '/index.html') || has(path + '/index.htm')) return { kind: 'redirect', to: path + '/' };
    }
  }
  // aplicativo de página única (React, Vue…): rotas sem arquivo caem no index
  if (navigate && !hasExt(path) && has('index.html')) return { kind: 'file', path: 'index.html' };
  return { kind: 'missing' };
}

/** "contato", "/sobre", "cardapio.html" → página do projeto, ou null */
export function findPage(p: Project, text: string): string | null {
  const want = text.trim().replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+|\/+$/g, '').replace(/\.html?$/i, '').toLowerCase();
  const norm = (page: string) => page.replace(/(^|\/)index\.html?$/i, '').replace(/\.html?$/i, '').replace(/\/+$/, '').toLowerCase();
  return p.pages.find((page) => norm(page) === want) ?? null;
}
