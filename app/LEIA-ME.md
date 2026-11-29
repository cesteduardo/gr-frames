# GR Frames · como publicar no seu domínio

O GR Frames é um site estático: só HTML, CSS e JavaScript. Não precisa de
servidor com PHP, Node ou banco de dados. Basta enviar os arquivos desta pasta.

## O que é obrigatório

1. **HTTPS (cadeado), recomendado.** Com `https://` o app usa a leitura
   completa de pastas (service worker). Sem cadeado ele ainda funciona, na
   leitura direta (veja abaixo). Todo provedor atual tem SSL grátis (Let's
   Encrypt); ative-o no painel.
2. **Enviar a pasta inteira**, mantendo a estrutura (`index.html`, `app.js`,
   `style.css`, `sw.js`, `inicio.html`, `manifest.webmanifest` e a pasta
   `assets/`). O `sw.js` precisa ficar na mesma pasta do `index.html`.

## Onde publicar

O melhor é um subdomínio só para o app, por exemplo `frames.seudominio.com.br`.
Também funciona numa subpasta (`seudominio.com.br/frames/`): o app se ajusta
sozinho e leva para dentro do site aberto até os links que começam com `/`.

### Hospedagem com cPanel / Apache (Hostinger, HostGator, Locaweb…)
1. Crie o subdomínio no painel e ative o SSL.
2. Abra o Gerenciador de Arquivos, entre na pasta do subdomínio e envie o
   conteúdo do zip (já descompactado). O `.htaccess` vai junto: ele força
   HTTPS e acerta os tipos de arquivo e o cache. Se não aparecer, ative
   "mostrar arquivos ocultos".

### Netlify, Cloudflare Pages ou Vercel
Arraste a pasta no painel (Netlify Drop / Cloudflare Pages "Upload assets") ou
conecte o repositório. O `_headers` (Netlify e Cloudflare) e o `vercel.json`
(Vercel) já trazem os cabeçalhos certos. O HTTPS é automático.

### Nginx (servidor próprio)
```nginx
location = /sw.js { add_header Cache-Control "no-cache, no-store, must-revalidate"; }
location ~* \.(html|js|css|webmanifest)$ { add_header Cache-Control "no-cache"; }
types { application/manifest+json webmanifest; }
```

## Depois de publicar, confira

- Abra o endereço com `https://`, clique em **Arraste a pasta do site** e escolha
  a pasta de um site com `index.html`.
- No Chrome e no Edge a pasta fica **ao vivo**: salvou um arquivo no editor, o
  aparelho atualiza sozinho. No Firefox e no Safari o app guarda uma cópia;
  use **Atualizar** no cartão do projeto para enviar de novo.
- Os projetos ficam guardados **só no navegador de quem usa** (nada é enviado
  para o seu servidor). Por isso o app funciona para qualquer pessoa sem
  custo de armazenamento para você.

## Navegadores

| | Abrir pasta | Pasta ao vivo | Refração do Liquid Glass |
|---|---|---|---|
| Chrome / Edge | sim | sim | sim |
| Firefox | sim | cópia | vidro desfocado |
| Safari | sim | cópia | vidro desfocado |

Gravar vídeo usa a captura de tela do próprio navegador (escolha "Esta aba").
No Chrome o arquivo sai em MP4; nos outros, em WebM.

## Abrir endereços e pesquisar no Google

O campo de endereço mostra sites e servidores locais (`localhost:5173`) no
aparelho. O que não for endereço vira pesquisa no Google, que abre dentro do
aparelho: o resultado clicado carrega ali mesmo, no tamanho do aparelho. Na
barra do próprio aparelho vale o mesmo; com um projeto aberto, o nome de uma
página dele (`contato`, `/sobre`) continua abrindo a página do projeto. Alguns sites proíbem aparecer dentro de outra página (cabeçalho
`X-Frame-Options`); nesses o aparelho fica em branco. Exportar PNG só funciona
com pastas abertas no app, porque o navegador não deixa copiar páginas de outro
domínio.

## Usar no seu computador, sem publicar

Dê dois cliques no `index.html`: o app abre direto do disco e já lê pastas e
exporta imagens (modo de leitura direta). Para a experiência completa, igual à
publicada, rode `./abrir.sh` (Mac e Linux) dentro desta pasta; ele abre o app
em `http://localhost:4747`.

## Leitura de pastas: como funciona

- **Publicado com https (ou localhost):** um service worker entrega os arquivos
  da pasta ao aparelho como se fosse um servidor. Tudo funciona, inclusive
  aplicativos de página única (React, Vue) e links com caminhos absolutos.
- **Aberto do disco, em http sem cadeado ou em janela anônima:** o app entra na
  leitura direta. Ele monta cada página com os CSS, imagens, fontes e scripts
  da pasta. Sites estáticos funcionam normalmente; rotas criadas por JavaScript
  (pushState) podem não abrir.

## O que dá para fazer

- **Aparelhos:** iPhone (Pro e Pro Max), iPhone Duo dobrável, iPad mini, Android
  (Pixel 10 Pro com o Chrome e Galaxy S25 com o Samsung Internet), MacBook, Mac
  com Studio Display e uma tela de tamanho livre.
- **iPhone Duo:** abre deitado, como um livro, e a tela não apaga: o conteúdo de
  fora se estica com a dobradiça até a tela de dentro (e volta ao fechar).
- **Ícones do Android:** Material Symbols, do Google (licença Apache 2.0).
- **Exportar:** PNG, JPG ou WebP; no tamanho original ou nos formatos de redes
  sociais (feed 4:5, stories 9:16, quadrado, 16:9); fundo transparente, de
  estúdio, de uma cor ou com uma imagem sua; a página inteira, de cima a baixo.
- **Composição:** os aparelhos que você escolher, no tamanho real um do outro.
- **Vídeo:** 8, 15, 30 ou 60 segundos, com a rolagem na velocidade escolhida e
  recortado só no aparelho (Chrome e Edge).
- **Apresentar:** em tela cheia aqui, ou um arquivo `.html` único com o aparelho
  e o site navegável, para mandar ao cliente ou publicar em qualquer lugar.
- **Sem internet:** depois da primeira visita, o app abre mesmo offline.
- **Sobre:** versão, novidades, espaço guardado no navegador (com botão para
  apagar) e os últimos erros (com "Copiar diagnóstico").

## Ajustes de quem publica (config.js)

- `plausible`: o domínio cadastrado no Plausible para contar visitas e usos,
  sem cookies. Vazio = nada é contado.
- `errorEndpoint`: um endereço que recebe os erros do app (POST com JSON), por
  exemplo um webhook do Make, Zapier ou Discord. Vazio = os erros ficam só no
  navegador de quem usa, em Sobre > Erros.

## Para quem mexe no código

O código fica em `src/`, dividido por assunto (aparelhos, movimento, exportar,
apresentação…). O `index.html` carrega esses arquivos direto, então dá para
editar e recarregar sem compilar nada.

```bash
npm install                      # uma vez
npx playwright install chromium  # uma vez, para os testes
npm run dev                      # abre em http://localhost:4747
npm test                         # 22 testes no navegador (aparelhos, dobra, exportar, vídeo…)
npm run build                    # gera dist/ e dist.zip, compactados, para publicar
npm run test:dist                # os mesmos testes, na versão compactada
```

Ao lançar uma versão nova: mude `APP_VERSION` em `src/15-sobre.js` e o
`version.json` (número e novidades). O build confere se os dois batem. Quem
estiver com o app aberto vê o aviso "Nova versão disponível".

## Atalhos

`1` a `7` aparelhos · `E` salvar PNG · `F` apresentar · `S` rolagem automática ·
`C` comparar iPhone e MacBook · `L` lupa · `T` só a tela · `0` ajustar ·
`+` `−` zoom · `R` recarregar · `P` painel · `?` lista de atalhos

## Créditos

Os modelos 3D usados nas molduras são de outros autores, sob licença CC BY 4.0:
veja `CREDITOS.md`. Envie esse arquivo junto com o app.
