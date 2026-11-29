/* Barras do sistema e do navegador: quanto cada uma ocupa da tela.
   O site só recebe o que sobra, como num aparelho de verdade. */
import type { Spec } from './devices';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChromeLayout {
  insets: Insets;
  /** altura da barra de status (ou de menus, no Mac) */
  status: number;
  /** altura da barra do navegador em cima */
  toolbarTop: number;
  /** altura da barra do navegador embaixo */
  toolbarBottom: number;
  /** barra de gestos / indicador de início */
  home: number;
}

const NONE: ChromeLayout = { insets: { top: 0, right: 0, bottom: 0, left: 0 }, status: 0, toolbarTop: 0, toolbarBottom: 0, home: 0 };

export function chromeLayout(spec: Spec, on: boolean): ChromeLayout {
  const L = spec.landscape;
  switch (spec.platform) {
    case 'ios': {
      // iPhone: sem as barras, o site ainda respeita a ilha e o indicador
      const status = L ? 0 : spec.device === 'duo' ? 54 : 62;
      const side = L ? 62 : 0;
      if (!on) return { ...NONE, insets: { top: status, right: side, bottom: L ? 21 : 34, left: side }, status, home: L ? 21 : 34 };
      const bar = L ? 46 : 52;
      const home = L ? 14 : 34;
      return { insets: { top: status, right: side, bottom: bar + home, left: side }, status, toolbarTop: 0, toolbarBottom: bar, home };
    }
    case 'ipados': {
      const status = 24;
      if (!on) return { ...NONE, insets: { top: status, right: 0, bottom: 0, left: 0 }, status, home: 20 };
      return { insets: { top: status + 50, right: 0, bottom: 0, left: 0 }, status, toolbarTop: 50, toolbarBottom: 0, home: 20 };
    }
    case 'macos': {
      if (!on) return NONE;
      const status = spec.cutout.type === 'notch' ? 37 : 25;
      return { insets: { top: status + 52, right: 0, bottom: 0, left: 0 }, status, toolbarTop: 52, toolbarBottom: 0, home: 0 };
    }
    case 'chrome': {
      const status = L ? 26 : 40;
      const home = L ? 0 : 24;
      if (!on) return { ...NONE, insets: { top: status, right: 0, bottom: home, left: 0 }, status, home };
      return { insets: { top: status + 56, right: 0, bottom: home, left: 0 }, status, toolbarTop: 56, toolbarBottom: 0, home };
    }
    case 'samsung': {
      const status = L ? 24 : 32;
      const home = L ? 0 : 16;
      if (!on) return { ...NONE, insets: { top: status, right: 0, bottom: home, left: 0 }, status, home };
      const bottom = L ? 0 : 52;
      return { insets: { top: status + 52, right: 0, bottom: bottom + home, left: 0 }, status, toolbarTop: 52, toolbarBottom: bottom, home };
    }
    case 'window':
      return on ? { ...NONE, insets: { top: 40, right: 0, bottom: 0, left: 0 }, toolbarTop: 40 } : NONE;
  }
}

/** área do site, em CSS px */
export function siteSize(spec: Spec, on: boolean): { w: number; h: number } {
  const { insets: i } = chromeLayout(spec, on);
  return { w: spec.viewport.w - i.left - i.right, h: spec.viewport.h - i.top - i.bottom };
}
