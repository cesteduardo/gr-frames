# GR Frames

Mostra sites locais dentro de aparelhos desenhados em CSS: iPhone, iPhone Duo,
iPad mini, MacBook Pro, Studio Display e Android. No ar em
https://grbrands.com.br/frames/

Desenvolvido por GR Brands.

## Pastas

- `src/`: fonte legível (`app.js`, `style.css`, `liquid-glass.js`).
- `tests/`: 25 testes no Chromium, pelo Playwright.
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

## Molduras fotorrealistas (tools/render)

O corpo do iPhone 18 Pro e Pro Max é a foto de um modelo 3D (CC BY, créditos em
`app/CREDITOS.md`), renderizada de frente com luz de estúdio e a tela recortada.
A tela, a ilha e as barras continuam as do app. Para refazer as molduras:

```sh
tools/render/baixar.sh               # uma vez: modelos 3D, luz e decodificador
node tools/render/gerar-iphone.mjs   # grava app/assets/frames/iphone-*.webp
```

As provas visuais (original × modelo 3D) ficam em `docs/provas/`.
