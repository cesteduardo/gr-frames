/* Estado do GR Frames, num só lugar.
   prefs: o que fica guardado entre visitas (aparelho, cores, exportação…).
   app:   o que vale só nesta sessão (projeto aberto, página, modos). */
import { DEVICES, resolve, type DeviceId, type Spec } from './devices';
import type { Project } from './project';
import type { Recent } from './recents';

export type Background = 'transparent' | 'light' | 'dark' | 'studio' | 'color' | 'image';
export type VideoSeconds = 8 | 15 | 30 | 60;
export type Format = 'png' | 'jpeg' | 'webp';
export type ExportSize = 'device' | 'feed' | 'story' | 'square' | 'wide' | 'page';
export type Theme = 'system' | 'light' | 'dark';

export interface Prefs {
  device: DeviceId;
  models: Partial<Record<DeviceId, string>>;
  finishes: Record<string, string>;
  landscape: Partial<Record<DeviceId, boolean>>;
  resolutions: Record<string, number>;
  free: { w: number; h: number };
  duoOpen: boolean;
  chrome: boolean;
  glare: boolean;
  theme: Theme;
  sidebar: boolean;
  exp: { bg: Background; color: string; scale: 1 | 2 | 3; format: Format; size: ExportSize; watermark: boolean; seconds: VideoSeconds };
  /** aparelhos da composição: "iphone:pro" */
  group: string[];
}

const DEFAULTS: Prefs = {
  device: 'iphone',
  models: {},
  finishes: {},
  landscape: {},
  resolutions: {},
  free: { w: 1280, h: 800 },
  duoOpen: false,
  chrome: true,
  glare: true,
  theme: 'system',
  sidebar: true,
  exp: { bg: 'transparent', color: '#e9e4dc', scale: 2, format: 'png', size: 'device', watermark: false, seconds: 15 },
  group: ['macbook:pro', 'ipad:mini', 'iphone:pro'],
};

const KEY = 'grframes.prefs.v3';

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const p = { ...DEFAULTS, ...raw, exp: { ...DEFAULTS.exp, ...(raw.exp || {}) }, free: { ...DEFAULTS.free, ...(raw.free || {}) } };
    if (!DEVICES.some((d) => d.id === p.device)) p.device = DEFAULTS.device;
    return p;
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export const prefs: Prefs = $state(load());

export function savePrefs() {
  try {
    localStorage.setItem(KEY, JSON.stringify($state.snapshot(prefs)));
  } catch {
    /* janela anônima sem armazenamento: segue sem guardar */
  }
}

/** a ficha do aparelho a partir das escolhas guardadas */
export function specFor(device: DeviceId, model?: string): Spec {
  const m = model ?? prefs.models[device];
  const base = resolve({ device, model: m });
  const key = `${device}:${base.model}`;
  return resolve({
    device,
    model: base.model,
    finish: prefs.finishes[key],
    landscape: prefs.landscape[device],
    open: device === 'duo' ? prefs.duoOpen : false,
    resolution: prefs.resolutions[key],
    free: prefs.free,
  });
}

export type Layout = 'single' | 'compare' | 'group';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error' | 'ok';
}

class AppState {
  project: Project | null = $state.raw(null);
  /** página pedida ao aparelho; trocar o objeto recarrega mesmo se o endereço for igual */
  request: { url: string; n: number } | null = $state.raw(null);
  /** caminho da página aberta no projeto (ou o endereço, no modo url) */
  page = $state('');
  title = $state('');
  colors = $state({ top: '#ffffff', bottom: '#ffffff' });
  canGoBack = $state(false);
  layout: Layout = $state('single');
  presenting = $state(false);
  autoscroll = $state(false);
  serverReady = $state(false);
  serverChecked = $state(false);
  recents: Recent[] = $state.raw([]);
  toasts: Toast[] = $state([]);
  dropping = $state(false);
  busy = $state('');
  exporting = $state(false);
  /** miniatura da imagem de fundo (endereço blob:), se houver */
  bgThumb = $state('');
  /** vídeo sendo gerado: de 0 a 1, ou -1 quando parado */
  recording = $state(-1);
  recordLabel = $state('');
  dialog: '' | 'about' | 'keys' | 'group' = $state('');
  systemDark = $state(typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches);
  folding = $state(false);
  zoomLabel = $state('');
  mobile = $state(false);

  get dark() {
    return prefs.theme === 'dark' || (prefs.theme === 'system' && this.systemDark);
  }
  get spec(): Spec {
    return specFor(prefs.device);
  }
}

export const app = new AppState();

let toastN = 0;
export function toast(text: string, tone: Toast['tone'] = 'info', ms = 4200) {
  const id = ++toastN;
  app.toasts = [...app.toasts.filter((t) => t.text !== text), { id, text, tone }].slice(-3);
  setTimeout(() => (app.toasts = app.toasts.filter((t) => t.id !== id)), ms);
}

/* Esc fecha o que estiver por cima: menu, diálogo, apresentação, comparação. */
const escapes: (() => void)[] = [];
export function onEscape(fn: () => void): () => void {
  escapes.push(fn);
  return () => {
    const i = escapes.lastIndexOf(fn);
    if (i >= 0) escapes.splice(i, 1);
  };
}
export function escape(): boolean {
  const fn = escapes.pop();
  if (!fn) return false;
  fn();
  return true;
}

/* O palco expõe zoom e captura para atalhos e exportação. */
export interface StageApi {
  fit(): void;
  zoomBy(f: number): void;
  zoomTo(k: number): void;
  captureNodes(): HTMLElement[];
  frames(): HTMLIFrameElement[];
  fold(open: boolean): Promise<void>;
  rotate(): Promise<void>;
  transition(change: () => void): Promise<void>;
}
export const stage: { api: StageApi | null } = { api: null };
