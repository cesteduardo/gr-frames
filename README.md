# GR Frames

Mostra um site dentro de aparelhos desenhados em código — iPhone, iPhone Duo,
iPad mini, MacBook, Mac com Studio Display, Android e uma tela de tamanho
livre — e exporta mockups. No ar em https://grbrands.com.br/frames/.

Desenvolvido por GR Brands.

![iPhone Duo aberto](docs/duo-aberto.webp)

## A versão 3.0

Reescrita do zero. A 2.x tinha um único arquivo de ~7 mil linhas, reconstruído
a partir do código compactado (os nomes eram `e`, `t`, `a`), sem como corrigir
com segurança. A 3.0 troca a base:

| | 2.x | 3.0 |
|---|---|---|
| Linguagem | JavaScript solto | **TypeScript** (erros aparecem antes de ir ao ar) |
| Interface | DOM montado à mão | **Svelte 5** (componentes com HTML, CSS e lógica juntos) |
| Aparelhos | centenas de regras CSS | **fichas de medidas** em `src/lib/devices.ts` |
| Movimento | largura, sombra, filtros SVG | só `transform` e `opacity` (**GPU**) |
| Testes | 25 no navegador, sobre o compactado | 18 de lógica + 16 no navegador, sobre o build |

Medido no Chromium, nas mesmas ações (tempo de layout + estilo):

| Ação | 2.5.1 | 3.0 |
|---|---|---|
| Zoom com a roda | 242 ms | 8 ms |
| Arrastar o fundo | 50 ms | 4 ms |
| Abrir e fechar o Duo | 160 ms | 28 ms |
| Trocar 6 aparelhos | 261 ms | 101 ms |

## Como funciona

- **Servidor de pastas** (`public/sw.js` + `src/lib/server.ts`): um service
  worker responde a tudo o que o aparelho pede em `__site__/<id>/…`, lendo o
  arquivo na hora. No Chrome e no Edge a pasta fica ao vivo; mudou só o CSS,
  as folhas são trocadas sem recarregar nem perder a rolagem.
- **O site nunca recarrega** ao trocar de aparelho, modelo ou girar: o `iframe`
  fica sempre no mesmo lugar da árvore e só muda de tamanho.
- **Palco** (`Stage.svelte`): uma camada de câmera com `translate3d + scale`.
  Trocar de aparelho usa View Transitions; girar e dobrar o Duo animam
  `transform` em 3D.
- **Modo escuro do site**: as regras `@media (prefers-color-scheme)` do próprio
  CSS do site são reescritas para valer ou não.
- **Exportar** (`src/lib/export.ts`): fotografa a parte visível do site, põe a
  foto no lugar do `iframe`, fotografa o aparelho e compõe no canvas, com a
  sombra desenhada pelo próprio canvas.

## Pastas

```
src/
  lib/          lógica, sem interface
    devices.ts    fichas dos aparelhos (medidas, cores, resoluções)
    chrome.ts     quanto as barras do sistema e do navegador ocupam
    project.ts    ler pastas, escolher a raiz (dist/, build/…), resolver caminhos
    server.ts     ponte com o service worker
    frame.ts      o que o app faz dentro do site (modo escuro, links, cores)
    export.ts     imagem PNG, JPG e WebP
    state.svelte.ts  estado e preferências guardadas
    actions.ts · controls.ts · keys.ts · present.ts · recents.ts
  components/   Device, Chrome (barras), Stage, Toolbar, Sidebar, Popover…
  styles/       tokens de cor, tipografia (Inter) e fontes
public/         service worker, site de exemplo, ícones, cabeçalhos de hospedagem
tests/          unit/ (Vitest) e e2e/ (Playwright)
```

## Comandos

```bash
npm install
```

```bash
npm run dev       # app em http://localhost:4747, recarrega ao salvar
```

```bash
npm test          # lógica + navegador (faz o build antes)
```

```bash
npm run check     # confere os tipos do TypeScript e do Svelte
```

```bash
npm run build     # gera dist/, pronto para publicar
```

```bash
npm run pacote    # gera gr-frames.zip com o conteúdo de dist/
```

O que vai ao ar é o conteúdo de `dist/`. Ele funciona na raiz do domínio ou
numa subpasta (`/frames/`), porque todos os caminhos são relativos. Para
publicar no site da GR Brands, copie `dist/` para `GRB/frames` e rode
`npx wrangler deploy` dentro de `GRB/`.

## Para adicionar ou corrigir um aparelho

Tudo começa em `src/lib/devices.ts`: tela em pontos, borda por lado, raio dos
cantos, recorte (ilha, furo, entalhe), cores e resoluções. O desenho do corpo
fica em `Device.svelte` e as barras em `Chrome.svelte`. Depois, `npm test`
confere se a tela cabe no corpo e se o site recebe a área certa.

## O que ficou para depois

- **Duo em 3D com three.js** (girar 360°): a dobra agora é em CSS 3D, sem a
  biblioteca de 600 KB. O visualizador pode voltar como módulo separado.
- **Gravar vídeo** e **arquivo .html de apresentação para o cliente**.
- **Fundo de imagem** na exportação.
- **Abrir com dois cliques no `index.html`** (file://): use `abrir.sh` ou
  publique em https.
