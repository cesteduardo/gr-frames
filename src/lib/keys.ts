/* Atalhos do teclado. Valem também com o foco dentro do site (o aparelho repassa). */
import { app, escape, prefs, stage } from './state.svelte';
import { cycleModel, cycleTheme, deviceByKey, rotate, setDevice, setLayout, toggleFold, toggleSidebar } from './controls';
import { reload } from './actions';
import { exportImage } from './export';
import { startPresenting, toggleAutoscroll } from './present';
import { recordVideo } from './video';
import { exportClientFile } from './handoff';

export const SHORTCUTS: [string, string][] = [
  ['1 a 7', 'iPhone, Duo, iPad mini, MacBook, Mac, Android, Tela livre'],
  ['M', 'Trocar o modelo (Pro e Pro Max, Pro e Neo, Pixel e Galaxy)'],
  ['G', 'Girar: em pé ou deitado'],
  ['O', 'Abrir ou fechar o iPhone Duo'],
  ['E', 'Salvar a imagem'],
  ['V', 'Gerar o vídeo da página rolando (Esc cancela)'],
  ['H', 'Arquivo .html para o cliente'],
  ['F', 'Apresentar em tela cheia (Esc sai)'],
  ['S', 'Rolagem automática, na apresentação'],
  ['C', 'Comparar iPhone e MacBook'],
  ['K', 'Composição com vários aparelhos'],
  ['D', 'Modo escuro do site e do app'],
  ['0', 'Ajustar à janela'],
  ['+ −', 'Zoom (ou Ctrl + roda, ou pinça)'],
  ['Espaço', 'Segure e arraste para mover a vista'],
  ['R', 'Recarregar o site'],
  ['P', 'Mostrar ou esconder o painel'],
  ['?', 'Esta lista'],
  ['Esc', 'Fechar o que estiver aberto'],
];

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

export function handleKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (escape()) e.preventDefault();
    return;
  }
  if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  const dev = deviceByKey(k);
  let done = true;
  if (dev) setDevice(dev);
  else if (k === '0') stage.api?.fit();
  else if (k === '+' || k === '=') stage.api?.zoomBy(1);
  else if (k === '-' || k === '_') stage.api?.zoomBy(-1);
  else if (k === '?') app.dialog = app.dialog === 'keys' ? '' : 'keys';
  else
    switch (k.toLowerCase()) {
      case 'm': cycleModel(); break;
      case 'g': rotate(); break;
      case 'o': if (prefs.device === 'duo') toggleFold(); break;
      case 'e': exportImage(); break;
      case 'f': startPresenting(); break;
      case 'v': recordVideo(); break;
      case 'h': exportClientFile(); break;
      case 's': if (app.presenting) toggleAutoscroll(); else done = false; break;
      case 'c': setLayout('compare'); break;
      case 'k': setLayout('group'); break;
      case 'd': cycleTheme(); break;
      case 'r': reload(); break;
      case 'p': toggleSidebar(); break;
      default: done = false;
    }
  if (done) e.preventDefault();
}
