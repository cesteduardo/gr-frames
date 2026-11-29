/* Apresentar: tela cheia, só o aparelho, com rolagem automática opcional (S). */
import { app, onEscape, stage } from './state.svelte';

let unEsc: (() => void) | null = null;

export async function startPresenting() {
  if (app.presenting) return stopPresenting();
  app.presenting = true;
  unEsc = onEscape(stopPresenting);
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {
    /* sem tela cheia (iframe, Safari no iPhone): apresenta na janela mesmo */
  }
  stage.api?.fit();
}

export function stopPresenting() {
  if (!app.presenting) return;
  app.presenting = false;
  stopAutoscroll();
  unEsc?.();
  unEsc = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  stage.api?.fit();
}

if (typeof document !== 'undefined') {
  // Esc em tela cheia sai da tela cheia antes de chegar ao app
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && app.presenting) stopPresenting();
  });
}

let raf = 0;
let pausedUntil = 0;

export function toggleAutoscroll() {
  app.autoscroll ? stopAutoscroll() : startAutoscroll();
}

function startAutoscroll() {
  app.autoscroll = true;
  let last = performance.now();
  const SPEED = 70; // px por segundo
  const step = (now: number) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (now > pausedUntil) {
      for (const f of stage.api?.frames() ?? []) {
        try {
          const win = f.contentWindow!;
          const max = win.document.documentElement.scrollHeight - win.innerHeight;
          if (win.scrollY >= max - 1) {
            pausedUntil = now + 1600;
            setTimeout(() => win.scrollTo({ top: 0, behavior: 'smooth' }), 1200);
          } else win.scrollBy(0, (SPEED * dt) / 1000);
        } catch {
          /* outro domínio */
        }
      }
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function stopAutoscroll() {
  app.autoscroll = false;
  cancelAnimationFrame(raf);
}
