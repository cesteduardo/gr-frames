/* GR Frames · catálogo de aparelhos.
   Cada aparelho é uma ficha de medidas. O desenho (Device.svelte) e as barras
   (Chrome.svelte) são derivados daqui, então corrigir um aparelho é corrigir
   números, não CSS espalhado.

   Unidades: "pontos" (pt) = pixels CSS do site. A moldura também é medida em
   pontos, na escala da resolução padrão do aparelho. */

export type DeviceId = 'iphone' | 'duo' | 'ipad' | 'macbook' | 'mac' | 'android' | 'livre';
export type Platform = 'ios' | 'ipados' | 'macos' | 'chrome' | 'samsung' | 'window';
export type Kind = 'phone' | 'tablet' | 'laptop' | 'display' | 'window' | 'fold';
export type Cutout =
  | { type: 'island'; w: number; h: number; top: number }
  | { type: 'punch'; d: number; top: number; offset?: number }
  | { type: 'notch'; w: number; h: number }
  | { type: 'camera'; d: number }
  | { type: 'none' };

export interface Finish {
  name: string;
  swatch: string;
  /** quatro tons do metal, do mais escuro (f0) ao mais claro (f3) */
  tones: [string, string, string, string];
  /** só no Mac: vidro padrão ou nanotextura */
  matte?: boolean;
}

export interface Resolution {
  w: number;
  h: number;
  label: string;
}

interface ModelDef {
  id: string;
  name: string;
  short: string;
  /** largura real do corpo em milímetros (para a composição em escala real) */
  mm: number;
  finishes: Finish[];
  /** tela na resolução padrão, em pé */
  screen: { w: number; h: number };
  /** borda até a tela, por lado */
  bezel: { t: number; r: number; b: number; l: number };
  screenRadius: number;
  bodyRadius: number;
  /** espessura visível da cinta de metal */
  band: number;
  cutout: Cutout;
  platform: Platform;
  kind: Kind;
  rotates: boolean;
  resolutions?: Resolution[];
  defaultResolution?: number;
}

interface DeviceDef {
  id: DeviceId;
  name: string;
  key: string;
  models: ModelDef[];
}

/* ---------- cores ---------- */

const tones = (dark: string, mid: string, base: string, light: string): Finish['tones'] => [dark, mid, base, light];

/** clareia (t > 0) ou escurece (t < 0) uma cor #rrggbb */
export function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = t < 0 ? 0 : 255;
  const k = Math.abs(t);
  const ch = (v: number) => Math.round(v + (target - v) * k);
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
}

const fromSwatch = (name: string, swatch: string): Finish => ({
  name,
  swatch,
  tones: tones(shade(swatch, -0.38), shade(swatch, -0.12), swatch, shade(swatch, 0.42)),
});

const IPHONE_FINISHES: Finish[] = [
  { name: 'Silver', swatch: '#dbdbd9', tones: tones('#a3a3a0', '#cfcfcc', '#dbdbd9', '#f4f4f2') },
  { name: 'Black', swatch: '#1d1d1f', tones: tones('#0e0e0f', '#232325', '#2a2a2d', '#3c3c3f') },
  { name: 'Glacier', swatch: '#97a4b5', tones: tones('#66748a', '#93a0b1', '#97a4b5', '#c7d1dd') },
  { name: 'Burgundy', swatch: '#5e2a33', tones: tones('#3a161d', '#5e2c35', '#6a3540', '#8f5560') },
  { name: 'Cosmic Orange', swatch: '#f0894f', tones: tones('#86321a', '#d77744', '#f0894f', '#fdc58c') },
  { name: 'Deep Blue', swatch: '#3c4356', tones: tones('#151924', '#303548', '#3c4356', '#747d9c') },
];

const DUO_FINISHES: Finish[] = [
  { name: 'Star White', swatch: '#e8e7e4', tones: tones('#9b9a95', '#cfceca', '#e8e7e4', '#f7f7f5') },
  { name: 'Night Sky', swatch: '#3a4352', tones: tones('#222935', '#404a5b', '#4a5466', '#6c778b') },
];

const IPAD_FINISHES: Finish[] = [
  { name: 'Starlight', swatch: '#e6dfd2', tones: tones('#a9a294', '#cfc7b8', '#e8e1d4', '#f7f3ec') },
  { name: 'Space Gray', swatch: '#6d6e72', tones: tones('#3b3c3f', '#5d5e62', '#7d7e82', '#a5a6aa') },
  { name: 'Blue', swatch: '#a8bccf', tones: tones('#6f8397', '#94a9bd', '#b6c8d9', '#dbe6ef') },
  { name: 'Purple', swatch: '#c6bcd9', tones: tones('#8a7f9f', '#b0a5c6', '#cdc4de', '#e9e4f1') },
];

const MBP_FINISHES: Finish[] = [
  { name: 'Prateado', swatch: '#d6d7d9', tones: tones('#8d8f93', '#b8babd', '#dcdde0', '#f2f2f3') },
  { name: 'Preto espacial', swatch: '#2f3033', tones: tones('#141416', '#26272a', '#3a3b3f', '#5c5d61') },
];

const NEO_FINISHES: Finish[] = [
  fromSwatch('Silver', '#d8d9db'),
  fromSwatch('Blush', '#d9c2c2'),
  fromSwatch('Citrus', '#c3c172'),
  fromSwatch('Indigo', '#535e74'),
];

const MAC_FINISHES: Finish[] = [
  { name: 'Vidro padrão', swatch: '#d7d8db', tones: tones('#9a9ca0', '#c4c6c9', '#dcdde0', '#f1f1f2') },
  { name: 'Nanotextura', swatch: '#bfc1c5', tones: tones('#9a9ca0', '#c4c6c9', '#dcdde0', '#f1f1f2'), matte: true },
];

const PIXEL_FINISHES: Finish[] = [
  { name: 'Obsidiana', swatch: '#2a2b2d', tones: tones('#141416', '#2c2d30', '#36373a', '#55575c') },
  { name: 'Porcelana', swatch: '#ebe6dd', tones: tones('#aaa498', '#d8d2c7', '#ebe6dd', '#fbf8f2') },
  { name: 'Pedra-da-lua', swatch: '#76808f', tones: tones('#495260', '#768090', '#8690a0', '#aeb7c4') },
  { name: 'Jade', swatch: '#c9dccb', tones: tones('#8ba390', '#c3d6c5', '#d3e4d5', '#eef6ee') },
];

const GALAXY_FINISHES: Finish[] = [
  { name: 'Azul-gelo', swatch: '#c3d3e2', tones: tones('#8597aa', '#bccbdb', '#cfdce8', '#e9f0f7') },
  { name: 'Marinho', swatch: '#2e3a52', tones: tones('#18202f', '#2f3b53', '#3a4762', '#5d6a85') },
  { name: 'Menta', swatch: '#cfe3d6', tones: tones('#8fa898', '#c8dccf', '#d9eadf', '#eef7f1') },
  { name: 'Prata', swatch: '#b9bcc1', tones: tones('#7d8086', '#b3b6bc', '#c6c9ce', '#e6e8eb') },
];

const WINDOW_FINISHES: Finish[] = [
  { name: 'Clara', swatch: '#f4f4f6', tones: tones('#d1d1d6', '#e5e5ea', '#ececef', '#f7f7f9') },
  { name: 'Escura', swatch: '#2a2a2e', tones: tones('#1c1c1e', '#2b2b2f', '#323236', '#48484c') },
];

/* ---------- aparelhos ---------- */

const iphone = (id: string, name: string, short: string, w: number, h: number, mm: number): ModelDef => ({
  id, name, short, mm,
  finishes: IPHONE_FINISHES,
  screen: { w, h },
  bezel: { t: 18, r: 18, b: 18, l: 18 },
  screenRadius: 56,
  bodyRadius: 74,
  band: 4.5,
  cutout: { type: 'island', w: 126, h: 37, top: 11 },
  platform: 'ios',
  kind: 'phone',
  rotates: true,
});

export const DEVICES: DeviceDef[] = [
  {
    id: 'iphone', name: 'iPhone', key: '1',
    models: [
      iphone('pro', 'iPhone 18 Pro', 'Pro', 402, 874, 71.9),
      iphone('max', 'iPhone 18 Pro Max', 'Pro Max', 440, 956, 78),
    ],
  },
  {
    id: 'duo', name: 'iPhone Duo', key: '2',
    models: [
      {
        id: 'duo', name: 'iPhone Duo', short: 'Duo', mm: 68,
        finishes: DUO_FINISHES,
        // fechado: a tela de fora. Aberto: ver DUO_OPEN, logo abaixo
        screen: { w: 380, h: 682 },
        bezel: { t: 16, r: 16, b: 16, l: 16 },
        screenRadius: 44,
        bodyRadius: 58,
        band: 4,
        cutout: { type: 'punch', d: 24, top: 14 },
        platform: 'ios',
        kind: 'fold',
        rotates: false,
      },
    ],
  },
  {
    id: 'ipad', name: 'iPad mini', key: '3',
    models: [
      {
        id: 'mini', name: 'iPad mini', short: 'mini', mm: 134.8,
        finishes: IPAD_FINISHES,
        screen: { w: 744, h: 1133 },
        bezel: { t: 40, r: 40, b: 40, l: 40 },
        screenRadius: 22,
        bodyRadius: 60,
        band: 4,
        cutout: { type: 'camera', d: 9 },
        platform: 'ipados',
        kind: 'tablet',
        rotates: true,
      },
    ],
  },
  {
    id: 'macbook', name: 'MacBook', key: '4',
    models: [
      {
        id: 'pro', name: 'MacBook Pro 14"', short: 'Pro 14', mm: 312.6,
        finishes: MBP_FINISHES,
        screen: { w: 1512, h: 982 },
        bezel: { t: 24, r: 24, b: 40, l: 24 },
        screenRadius: 12,
        bodyRadius: 26,
        band: 3,
        cutout: { type: 'notch', w: 186, h: 32 },
        platform: 'macos',
        kind: 'laptop',
        rotates: false,
        resolutions: [
          { w: 1147, h: 745, label: 'Texto maior' },
          { w: 1352, h: 878, label: 'Maior' },
          { w: 1512, h: 982, label: 'Padrão' },
          { w: 1800, h: 1169, label: 'Mais espaço' },
        ],
        defaultResolution: 2,
      },
      {
        id: 'neo', name: 'MacBook Neo', short: 'Neo', mm: 297.5,
        finishes: NEO_FINISHES,
        screen: { w: 1408, h: 881 },
        bezel: { t: 30, r: 30, b: 44, l: 30 },
        screenRadius: 10,
        bodyRadius: 24,
        band: 3,
        cutout: { type: 'camera', d: 7 },
        platform: 'macos',
        kind: 'laptop',
        rotates: false,
        resolutions: [
          { w: 1024, h: 640, label: 'Texto maior' },
          { w: 1204, h: 753, label: 'Maior' },
          { w: 1408, h: 881, label: 'Padrão' },
          { w: 1637, h: 1024, label: 'Mais espaço' },
        ],
        defaultResolution: 2,
      },
    ],
  },
  {
    id: 'mac', name: 'Mac', key: '5',
    models: [
      {
        id: 'studio', name: 'Mac com Studio Display', short: 'Studio Display', mm: 623.5,
        finishes: MAC_FINISHES,
        screen: { w: 1920, h: 1080 },
        bezel: { t: 46, r: 46, b: 46, l: 46 },
        screenRadius: 4,
        bodyRadius: 30,
        band: 4,
        cutout: { type: 'none' },
        platform: 'macos',
        kind: 'display',
        rotates: false,
        resolutions: [
          { w: 1600, h: 900, label: 'Texto maior' },
          { w: 1920, h: 1080, label: 'Padrão' },
          { w: 2560, h: 1440, label: 'Mais espaço' },
        ],
        defaultResolution: 1,
      },
    ],
  },
  {
    id: 'android', name: 'Android', key: '6',
    models: [
      {
        id: 'pixel', name: 'Pixel 10 Pro', short: 'Pixel', mm: 72,
        finishes: PIXEL_FINISHES,
        screen: { w: 412, h: 915 },
        bezel: { t: 20, r: 18, b: 20, l: 18 },
        screenRadius: 44,
        bodyRadius: 62,
        band: 4,
        cutout: { type: 'punch', d: 24, top: 14 },
        platform: 'chrome',
        kind: 'phone',
        rotates: true,
      },
      {
        id: 'galaxy', name: 'Galaxy S25', short: 'Galaxy', mm: 70.5,
        finishes: GALAXY_FINISHES,
        screen: { w: 360, h: 780 },
        bezel: { t: 17, r: 14, b: 17, l: 14 },
        screenRadius: 36,
        bodyRadius: 50,
        band: 3.5,
        cutout: { type: 'punch', d: 20, top: 11 },
        platform: 'samsung',
        kind: 'phone',
        rotates: true,
      },
    ],
  },
  {
    id: 'livre', name: 'Tela livre', key: '7',
    models: [
      {
        id: 'livre', name: 'Tela livre', short: 'Livre', mm: 300,
        finishes: WINDOW_FINISHES,
        screen: { w: 1280, h: 800 },
        bezel: { t: 0, r: 0, b: 0, l: 0 },
        screenRadius: 12,
        bodyRadius: 12,
        band: 0,
        cutout: { type: 'none' },
        platform: 'window',
        kind: 'window',
        rotates: false,
      },
    ],
  },
];

/** iPhone Duo aberto: a tela de dentro, deitada como um livro. O corpo aberto
    tem exatamente o dobro da largura do fechado e a mesma altura, para a
    dobra fechar sobre a metade esquerda sem pular. */
const DUO_OPEN = {
  screen: { w: 800, h: 690 },
  bezel: { t: 12, r: 12, b: 12, l: 12 },
  screenRadius: 32,
  bodyRadius: 58,
  // câmera na metade direita, dentro da faixa de status (não cobre a barra do Safari)
  cutout: { type: 'punch', d: 16, top: 4, offset: 0.75 } as Cutout,
  platform: 'ipados' as Platform,
};

export const FREE_PRESETS: Resolution[] = [
  { w: 360, h: 800, label: 'Celular pequeno' },
  { w: 390, h: 844, label: 'Celular' },
  { w: 768, h: 1024, label: 'Tablet em pé' },
  { w: 1024, h: 768, label: 'Tablet deitado' },
  { w: 1280, h: 800, label: 'Notebook' },
  { w: 1440, h: 900, label: 'Notebook grande' },
  { w: 1920, h: 1080, label: 'Full HD' },
];

export const FREE_LIMITS = { min: 240, maxW: 3840, maxH: 2400 };

/* ---------- ficha resolvida ---------- */

export interface Spec {
  /** muda quando o desenho muda (para as transições) */
  key: string;
  device: DeviceId;
  model: string;
  name: string;
  short: string;
  kind: Kind;
  platform: Platform;
  landscape: boolean;
  open: boolean;
  mm: number;
  /** corpo inteiro, em pontos da moldura */
  body: { w: number; h: number; r: number };
  /** tela dentro do corpo, em pontos da moldura */
  screen: { x: number; y: number; w: number; h: number; r: number };
  /** resolução lógica do conteúdo (CSS px); difere da tela no Mac com outra resolução */
  viewport: { w: number; h: number };
  band: number;
  cutout: Cutout;
  finish: Finish;
  finishes: Finish[];
  resolutions?: Resolution[];
  resolutionIndex: number;
  rotates: boolean;
  /** peças fora do corpo (base do MacBook, pé do Studio Display): margem extra embaixo */
  below: number;
}

export interface Selection {
  device: DeviceId;
  model?: string;
  finish?: string;
  landscape?: boolean;
  open?: boolean;
  resolution?: number;
  free?: { w: number; h: number };
}

export const deviceDef = (id: DeviceId): DeviceDef => DEVICES.find((d) => d.id === id) ?? DEVICES[0];

export function modelDef(id: DeviceId, model?: string): ModelDef {
  const d = deviceDef(id);
  return d.models.find((m) => m.id === model) ?? d.models[0];
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function resolve(sel: Selection): Spec {
  const def = deviceDef(sel.device);
  const m = modelDef(sel.device, sel.model);
  const finish = m.finishes.find((f) => f.name === sel.finish) ?? m.finishes[0];
  const landscape = !!sel.landscape && m.rotates;
  const open = m.kind === 'fold' && !!sel.open;

  let screenW = m.screen.w;
  let screenH = m.screen.h;
  let bezel = m.bezel;
  let screenRadius = m.screenRadius;
  let bodyRadius = m.bodyRadius;
  let cutout = m.cutout;
  let platform = m.platform;

  if (m.kind === 'window') {
    const f = sel.free ?? { w: 1280, h: 800 };
    screenW = clamp(Math.round(f.w), FREE_LIMITS.min, FREE_LIMITS.maxW);
    screenH = clamp(Math.round(f.h), FREE_LIMITS.min, FREE_LIMITS.maxH);
  }
  if (open) {
    screenW = DUO_OPEN.screen.w;
    screenH = DUO_OPEN.screen.h;
    bezel = DUO_OPEN.bezel;
    screenRadius = DUO_OPEN.screenRadius;
    bodyRadius = DUO_OPEN.bodyRadius;
    cutout = DUO_OPEN.cutout;
    platform = DUO_OPEN.platform;
  }
  if (landscape) {
    [screenW, screenH] = [screenH, screenW];
    // a borda gira junto: o que era em cima fica à esquerda
    bezel = { t: m.bezel.r, r: m.bezel.b, b: m.bezel.l, l: m.bezel.t };
  }

  const resolutions = m.resolutions;
  const resolutionIndex = resolutions
    ? clamp(sel.resolution ?? m.defaultResolution ?? 0, 0, resolutions.length - 1)
    : 0;
  const viewport = resolutions ? { w: resolutions[resolutionIndex].w, h: resolutions[resolutionIndex].h } : { w: screenW, h: screenH };

  const body = { w: screenW + bezel.l + bezel.r, h: screenH + bezel.t + bezel.b, r: bodyRadius };
  const below = m.kind === 'laptop' ? 26 : m.kind === 'display' ? Math.round(body.h * 0.36) : 0;

  return {
    key: [def.id, m.id, landscape ? 'l' : 'p', open ? 'o' : 'c', m.kind === 'window' ? `${screenW}x${screenH}` : ''].join(':'),
    device: def.id,
    model: m.id,
    name: open ? `${m.name} aberto` : m.kind === 'fold' ? `${m.name} fechado` : m.name,
    short: m.short,
    kind: m.kind,
    platform,
    landscape,
    open,
    mm: open ? m.mm * 2 : m.mm,
    body,
    screen: { x: bezel.l, y: bezel.t, w: screenW, h: screenH, r: screenRadius },
    viewport,
    band: m.band,
    cutout,
    finish,
    finishes: m.finishes,
    resolutions,
    resolutionIndex,
    rotates: m.rotates,
    below,
  };
}

/** Largura e altura totais ocupadas no palco (corpo + peças de baixo + base larga). */
export function footprint(s: Spec): { w: number; h: number; x: number } {
  if (s.kind === 'laptop') {
    const w = Math.round(s.body.w * 1.12);
    return { w, h: s.body.h + s.below, x: (w - s.body.w) / 2 };
  }
  return { w: s.body.w, h: s.body.h + s.below, x: 0 };
}
