# GR Frames

Mostra sites locais dentro de aparelhos desenhados em CSS: iPhone, iPhone Duo,
iPad mini, MacBook Pro, Studio Display e Android. No ar em
https://grbrands.com.br/frames/

Desenvolvido por GR Brands.

## Pastas

- `src/`: fonte legível (`app.js`, `style.css`, `liquid-glass.js`, `palco.js`, `percurso.js`).
- `tests/`: 27 testes no Chromium, pelo Playwright.
- `tools/`: build, servidor local e as medições de animação.
- `app/`: cópia do app pronto, igual ao que está publicado.

O app que vai ao ar fica em `../GRB/frames` (site da GR Brands), e esta pasta
tem que estar ao lado de `GRB/`.

## Comandos

```sh
npm install
npm run build   # compacta src/ para ../GRB/frames (a versão tem que bater com version.json)
npm test        # testa ../GRB/frames
npm run app     # atualiza a cópia em app/ antes do commit
```

Sem o Chromium do Playwright instalado, use um que já exista:
`CHROMIUM_PATH=~/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome npm test`

A publicação é pelo `npx wrangler deploy` dentro de `GRB/`. Sem a pasta `GRB/`
ao lado, o build grava direto em `app/`.

## Palco em WebGPU

Com WebGPU e uma placa de vídeo de verdade, o fundo do palco é desenhado na GPU
(`src/palco.js`): o mesmo fundo do CSS, sem degraus no gradiente, com uma luz de
estúdio suave atrás do aparelho e uma sombra de contato rente à base, que
acompanham troca, giro, zoom e arrasto. Os aparelhos continuam no HTML, intactos.
Desenha só quando algo muda. Sem WebGPU, ou com a placa em modo software, fica o
fundo do CSS. Para comparar: `?palco=css` desliga; `?palco=gpu` liga mesmo em
modo software.

## Percurso de desempenho (60 s)

Abra o app com `?percurso` no fim do endereço (por exemplo
`https://grbrands.com.br/frames/?percurso`): ele passa sozinho pelos sete
aparelhos, gira, abre e fecha o Duo, dá zoom, arrasta, compara e rola o site,
e no fim mostra média, percentil 99 e máximo dos quadros (e da GPU, com o palco
em WebGPU), com botões para copiar e baixar o relatório. Rode em tela cheia
(2560 × 1440), com o Chrome acelerado. Pela linha de comando:

```sh
node tools/percurso.mjs app relatorio.json
```

Sem placa de vídeo (servidor, CI), o palco em WebGPU só liga com Vulkan em
software e um X virtual:
`CHROMIUM_GL=vulkan PALCO=gpu HEADLESS=0 xvfb-run -a node tools/percurso.mjs app`.
Nesse modo os tempos servem só para comparar versões.

Os relatórios ficam em `docs/desempenho/`.

## Molduras fotorrealistas (tools/render)

O corpo do iPhone 18 Pro e Pro Max é a foto de um modelo 3D (CC BY, créditos em
`app/CREDITOS.md`), renderizada de frente com luz de estúdio e a tela recortada.
A tela, a ilha e as barras continuam as do app. Para refazer as molduras:

```sh
tools/render/baixar.sh               # uma vez: modelos 3D, luz e decodificador
node tools/render/gerar-iphone.mjs   # grava app/assets/frames/iphone-*.webp
```

As provas visuais (original × modelo 3D) ficam em `docs/provas/`.
