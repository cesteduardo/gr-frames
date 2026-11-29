/* Projetos recentes, guardados só no navegador de quem usa (IndexedDB).
   Pasta ao vivo: guarda o acesso à pasta (o navegador pede permissão de novo).
   Cópia: guarda os arquivos, até MAX_COPY_BYTES por projeto. */
import { buildProject, fromHandle, type FileRef, type Mode, type Project } from './project';

const DB = 'grframes';
const STORE = 'recents';
const LIMIT = 8;
export const MAX_COPY_BYTES = 150 * 1024 * 1024;

export interface Recent {
  key: string;
  name: string;
  domain: string;
  mode: Mode;
  savedAt: number;
  page?: string;
  handle?: FileSystemDirectoryHandle;
  files?: [string, Blob][];
  url?: string;
  bytes: number;
}

/* Versões do banco (o navegador chama a migração quando o número sobe):
   2: a 2.x usava o mesmo banco ("grframes", versão 1) com as tabelas "meta" e
      "data", num formato que a 3.0 não lê. A migração cria "recents" e apaga as
      cópias antigas, liberando espaço.
   3: tabela "files", para a imagem de fundo da exportação. */
const DB_VERSION = 3;
const FILES = 'files';

/* Uma conexão só, reaproveitada. Se outra aba (com uma versão mais nova do app)
   precisar migrar o banco, esta conexão se fecha para não bloquear. */
let conn: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  conn ??= open().catch((err) => {
    conn = null;
    throw err;
  });
  return conn;
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const req = indexedDB.open(DB, DB_VERSION);
    req.onsuccess = () => {
      const d = req.result;
      d.onversionchange = () => {
        d.close();
        conn = null;
      };
      ok(d);
    };
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const old of ['meta', 'data']) if (d.objectStoreNames.contains(old)) d.deleteObjectStore(old);
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'key' });
      if (!d.objectStoreNames.contains(FILES)) d.createObjectStore(FILES);
    };
    // "blocked": outra aba ainda usa a versão antiga; a abertura conclui quando ela fechar
    req.onerror = () => fail(req.error);
  });
}

/** arquivos soltos guardados no navegador (ex.: a imagem de fundo) */
export async function putFile(key: string, blob: Blob | null): Promise<void> {
  const d = await db();
  await new Promise<void>((ok, fail) => {
    const t = d.transaction(FILES, 'readwrite');
    blob ? t.objectStore(FILES).put(blob, key) : t.objectStore(FILES).delete(key);
    t.oncomplete = () => ok();
    t.onerror = () => fail(t.error);
  });
}

export async function getFile(key: string): Promise<Blob | null> {
  try {
    const d = await db();
    return await new Promise((ok, fail) => {
      const r = d.transaction(FILES, 'readonly').objectStore(FILES).get(key);
      r.onsuccess = () => ok((r.result as Blob) ?? null);
      r.onerror = () => fail(r.error);
    });
  } catch {
    return null;
  }
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(r ? (r as IDBRequest<T>).result : undefined);
    t.onerror = () => fail(t.error);
    t.onabort = () => fail(t.error);
  });
}

export async function listRecents(): Promise<Recent[]> {
  try {
    const all = (await tx<Recent[]>('readonly', (s) => s.getAll())) ?? [];
    return all.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

/** chave estável: o mesmo projeto aberto de novo substitui o anterior */
export const recentKey = (p: Pick<Project, 'mode' | 'name' | 'url'>) => (p.mode === 'url' ? 'url:' + p.url : p.mode + ':' + p.name);

export async function saveRecent(p: Project, page?: string): Promise<'ok' | 'too-big' | 'error'> {
  const rec: Recent = { key: recentKey(p), name: p.name, domain: p.domain, mode: p.mode, savedAt: Date.now(), page, bytes: p.bytes };
  if (p.mode === 'live' && p.handle) rec.handle = p.handle;
  if (p.mode === 'url') rec.url = p.url;
  if (p.mode === 'copy') {
    if (p.bytes > MAX_COPY_BYTES) return 'too-big';
    rec.files = [];
    for (const [path, f] of p.files) rec.files.push([path, f as Blob]);
  }
  try {
    await tx('readwrite', (s) => s.put(rec));
    const all = await listRecents();
    for (const old of all.slice(LIMIT)) await tx('readwrite', (s) => s.delete(old.key));
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function updateRecentPage(p: Project, page: string) {
  try {
    const key = recentKey(p);
    const rec = await tx<Recent>('readonly', (s) => s.get(key));
    if (rec) await tx('readwrite', (s) => s.put({ ...rec, page, domain: p.domain }));
  } catch {
    /* sem IndexedDB: tudo bem */
  }
}

export async function removeRecent(key: string) {
  await tx('readwrite', (s) => s.delete(key)).catch(() => {});
}

export async function clearRecents() {
  await tx('readwrite', (s) => s.clear()).catch(() => {});
}

export type ReopenResult = { project: Project } | { needsPermission: true } | { error: string };

/** Abre um recente. A pasta ao vivo pode precisar de um clique para a permissão. */
export async function reopen(r: Recent, ask: boolean): Promise<ReopenResult> {
  if (r.mode === 'live' && r.handle) {
    const h = r.handle as FileSystemDirectoryHandle & {
      queryPermission(o: object): Promise<PermissionState>;
      requestPermission(o: object): Promise<PermissionState>;
    };
    let state = await h.queryPermission({ mode: 'read' });
    if (state !== 'granted' && ask) state = await h.requestPermission({ mode: 'read' });
    if (state !== 'granted') return { needsPermission: true };
    try {
      const entries = await fromHandle(h);
      return { project: buildProject(r.name, entries, 'live', { handle: h, domain: r.domain }) };
    } catch {
      return { error: 'A pasta não foi encontrada. Ela pode ter sido movida ou apagada.' };
    }
  }
  if (r.mode === 'copy' && r.files) {
    const entries = r.files as [string, FileRef][];
    const p = buildProject(r.name, entries, 'copy', { domain: r.domain });
    // os caminhos já vieram da raiz escolhida
    return { project: p };
  }
  if (r.mode === 'url' && r.url) {
    return { project: { ...buildProject(r.name, [], 'url'), url: r.url, domain: r.domain } };
  }
  return { error: 'Projeto incompleto.' };
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e ? { usage: e.usage ?? 0, quota: e.quota ?? 0 } : null;
  } catch {
    return null;
  }
}
