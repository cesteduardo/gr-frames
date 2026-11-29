# GR Frames · como publicar

O GR Frames é um site estático: HTML, CSS e JavaScript. Não precisa de PHP,
Node nem banco de dados. Basta enviar o conteúdo desta pasta.

## O que é obrigatório

1. **HTTPS (cadeado).** O navegador só deixa o app ler pastas em `https://`
   (ou em `localhost`). Todo provedor atual tem SSL grátis; ative-o no painel.
2. **Enviar tudo, mantendo a estrutura**: `index.html`, `sw.js`,
   `manifest.webmanifest` e as pastas `app/`, `assets/` e `exemplo/`. O
   `sw.js` precisa ficar na mesma pasta do `index.html`.

Funciona na raiz (`frames.seudominio.com.br`) ou numa subpasta
(`seudominio.com.br/frames/`), sem mudar nada.

## Onde publicar

**cPanel / Apache** (Hostinger, HostGator, Locaweb…): crie a pasta ou o
subdomínio, ative o SSL e envie os arquivos pelo Gerenciador de Arquivos. O
`.htaccess` vai junto (ative "mostrar arquivos ocultos" se não aparecer): ele
força HTTPS e acerta os tipos de arquivo e o cache.

**Netlify, Cloudflare Pages ou Vercel**: arraste a pasta no painel. O
`_headers` (Netlify e Cloudflare) e o `vercel.json` (Vercel) já trazem os
cabeçalhos certos.

**Nginx**:

```nginx
location = /sw.js { add_header Cache-Control "no-cache, no-store, must-revalidate"; }
location /app/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
location ~* \.(html|webmanifest)$ { add_header Cache-Control "no-cache"; }
types { application/manifest+json webmanifest; }
```

## Depois de publicar, confira

- Abra o endereço com `https://` e clique em **Ver com um site de exemplo**.
- Arraste a pasta de um site com `index.html`. No Chrome e no Edge ela fica
  **ao vivo**: salvou no editor, o aparelho atualiza. No Firefox e no Safari o
  app copia a pasta; use **Atualizar** no cartão do projeto.
- Os projetos ficam guardados **só no navegador de quem usa**. Nada é enviado
  ao seu servidor.

## Usar no computador, sem publicar

Rode `./abrir.sh` (Mac e Linux) dentro desta pasta: ele sobe um servidor local
e abre `http://localhost:4747`. Precisa do Python 3, que já vem no Mac e no
Linux.

## Navegadores

| | Abrir pasta | Pasta ao vivo | Animação de troca |
|---|---|---|---|
| Chrome / Edge | sim | sim | sim |
| Safari 18+ | sim | cópia | sim |
| Firefox | sim | cópia | sim (144+) |

Janelas anônimas do Firefox não permitem service worker; nelas o app avisa e
abre só endereços.
