/* Ações de aparelho e de exibição, usadas pela barra e pelos atalhos. */
import { DEVICES, deviceDef, type DeviceId } from './devices';
import { app, prefs, savePrefs, stage, onEscape } from './state.svelte';

const animate = (fn: () => void) => (stage.api ? stage.api.transition(fn) : fn());

export function setDevice(id: DeviceId) {
  if (prefs.device === id && app.layout === 'single') return;
  animate(() => {
    prefs.device = id;
    app.layout = 'single';
    stage.api?.fit();
  });
}

export function cycleModel() {
  const d = deviceDef(prefs.device);
  if (d.models.length < 2) return;
  const cur = app.spec.model;
  const i = d.models.findIndex((m) => m.id === cur);
  const next = d.models[(i + 1) % d.models.length].id;
  animate(() => {
    prefs.models = { ...prefs.models, [prefs.device]: next };
  });
}

export function setFinish(name: string) {
  const key = `${prefs.device}:${app.spec.model}`;
  prefs.finishes = { ...prefs.finishes, [key]: name };
}

export function setResolution(i: number) {
  const key = `${prefs.device}:${app.spec.model}`;
  animate(() => {
    prefs.resolutions = { ...prefs.resolutions, [key]: i };
  });
}

export function setFree(w: number, h: number) {
  animate(() => {
    prefs.free = { w, h };
  });
}

export const rotate = () => stage.api?.rotate();
export const toggleFold = () => stage.api?.fold(!prefs.duoOpen);

let unEsc: (() => void) | null = null;
/** o último modo pedido (a troca animada pode ainda não ter sido aplicada) */
let intended: typeof app.layout | null = null;
export function setLayout(l: typeof app.layout) {
  const next = (intended ?? app.layout) === l ? 'single' : l;
  intended = next;
  unEsc?.();
  unEsc = null;
  if (next !== 'single') unEsc = onEscape(() => setLayout('single'));
  animate(() => {
    app.layout = next;
    if (intended === next) intended = null;
    stage.api?.fit();
  });
}

export function toggleSidebar() {
  prefs.sidebar = !prefs.sidebar;
}

export function cycleTheme() {
  prefs.theme = app.dark ? 'light' : 'dark';
}

export const deviceByKey = (k: string) => DEVICES.find((d) => d.key === k)?.id;

export { savePrefs };
