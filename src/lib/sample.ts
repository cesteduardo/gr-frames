/* Site de exemplo (Aurora Café), em public/exemplo/. Abre como uma pasta qualquer. */
import { buildProject, type FileRef, type Project } from './project';

const FILES = [
  'index.html', 'cardapio.html', 'sobre.html', 'style.css',
  'img/logo.svg', 'img/hero.svg', 'img/espresso.svg', 'img/latte.svg', 'img/coado.svg', 'img/gelado.svg',
];

export async function loadSample(): Promise<Project> {
  const entries: [string, FileRef][] = await Promise.all(
    FILES.map(async (f) => {
      const res = await fetch(new URL('exemplo/' + f, document.baseURI));
      if (!res.ok) throw new Error('exemplo: ' + f);
      return [f, await res.blob()] as [string, FileRef];
    }),
  );
  return buildProject('Exemplo · Aurora Café', entries, 'sample', { domain: 'auroracafe.com.br' });
}
