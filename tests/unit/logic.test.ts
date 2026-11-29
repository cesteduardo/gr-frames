import { describe, expect, it } from 'vitest';
import { buildProject, domainFrom, findPage, pickRoot, resolvePath, skipPath, sortPages, type FileRef } from '../../src/lib/project';
import { isAddress, toUrl } from '../../src/lib/address';
import { DEVICES, footprint, resolve } from '../../src/lib/devices';
import { chromeLayout, siteSize } from '../../src/lib/chrome';

const blob = new Blob(['x']);
const files = (paths: string[]) => new Map<string, FileRef>(paths.map((p) => [p, blob]));

describe('caminhos, como um servidor', () => {
  const f = files(['index.html', 'contato.html', 'sobre/index.html', 'css/site.css', 'Img/Logo.PNG']);
  it('pasta e raiz caem no index', () => {
    expect(resolvePath(f, '', false)).toEqual({ kind: 'file', path: 'index.html' });
    expect(resolvePath(f, 'sobre/', false)).toEqual({ kind: 'file', path: 'sobre/index.html' });
  });
  it('endereço limpo: contato → contato.html, sobre → sobre/', () => {
    expect(resolvePath(f, 'contato', true)).toEqual({ kind: 'file', path: 'contato.html' });
    expect(resolvePath(f, 'sobre', true)).toEqual({ kind: 'redirect', to: 'sobre/' });
  });
  it('maiúsculas e acentos codificados', () => {
    expect(resolvePath(f, 'img/logo.png', false)).toEqual({ kind: 'file', path: 'Img/Logo.PNG' });
    expect(resolvePath(files(['ação.html']), 'a%C3%A7%C3%A3o.html', false)).toEqual({ kind: 'file', path: 'ação.html' });
  });
  it('página única (React, Vue): rota sem arquivo cai no index só na navegação', () => {
    expect(resolvePath(f, 'painel/config', true)).toEqual({ kind: 'file', path: 'index.html' });
    expect(resolvePath(f, 'painel/config', false)).toEqual({ kind: 'missing' });
    expect(resolvePath(f, 'falta.css', true)).toEqual({ kind: 'missing' });
  });
});

describe('pasta do projeto', () => {
  it('acha o site dentro de dist/ ou build/', () => {
    expect(pickRoot(['index.html', 'a.css'])).toBe('');
    expect(pickRoot(['package.json', 'src/main.ts', 'dist/index.html', 'docs/index.html'])).toBe('dist/');
    expect(pickRoot(['x/y/index.html', 'x/index.html'])).toBe('x/');
  });
  it('ignora node_modules, .git e arquivos do sistema', () => {
    expect(skipPath('node_modules/a/index.js')).toBe(true);
    expect(skipPath('.git/HEAD')).toBe(true);
    expect(skipPath('img/.DS_Store')).toBe(true);
    expect(skipPath('.well-known/x.txt')).toBe(false);
    expect(skipPath('css/site.css')).toBe(false);
  });
  it('index primeiro, depois por profundidade', () => {
    expect(sortPages(['z.html', 'sobre/index.html', 'index.html', 'a/b/c.html', 'a.html'])).toEqual([
      'index.html', 'a.html', 'z.html', 'sobre/index.html', 'a/b/c.html',
    ]);
  });
  it('monta o projeto a partir da raiz certa', () => {
    const p = buildProject('meu site', [['dist/index.html', blob], ['dist/x.html', blob], ['README.md', blob]], 'copy');
    expect([...p.files.keys()]).toEqual(['index.html', 'x.html']);
    expect(p.pages).toEqual(['index.html', 'x.html']);
    expect(p.domain).toBe('meu-site.com.br');
  });
  it('domínio a partir do nome da pasta', () => {
    expect(domainFrom('Café Aurora')).toBe('cafe-aurora.com.br');
    expect(domainFrom('loja.com.br')).toBe('loja.com.br');
  });
  it('nome de página digitado na barra', () => {
    const p = buildProject('s', [['index.html', blob], ['contato.html', blob], ['sobre/index.html', blob]], 'copy');
    expect(findPage(p, 'contato')).toBe('contato.html');
    expect(findPage(p, '/sobre/')).toBe('sobre/index.html');
    expect(findPage(p, 'nada')).toBeNull();
  });
});

describe('campo de endereço', () => {
  it('reconhece endereços e pesquisas', () => {
    expect(isAddress('grbrands.com.br')).toBe(true);
    expect(isAddress('localhost:5173')).toBe(true);
    expect(isAddress('192.168.0.10:8080/x')).toBe(true);
    expect(isAddress('pastelaria fuji')).toBe(false);
    expect(isAddress('style.css')).toBe(false);
  });
  it('completa o protocolo', () => {
    expect(toUrl('localhost:5173').url).toBe('http://localhost:5173');
    expect(toUrl('grbrands.com.br').url).toBe('https://grbrands.com.br');
    expect(toUrl('café em rio preto')).toEqual({ url: 'https://www.google.com/search?igu=1&hl=pt-BR&q=caf%C3%A9%20em%20rio%20preto', search: true });
  });
});

describe('aparelhos', () => {
  it('todo modelo resolve, com tela dentro do corpo', () => {
    for (const d of DEVICES)
      for (const m of d.models) {
        const s = resolve({ device: d.id, model: m.id });
        expect(s.screen.x + s.screen.w).toBeLessThanOrEqual(s.body.w);
        expect(s.screen.y + s.screen.h).toBeLessThanOrEqual(s.body.h);
        const site = siteSize(s, true);
        expect(site.w).toBeGreaterThan(200);
        expect(site.h).toBeGreaterThan(200);
      }
  });
  it('Duo aberto tem o dobro da largura do fechado e a mesma altura (a dobra não pula)', () => {
    const c = resolve({ device: 'duo' });
    const o = resolve({ device: 'duo', open: true });
    expect(o.body.w).toBe(c.body.w * 2);
    expect(o.body.h).toBe(c.body.h);
  });
  it('girar troca largura e altura', () => {
    const p = resolve({ device: 'iphone' });
    const l = resolve({ device: 'iphone', landscape: true });
    expect([l.screen.w, l.screen.h]).toEqual([p.screen.h, p.screen.w]);
    expect([l.body.w, l.body.h]).toEqual([p.body.h, p.body.w]);
    expect(resolve({ device: 'macbook', landscape: true }).landscape).toBe(false);
  });
  it('iPhone em pé: o site tem a área do Safari de verdade', () => {
    expect(siteSize(resolve({ device: 'iphone' }), true)).toEqual({ w: 402, h: 874 - 62 - 52 - 34 });
    expect(chromeLayout(resolve({ device: 'iphone', landscape: true }), true).insets.left).toBe(62);
  });
  it('resolução do Mac muda o conteúdo, não a moldura', () => {
    const a = resolve({ device: 'macbook', resolution: 2 });
    const b = resolve({ device: 'macbook', resolution: 3 });
    expect(a.body).toEqual(b.body);
    expect(b.viewport.w).toBe(1800);
  });
  it('tela livre respeita os limites', () => {
    expect(resolve({ device: 'livre', free: { w: 10, h: 99999 } }).viewport).toEqual({ w: 240, h: 2400 });
    expect(footprint(resolve({ device: 'livre' })).w).toBe(1280);
  });
});
