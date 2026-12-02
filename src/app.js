/* GR Frames 2.3.0 · GR Brands */
const START_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GR Frames</title>
<meta name="theme-color" content="#ffffff">
<style>
  @font-face{font-family:'Inter';src:url('assets/fonts/Inter-Regular.woff2') format('woff2');font-weight:400}
  @font-face{font-family:'Inter';src:url('assets/fonts/Inter-Medium.woff2') format('woff2');font-weight:500}
  @font-face{font-family:'Inter';src:url('assets/fonts/Inter-SemiBold.woff2') format('woff2');font-weight:600}
  html,body{height:100%;margin:0}
  body{
    display:grid;place-items:center;padding:32px;box-sizing:border-box;
    background:#fff;color:#0E0E10;font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-align:center;
  }
  main{display:flex;flex-direction:column;align-items:center;max-width:420px}
  img{width:clamp(44px,5vw,72px);height:auto;margin-bottom:clamp(20px,2.4vw,32px)}
  h1{margin:0;font-size:clamp(24px,2.6vw,40px);font-weight:600;letter-spacing:-.025em;line-height:1.1}
  h1 span{display:block;color:#a1a1a6}
  p{margin:14px 0 26px;font-size:clamp(15px,1.2vw,18px);line-height:1.5;color:#6b6b70}
  button{
    height:46px;padding:0 22px;border-radius:12px;border:0;background:#0E0E10;color:#fff;
    font:500 15px Inter,system-ui,sans-serif;cursor:pointer;
  }
  button:hover{background:#2a2a2e}
  button.ghost{background:none;color:#0E0E10;box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.14);margin-top:4px}
  button.ghost:hover{background:rgba(0,0,0,.05)}
  #b:not([hidden])+#ex{margin-top:10px}
  code{font:13px ui-monospace,monospace;background:#f2f2f0;padding:2px 6px;border-radius:6px;color:#0E0E10}
  footer{position:fixed;left:0;right:0;bottom:clamp(40px,4vw,64px);font-size:13px;color:#a1a1a6}
  footer b{color:#0E0E10;font-weight:600}
  footer i{color:#E3362E;font-style:normal}
</style>
</head>
<body>
<main>
  <img src="assets/Logo1-icone.svg" alt="" width="84" height="84">
  <h1 id="t">Arraste a pasta do site<span>para qualquer lugar da janela.</span></h1>
  <p id="p">CSS, JS, imagens e links entre p\xE1ginas funcionam como num servidor. A p\xE1gina abre aqui, no aparelho escolhido.</p>
  <button id="b" type="button" hidden>Abrir pasta</button>
  <button id="ex" class="ghost" type="button">Ver com um site de exemplo</button>
</main>
<script>
  // dentro do GR Frames esta p\xE1gina pode vir por srcdoc (leitura direta): os
  // par\xE2metros chegam pelo iframe
  let qs = location.search; try { qs = window.frameElement?.dataset.q || qs; } catch { }
  const q = new URLSearchParams(qs);
  const P = () => window.parent && window.parent !== window ? window.parent.GRF : null;
  const b = document.getElementById('b');
  // tela de toque (celular, tablet): n\xE3o h\xE1 pasta para arrastar
  if (matchMedia('(pointer: coarse)').matches && !q.has('reabrir') && !q.has('sem-sw')) {
    document.getElementById('t').innerHTML = 'Abra um site<span>pelo painel, no bot\xE3o do canto.</span>';
    document.getElementById('p').textContent = 'Escolha a pasta do site ou digite um endere\xE7o. No iPhone e no iPad, use um endere\xE7o: o sistema n\xE3o deixa escolher pastas.';
  }
  const ex = document.getElementById('ex');
  ex.onclick = () => P()?.sample();
  if (q.has('reabrir') || q.has('sem-sw')) ex.hidden = true;
  if (q.has('reabrir')) {
    document.getElementById('t').innerHTML = 'Reabrir \u201C' + q.get('reabrir').replace(/[<>&"]/g, '') + '\u201D<span>a pasta precisa da sua permiss\xE3o de novo.</span>';
    document.getElementById('p').textContent = 'O navegador pede para liberar a leitura da pasta a cada sess\xE3o. Um clique e o site volta, ao vivo.';
    b.textContent = 'Reabrir pasta'; b.hidden = false;
    b.onclick = () => P()?.reopen();
  } else if (q.has('sem-sw')) {
    const secure = window.isSecureContext;
    document.getElementById('t').innerHTML = secure ? 'Quase l\xE1<span>falta liberar a leitura de pastas.</span>' : 'Abra com https://<span>para ler pastas do computador.</span>';
    document.getElementById('p').innerHTML = secure
      ? 'Recarregue a p\xE1gina. Se continuar aqui, use o Chrome, o Edge ou o Firefox atualizados, fora da janela an\xF4nima.'
      : 'O navegador s\xF3 deixa ler pastas em endere\xE7os seguros (com cadeado). No seu computador, rode <code>./abrir.sh</code>.';
    b.textContent = 'Recarregar'; b.hidden = false; b.onclick = () => window.top.location.reload();
  }
<\/script>
</body>
</html>
`,
  $ = (e, t = document) => t.querySelector(e),
  REDUCE = matchMedia("(prefers-reduced-motion: reduce)"),
  EASE = "cubic-bezier(.23,1,.32,1)",
  // curvas do plano de animações (21/11/2026): sair/entrar, mover na tela, painel
  EASE_OUT = "cubic-bezier(.23,1,.32,1)",
  EASE_IO = "cubic-bezier(.77,0,.175,1)",
  EASE_DRAWER = "cubic-bezier(.32,.72,0,1)",
  // a mola do CSS (--spring), para animar pelo JS
  SPRING =
    "linear(0, .009, .035 2.1%, .141 4.4%, .723 12.9%, .938 16.7%, 1.017 19.5%, 1.061 22.4%, 1.072 25.7%, 1.059 29.6%, 1.016 38.4%, .997 46%, .997 58%, 1)",
  SITE = new URL(
    "__site__/",
    location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, ""),
  ).pathname,
  SKIP = new Set([
    "node_modules",
    ".git",
    ".svn",
    ".hg",
    ".DS_Store",
    ".next",
    ".nuxt",
    ".svelte-kit",
    ".cache",
    ".parcel-cache",
    ".vercel",
    ".netlify",
    "__pycache__",
  ]),
  skipName = (e) => SKIP.has(e) || (e.startsWith(".") && e !== ".well-known"),
  I = {
    signal:
      '<svg width="19" height="12" viewBox="0 0 19 12"><rect x="0" y="8" width="3.2" height="4" rx="1"/><rect x="5.2" y="5.6" width="3.2" height="6.4" rx="1"/><rect x="10.4" y="3" width="3.2" height="9" rx="1"/><rect x="15.6" y="0" width="3.2" height="12" rx="1"/></svg>',
    wifi: '<svg width="17" height="12" viewBox="-.5 0 17 12.2" stroke="currentColor" stroke-width=".5" stroke-linejoin="round"><path d="M.01 3.61A11.3 11.3 0 0 1 15.99 3.61L13.8 5.8A8.2 8.2 0 0 0 2.2 5.8Z"/><path d="M2.98 6.58A7.1 7.1 0 0 1 13.02 6.58L10.83 8.77A4 4 0 0 0 5.17 8.77Z"/><path d="M5.95 9.55A2.9 2.9 0 0 1 10.05 9.55L8 11.6Z"/></svg>',
    battery:
      '<svg width="28" height="13" viewBox="0 0 28 13"><rect x=".5" y=".5" width="24" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="21" height="9" rx="2.4"/><path d="M26 4.4v4.2c.9-.3 1.5-1.1 1.5-2.1s-.6-1.8-1.5-2.1Z" opacity=".45"/></svg>',
    apple:
      '<svg class="apple" viewBox="0 0 17 20"><path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1ZM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5Z"/></svg>',
    macBattery:
      '<svg viewBox="0 0 30 14"><rect x=".6" y=".6" width="25" height="12.8" rx="3.6" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".5"/><rect x="2.4" y="2.4" width="19" height="9.2" rx="2"/><path d="M27.4 4.8v4.4c.8-.3 1.4-1.2 1.4-2.2s-.6-1.9-1.4-2.2Z" opacity=".5"/></svg>',
    macWifi:
      '<svg viewBox="-.5 0 17 12.2"><path d="M.01 3.61A11.3 11.3 0 0 1 15.99 3.61L13.8 5.8A8.2 8.2 0 0 0 2.2 5.8Z"/><path d="M2.98 6.58A7.1 7.1 0 0 1 13.02 6.58L10.83 8.77A4 4 0 0 0 5.17 8.77Z"/><path d="M5.95 9.55A2.9 2.9 0 0 1 10.05 9.55L8 11.6Z"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="10.4" cy="10.4" r="6.4"/><path d="m15.2 15.2 4.6 4.6"/></svg>',
    control:
      '<svg viewBox="0 0 18 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x=".9" y="1.6" width="16.2" height="5.4" rx="2.7"/><rect x=".9" y="9" width="16.2" height="5.4" rx="2.7"/><circle cx="5.4" cy="4.3" r="1.6" fill="currentColor" stroke="none"/><circle cx="12.6" cy="11.7" r="1.6" fill="currentColor" stroke="none"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15.2 4.6 7.8 12l7.4 7.4"/></svg>',
    fwd: '<svg viewBox="0 0 24 24"><path d="M8.8 4.6 16.2 12l-7.4 7.4"/></svg>',
    reload:
      '<svg viewBox="0 0 24 24"><path d="M18.6 8.4A7.4 7.4 0 1 1 12 4.6"/><path d="M9.5 2.2 12 4.6 9.5 7"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5.6" cy="12" r="1.55" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.55" fill="currentColor" stroke="none"/><circle cx="18.4" cy="12" r="1.55" fill="currentColor" stroke="none"/></svg>',
    pageMenu:
      '<svg viewBox="0 0 24 24"><rect x="4.4" y="3.6" width="15.2" height="16.8" rx="3"/><path d="M8.4 8.6h7.2M8.4 12h7.2M8.4 15.4h4.4"/></svg>',
    sidebar:
      '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9.4 5v14"/><path d="M5.6 8.6h1.4M5.6 11.2h1.4" stroke-width="1.4"/></svg>',
    share:
      '<svg viewBox="0 0 24 24"><path d="M8.6 9.6H7.4A2.2 2.2 0 0 0 5.2 11.8v7a2.2 2.2 0 0 0 2.2 2.2h9.2a2.2 2.2 0 0 0 2.2-2.2v-7a2.2 2.2 0 0 0-2.2-2.2h-1.2"/><path d="M12 14.4V2.8"/><path d="M8.6 6.1 12 2.7l3.4 3.4"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 4.8v14.4M4.8 12h14.4"/></svg>',
    tabs: '<svg viewBox="0 0 24 24"><path d="M8.4 8V6.6a2.4 2.4 0 0 1 2.4-2.4h6.8a2.4 2.4 0 0 1 2.4 2.4v6.8a2.4 2.4 0 0 1-2.4 2.4h-1.4"/><rect x="4" y="8.2" width="11.6" height="11.6" rx="2.4"/></svg>',
    andSignal:
      '<svg viewBox="0 0 17 12"><rect x="0" y="7.6" width="3.1" height="4.4" rx="1.55"/><rect x="4.6" y="5.1" width="3.1" height="6.9" rx="1.55"/><rect x="9.2" y="2.6" width="3.1" height="9.4" rx="1.55"/><rect x="13.8" y="0" width="3.1" height="12" rx="1.55"/></svg>',
    andHome:
      '<svg viewBox="0 -960 960 960"><path d="M220-180h150v-220q0-12.75 8.63-21.38Q387.25-430 400-430h160q12.75 0 21.38 8.62Q590-412.75 590-400v220h150v-390L480-765 220-570v390Zm-60 0v-390q0-14.25 6.38-27 6.37-12.75 17.62-21l260-195q15.68-12 35.84-12Q500-825 516-813l260 195q11.25 8.25 17.63 21 6.37 12.75 6.37 27v390q0 24.75-17.62 42.37Q764.75-120 740-120H560q-12.75 0-21.37-8.63Q530-137.25 530-150v-220H430v220q0 12.75-8.62 21.37Q412.75-120 400-120H220q-24.75 0-42.37-17.63Q160-155.25 160-180Zm320-293Z"/></svg>',
    andTune:
      '<svg viewBox="0 -960 960 960"><path d="M435.5-128.63Q427-137.25 427-150v-165q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v53h323q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H487v52q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63ZM150-202q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h187q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H150Zm165.5-174.63Q307-385.25 307-398v-52H150q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h157v-54q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v166q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63ZM457-450q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h353q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H457Zm144.5-173.63Q593-632.25 593-645v-165q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v52h157q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H653v53q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63ZM150-698q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h353q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H150Z"/></svg>',
    andMore:
      '<svg viewBox="0 -960 960 960"><path d="M479.86-160Q460-160 446-174.14t-14-34Q432-228 446.14-242t34-14Q500-256 514-241.86t14 34Q528-188 513.86-174t-34 14Zm0-272Q460-432 446-446.14t-14-34Q432-500 446.14-514t34-14Q500-528 514-513.86t14 34Q528-460 513.86-446t-34 14Zm0-272Q460-704 446-718.14t-14-34Q432-772 446.14-786t34-14Q500-800 514-785.86t14 34Q528-732 513.86-718t-34 14Z"/></svg>',
    andWifi:
      '<svg viewBox="0 -960 960 960"><path d="M417-154q-27-27-27-63t27-63q27-27 63-27t63 27q27 27 27 63t-27 63q-27 27-63 27t-63-27Zm209-378.5Q694-505 757-451q14 12 15 30.5T759-388q-14 14-32 13t-33-13q-53-44-106.5-63T480-470q-54 0-107.5 19T266-388q-15 12-33 13t-32-13q-14-14-13-32.5t15-30.5q63-54 131-81.5T480-560q78 0 146 27.5Zm95.5-219Q835-703 926-622q14 13 15.5 31.5T929-558q-14 14-33.5 13.5T861-558q-83-70-178-111t-203-41q-108 0-203 41T99-558q-15 13-34 13.5T32-558q-14-14-13-32.5T34-622q91-81 204.5-129.5T480-800q128 0 241.5 48.5Z"/></svg>',
    andBack:
      '<svg viewBox="0 -960 960 960"><path d="m368-480 315 315q11 11 11 27.5T683-109q-12 12-28.5 12T626-109L297-438q-9-9-13-20t-4-22q0-11 4-22t13-20l330-330q12-12 28-11.5t28 12.5q11 12 11.5 28T683-795L368-480Z"/></svg>',
    andFwd:
      '<svg viewBox="0 -960 960 960"><path d="M591-482 276-797q-11-11-11-27.5t11-28.5q12-12 28.5-12t28.5 12l329 329q9 9 13 20t4 22q0 11-4 22t-13 20L332-110q-12 12-28 11.5T276-111q-11-12-11.5-28t11.5-28l315-315Z"/></svg>',
    andStar:
      '<svg viewBox="0 -960 960 960"><path d="m323-245 157-94 157 95-42-178 138-120-182-16-71-168-71 167-182 16 138 120-42 178Zm157-24L294-157q-8 5-17 4.5t-16-5.5q-7-5-10.5-13t-1.5-18l49-212-164-143q-8-7-9.5-15.5t.5-16.5q2-8 9-13.5t17-6.5l217-19 84-200q4-9 12-13.5t16-4.5q8 0 16 4.5t12 13.5l84 200 217 19q10 1 17 6.5t9 13.5q2 8 .5 16.5T826-544L662-401l49 212q2 10-1.5 18T699-158q-7 5-16 5.5t-17-4.5L480-269Zm0-206Z"/></svg>',
    andReload:
      '<svg viewBox="0 -960 960 960"><path d="M480-160q-133 0-226.5-93.5T160-480q0-133 93.5-226.5T480-800q85 0 149 34.5T740-671v-99q0-13 8.5-21.5T770-800q13 0 21.5 8.5T800-770v194q0 13-8.5 21.5T770-546H576q-13 0-21.5-8.5T546-576q0-13 8.5-21.5T576-606h138q-38-60-97-97t-137-37q-109 0-184.5 75.5T220-480q0 109 75.5 184.5T480-220q75 0 140-39.5T717-366q5-11 16.5-16.5t22.5-.5q12 5 16 16.5t-1 23.5q-39 84-117.5 133.5T480-160Z"/></svg>',
    andMenu:
      '<svg viewBox="0 -960 960 960"><path d="M150-240q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h660q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H150Zm0-210q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h660q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H150Zm0-210q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h660q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H150Z"/></svg>',
    andBookmark:
      '<svg viewBox="0 -960 960 960"><path d="m480-240-196 84q-30 13-57-4.76-27-17.75-27-50.24v-574q0-24 18-42t42-18h440q24 0 42 18t18 42v574q0 32.49-27 50.24Q706-143 676-156l-196-84Zm0-64 220 93v-574H260v574l220-93Zm0-481H260h440-220Z"/></svg>',
    andHomeS:
      '<svg viewBox="0 -960 960 960"><path d="M220-180h150v-220q0-12.75 8.63-21.38Q387.25-430 400-430h160q12.75 0 21.38 8.62Q590-412.75 590-400v220h150v-390L480-765 220-570v390Zm-60 0v-390q0-14.25 6.38-27 6.37-12.75 17.62-21l260-195q15.68-12 35.84-12Q500-825 516-813l260 195q11.25 8.25 17.63 21 6.37 12.75 6.37 27v390q0 24.75-17.62 42.37Q764.75-120 740-120H560q-12.75 0-21.37-8.63Q530-137.25 530-150v-220H430v220q0 12.75-8.62 21.37Q412.75-120 400-120H220q-24.75 0-42.37-17.63Q160-155.25 160-180Zm320-293Z"/></svg>',
    shield:
      '<svg viewBox="0 0 24 24"><path d="M12 3.5 5 6v5.5c0 4.3 3 7.8 7 9 4-1.2 7-4.7 7-9V6z"/></svg>',
  },
  SFI = window.SF || {};
for (const [e, t] of Object.entries({
  back: "chevron.left",
  fwd: "chevron.right",
  reload: "arrow.clockwise",
  more: "ellipsis",
  share: "square.and.arrow.up",
  plus: "plus",
  tabs: "square.on.square",
  sidebar: "sidebar.left",
  search: "magnifyingglass",
  pageMenu: "doc.plaintext",
  macWifi: "wifi",
  macBattery: "battery.100",
}))
  SFI[t] && (I[e] = SFI[t]);
document.querySelectorAll("svg[data-sf]").forEach((e) => {
  const t = SFI[e.dataset.sf];
  t && (e.outerHTML = t);
});
const DEVICES = {
    iphone: {
      name: "iPhone 18 Pro",
      finishes: {
        Silver: {
          swatch: "#dbdbd9",
          b1: "#a3a3a0",
          b2: "#f4f4f2",
          b3: "#cfcfcc",
          photo: "assets/frames/iphone-silver.webp",
        },
        Black: {
          swatch: "#1d1d1f",
          b1: "#0e0e0f",
          b2: "#3c3c3f",
          b3: "#232325",
          photo: "assets/frames/iphone-black.webp",
        },
        Glacier: {
          swatch: "#97a4b5",
          b1: "#66748a",
          b2: "#c7d1dd",
          b3: "#93a0b1",
          photo: "assets/frames/iphone-glacier.webp",
        },
        Burgundy: {
          swatch: "#5e2a33",
          b1: "#3a161d",
          b2: "#8f5560",
          b3: "#5e2c35",
          photo: "assets/frames/iphone-burgundy.webp",
        },
        // cores do iPhone 17 Pro, pedidas para o 18 (22/11/2026); tons da foto
        // oficial "color lineup" do Newsroom, alumínio da borda e do platô
        "Cosmic Orange": {
          swatch: "#f0894f",
          b1: "#86321a",
          b2: "#fdc58c",
          b3: "#d77744",
          photo: "assets/frames/iphone-cosmic-orange.webp",
        },
        "Deep Blue": {
          swatch: "#3c4356",
          b1: "#151924",
          b2: "#747d9c",
          b3: "#303548",
          photo: "assets/frames/iphone-deep-blue.webp",
        },
      },
    },
    duo: {
      name: "iPhone Duo",
      finishes: {
        "Star White": {
          swatch: "#e8e7e4",
          b1: "#9b9a95",
          b2: "#f7f7f5",
          b3: "#cfceca",
        },
        "Night Sky": {
          swatch: "#3a4352",
          b1: "#222935",
          b2: "#6c778b",
          b3: "#404a5b",
        },
      },
    },
    android: { name: "Android", finishes: {} },
    livre: {
      name: "Tela livre",
      finishes: {
        Clara: {
          swatch: "#f4f4f6",
          fbar: "#ececef",
          fline: "rgba(0,0,0,.14)",
          ffg: "#3a3a3c",
        },
        Escura: {
          swatch: "#2a2a2e",
          fbar: "#2b2b2f",
          fline: "rgba(255,255,255,.12)",
          ffg: "rgba(255,255,255,.86)",
        },
      },
    },
    ipad: {
      name: "iPad mini",
      finishes: {
        Starlight: {
          swatch: "#e6dfd2",
          m0: "#a9a294",
          m1: "#cfc7b8",
          m2: "#e8e1d4",
          m3: "#f7f3ec",
        },
        "Space Gray": {
          swatch: "#6d6e72",
          m0: "#3b3c3f",
          m1: "#5d5e62",
          m2: "#7d7e82",
          m3: "#a5a6aa",
        },
        Blue: {
          swatch: "#a8bccf",
          m0: "#6f8397",
          m1: "#94a9bd",
          m2: "#b6c8d9",
          m3: "#dbe6ef",
        },
        Purple: {
          swatch: "#c6bcd9",
          m0: "#8a7f9f",
          m1: "#b0a5c6",
          m2: "#cdc4de",
          m3: "#e9e4f1",
        },
      },
    },
    macbook: {
      name: 'MacBook Pro 14"',
      finishes: {
        Prateado: {
          swatch: "#d6d7d9",
          m0: "#8d8f93",
          m1: "#b8babd",
          m2: "#dcdde0",
          m3: "#f2f2f3",
        },
        "Preto espacial": {
          swatch: "#2f3033",
          m0: "#141416",
          m1: "#26272a",
          m2: "#3a3b3f",
          m3: "#5c5d61",
        },
      },
    },
    imac: {
      name: 'iMac 24"',
      finishes: {
        Azul: { swatch: "#4670a3", chin: "#b9cde8", deep: "#4670a3" },
        Verde: { swatch: "#3f8f63", chin: "#b8d9c3", deep: "#3f8f63" },
        Rosa: { swatch: "#e5637f", chin: "#f4c4cb", deep: "#e5637f" },
        Prata: { swatch: "#c1c3c7", chin: "#e5e6e8", deep: "#babdc2" },
        Amarelo: { swatch: "#e4b23d", chin: "#f5dc95", deep: "#e4b23d" },
        Laranja: { swatch: "#e46b3e", chin: "#f5bfa2", deep: "#e46b3e" },
        Roxo: { swatch: "#7470a4", chin: "#cdc5e6", deep: "#7470a4" },
      },
    },
    mac: {
      name: "Mac",
      finishes: {
        "Vidro padr\xE3o": { swatch: "#d7d8db", glare: "1", matte: "0" },
        Nanotextura: { swatch: "#bfc1c5", glare: ".28", matte: "1" },
      },
    },
  },
  MODELS = {
    // MacBook Neo (apple.com/macbook-neo/specs): 13" 2408 × 1506, 297,5 mm,
    // sem entalhe. Cores amostradas nas fotos oficiais (tampas e frente Citrus).
    macbook: {
      pro: { name: 'MacBook Pro 14"', short: "Pro 14", k: 1, mm: 312.6 },
      neo: {
        name: "MacBook Neo",
        short: "Neo",
        k: 1,
        mm: 297.5,
        finishes: {
          Silver: { swatch: "#d8d9db", neo: 1 },
          Blush: { swatch: "#d9c2c2", neo: 1 },
          Citrus: { swatch: "#c3c172", neo: 1 },
          Indigo: { swatch: "#535e74", neo: 1 },
        },
      },
    },
    iphone: {
      pro: { name: "iPhone 18 Pro", short: "Pro", vp: 402, k: 1, mm: 71.5 },
      max: {
        name: "iPhone 18 Pro Max",
        short: "Pro Max",
        vp: 440,
        k: 440 / 402,
        mm: 77.6,
      },
    },
    android: {
      pixel: {
        name: "Pixel 10 Pro",
        short: "Pixel",
        vp: 412,
        vpLand: 877,
        k: 1,
        size: [448, 955],
        mm: 72,
        finishes: {
          Obsidiana: {
            swatch: "#2a2b2d",
            b1: "#141416",
            b2: "#55575c",
            b3: "#2c2d30",
          },
          Porcelana: {
            swatch: "#ebe6dd",
            b1: "#aaa498",
            b2: "#fbf8f2",
            b3: "#d8d2c7",
          },
          "Pedra-da-lua": {
            swatch: "#76808f",
            b1: "#495260",
            b2: "#aeb7c4",
            b3: "#768090",
          },
          Jade: {
            swatch: "#c9dccb",
            b1: "#8ba390",
            b2: "#eef6ee",
            b3: "#c3d6c5",
          },
        },
      },
      galaxy: {
        name: "Galaxy S25",
        short: "Galaxy",
        vp: 360,
        vpLand: 746,
        k: 1,
        size: [388, 814],
        mm: 70.5,
        finishes: {
          "Azul-gelo": {
            swatch: "#c3d3e2",
            b1: "#8597aa",
            b2: "#e9f0f7",
            b3: "#bccbdb",
          },
          Marinho: {
            swatch: "#2e3a52",
            b1: "#18202f",
            b2: "#5d6a85",
            b3: "#2f3b53",
          },
          Menta: {
            swatch: "#cfe3d6",
            b1: "#8fa898",
            b2: "#eef7f1",
            b3: "#c8dccf",
          },
          Prata: {
            swatch: "#b9bcc1",
            b1: "#7d8086",
            b2: "#e6e8eb",
            b3: "#b3b6bc",
          },
        },
      },
    },
  },
  modelId = (e = prefs.device) =>
    MODELS[e]
      ? MODELS[e][prefs.model?.[e]]
        ? prefs.model[e]
        : Object.keys(MODELS[e])[0]
      : null,
  model = (e = prefs.device) => MODELS[e]?.[modelId(e)] || null,
  devName = (e = prefs.device) => model(e)?.name || DEVICES[e].name,
  finishesOf = (e) => model(e)?.finishes || DEVICES[e].finishes,
  // chave da cor guardada: modelos com cores próprias guardam a sua
  finishKey = (e) => (model(e)?.finishes ? e + "-" + modelId(e) : e),
  FREE_PRESETS = [
    [360, 800, "Celular pequeno"],
    [390, 844, "Celular"],
    [768, 1024, "Tablet em p\xE9"],
    [1024, 768, "Tablet deitado"],
    [1280, 800, "Notebook"],
    [1440, 900, "Notebook grande"],
    [1920, 1080, "Full HD"],
  ],
  freeSize = () => {
    const e = prefs.free || {};
    return [
      Math.min(3840, Math.max(240, e.w || 1280)),
      Math.min(2400, Math.max(240, e.h || 800)),
    ];
  },
  shade = (e, t) => {
    const a = parseInt(e.slice(1), 16);
    let n = a >> 16,
      o = (a >> 8) & 255,
      s = a & 255;
    const i = t < 0 ? 0 : 255,
      r = Math.abs(t);
    return (
      (n = Math.round(n + (i - n) * r)),
      (o = Math.round(o + (i - o) * r)),
      (s = Math.round(s + (i - s) * r)),
      "#" + ((1 << 24) | (n << 16) | (o << 8) | s).toString(16).slice(1)
    );
  };
function finishVars(e, t) {
  if (e === "imac")
    return {
      "--chin": t.chin,
      "--chin-hi": shade(t.chin, 0.4),
      "--chin-lo": shade(t.chin, -0.09),
      "--deep": t.deep,
      "--deep-hi": shade(t.deep, 0.28),
      "--deep-lo": shade(t.deep, -0.22),
    };
  if (t.neo) return neoVars(t.swatch);
  const a = {};
  for (const n of Object.keys(t))
    n === "photo"
      ? (a["--photo"] = `url("${t[n]}")`)
      : n !== "swatch" && (a["--" + n] = t[n]);
  return (
    (a["--sheen"] = hexDark(t.swatch)
      ? "rgba(205,222,255,.34)"
      : "rgba(255,246,232,.32)"),
    a
  );
}
/* MacBook Neo: cada tom é a cor da tampa (foto "tampas") × a + 255 × b,
   com a e b medidos na frente oficial do Citrus, linha a linha. */
function neoVars(e) {
  const t = parseInt(e.slice(1), 16),
    a = [t >> 16, (t >> 8) & 255, t & 255],
    n = (s, i) =>
      "#" +
      a
        .map((r) =>
          Math.max(0, Math.min(255, Math.round(r * s + 255 * i)))
            .toString(16)
            .padStart(2, "0"),
        )
        .join(""),
    o = {
      "--m0": n(0.667, -0.012),
      "--m1": n(0.938, 0.02),
      "--m2": e,
      "--m3": n(1, 0.031),
      "--nb-hi": n(1, 0.227),
      "--nb-flat": n(0.938, 0.13),
      "--nb-mid": n(0.938, 0.05),
      "--nb-dk": n(0.926, -0.128),
      "--nb-lip": n(0.938, 0.028),
      "--nb-n0": n(0.963, 0.17),
      "--nb-n1": n(0.914, 0.29),
      "--nb-foot": n(0.765, 0.246),
    };
  // brilho das pontas da base: branco nas cores claras (medido no Citrus);
  // nas escuras (Indigo), o tom claro da própria cor, como na foto oficial
  // (sempre os dois: setFinish só grava, então o valor da cor anterior ficaria)
  const g = hexDark(e);
  ((o["--nb-glint"] = g
    ? `color-mix(in srgb, ${o["--nb-hi"]} 70%, transparent)`
    : "#ffffff80"),
    (o["--nb-glint2"] = g
      ? `color-mix(in srgb, ${o["--nb-hi"]} 28%, transparent)`
      : "#ffffff33"));
  return (
    (o["--sheen"] = hexDark(e)
      ? "rgba(205,222,255,.34)"
      : "rgba(255,246,232,.32)"),
    o
  );
}
const macMenuRight = () =>
    `<div class="r">${I.macBattery}${I.macWifi}${I.search}${I.control}<span class="clock" data-clock="mac"></span></div>`,
  macMenu = () =>
    `<div class="mac-menu"><div class="l"><span class="mm" data-menu="apple">${I.apple}</span><b class="mm" data-menu="safari">Safari</b><span class="mm" data-menu="arquivo">Arquivo</span><span class="mm" data-menu="editar">Editar</span><span class="mm" data-menu="visualizar">Visualizar</span><span class="mm" data-menu="historico">Hist\xF3rico</span><span class="mm" data-menu="favoritos">Favoritos</span><span class="mm" data-menu="janela">Janela</span><span class="mm" data-menu="ajuda">Ajuda</span></div>${macMenuRight()}</div>`,
  safariMac = (e = !0) => `<div class="saf-mac">
  ${e ? '<div class="lights"><i data-act="close" title="Fechar"></i><i data-act="min" title="Minimizar"></i><i data-act="full" title="Tela cheia"></i></div>' : ""}
  <button class="ib" data-act="sidebar" title="Barra lateral">${I.sidebar}</button>
  <button class="ib" data-act="back" title="Voltar">${I.back}</button>
  <button class="ib" data-act="fwd" title="Avan\xE7ar">${I.fwd}</button>
  <div class="saf-field">${I.pageMenu}<input class="addr" spellcheck="false" autocomplete="off"><button class="ib" data-act="reload" title="Recarregar">${I.reload}</button></div>
  <span class="sp"></span>
  <button class="ib" data-act="share" title="Compartilhar">${I.share}</button>
  <button class="ib" data-act="home" title="Nova aba">${I.plus}</button>
  <button class="ib" data-act="pages" title="Vis\xE3o geral das p\xE1ginas">${I.tabs}</button>
</div>`,
  iosSafari = () => `<div class="ios-safari">
        <button class="circ" data-act="back" title="Voltar">${I.back}</button>
        <div class="ios-pill"><button class="ico-btn" data-act="pages" title="P\xE1ginas">${I.pageMenu}</button><input class="addr" spellcheck="false" autocomplete="off"><button class="ico-btn" data-act="reload" title="Recarregar">${I.reload}</button></div>
        <button class="circ" data-act="more" title="Mais">${I.more}</button>
      </div>`,
  phone = (e) => `<div class="${e} unit"><div class="ip-body">
    <i class="ip-photo" aria-hidden="true"></i>
    <i class="ip-btn l ip-action"></i><i class="ip-btn l ip-volup"></i><i class="ip-btn l ip-voldn"></i>
    <i class="ip-btn r ip-power"></i>
    <div class="ip-band"><i class="ip-btn r ip-cam"></i><div class="ip-bezel"><i class="ip-ear"></i><div class="screen ip-screen"><div class="scr-in">
      <div class="ios-status" data-act="top" title="Toque para voltar ao topo"><span class="ios-time" data-clock="ios"></span><span class="ios-icons">${I.signal}${I.wifi}${I.battery}</span></div>
      <div class="viewport"></div>
      ${iosSafari()}
      <div class="ios-home"></div>
      </div><div class="ip-island"></div>
    </div><i class="rim ip-rim"></i><div class="glare"></div></div></div>
    <i class="ant al"></i><i class="ant ar"></i><i class="ant bl"></i><i class="ant br"></i><i class="ant tc"></i><i class="ant bc"></i>
  </div></div>`,
  TEMPLATES = {
    iphone: (e = modelId("iphone"), t = !!prefs.iphoneLand) =>
      phone("dev iphone" + (e === "max" ? " max" : "") + (t ? " land" : "")),
    android: (e = modelId("android"), l = !!prefs.androidLand) => {
      const t = `<div class="and-status" data-act="top" title="Toque para voltar ao topo"><span class="and-time" data-clock="ios"></span><span class="and-icons">${I.andWifi}${I.andSignal}<span class="and-bat"><b>100</b></span></span></div>`,
        a =
          e === "galaxy"
            ? `
      <div class="and-chrome sbr-top">
        <button class="and-ib land-only" data-act="back" title="Voltar">${I.andBack}</button>
        <button class="and-ib land-only" data-act="fwd" title="Avan\xE7ar">${I.andFwd}</button>
        <button class="and-ib land-only" data-act="home" title="P\xE1gina inicial">${I.andHomeS}</button>
        <div class="and-pill"><button class="and-star" title="Favoritos" data-act="pages">${I.andStar}</button><input class="addr" spellcheck="false" autocomplete="off"><button class="and-ib sm" data-act="reload" title="Recarregar">${I.andReload}</button></div>
        <button class="and-ib land-only" data-act="pages" title="Favoritos">${I.andBookmark}</button>
        <button class="and-tabs land-only" data-act="pages" title="Abas"><b>1</b></button>
        <button class="and-ib land-only" data-act="more" title="Menu">${I.andMenu}</button>
      </div>
      <div class="viewport"></div>
      <div class="sbr-bar">
        <button class="and-ib" data-act="back" title="Voltar">${I.andBack}</button>
        <button class="and-ib" data-act="fwd" title="Avan\xE7ar">${I.andFwd}</button>
        <button class="and-ib" data-act="home" title="P\xE1gina inicial">${I.andHomeS}</button>
        <button class="and-ib" data-act="pages" title="Favoritos">${I.andBookmark}</button>
        <button class="and-tabs" data-act="pages" title="Abas"><b>1</b></button>
        <button class="and-ib" data-act="more" title="Menu">${I.andMenu}</button>
      </div>`
            : `
      <div class="and-chrome">
        <button class="and-ib" data-act="home" title="P\xE1gina inicial">${I.andHome}</button>
        <div class="and-pill"><span class="and-tune">${I.andTune}</span><input class="addr" spellcheck="false" autocomplete="off"></div>
        <button class="and-tabs" data-act="pages" title="Abas"><b>1</b></button>
        <button class="and-ib" data-act="more" title="Mais">${I.andMore}</button>
      </div>
      <div class="viewport"></div>`;
      return `<div class="dev android ${e}${l ? " land" : ""} unit"><div class="an-body">
    <i class="an-btn an-power"></i><i class="an-btn an-vol"></i>
    <div class="an-band"><i class="an-ant a"></i><i class="an-ant b"></i><i class="an-ant c"></i><i class="an-ant d"></i><div class="an-bezel"><div class="screen an-screen"><div class="an-in">
      ${t}${a}
      <div class="and-nav" data-act="back" title="Voltar (gesto)"><i></i></div>
      </div><i class="and-cam"></i>
    </div><i class="rim an-rim"></i><div class="glare"></div></div></div>
  </div></div>`;
    },
    livre: () => {
      const [e, t] = freeSize();
      return `<div class="dev free unit" style="--fw:${e}px;--fh:${t}px">
    <div class="fr-bar"><div class="lights"><i></i><i></i><i></i></div>
      <button class="ib" data-act="back" title="Voltar">${I.back}</button><button class="ib" data-act="fwd" title="Avan\xE7ar">${I.fwd}</button>
      <div class="fr-field">${I.pageMenu}<input class="addr" spellcheck="false" autocomplete="off"><button class="ib" data-act="reload" title="Recarregar">${I.reload}</button></div>
      <span class="fr-size">${e} \xD7 ${t}</span></div>
    <div class="screen fr-screen"><div class="viewport"></div></div>
  </div>`;
    },
    duo: (e = !!prefs.duoOpen, t = e && !!prefs.duoLand) => {
      const a =
        e && !t
          ? `
      <div class="ios-status dz-status" data-act="top" title="Toque para voltar ao topo"><span class="ios-time" data-clock="ios"></span><span class="ios-icons">${I.signal}${I.wifi}${I.battery}</span></div>
      <div class="viewport"></div>
      ${iosSafari()}
      <div class="ios-home"></div><i class="dz-crease"></i>`
          : `
      <div class="viewport"></div>
      <div class="dz-col">
        ${e ? "" : '<i class="dz-hole"></i>'}
        <span class="dz-time" data-clock="ios"></span>
        <span class="dz-wifi" title="Bateria (anel), Wi-Fi e sinal (os quatro pontos)"><svg class="dz-ring" viewBox="0 0 36 36" aria-hidden="true"><path d="M7.16 29.22A15.6 15.6 0 1 1 28.84 29.22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><g fill="currentColor"><circle cx="25.80" cy="31.51" r="1.5"/><circle cx="20.71" cy="33.36" r="1.5"/><circle cx="15.29" cy="33.36" r="1.5"/><circle cx="10.20" cy="31.51" r="1.5"/></g><path d="M10.79 14.79A10.2 10.2 0 0 1 25.21 14.79M13.83 17.83A5.9 5.9 0 0 1 22.17 17.83" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="18" cy="20.6" r="1.8" fill="currentColor"/></svg></span>
        <span class="dz-sp"></span>
        <div class="dz-dock">
          <button data-act="back" title="Voltar">${I.back}</button>
          <button data-act="pages" title="P\xE1ginas">${I.pageMenu}</button>
          <button data-act="reload" title="Recarregar">${I.reload}</button>
          <button data-act="more" title="Mais">${I.more}</button>
        </div>
        <span class="dz-sp"></span>
        <button class="dz-search" data-act="find" title="Endere\xE7o">${I.search}</button>
      </div>
      <div class="dz-find"><input class="addr" spellcheck="false" autocomplete="off"></div>
      <div class="ios-home"></div>${t ? '<i class="dz-crease"></i>' : ""}`;
      return `<div class="dev duo unit${e ? " open" : ""}${t ? " land" : ""}">
    <i class="dz-btn dz-b1"></i><i class="dz-btn dz-b2"></i><i class="dz-btn dz-side"></i>
    <i class="dz-shade"></i><div class="dz-band"><i class="dz-hinge"></i><i class="dz-hm a"></i><i class="dz-hm b"></i><div class="dz-bezel"><div class="screen dz-screen">${a}
    </div><i class="rim dz-rim"></i><div class="glare"></div></div></div>
  </div>`;
    },
    ipad: () => `<div class="dev ipad unit">
    <i class="pd-btn pd-power"></i><i class="pd-btn pd-volup"></i><i class="pd-btn pd-voldn"></i>
    <div class="pd-band"><div class="pd-bezel"><i class="pd-cam"></i><div class="screen pd-screen">
      <div class="ipad-status" data-act="top" title="Toque para voltar ao topo"><span class="ipad-time" data-clock="ipad"></span><span class="ipad-icons">${I.wifi}<b>100%</b>${I.battery}</span></div>
      ${safariMac(!1)}<div class="viewport"></div>
      <div class="ios-home"></div>
    </div><i class="rim pd-rim"></i><div class="glare"></div></div></div>
  </div>`,
    macbook: (e = modelId("macbook")) =>
      e === "neo"
        ? `<div class="dev macbook neo unit">
    <div class="mb-lid"><div class="mb-bezel"><i class="nb-cam"></i><div class="screen mb-screen">
      ${macMenu()}${safariMac()}<div class="viewport"></div>
    </div><i class="rim mb-rim"></i><div class="glare"></div></div></div>
    <div class="mb-hinge"></div><div class="mb-base"><i></i></div><div class="mb-feet"><i></i><i></i></div><i class="floor mb-floor"></i>
  </div>`
        : `<div class="dev macbook unit">${MAC3D ? '\n    <i class="mb-photo" aria-hidden="true"></i>' : ""}
    <div class="mb-lid"><div class="mb-bezel"><div class="screen mb-screen">
      ${macMenu()}${safariMac()}<div class="viewport"></div>
      <div class="mb-notch"><i></i></div>
    </div><i class="rim mb-rim"></i><div class="glare"></div></div></div>
    <div class="mb-hinge"></div><div class="mb-base"><i></i></div><div class="mb-feet"><i></i><i></i></div><i class="floor mb-floor"></i>
  </div>`,
    mac: () => `<div class="dev sdisp unit">
    <div class="sd-body"><div class="sd-bezel"><i class="sd-cam"></i><div class="screen sd-screen">
      ${macMenu()}${safariMac()}<div class="viewport"></div><i class="sd-matte"></i>
    </div><i class="rim sd-rim"></i><div class="glare"></div></div></div>
    <div class="sd-stand"></div><div class="sd-foot"></div><i class="floor sd-floor"></i>
  </div>`,
    imac: () => `<div class="dev imac unit">
    <div class="im-body"><div class="im-face"><i class="im-cam"></i><div class="screen im-screen">
      ${macMenu()}${safariMac()}<div class="viewport"></div>
    </div><i class="rim im-rim"></i><div class="glare"></div></div><div class="im-chin"></div></div>
    <div class="im-stand"></div><div class="im-foot"></div><i class="floor im-floor"></i>
  </div>`,
  },
  PREFS_KEY = "grframes:prefs",
  prefs = Object.assign(
    {
      device: "iphone",
      finish: {},
      chrome: !0,
      glare: !0,
      dark: matchMedia("(prefers-color-scheme: dark)").matches,
      scheme: "sistema",
      zoom: "fit",
      last: null,
    },
    (() => {
      try {
        return JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
      } catch {
        return {};
      }
    })(),
  ),
  PROJ_KEYS = [
    "device",
    "finish",
    "expBg",
    "expColor",
    "expWm",
    "duoOpen",
    "duoLand",
    "ipadLand",
    "iphoneLand",
    "androidLand",
    "scheme",
    "res",
    "model",
    "free",
    "chrome",
    "glare",
    "dark",
  ];
(prefs.device === "imac" && (prefs.device = "mac"), delete prefs.imacLevel2);
// 3.0.0-a5: o MacBook Pro 14" em 3D vira o padrão. Quem tinha o Neo guardado como
// escolha passa ao Pro uma vez (o Neo continua no seletor de modelo)
prefs.mac3dA5 ||
  ((prefs.mac3dA5 = 1), prefs.model?.macbook === "neo" && (prefs.model.macbook = "pro"));
const savePrefs = () => {
    try {
      (typeof active < "u" &&
        active &&
        !active.needsPermission &&
        ((prefs.perProject ||= {}),
        (prefs.perProject[active.id] = JSON.parse(
          JSON.stringify(
            Object.fromEntries(PROJ_KEYS.map((e) => [e, prefs[e]])),
          ),
        ))),
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)));
    } catch {}
  },
  projects = new Map();
let active = null,
  external = null,
  frame = null,
  swReady = !1,
  direct = !1;
const FORCE_DIRECT = new URLSearchParams(location.search).has("direto"),
  db = (() => {
    let e;
    const t = () =>
        (e ??= new Promise((n, o) => {
          const s = indexedDB.open("grframes", 1);
          ((s.onupgradeneeded = () => {
            (s.result.createObjectStore("meta", { keyPath: "id" }),
              s.result.createObjectStore("data", { keyPath: "id" }));
          }),
            (s.onsuccess = () => n(s.result)),
            (s.onerror = () => o(s.error)));
        })),
      a = async (n, o, s) => {
        const i = await t();
        return new Promise((r, c) => {
          const l = i.transaction(n, o),
            f = s(l.objectStore(n));
          ((l.oncomplete = () => r(f && f.result)),
            (l.onerror = () => c(l.error)),
            (l.onabort = () => c(l.error)));
        });
      };
    return {
      get: (n, o) => a(n, "readonly", (s) => s.get(o)),
      all: (n) => a(n, "readonly", (o) => o.getAll()),
      put: (n, o) => a(n, "readwrite", (s) => s.put(o)),
      del: (n, o) => a(n, "readwrite", (s) => s.delete(o)),
    };
  })(),
  uid = () => Math.random().toString(36).slice(2, 8),
  slug = (e) =>
    e
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/^-|-$/g, "") || "site",
  isHtml = (e) => /\.html?$/i.test(e);
function sortPages(e) {
  return e.sort((t, a) => {
    const n = t.split("/").length,
      o = a.split("/").length,
      s = /(^|\/)index\.html?$/i.test(t),
      i = /(^|\/)index\.html?$/i.test(a);
    return n !== o
      ? n - o
      : s !== i
        ? s
          ? -1
          : 1
        : t.localeCompare(a, "pt-BR", { numeric: !0 });
  });
}
function pickRoot(e) {
  if (e.some((a) => /^index\.html?$/i.test(a))) return "";
  const t = e
    .filter((a) => /(^|\/)index\.html?$/i.test(a))
    .sort((a, n) => a.split("/").length - n.split("/").length)[0];
  return t ? t.replace(/index\.html?$/i, "") : "";
}
function finalize(e, t) {
  return (
    (e.root = pickRoot(t)),
    (e.pages = sortPages(
      t
        .filter((a) => isHtml(a) && a.startsWith(e.root))
        .map((a) => a.slice(e.root.length)),
    ).slice(0, 400)),
    (e.watch = new Map()),
    (e.dirCache = new Map()),
    e
  );
}
async function walkHandle(e, t = "", a = [], n = { n: 2e4 }) {
  for await (const [o, s] of e.entries()) {
    if (--n.n < 0) break;
    skipName(o) ||
      (s.kind === "directory"
        ? await walkHandle(s, t + o + "/", a, n)
        : a.push(t + o));
  }
  return a;
}
async function projectFromHandle(e, t) {
  const a = await walkHandle(e),
    n = t ? await db.get("meta", t) : null;
  return finalize(
    {
      id: t || uid(),
      name: e.name,
      mode: "handle",
      handle: e,
      domain: n?.domain || slug(e.name),
    },
    a,
  );
}
function projectFromFiles(e, t, a) {
  return finalize(
    {
      id: a?.id || uid(),
      name: e,
      mode: "files",
      files: t,
      domain: a?.domain || slug(e),
    },
    [...t.keys()],
  );
}
async function persist(e) {
  const t = {
    id: e.id,
    name: e.name,
    mode: e.mode,
    domain: e.domain,
    root: e.root,
    pages: e.pages,
    updated: Date.now(),
    count: e.mode === "files" ? e.files.size : null,
  };
  (await db.put("meta", t),
    e.mode === "handle"
      ? await db.put("data", { id: e.id, handle: e.handle })
      : await db.put("data", { id: e.id, files: [...e.files] }));
}
async function loadProject(e, { ask: t = !1 } = {}) {
  if (projects.has(e)) return projects.get(e);
  const a = await db.get("meta", e);
  if (!a) return null;
  const n = await db.get("data", e);
  if (!n) return null;
  let o;
  if (a.mode === "handle") {
    const s = n.handle;
    let i = await s.queryPermission({ mode: "read" });
    if (
      (i !== "granted" &&
        t &&
        (i = await s.requestPermission({ mode: "read" })),
      i !== "granted")
    )
      return { ...a, needsPermission: !0, handle: s };
    ((o = await projectFromHandle(s, e)), (o.domain = a.domain));
  } else o = projectFromFiles(a.name, new Map(n.files), a);
  return (projects.set(e, o), o);
}
async function dirFor(e, t) {
  let a = e.handle,
    n = "";
  for (const o of t) {
    n += o + "/";
    let s = e.dirCache.get(n);
    (s || ((s = await a.getDirectoryHandle(o)), e.dirCache.set(n, s)), (a = s));
  }
  return a;
}
async function readFile(e, t) {
  if (!t || t.split("/").some((o) => o === "..")) return null;
  if (e.mode === "files") return e.files.get(t) || null;
  const a = t.split("/"),
    n = a.pop();
  try {
    return await (await (await dirFor(e, a)).getFileHandle(n)).getFile();
  } catch {
    e.dirCache.clear();
    try {
      return await (await (await dirFor(e, a)).getFileHandle(n)).getFile();
    } catch {
      return null;
    }
  }
}
async function resolve(e, t, a) {
  let n = projects.get(e);
  if (!n) {
    try {
      n = await loadProject(e);
    } catch {
      n = null;
    }
    if (!n) return { found: !1, reason: "gone" };
    if (n.needsPermission) return { found: !1, reason: "perm" };
  }
  const o = t.replace(/^\/+/, ""),
    s = n.root + o,
    i =
      s === "" || s.endsWith("/")
        ? [s + "index.html", s + "index.htm"]
        : [s, s + ".html"];
  for (const r of i) {
    const c = await readFile(n, r);
    if (c)
      return (
        n.watch.size < 400 && n.watch.set(r, c.lastModified),
        { found: !0, blob: c, path: r }
      );
  }
  if (s && !s.endsWith("/") && (await readFile(n, s + "/index.html")))
    return { redirect: !0 };
  if (a && !/\.[a-z0-9]{1,8}$/i.test(o)) {
    const r = await readFile(n, n.root + "index.html");
    if (r) return { found: !0, blob: r, path: n.root + "index.html" };
  }
  return { found: !1 };
}
async function startSW() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return !1;
  (navigator.serviceWorker.addEventListener("message", async (e) => {
    const t = e.data,
      a = e.ports[0];
    if (!(!t || t.type !== "grf-get" || !a))
      try {
        a.postMessage(await resolve(t.id, t.path, t.nav));
      } catch {
        a.postMessage({ found: !1 });
      }
  }),
    navigator.serviceWorker.startMessages?.());
  for (let e = 0; e < 3; e++)
    try {
      return (
        await navigator.serviceWorker.register("sw.js", { scope: "./" }),
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((t, a) =>
            setTimeout(() => a(new Error("sw demorou")), 6e3),
          ),
        ]),
        !0
      );
    } catch (t) {
      (console.warn(t), await new Promise((a) => setTimeout(a, 600)));
    }
  return !1;
}
const DIRECT = GRDirect.create({
  readFile: (e, t) => readFile(e, t),
  watch: (e, t, a) => {
    e.watch && e.watch.size < 400 && e.watch.set(t, a.lastModified);
  },
});
function setFrameUrl(e, t) {
  if (!t) return;
  const a = new URL(t, location.href);
  if (direct && a.pathname.startsWith(SITE)) {
    ((e.dataset.vurl = a.pathname + a.search + a.hash), renderDirect(e));
    return;
  }
  if (direct && /(^|\/)inicio\.html$/.test(a.pathname)) {
    ((e.dataset.vurl = "inicio.html" + a.search),
      (e.dataset.q = a.search),
      (e.srcdoc = START_HTML));
    return;
  }
  (delete e.dataset.vurl,
    e.removeAttribute("srcdoc"),
    a.origin !== location.origin
      ? (e.dataset.ext = a.href)
      : delete e.dataset.ext,
    (e.src = t));
}
const msgDoc = (e, t) =>
  `<!doctype html><meta charset="utf-8"><style>html,body{height:100%;margin:0}body{display:grid;place-items:center;font:15px/1.5 Inter,system-ui,sans-serif;color:#1d1d1f;background:#fff;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:20px;font-weight:600;margin:0 0 6px}p{margin:0;color:#6b6b70}code{font:13px ui-monospace,monospace;background:#f2f2f0;padding:2px 6px;border-radius:6px}</style><div><h1>${e}</h1><p>${t}</p></div>`;
async function renderDirect(e) {
  const t = (e._tok = (e._tok || 0) + 1),
    a = new URL(e.dataset.vurl, location.href),
    n = decodeURIComponent(a.pathname.slice(SITE.length)),
    o = n.split("/")[0];
  let s = n.slice(o.length + 1),
    i;
  try {
    ((i = await resolve(o, s, !0)),
      i.redirect &&
        ((s += "/"),
        (a.pathname += "/"),
        (e.dataset.vurl = a.pathname + a.search + a.hash),
        (i = await resolve(o, s, !0))));
  } catch {
    i = { found: !1 };
  }
  if (t !== e._tok) return;
  if (i.reason === "perm") {
    e.srcdoc = msgDoc(
      "Permiss\xE3o para ler a pasta",
      "Clique em <b>Reabrir</b> no painel para liberar a pasta de novo.",
    );
    return;
  }
  if (!i.found) {
    e.srcdoc = msgDoc(
      i.reason === "gone"
        ? "Projeto n\xE3o encontrado"
        : "P\xE1gina n\xE3o encontrada",
      "<code>" + esc(s || "/") + "</code>",
    );
    return;
  }
  const r = projects.get(o);
  if (isHtml(i.path)) {
    let c;
    try {
      c = await DIRECT.page(r, i.path, await i.blob.text());
    } catch (l) {
      (console.warn(l),
        (c = msgDoc(
          "N\xE3o consegui montar a p\xE1gina",
          esc(l.message || ""),
        )));
    }
    if (t !== e._tok) return;
    (e.removeAttribute("src"), (e.srcdoc = c));
  } else (e.removeAttribute("srcdoc"), (e.src = URL.createObjectURL(i.blob)));
}
function hookLinks(e, t) {
  let a;
  try {
    a = e.contentDocument;
  } catch {
    return;
  }
  if (!(!a || a._grfLinks)) {
    a._grfLinks = !0;
    try {
      const n = new URL(e.dataset.vurl || "", location.href).hash;
      n.length > 1 &&
        a.getElementById(decodeURIComponent(n.slice(1)))?.scrollIntoView();
    } catch {}
    a.addEventListener(
      "click",
      (n) => {
        if (n.defaultPrevented || n.button || n.metaKey || n.ctrlKey) return;
        const o = n.target.closest?.("a[href]");
        if (!o || !e.dataset.vurl?.startsWith(SITE)) return;
        const s = o.getAttribute("href").trim();
        if (
          !s ||
          s.startsWith("#") ||
          /^javascript:/i.test(s) ||
          o.hasAttribute("download") ||
          GRDirect.EXTERNAL.test(s)
        )
          return;
        n.preventDefault();
        const i = new URL(e.dataset.vurl, location.href),
          r = decodeURIComponent(i.pathname.slice(SITE.length)).split("/")[0];
        t(s.startsWith("/") ? SITE + r + s : new URL(s, i).href);
      },
      !0,
    );
  }
}
const stage = $("#stage"),
  holder = $("#holder"),
  deviceBox = $("#device");
// iPhone do motor 3D (padrão desde a 3.0.0-a2; ?motor=css desliga): ver o fim do arquivo. { sincronizar, tema, esperar, ativo, girar }
let motor3d = null;
// MacBook Pro no motor 3D (Fase 2): padrão desde a 3.0.0-a5, com o motor ligado.
// ?mac=css (só o MacBook) ou ?motor=css / prefs.motor = "css" (tudo) deixam a
// marcação da 2.6 como está, e o modelo nem é baixado. O Neo fica sempre no CSS.
const MAC3D = !(
  /[?&]mac=css\b/.test(location.search) ||
  /[?&]motor=css\b/.test(location.search) ||
  prefs.motor === "css"
);
let devEl = null,
  units = [],
  focused = null;
const unitOf = (e) => units.find((t) => t.el.contains(e)) || focused;
function focusUnit(e) {
  e &&
    ((focused = e),
    (frame = e.frame),
    units.forEach((t) =>
      t.el.classList.toggle("focus", t === e && units.length > 1),
    ));
}
function srcOf(e = focused) {
  if (!e?.frame) return null;
  if (e.frame.dataset.ext)
    try {
      return e.frame.contentWindow.location.href;
    } catch {
      return e.frame.dataset.ext;
    }
  if (e.frame.dataset.vurl)
    return new URL(e.frame.dataset.vurl, location.href).href;
  try {
    return e.frame.contentWindow.location.href;
  } catch {
    return e.frame.src;
  }
}
/* Aparência do aparelho (barras do sistema e do navegador, e o
   prefers-color-scheme que o site recebe), separada do tema do app.
   "sistema" segue o computador, como um celular de verdade. */
const SYS_DARK = matchMedia("(prefers-color-scheme: dark)"),
  SCHEMES = ["claro", "escuro", "sistema"],
  devDark = () =>
    prefs.scheme === "escuro" ||
    (prefs.scheme !== "claro" && SYS_DARK.matches);
/* chave de "deitado" de cada aparelho que gira */
const landKey = (e = prefs.device) =>
    e === "duo"
      ? "duoLand"
      : e === "iphone"
        ? "iphoneLand"
        : e === "android"
          ? "androidLand"
          : "ipadLand",
  isLand = (e = prefs.device) =>
    (e === "ipad" || e === "iphone" || e === "android") && !!prefs[landKey(e)];
const currentSrc = () => srcOf(focused),
  isPhone = (e) => e === "iphone" || e === "duo" || e === "android",
  modelZoom = (e = prefs.device) => model(e)?.k || 1,
  isTouch = (e) => isPhone(e) || e === "ipad",
  VP = () => {
    const e = prefs.device;
    return e === "ipad"
      ? prefs.ipadLand
        ? 1133
        : 744
      : e === "duo"
        ? prefs.duoOpen
          ? prefs.duoLand
            ? 818
            : 626
          : 380
        : DESK[e]
          ? deskRes(e)[0]
          : e === "livre"
            ? freeSize()[0]
            : e === "android"
              ? prefs.androidLand
                ? model(e).vpLand
                : model(e).vp
              : e === "iphone" && prefs.iphoneLand
                ? Math.round(750 * modelZoom(e))
                : model("iphone").vp;
  },
  DESK_MB = {
    pro: {
      screen: 1512,
      sh: 982,
      w: 1842,
      view: 1136,
      full: 1136,
      def: 1512,
      res: [
        [1800, "Mais espa\xE7o"],
        [1512, "Padr\xE3o"],
        [1352, "Texto maior"],
        [1147, "Texto m\xE1ximo"],
      ],
    },
    // Neo: 2408 × 1506 pixels; as opções do Ajustes > Telas dele
    neo: {
      screen: 1204,
      sh: 753,
      w: 1496,
      view: 911,
      full: 911,
      def: 1408,
      res: [
        [1637, "Mais espa\xE7o"],
        [1408, "Padr\xE3o"],
        [1204, "N\xEDtida"],
        [1024, "Texto maior"],
      ],
    },
  },
  DESK = {
    // o MacBook depende do modelo (Pro 14 ou Neo)
    get macbook() {
      return DESK_MB[modelId("macbook")] || DESK_MB.pro;
    },
    mac: {
      screen: 2560,
      sh: 1440,
      w: 2682,
      view: 1632,
      full: 2068,
      def: 1920,
      res: [
        [2560, "Nativa 5K"],
        [2048, "Mais espa\xE7o"],
        [1920, "Full HD"],
        [1600, "Texto maior"],
        [1440, "Texto m\xE1ximo"],
      ],
    },
    imac: {
      screen: 2240,
      sh: 1260,
      w: 2352,
      view: 1740,
      full: 1980,
      def: 2240,
      res: [
        [2240, "Padr\xE3o"],
        [1920, "Texto maior"],
        [1600, "Texto m\xE1ximo"],
      ],
    },
  },
  resKey = (e) =>
    e === "macbook" && modelId(e) !== "pro" ? e + "-" + modelId(e) : e,
  deskRes = (e = prefs.device) => {
    const t = DESK[e],
      a = prefs.res?.[resKey(e)] ?? t.def;
    return t.res.find((n) => n[0] === a) || t.res.find((n) => n[0] === t.def);
  },
  VPW = () => (DESK[prefs.device] ? DESK[prefs.device].screen : VP()),
  devSize = (e = !1) => {
    const t = prefs.device;
    if (DESK[t]) return [DESK[t].w, e ? DESK[t].full : DESK[t].view];
    if (t === "ipad") return prefs.ipadLand ? [1254, 865] : [865, 1254];
    if (t === "duo")
      return prefs.duoOpen
        ? prefs.duoLand
          ? [929, 665]
          : [665, 929]
        : [502, 706];
    if (t === "livre") {
      const [n, o] = freeSize();
      return [n + 2, o + 2 + (prefs.chrome ? 44 : 0)];
    }
    if (t === "android")
      return prefs.androidLand ? [...model(t).size].reverse() : model(t).size;
    const a = modelZoom("iphone");
    return t === "iphone" && prefs.iphoneLand
      ? [Math.round(908 * a), Math.round(436 * a)]
      : [Math.round(436 * a), Math.round(908 * a)];
  };
let nextEntry = null;
const wait = (e) => new Promise((t) => setTimeout(t, e)),
  done = (e) => e.finished.catch(() => {});
function fitScaleFor([e, t], a = VPW()) {
  const n = getComputedStyle(stage),
    o =
      stage.clientWidth -
      parseFloat(n.paddingLeft) -
      parseFloat(n.paddingRight),
    s =
      stage.clientHeight -
      parseFloat(n.paddingTop) -
      parseFloat(n.paddingBottom),
    i = Math.max(0.05, Math.min(o / e, s / t));
  return Math.max(1, Math.floor(i * a)) / a;
}
const easeIO = (e) =>
  e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
function spinKF([e, t], a, n, o, s, i, r = () => "") {
  const c = getComputedStyle(stage),
    l =
      stage.clientWidth -
      parseFloat(c.paddingLeft) -
      parseFloat(c.paddingRight) +
      40,
    f =
      stage.clientHeight -
      parseFloat(c.paddingTop) -
      parseFloat(c.paddingBottom) +
      40,
    m = [],
    p = 18;
  for (let u = 0; u <= p; u++) {
    const g = u / p,
      h = easeIO(g),
      b = n + (o - n) * h,
      v = (Math.abs(b) * Math.PI) / 180,
      d = a * (e * Math.abs(Math.cos(v)) + t * Math.abs(Math.sin(v))),
      y = a * (e * Math.abs(Math.sin(v)) + t * Math.abs(Math.cos(v)));
    let x = s + (i - s) * h;
    (prefs.zoom === "fit" && u > 0 && u < p && (x = Math.min(x, l / d, f / y)),
      m.push({
        offset: g,
        transform: `${r(h)} scale(${x}) rotate(${b}deg)`.trim(),
      }));
  }
  return m;
}
let morphing = !1;
const setBusy = (e) => {
  ((morphing = e),
    ["#rotateBtn", "#foldBtn"].forEach((t) => ($(t).disabled = e)),
    document.body.classList.toggle("moving", e));
};
async function morphDevice(e, t) {
  if (!morphing) {
    if (e === "fold") return foldDevice(t);
    if (!devEl || REDUCE.matches || compareOn) {
      (t.apply(), savePrefs(), buildDevice());
      return;
    }
    // iPhone no motor 3D: o modelo gira e o site acompanha
    const viaMotor = !!motor3d?.ativo();
    setBusy(!0);
    try {
      await (viaMotor ? motor3d.girar(t) : rotateNow(t));
    } finally {
      setBusy(!1);
    }
    // no motor, o aparelho pedido durante o giro (ficou na fila) troca agora, como
    // no fim de uma troca. Sem o motor fica como na 2.6.6 (o pedido não roda aqui).
    if (viaMotor && switchQueue) {
      const a = switchQueue;
      ((switchQueue = null), a());
    }
  }
}
function screenOff(e) {
  return [...e.querySelectorAll(".screen")].map((t) => {
    const a = document.createElement("i");
    return ((a.className = "scr-off"), t.append(a), a);
  });
}
function lightUp(e, t = 420) {
  (e.querySelectorAll(".scr-off").length
    ? [...e.querySelectorAll(".scr-off")]
    : screenOff(e)
  ).forEach((n) => {
    (n.getAnimations().forEach((o) => o.cancel()),
      (n.style.opacity = 1),
      done(
        n.animate([{ opacity: 0.92 }, { opacity: 0 }], {
          duration: t,
          easing: "cubic-bezier(.3,0,.2,1)",
          fill: "forwards",
        }),
      ).then(() => n.remove()));
  });
}
async function rotateNow(e) {
  const t = devEl;
  {
    const a = devSize(),
      n = zoomNow;
    e.apply();
    const o = devSize(),
      s = prefs.zoom === "fit" ? fitScaleFor(o) : n,
      i = Math.min((s * o[0]) / (n * a[1]), (s * o[1]) / (n * a[0])),
      r = ((a[0] + a[1]) / Math.SQRT2) * n,
      c = stage.getBoundingClientRect(),
      l = Math.min(1, i, (Math.min(c.width, c.height) - 60) / r),
      f = e.dir * 90,
      m = spinKF(a, n, 0, f, 1, i);
    // gira com o site ACESO (antes a tela apagava o giro inteiro)
    (await done(
      t.animate(m, { duration: 560, easing: "linear", fill: "forwards" }),
    ),
      savePrefs(),
      prefs.device === "iphone" ||
      prefs.device === "ipad" ||
      prefs.device === "android"
        ? (t.getAnimations().forEach((u) => u.cancel()),
          t.classList.toggle("land", !!prefs[landKey()]),
          syncControls(),
          fit(),
          units.forEach((u) =>
            setTimeout(() => {
              try {
                applyTint(readTint(u.frame.contentDocument), u);
              } catch {}
            }, 30),
          ),
          softReflow())
        : await settleRebuild(t, f));
  }
}
/* O site se reorganiza para a largura nova (girar, trocar de modelo):
   um desfoque curto disfarça o salto. */
function softReflow() {
  REDUCE.matches ||
    units.forEach((e) =>
      $(".viewport", e.el)?.animate(
        [{ filter: "blur(3px)" }, { filter: "blur(0px)" }],
        { duration: 200, easing: EASE_OUT },
      ),
    );
}
/* O site novo entra inteiro: o esmaecimento próprio dele (revealFrame)
   somado a um cruzamento deixava a tela meio transparente. */
function revealNow() {
  units.forEach((e) => {
    (e.frame.getAnimations().forEach((t) => t.finish()),
      e.frame.style.opacity === "0" &&
        e.frame.contentDocument?.readyState === "complete" &&
        (e.frame.style.opacity = ""));
  });
}
/* Depois de girar um aparelho que precisa ser remontado (Duo aberto):
   o velho fica aceso e parado exatamente onde o giro terminou, o novo é
   montado invisível, o site carrega, e só então o novo aparece por cima. */
async function settleRebuild(e, t) {
  const a = e.getBoundingClientRect();
  ((nextEntry = "none"), buildDevice({ defer: !0, keepOld: !0 }));
  const n = devEl;
  (e.getAnimations().forEach((c) => c.cancel()),
    (e.style.transformOrigin = "50% 50%"),
    (e.style.transform = "none"));
  const o = e.getBoundingClientRect(),
    s = zoomNow,
    i = a.width / o.height;
  ((e.style.transform = `translate(${(a.left + a.width / 2 - o.left - o.width / 2) / s}px,${(a.top + a.height / 2 - o.top - o.height / 2) / s}px) scale(${i}) rotate(${t}deg)`),
    (n.style.opacity = "0"),
    await Promise.race([loadFrames(), wait(1200)]),
    revealNow(),
    await nextFrames(1),
    (n.style.opacity = ""));
  const r = e.animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }],
    {
      duration: 220,
      easing: EASE_OUT,
      fill: "forwards",
    },
  );
  (n.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 160,
    easing: EASE_OUT,
  }),
    await done(r),
    e.remove());
}
const FOLD_EASE = "cubic-bezier(.32,.08,.18,1)";
function duoGhost(e, t, a = devEl) {
  const n = document.createElement("div");
  n.innerHTML = TEMPLATES.duo(e, t);
  const o = n.firstElementChild;
  (o.classList.remove("unit"), o.classList.add("ghost"));
  for (const s of a.style)
    s.startsWith("--") && o.style.setProperty(s, a.style.getPropertyValue(s));
  for (const s of ["no-chrome", "no-glare", "os-dark"])
    o.classList.toggle(s, a.classList.contains(s));
  return (
    o.querySelectorAll(".viewport").forEach((s) => {
      s.outerHTML = '<div class="viewport"><i class="scr-blur"></i></div>';
    }),
    o.querySelectorAll(".dz-find").forEach((s) => s.remove()),
    e ||
      o
        .querySelectorAll(".dz-hole")
        .forEach((s) => s.classList.add("ghost-hole")),
    o
  );
}
const DUO_CLOSED = [502, 706];
function foldRig(e) {
  const [t, a] = [929, 665],
    n = (b) => `rotateY(${b}deg)`,
    o = document.createElement("div");
  ((o.className = "fold-rig"),
    Object.assign(o.style, {
      width: t + "px",
      height: a + "px",
      transformOrigin: "0 0",
    }));
  const s = duoGhost(!0, !0, e);
  s.classList.add("fold-right");
  const i = document.createElement("i");
  i.className = "fold-cast v";
  const r = document.createElement("div");
  ((r.className = "fold-leaf"),
    Object.assign(r.style, {
      left: 0,
      top: 0,
      width: t / 2 + "px",
      height: a + "px",
      transformOrigin: "100% 50%",
    }));
  const c = document.createElement("div");
  c.className = "fold-face";
  const l = document.createElement("div");
  ((l.className = "fold-face"),
    (c.style.transform = "translateZ(1px)"),
    (l.style.transform = `${n(180)} translateZ(1px)`),
    c.append(duoGhost(!0, !0, e)));
  const [f, m] = DUO_CLOSED,
    p = duoGhost(!1, !1, e),
    u = Math.min(t / 2 / f, a / m);
  ((p.style.transform = `translate(0px,${(a - m * u) / 2}px) scale(${u})`),
    (p.style.transformOrigin = "0 0"),
    l.append(p));
  const g = document.createElement("i");
  g.className = "fold-shade v";
  const h = document.createElement("i");
  return (
    (h.className = "fold-shade back"),
    c.append(g),
    l.append(h),
    r.append(c, l),
    o.append(s, i, r),
    deviceBox.append(o),
    {
      rig: o,
      leaf: r,
      outer: p,
      right: s,
      cast: i,
      shadeF: g,
      shadeB: h,
      rot: n,
      W: t,
      H: a,
    }
  );
}
function cameraFrom(e, t) {
  const a = holder.getBoundingClientRect(),
    n = t.w / e.w;
  return {
    tx: t.cx - a.left - n * (e.cx - a.left),
    ty: t.cy - a.top - n * (e.cy - a.top),
    k: n,
  };
}
const NOCAM = { tx: 0, ty: 0, k: 1 };
function cameraKF(e, t, a = 0.9) {
  const n = holder.getBoundingClientRect(),
    o = stage.getBoundingClientRect(),
    s = o.left + o.width / 2 - n.left,
    i = o.top + o.height / 2 - n.top,
    r = (f) => ({
      transformOrigin: "0 0",
      transform: `translate(${f.tx}px,${f.ty}px) scale(${f.k})`,
    }),
    c = { tx: (e.tx + t.tx) / 2, ty: (e.ty + t.ty) / 2, k: (e.k + t.k) / 2 },
    l = { tx: a * c.tx + (1 - a) * s, ty: a * c.ty + (1 - a) * i, k: a * c.k };
  return [r(e), { ...r(l), offset: 0.5 }, r(t)];
}
const centerOf = (e) => ({
    cx: e.left + e.width / 2,
    cy: e.top + e.height / 2,
    w: e.width,
    h: e.height,
  }),
  nextFrames = (e = 2) =>
    new Promise((t) => {
      const a = () => (--e <= 0 ? t() : requestAnimationFrame(a));
      requestAnimationFrame(a);
    });
function localRect(e, t) {
  let a = 0,
    n = 0;
  for (let o = e; o && o !== t; o = o.offsetParent)
    ((a += o.offsetLeft), (n += o.offsetTop));
  return { x: a, y: n, w: e.offsetWidth, h: e.offsetHeight };
}
function mapTo(e, t, a) {
  const n = e.style.transform;
  e.style.transform = "none";
  const o = e.getBoundingClientRect();
  e.style.transform = n;
  const s = zoomNow,
    i = a.width / (t.w * s),
    r = a.height / (t.h * s);
  return `translate(${(a.left - o.left) / s - i * t.x}px,${(a.top - o.top) / s - r * t.y}px) scale(${i},${r})`;
}
const whole = (e) => ({ x: 0, y: 0, w: e.offsetWidth, h: e.offsetHeight }),
  clipToScreen = (e, t) => {
    const a = localRect(t, e),
      n = getComputedStyle(t);
    return `inset(${a.y}px ${e.offsetWidth - a.x - a.w}px ${e.offsetHeight - a.y - a.h}px ${a.x}px round ${n.borderTopLeftRadius} ${n.borderTopRightRadius} ${n.borderBottomRightRadius} ${n.borderBottomLeftRadius})`;
  },
  frameReady = (e = 600) =>
    Promise.all(
      units.map(
        (t) =>
          new Promise((a) => {
            const n = setTimeout(a, e);
            t.frame.addEventListener(
              "load",
              () => {
                (clearTimeout(n), setTimeout(a, 40));
              },
              { once: !0 },
            );
          }),
      ),
    ),
  Rc = (e, t, a, n) => ({ left: e, top: t, width: a, height: n }),
  lerpR = (e, t, a) =>
    Rc(
      e.left + (t.left - e.left) * a,
      e.top + (t.top - e.top) * a,
      e.width + (t.width - e.width) * a,
      e.height + (t.height - e.height) * a,
    );
function foldPlan(e) {
  const t = e.rig.style.transform,
    a = e.leaf.style.transform;
  e.rig.style.transform = "none";
  const n = e.rig.getBoundingClientRect(),
    o = zoomNow,
    s = (g) =>
      Rc((g.left - n.left) / o, (g.top - n.top) / o, g.width / o, g.height / o),
    i = s($(".screen", e.right).getBoundingClientRect());
  e.leaf.style.transform = e.rot(180);
  const r = s($(".screen", e.outer).getBoundingClientRect()),
    c = s(e.outer.getBoundingClientRect());
  ((e.rig.style.transform = t), (e.leaf.style.transform = a));
  const l = i.left + i.width / 2,
    f = i.width / 2,
    m = Rc(l, i.top, i.left + i.width - l, i.height);
  return {
    R0: n,
    z: o,
    SI: i,
    SO: r,
    GO: c,
    visible: (g) => {
      if (g <= 0.5) return lerpR(r, m, easeIO(g / 0.5));
      const h = l - f * Math.cos(Math.PI * (1 - g));
      return Rc(h, i.top, i.left + i.width - h, i.height);
    },
    toScreen: (g, h = { tx: 0, ty: 0, k: 1 }) =>
      Rc(
        n.left + o * (h.tx + h.k * g.left),
        n.top + o * (h.ty + h.k * g.top),
        o * h.k * g.width,
        o * h.k * g.height,
      ),
  };
}
const rigOver = (e, t, a) => ({
    tx: (a.left - e.R0.left) / e.z,
    ty: (a.top - e.R0.top) / e.z,
    k: a.width / (e.z * t.W),
  }),
  tStr = (e) => `translate(${e.tx}px,${e.ty}px) scale(${e.k})`,
  lerpT = (e, t, a) => ({
    tx: e.tx + (t.tx - e.tx) * a,
    ty: e.ty + (t.ty - e.ty) * a,
    k: e.k + (t.k - e.k) * a,
  });
function rideKF(e, t, a, n = 16) {
  const o = [];
  for (let s = 0; s <= n; s++)
    o.push({ offset: s / n, transform: mapTo(e, t, a(s / n)) });
  return o;
}
async function foldDevice(e) {
  if (REDUCE.matches || !devEl || compareOn) {
    (e.open && (prefs.duoLand = !0), e.apply(), savePrefs(), buildDevice());
    return;
  }
  setBusy(!0);
  try {
    e.open
      ? await fold3d(!0, e)
      : (prefs.duoLand ||
          (await rotateNow({
            dir: 1,
            apply: () => {
              prefs.duoLand = !0;
            },
          }),
          await wait(60)),
        await fold3d(!1, e));
  } catch (t) {
    (console.warn(t),
      logErr?.(t, "dobra"),
      holder.getAnimations().forEach((a) => a.cancel()),
      (holder.style.transform = ""),
      document
        .querySelectorAll(".fold-rig,.old-dev,.fold3d-ghost")
        .forEach((a) => a.remove()),
      buildDevice());
  } finally {
    setBusy(!1);
  }
}
function foldIn(e, t) {
  e.classList.add("fold-in");
  for (const a of ["--tint", "--side", "--col", "--colfg", "--home"]) {
    const n = t.style.getPropertyValue(a);
    n && e.style.setProperty(a, n);
  }
}
function foldEnd(e, ...t) {
  for (const a of [e, $(".viewport", e)])
    (a.getAnimations().forEach((n) => n.cancel()),
      (a.style.transform =
        a.style.transformOrigin =
        a.style.opacity =
        a.style.filter =
        a.style.zIndex =
          ""));
  (e.classList.remove("fold-in"), t.forEach((a) => a?.remove()));
}
/* ===== Duo em 3D (plano de animações, 22/11/2026) =====
   Abre e fecha como um livro, com perspectiva de verdade e o site VIVO nas
   telas (antes eram cópias com um borrão no lugar do conteúdo):
   - tampa: o Duo fechado (aparelho de verdade) gira na dobradiça;
   - metade esquerda da tela de dentro: cópia do aberto com um segundo
     quadro do site, carregado e rolado igual antes de começar;
   - metade direita: o aparelho aberto de verdade, recortado ao meio.
   As duas faces somem de costas (backface-visibility) e escurecem pelo
   seno do ângulo. Tudo é transform 3D, na GPU. */
const FOLD3D_MS = 1000,
  FOLD_STEPS = 60,
  DUO_THICK = 26;
/* ===== Duo, refeito em 26/11/2026 =====
   1) As cópias do site que a dobra usa ficam PRONTAS antes do clique:
      com o Duo parado, montamos escondidos os aparelhos do outro estado
      (fantasmas), com o site carregado. O clique começa a mexer no mesmo
      quadro; antes, esperava até 2,4 s os sites carregarem.
   2) O aparelho de verdade do novo estado é montado invisível e carrega
      POR BAIXO durante a dobra; no fim ele toma o lugar do fantasma, que
      está na mesma pose, sem salto.
   3) A tampa tem espessura: a borda de metal é uma face em 3D
      (preserve-3d) que aparece de lado no meio do giro. Luz e sombra
      seguem o ângulo. Tudo é transform e opacity, na GPU. */
let duoWarm = null,
  duoWarmT = 0;
function ghostClass(e, t) {
  const a = e.className
    .split(/\s+/)
    .filter(
      (n) =>
        n &&
        !["unit", "old-dev", "fold-in", "open", "land", "fold3d-ghost"].includes(
          n,
        ),
    );
  return (t && a.push("open", "land"), a.push("fold3d-ghost"), a.join(" "));
}
function duoGhost3d(e, t, a) {
  const n = document.createElement("div");
  n.innerHTML = TEMPLATES.duo(t, t);
  const o = n.firstElementChild;
  o.className = ghostClass(e, t);
  for (const c of e.style)
    c.startsWith("--") && o.style.setProperty(c, e.style.getPropertyValue(c));
  (o.querySelectorAll(".dz-find").forEach((c) => c.remove()),
    (o.style.cssText +=
      ";position:absolute;left:0;top:0;visibility:hidden;contain:layout"));
  const s = document.createElement("iframe");
  ((s.tabIndex = -1),
    s.setAttribute("aria-hidden", "true"),
    (s.style.colorScheme = devDark() ? "dark" : "light"),
    $(".viewport", o)?.append(s),
    deviceBox.append(o));
  const i = { el: o, frame: s, open: t, ready: null };
  return (
    (i.ready = new Promise((c) =>
      s.addEventListener(
        "load",
        () => {
          try {
            const l = s.contentDocument,
              f = l.createElement("style");
            ((f.textContent =
              "html,html *{scrollbar-width:none!important}*::-webkit-scrollbar{width:0!important;height:0!important}"),
              (l.head || l.documentElement).append(f));
          } catch {}
          (applyScheme(i), c());
        },
        { once: !0 },
      ),
    )),
    setFrameUrl(s, a),
    sizeGhost(i),
    i
  );
}
// o mesmo cálculo do sizeFrame, para o estado do fantasma
/* mapTo sem medir de novo a cada quadro-chave: a caixa do elemento (sem
   transform) é lida uma vez; o resto é conta. Medir 180 vezes travava o
   primeiro quadro da dobra. */
function mapper(e) {
  const t = e.style.transform;
  e.style.transform = "none";
  const a = e.getBoundingClientRect(),
    n = e.offsetWidth,
    o = e.offsetHeight;
  return (
    (e.style.transform = t),
    (s) => {
      const i = zoomNow,
        r = s.width / (n * i),
        c = s.height / (o * i);
      return `translate(${(s.left - a.left) / i}px,${(s.top - a.top) / i}px) scale(${r},${c})`;
    }
  );
}
function sizeGhost(e) {
  const t = $(".viewport", e.el),
    a = e.open ? 818 : 380,
    n = t.offsetWidth || 1;
  Object.assign(e.frame.style, {
    position: "absolute",
    inset: "auto",
    left: "0",
    top: "0",
    border: "0",
    width: a + "px",
    height: Math.round(t.offsetHeight * (a / n)) + "px",
    zoom: String(1 / zoomNow),
    transform: `scale(${zoomNow})`,
    transformOrigin: "0 0",
  });
}
function syncGhost(e, t) {
  for (const a of [...e.querySelectorAll("[data-clock]")].slice(0, 1)) {
    const n = t.querySelector("[data-clock]");
    n && (n.textContent = a.textContent);
  }
  for (const a of e.style)
    a.startsWith("--") && t.style.setProperty(a, e.style.getPropertyValue(a));
  const n = [...e.querySelectorAll(".addr")];
  t.querySelectorAll(".addr").forEach((o, s) => n[s] && (o.value = n[s].value));
  for (const o of ["os-dark", "no-glare", "no-chrome"])
    t.classList.toggle(o, e.classList.contains(o));
}
function dropDuoWarm() {
  (clearTimeout(duoWarmT),
    duoWarm && (duoWarm.ghosts.forEach((e) => e.el.remove()), (duoWarm = null)));
}
// abrir: precisa de dois abertos; fechar (deitado): de um fechado e um aberto
function makeDuoWarm(e, t) {
  const a = devEl,
    n = e ? [!0, !0] : [!1, !0],
    o = n.map((s) => duoGhost3d(a, s, t));
  return {
    opening: e,
    src: t,
    ghosts: o,
    ready: Promise.all(o.map((s) => s.ready)),
  };
}
function warmDuoSoon() {
  (clearTimeout(duoWarmT),
    (duoWarmT = setTimeout(() => {
      const e = () => {
        if (
          prefs.device !== "duo" ||
          !devEl ||
          compareOn ||
          REDUCE.matches ||
          morphing ||
          document.body.classList.contains("present")
        )
          return;
        const t = !prefs.duoOpen;
        if (!t && !prefs.duoLand) return;
        const a = srcOf(units[0]);
        if (!a || a === "about:blank") return;
        (duoWarm && duoWarm.src === a && duoWarm.opening === t) ||
          (dropDuoWarm(), (duoWarm = makeDuoWarm(t, a)));
      };
      window.requestIdleCallback
        ? requestIdleCallback(e, { timeout: 1500 })
        : e();
    }, 700)));
}
function scrollRatio(e) {
  try {
    const t = e.contentWindow,
      a = t.document.documentElement.scrollHeight - t.innerHeight;
    return a > 0 ? t.scrollY / a : 0;
  } catch {
    return 0;
  }
}
function scrollToRatio(e, t) {
  try {
    const a = e.contentWindow,
      n = a.document.documentElement.scrollHeight - a.innerHeight;
    a.scrollTo(0, Math.round(n * t));
  } catch {}
}
const easeFold = (e) =>
  e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
function hinge3d(e, t, a, n) {
  const o = e.offsetHeight;
  return ` translate(${t}px,${o / 2}px) perspective(${n}px) rotateY(${a}deg) translate(${-t}px,${-o / 2}px)`;
}
/* 2.5.1: sombra e brilho no contorno do corpo (.dz-band), não na caixa do
   .dev, que tem canto reto: escurecida, a caixa aparecia como uma barra de
   canto quadrado atrás do canto arredondado da tampa. */
function onBody(e, t) {
  const a = e.querySelector(":scope > .dz-band");
  return (
    a &&
      Object.assign(t.style, {
        inset: "auto",
        left: a.offsetLeft + "px",
        top: a.offsetTop + "px",
        width: a.offsetWidth + "px",
        height: a.offsetHeight + "px",
        borderRadius: getComputedStyle(a).borderRadius,
      }),
    t
  );
}
function shade3d(e) {
  const t = document.createElement("i");
  return ((t.className = "fold3d-shade"), onBody(e, t), e.append(t), t);
}
// brilho que corre pela face conforme o ângulo
function sheen3d(e) {
  const t = document.createElement("i");
  t.className = "fold3d-sheen";
  const a = document.createElement("b");
  return (t.append(a), onBody(e, t), e.append(t), a);
}
/* borda de metal da tampa (a face da ponta solta), em 3D de verdade.
   É um irmão da tampa, no mesmo lugar dela, com a mesma transformação e
   mais "vá até a ponta e gire 90°": filho não dá, porque o .dev isola
   (isolation) e o preserve-3d achataria a borda. */
function edge3d(e) {
  const t = document.createElement("i"),
    b = e.querySelector(":scope > .dz-band"),
    r = b ? parseFloat(getComputedStyle(b).borderTopRightRadius) || 0 : 0;
  return (
    (t.className = "fold3d-edge"),
    Object.assign(t.style, {
      left: e.offsetLeft + "px",
      top: e.offsetTop + "px",
      width: DUO_THICK + "px",
      height: e.offsetHeight + "px",
      // só o trecho reto do lado: as curvas dos cantos são da própria tampa
      // (recortar, e não mudar o top, mantém a origem igual à da tampa)
      clipPath: b
        ? `inset(${b.offsetTop + r}px 0 ${e.offsetHeight - b.offsetTop - b.offsetHeight + r}px 0 round 6px)`
        : "",
      opacity: 0,
    }),
    [...e.style].forEach(
      (a) => a.startsWith("--") && t.style.setProperty(a, e.style.getPropertyValue(a)),
    ),
    e.after(t),
    t
  );
}
/* O de verdade entra com as cores do fantasma e só então recalcula as dele
   pelo site já carregado; se mudarem, a transição do CSS (0,3 s) faz a
   passagem. Ele nascia com a coluna branca (cor calculada antes de o site
   pintar) e piscava branco por um quadro no fim da dobra. */
function inheritTint(e, t) {
  const a = $(".dz-col", e),
    n = $(".dz-col", t);
  // a cópia é instantânea: com a transição, ela animava do branco velho
  n && (n.style.transition = "none");
  for (const o of ["--col", "--colfg", "--bot", "--home"]) {
    const s = e.style.getPropertyValue(o);
    s && t.style.setProperty(o, s);
  }
  (a && n && n.classList.toggle("dark", a.classList.contains("dark")),
    n && (getComputedStyle(n).backgroundColor, (n.style.transition = "")),
    requestAnimationFrame(() =>
      requestAnimationFrame(() => applyBottom(units.find((o) => o.el === t))),
    ));
}
async function fold3d(e, t) {
  const a = devEl,
    n = a.getBoundingClientRect(),
    o = units[0],
    s = srcOf(o),
    i = scrollRatio(o.frame);
  // 1) fantasmas prontos (ou feitos agora, se o site mudou)
  let r = duoWarm && duoWarm.src === s && duoWarm.opening === e ? duoWarm : null;
  ((duoWarm = null),
    clearTimeout(duoWarmT),
    r || (document.querySelectorAll("#device .fold3d-ghost").forEach((y) => y.remove()), (r = makeDuoWarm(e, s))),
    await Promise.race([r.ready, wait(900)]));
  // 2) o aparelho de verdade do novo estado, invisível, carregando por baixo
  (e && (prefs.duoLand = !0),
    (nextEntry = "none"),
    t.apply(),
    savePrefs(),
    buildDevice({ defer: !0, keepOld: !0 }));
  const c = devEl;
  ((c.style.opacity = "0"),
    (c.style.pointerEvents = "none"),
    (a.style.transformOrigin = "0 0"),
    (a.style.transform = mapTo(a, whole(a), n)));
  for (const y of r.ghosts)
    (syncGhost(a, y.el),
      sizeGhost(y),
      scrollToRatio(y.frame, i));
  const [f, m] = r.ghosts,
    // abrir: tampa = o fechado vivo; metade direita = fantasma aberto
    // fechar: tampa = fantasma fechado; metade direita = o aberto vivo
    p = e ? f.el : a,
    u = m.el,
    g = e ? a : f.el;
  for (const y of [p, u, g])
    ((y.style.transform = "none"), (y.style.transformOrigin = "0 0"));
  const h = c.getBoundingClientRect(),
    b = e ? h : n,
    v = e ? n : h,
    d = (y, x) => {
      const k = (2 * y.width) / x.width,
        w = x.width * k,
        z = x.height * k;
      return Rc(y.left - w / 2, y.top + (y.height - z) / 2, w, z);
    },
    S = e ? d(n, b) : n,
    A = e ? b : d(v, n),
    C = v.width / v.height,
    D = [],
    T = [],
    L = [],
    M = [],
    N = [],
    I = [],
    j = [],
    U = [],
    Q = [],
    J = g.offsetWidth,
    mp = mapper(p),
    mu = mapper(u),
    mg = mapper(g),
    W = FOLD_STEPS;
  for (let y = 0; y <= W; y++) {
    const x = y / W,
      k = easeFold(x),
      w = lerpR(S, A, k),
      z = Rc(w.left + w.width / 2, 0, w.width / 2, 0);
    ((z.height = z.width / C), (z.top = w.top + (w.height - z.height) / 2));
    const R = e ? -180 * k : -180 * (1 - k),
      P = 3 * w.width,
      E = w.width / p.offsetWidth,
      O = z.width / g.offsetWidth,
      B = Math.abs(Math.sin((R * Math.PI) / 180)),
      H = -R / 180;
    (D.push({
      offset: x,
      transform: mp(w),
      // 2.5.1: a metade de baixo não bate pixel a pixel com a tampa fechada
      // (sobravam cantos retos e faixas escuras em volta dela, que sumiam de
      // uma vez na troca pelo aparelho de verdade). Com a tampa quase deitada
      // ela some (fechar) ou aparece (abrir) aos poucos, escondida por baixo.
      opacity: Math.min(1, (e ? x : 1 - x) / 0.14).toFixed(3),
    }),
      T.push({
        offset: x,
        transform:
          mu(w) + hinge3d(u, u.offsetWidth / 2, R + 180, P / E),
      }),
      L.push({
        offset: x,
        transform: mg(z) + hinge3d(g, 0, R, P / O),
      }),
      Q.push({
        offset: x,
        transform: L[L.length - 1].transform + ` translate(${J}px,0) rotateY(90deg)`,
        // 2.5.1: deitada, a borda não aparece (antes era um filete à direita)
        opacity: Math.min(1, B * 2.5).toFixed(3),
      }),
      // a face escurece de lado; a de dentro um pouco menos (vira para a luz)
      M.push({ offset: x, opacity: 0.42 * B }),
      N.push({ offset: x, opacity: 0.3 * B }),
      // brilho: corre da dobradiça para a ponta enquanto a tampa sobe
      I.push({
        offset: x,
        opacity: 0.9 * B,
        transform: `translateX(${(-60 + 120 * H).toFixed(2)}%)`,
      }),
      j.push({
        offset: x,
        opacity: 0.7 * B,
        transform: `translateX(${(60 - 120 * H).toFixed(2)}%)`,
      }),
      // sombra que a tampa joga na metade de baixo, maior em pé
      U.push({ offset: x, opacity: 0.55 * Math.sin(Math.PI * H) }));
  }
  const V = shade3d(g),
    q = shade3d(u),
    F = sheen3d(g),
    G = sheen3d(u),
    K = edge3d(g),
    Y = document.createElement("i");
  K.style.transform = Q[0].transform;
  ((Y.className = "fold3d-cast"), onBody(p, Y), p.append(Y));
  ((p.style.transform = D[0].transform),
    (p.style.opacity = D[0].opacity),
    (u.style.transform = T[0].transform),
    (g.style.transform = L[0].transform),
    (p.style.clipPath = "inset(-80px -80px -80px 50%)"),
    (u.style.clipPath = "inset(-80px 50% -80px -80px)"),
    (g.style.backfaceVisibility = u.style.backfaceVisibility = "hidden"),
    (p.style.zIndex = 1),
    (u.style.zIndex = 9),
    (g.style.zIndex = 10),
    (V.style.opacity = q.style.opacity = "0"));
  // na pose inicial a tela fica igual (a tampa cobre tudo); esses dois
  // quadros servem para o navegador pintar os fantasmas antes de mexer
  for (const y of r.ghosts) y.el.style.visibility = "";
  await nextFrames(2);
  const Z = { duration: FOLD3D_MS, easing: "linear", fill: "forwards" },
    X = [
      p.animate(D, Z),
      u.animate(T, Z),
      g.animate(L, Z),
      V.animate(M, Z),
      q.animate(N, Z),
      F.animate(I, Z),
      G.animate(j, Z),
      Y.animate(U, Z),
      K.animate(Q, Z),
    ];
  (await Promise.all(X.map((y) => done(ensureEnds(y, FOLD3D_MS)))),
    // 3) o de verdade carrega agora, com o fantasma segurando a pose final
    // (carregar durante a dobra roubava quadros), e toma o lugar dele
    await Promise.race([loadFrames(), wait(2600)]),
    units.forEach((y) => scrollToRatio(y.frame, i)),
    revealNow(),
    // 2.5.1: o de verdade herda as cores do fantasma (coluna, barra de baixo);
    // nascia com a coluna branca e só depois pegava a cor do site: piscava
    inheritTint(e ? u : g, c),
    await nextFrames(1),
    // 2.5.1: os fantasmas ficam por cima por um quadro; a sombra deles somava
    // com a do de verdade (escurecia e clareava: a piscada no fim)
    [a, ...r.ghosts.map((y) => y.el)].forEach((y) =>
      y.querySelectorAll(":scope > .dz-shade").forEach((x) => (x.style.visibility = "hidden")),
    ),
    (c.style.opacity = ""),
    (c.style.pointerEvents = ""),
    await nextFrames(1),
    a.remove(),
    K.remove(),
    r.ghosts.forEach((y) => y.el.remove()),
    c.getAnimations().forEach((y) => y.cancel()));
  for (const y of [
    "transform",
    "transformOrigin",
    "clipPath",
    "backfaceVisibility",
    "zIndex",
    "opacity",
  ])
    c.style[y] = "";
  (fit(), warmDuoSoon());
}
async function unfoldDuo(e) {
  const t = devEl,
    a = t.getBoundingClientRect();
  ((prefs.duoLand = !0),
    (nextEntry = "none"),
    e.apply(),
    savePrefs(),
    buildDevice({ keepOld: !0 }));
  const n = devEl,
    o = $(".viewport", n),
    s = $(".screen", t),
    i = $(".screen", n);
  foldIn(n, t);
  const r = foldRig(t);
  r.leaf.style.transform = r.rot(180);
  const c = foldPlan(r),
    l = rigOver(c, r, n.getBoundingClientRect());
  r.rig.style.transform = tStr(l);
  const f = (d) => c.toScreen(c.visible(d), l);
  t.style.transformOrigin = n.style.transformOrigin = "0 0";
  const m = rideKF(t, localRect(s, t), f),
    p = rideKF(n, localRect(i, n), f);
  ((t.style.transform = m[0].transform),
    (t.style.clipPath = clipToScreen(t, s)),
    (n.style.transform = p[0].transform),
    (n.style.zIndex = 6),
    (o.style.opacity = 0));
  const u = cameraFrom(centerOf(c.toScreen(c.GO, l)), centerOf(a));
  ((holder.style.transformOrigin = "0 0"),
    (holder.style.transform = tStr(u)),
    await Promise.all([frameReady(600), nextFrames(2)]));
  const g = 1050,
    h = { duration: g, easing: FOLD_EASE, fill: "forwards" };
  ((holder.style.transform = ""), (holder.style.transformOrigin = ""));
  const b = holder.animate(cameraKF(u, NOCAM, 0.94), {
      duration: g,
      easing: FOLD_EASE,
    }),
    v = r.leaf.animate([{ transform: r.rot(180) }, { transform: r.rot(0) }], h);
  (t.animate(m, h),
    t.animate(
      [
        { filter: "blur(0px)", opacity: 1 },
        { filter: "blur(5px)", opacity: 1, offset: 0.14 },
        { filter: "blur(16px)", opacity: 1, offset: 0.32 },
        { filter: "blur(22px)", opacity: 0, offset: 0.66 },
        { filter: "blur(22px)", opacity: 0 },
      ],
      h,
    ),
    n.animate(p, h),
    o.animate(
      [
        { filter: "blur(22px)", opacity: 0 },
        { filter: "blur(22px)", opacity: 0, offset: 0.18 },
        { filter: "blur(16px)", opacity: 1, offset: 0.55 },
        { filter: "blur(4px)", opacity: 1, offset: 0.85 },
        { filter: "blur(0px)", opacity: 1 },
      ],
      h,
    ),
    r.cast.animate(
      [{ opacity: 0 }, { opacity: 0.5, offset: 0.38 }, { opacity: 0 }],
      h,
    ),
    r.shadeB.animate(
      [{ opacity: 0 }, { opacity: 0.7, offset: 0.5 }, { opacity: 0.7 }],
      h,
    ),
    r.shadeF.animate(
      [{ opacity: 0.75 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0 }],
      h,
    ),
    await done(v),
    await done(b),
    foldEnd(n, t, r.rig));
}
async function foldDuo(e) {
  const t = devEl,
    a = t.getBoundingClientRect();
  ((nextEntry = "none"), e.apply(), savePrefs(), buildDevice({ keepOld: !0 }));
  const n = devEl,
    o = $(".viewport", n),
    s = $(".screen", t),
    i = $(".screen", n);
  foldIn(n, t);
  const r = foldRig(t);
  ((r.leaf.style.transform = r.rot(0)), (r.rig.style.transform = "none"));
  const c = foldPlan(r),
    l = n.getBoundingClientRect(),
    f = rigOver(c, r, a),
    m = { k: l.width / (c.z * c.GO.width) };
  ((m.tx = (l.left - c.R0.left) / c.z - m.k * c.GO.left),
    (m.ty = (l.top - c.R0.top) / c.z - m.k * c.GO.top));
  const p = (y) => c.toScreen(c.visible(1 - y), lerpT(f, m, y));
  ((r.rig.style.transform = tStr(f)),
    (t.style.transformOrigin = n.style.transformOrigin = "0 0"));
  const u = rideKF(t, localRect(s, t), p),
    g = rideKF(n, localRect(i, n), p);
  ((t.style.transform = u[0].transform),
    (t.style.clipPath = clipToScreen(t, s)),
    (n.style.transform = g[0].transform),
    (n.style.zIndex = 6),
    (o.style.opacity = 0),
    await Promise.all([frameReady(600), nextFrames(2)]));
  const h = 950,
    b = { duration: h, easing: FOLD_EASE, fill: "forwards" },
    v = holder.animate(cameraKF(NOCAM, NOCAM, 0.95), {
      duration: h,
      easing: FOLD_EASE,
    }),
    d = r.leaf.animate([{ transform: r.rot(0) }, { transform: r.rot(180) }], b);
  (r.rig.animate([{ transform: tStr(f) }, { transform: tStr(m) }], b),
    t.animate(u, b),
    t.animate(
      [
        { filter: "blur(0px)", opacity: 1 },
        { filter: "blur(5px)", opacity: 1, offset: 0.12 },
        { filter: "blur(16px)", opacity: 1, offset: 0.3 },
        { filter: "blur(22px)", opacity: 0, offset: 0.62 },
        { filter: "blur(22px)", opacity: 0 },
      ],
      b,
    ),
    n.animate(g, b),
    o.animate(
      [
        { filter: "blur(22px)", opacity: 0 },
        { filter: "blur(22px)", opacity: 0, offset: 0.2 },
        { filter: "blur(16px)", opacity: 1, offset: 0.55 },
        { filter: "blur(4px)", opacity: 1, offset: 0.85 },
        { filter: "blur(0px)", opacity: 1 },
      ],
      b,
    ),
    r.cast.animate(
      [{ opacity: 0 }, { opacity: 0.5, offset: 0.62 }, { opacity: 0 }],
      b,
    ),
    r.shadeF.animate(
      [{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0.75 }],
      b,
    ),
    r.shadeB.animate(
      [{ opacity: 0.7 }, { opacity: 0.7, offset: 0.5 }, { opacity: 0 }],
      b,
    ),
    await done(d),
    await done(v),
    foldEnd(n, t, r.rig));
}
function shutter() {
  if (REDUCE.matches || !devEl) return;
  const e = document.createElement("i");
  ((e.className = "shutter"),
    holder.append(e),
    e
      .animate(
        [{ opacity: 0 }, { opacity: 0.85, offset: 0.15 }, { opacity: 0 }],
        { duration: 520, easing: EASE_OUT },
      )
      .finished.then(
        () => e.remove(),
        () => e.remove(),
      ),
    holder.animate(
      [{ scale: 1 }, { scale: 0.985, offset: 0.2 }, { scale: 1 }],
      { duration: 420, easing: EASE_OUT },
    ));
}
function revealFrame(e) {
  e.style.opacity === "0" &&
    ((e.style.opacity = ""),
    REDUCE.matches ||
      e.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 180,
        easing: EASE_OUT,
      }));
}
async function switchDevice(e) {
  if (e !== prefs.device && d3Active()) closeDuo3d(!0);
  if (morphing) {
    // durante uma troca, guarda só o último pedido
    switchQueue = () => switchDevice(e);
    return;
  }
  if (e !== prefs.device)
    return crossfade(() => {
      prefs.device = e;
    });
}
function cycleModel() {
  const e = prefs.device;
  if (!MODELS[e]) return;
  if (morphing) {
    switchQueue = cycleModel;
    return;
  }
  const t = Object.keys(MODELS[e]),
    a = t[(t.indexOf(modelId(e)) + 1) % t.length],
    n = () => {
      prefs.model = { ...(prefs.model || {}), [e]: a };
    };
  // iPhone Pro e Pro Max são o mesmo desenho em outra escala: troca no lugar
  if (e === "iphone" && devEl && !compareOn) return resizeModel(n);
  return crossfade(n);
}
/* Pro ↔ Pro Max sem remontar nem recarregar: o site só ganha largura
   (402 ↔ 440 pt) e se reorganiza ao vivo. Se o tamanho na tela muda
   (zoom fixo), o aparelho cresce/encolhe (300 ms, EASE_IO); o salto do
   layout do site é disfarçado por um desfoque curto. */
function resizeModel(e) {
  (flipHolder(
    () => {
      (e(),
        savePrefs(),
        devEl.classList.toggle("max", modelId("iphone") === "max"),
        syncControls(),
        fit(),
        units.forEach((t) => (t.frame.title = "Site no " + devName("iphone"))));
    },
    300,
    EASE_IO,
  ),
    softReflow());
}
/* Troca de aparelho (e de modelo) sem apagar a tela.
   O aparelho velho fica ACESO, com o site vivo, enquanto o novo é montado
   invisível e o site dele carrega. Só então os dois cruzam juntos: o velho
   some (180 ms) e o novo entra (260 ms). Recarregar o site no meio da
   animação era o que travava; apagar a tela era o que parecia defeito.
   Cliques durante a troca entram na fila e vale o último. */
let switchQueue = null;
async function crossfade(e) {
  const t = devEl;
  if (!t || REDUCE.matches || compareOn) {
    (e(), savePrefs(), buildDevice());
    return;
  }
  setBusy(!0);
  try {
    const a = t.getBoundingClientRect();
    (e(),
      savePrefs(),
      (nextEntry = "none"),
      buildDevice({ defer: !0, keepOld: !0 }));
    const n = devEl;
    // o velho continua exatamente onde estava, mesmo com o zoom novo
    ((t.style.transformOrigin = "0 0"),
      (t.style.transform = mapTo(t, whole(t), a)),
      (n.style.opacity = "0"));
    /* 2.5.0: sai um, entra o outro. Antes os dois ficavam meio transparentes
       ao mesmo tempo (o velho por cima, z-index 8) e o aparelho velho virava
       uma caixa cinza atrás do novo, a "hitbox". Agora o velho sai na hora do
       clique, sem blur (blur em elemento grande engasga), e o novo entra POR
       CIMA, opaco quase de imediato, com a mola. */
    const o = t.offsetWidth / 2,
      s = t.offsetHeight / 2,
      i = t.style.transform;
    ((t.style.zIndex = "0"), (n.style.zIndex = "9"));
    // 2.6.0: o velho fica aceso, com o site vivo, enquanto o site novo carrega
    // (antes ele sumia no clique e o palco ficava vazio até o carregamento).
    // No clique ele recua de leve (resposta imediata, sem apagar); carregado o
    // novo, o velho sai e o novo entra por cima, opaco em 100 ms.
    const at = (k) => `${i} translate(${o}px,${s}px) scale(${k}) translate(${-o}px,${-s}px)`,
      press = t.animate([{ transform: i }, { transform: at(0.985) }], {
        duration: 160,
        easing: EASE_OUT,
        fill: "forwards",
      });
    await Promise.race([loadFrames(), wait(1200)]);
    // a cor do site (theme-color) entra antes de o novo aparecer; antes ela
    // chegava 60 ms depois do carregamento e a barra mudava de tom na tela
    units.forEach((u) => {
      try {
        applyTint(readTint(u.frame.contentDocument), u);
      } catch {}
    });
    // e a transição de cor da barra (0,25 s) termina já, ainda invisível
    n.getAnimations({ subtree: !0 }).forEach(
      (u) => typeof CSSTransition < "u" && u instanceof CSSTransition && u.finish(),
    );
    const r = t.animate(
      [
        { opacity: 1, transform: at(0.985) },
        { opacity: 0, transform: at(0.965) },
      ],
      { duration: 180, easing: EASE_OUT, fill: "forwards" },
    );
    press.cancel();
    (await wait(40),
      revealNow(),
      await nextFrames(1),
      (n.style.opacity = ""));
    const c = n.animate(
        [
          { transform: "scale(.965)", transformOrigin: "50% 50%" },
          { transform: "none", transformOrigin: "50% 50%" },
        ],
        { duration: 560, easing: SPRING },
      ),
      l = n.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 100,
        easing: EASE_OUT,
      });
    (await done(r), t.remove(), await done(c), await done(l), (n.style.zIndex = ""));
  } catch (a) {
    (console.warn(a),
      logErr?.(a, "troca"),
      document.querySelectorAll("#device .old-dev").forEach((n) => n.remove()),
      devEl && ((devEl.style.opacity = ""), (devEl.style.zIndex = "")));
  } finally {
    setBusy(!1);
  }
  if (switchQueue) {
    const a = switchQueue;
    ((switchQueue = null), a());
  }
}
function loadFrames(e = 1800) {
  return Promise.all(
    units.map(
      (t) =>
        new Promise((a) => {
          if (!t.pendingSrc) return a();
          const n = setTimeout(a, e);
          (t.frame.addEventListener(
            "load",
            () => {
              (clearTimeout(n), setTimeout(a, 60));
            },
            { once: !0 },
          ),
            setFrameUrl(t.frame, t.pendingSrc),
            (t.pendingSrc = null));
        }),
    ),
  );
}
function animateSoon(e, t, a) {
  const n = t[0];
  return (
    "opacity" in n && (e.style.opacity = n.opacity),
    "transform" in n && (e.style.transform = n.transform),
    "transformOrigin" in n && (e.style.transformOrigin = n.transformOrigin),
    new Promise((o) =>
      requestAnimationFrame(() => {
        ((e.style.opacity = ""),
          (e.style.transform = ""),
          (e.style.transformOrigin = ""),
          o(e.animate(t, a)));
      }),
    )
  );
}
const barItems = () =>
  [...document.querySelectorAll(".bar > :not(.sep), .bar__end > *")].filter(
    (e) => e.offsetParent,
  );
function barSnap() {
  const e = new Map();
  for (const t of barItems()) e.set(t, t.getBoundingClientRect());
  return e;
}
function barFlip(e, dur = 380, ease = "cubic-bezier(.3,0,.2,1)") {
  if (!(REDUCE.matches || !e))
    for (const t of barItems()) {
      const a = e.get(t),
        n = t.getBoundingClientRect();
      if (!a) {
        t.animate(
          [
            { opacity: 0, transform: "scale(.9)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 320, easing: EASE_OUT },
        );
        continue;
      }
      const o = a.left - n.left;
      Math.abs(o) < 0.5 ||
        t.animate(
          [{ transform: `translateX(${o}px)` }, { transform: "none" }],
          { duration: dur, easing: ease },
        );
    }
}
function buildDevice({ defer: e = !1, keepOld: t = !1 } = {}) {
  // fantasmas da dobra do Duo valem só para o aparelho que os fez
  dropDuoWarm();
  const a = barSnap(),
    n = units.map((u) => {
      let g = null;
      try {
        const h = u.frame.contentWindow,
          b = h.document.documentElement.scrollHeight - h.innerHeight;
        h.scrollY > 0 && b > 0 && (g = h.scrollY / b);
      } catch {}
      return { src: srcOf(u), ratio: g, hist: u.hist };
    }),
    o = prefs.device,
    s = DEVICES[o];
  (t && devEl
    ? (devEl.classList.add("old-dev"),
      devEl.classList.remove("unit"),
      deviceBox.insertAdjacentHTML("afterbegin", TEMPLATES[o]()))
    : (deviceBox.innerHTML = TEMPLATES[o]()),
    (devEl = deviceBox.firstElementChild));
  const i = nextEntry;
  ((nextEntry = null),
    i === "none" ||
      REDUCE.matches ||
      (i && i.kf
        ? animateSoon(devEl, i.kf, {
            duration: i.ms || 460,
            easing: EASE_OUT,
          })
        : animateSoon(
            devEl,
            [
              { opacity: 0, transform: "translateY(8px) scale(.98)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 300, easing: EASE_OUT },
          )),
    o === "ipad" && devEl.classList.toggle("land", !!prefs.ipadLand));
  const r = finishesOf(o),
    c = finishKey(o),
    l = Object.keys(r),
    f = r[prefs.finish[c]] ? prefs.finish[c] : l[0];
  ((prefs.finish[c] = f),
    setFinish(o, r[f]),
    devEl.classList.toggle("no-chrome", !prefs.chrome),
    devEl.classList.toggle("no-glare", !prefs.glare),
    devEl.classList.toggle("os-dark", devDark()),
    (units = (
      devEl.classList.contains("unit")
        ? [devEl]
        : [...devEl.querySelectorAll(".unit")]
    ).map((u, g) => {
      const h = n[g] || n[0],
        b = {
          el: u,
          frame: document.createElement("iframe"),
          hist: h?.hist || { list: [], i: -1, moving: !1 },
          tint: null,
          restore: h?.ratio != null ? { ratio: h.ratio } : null,
        };
      (direct ||
        b.frame.setAttribute(
          "allow",
          "autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture",
        ),
        (b.frame.style.colorScheme = devDark() ? "dark" : "light"),
        (b.frame.title = "Site no " + devName(o)),
        (b.frame.style.opacity = "0"),
        b.frame.addEventListener("load", () => {
          (prefs.device === "duo" && warmDuoSoon(),
            revealFrame(b.frame),
            onFrameLoad(b),
            hookLoupe(b),
            (siteIssues = []),
            setTimeout(() => checkSite(b), 1800));
          try {
            b.frame.contentWindow.addEventListener("wheel", pauseAuto, {
              passive: !0,
            });
          } catch {}
        }),
        $(".viewport", u).append(b.frame),
        u.addEventListener("pointerdown", () => focusUnit(b)));
      const v = h?.src && h.src !== "about:blank" ? h.src : startUrl();
      return (e ? (b.pendingSrc = v) : setFrameUrl(b.frame, v), b);
    })),
    focusUnit(units[0]));
  const p = $("#swatches");
  p.innerHTML = "";
  for (const u of l) {
    const g = document.createElement("button");
    ((g.type = "button"),
      (g.title = u),
      g.style.setProperty("--c", r[u].swatch),
      g.classList.toggle("on", u === f),
      (g.onclick = () => {
        ((prefs.finish[c] = u),
          savePrefs(),
          setFinish(o, r[u]),
          [...p.children].forEach((h) => h.classList.toggle("on", h === g)),
          ($("#swName").textContent = u));
      }),
      p.append(g));
  }
  (($("#swName").textContent = f),
    syncControls(),
    barFlip(a),
    tickClock(),
    units.forEach((u) => applyTint(null, u)),
    updateAddr(),
    fit());
}
function syncControls() {
  const e = prefs.device;
  document.querySelectorAll("#deviceSeg button").forEach((r) => {
    const c = r.dataset.device === e;
    (r.classList.toggle("on", c), r.setAttribute("aria-checked", c));
  });
  const t = $("#rotateBtn"),
    a = $("#foldBtn");
  ((t.hidden = !(
    e === "ipad" ||
    e === "iphone" ||
    e === "android" ||
    (e === "duo" && prefs.duoOpen)
  )),
    devEl.style.setProperty("--mz", String(modelZoom(e))));
  const n = $("#scaleBtn");
  if (((n.hidden = !DESK[e]), DESK[e])) {
    const [r, c] = deskRes(e);
    (n.classList.toggle("on", r !== DESK[e].screen),
      (n.querySelector("span").textContent = r + " \xB7 " + c));
  }
  (devEl.style.setProperty(
    "--ui",
    DESK[e] ? String(DESK[e].screen / deskRes(e)[0]) : "1",
  ),
    (t.title =
      e === "duo"
        ? "Girar o iPhone Duo aberto (em p\xE9 / deitado)"
        : e === "iphone"
          ? "Girar o iPhone (em p\xE9 / deitado)"
          : e === "android"
            ? "Girar o Android (em p\xE9 / deitado)"
            : "Girar o iPad mini"));
  const o = !!prefs[landKey(e)];
  (t.classList.toggle("land", o),
    (t.querySelector("span").textContent = o ? "Deitado" : "Em p\xE9"),
    (a.hidden = e !== "duo"),
    ($("#d3Btn").hidden = e !== "duo"));
  const s = $("#modelBtn");
  ((s.hidden = !MODELS[e]),
    MODELS[e] &&
      ((s.querySelector("span").textContent = model(e).short),
      (s.title =
        "Modelo: " +
        Object.values(MODELS[e])
          .map((r) => r.short)
          .join(" ou "))));
  const i = $("#sizeBtn");
  ((i.hidden = e !== "livre"),
    e === "livre" &&
      (i.querySelector("span").textContent = freeSize().join(" \xD7 ")),
    ($("#zoomScreen").hidden = !BIG.has(e)),
    a.classList.toggle("opened", !!prefs.duoOpen),
    (a.querySelector("span").textContent = prefs.duoOpen
      ? "Aberto"
      : "Fechado"),
    d3Active() && syncD3());
}
const SCHEME_ORIG = new WeakMap();
function applyScheme(e) {
  const t = devDark();
  e.frame.style.colorScheme = t ? "dark" : "light";
  let a;
  try {
    ((a = e.frame.contentWindow), a.document.documentElement);
  } catch {
    return;
  }
  if (!a) return;
  const n = t ? "dark" : "light",
    o = (i) => {
      for (const r of i) {
        const c = r.media;
        if (c && c.mediaText !== void 0) {
          SCHEME_ORIG.has(r) || SCHEME_ORIG.set(r, c.mediaText);
          const l = SCHEME_ORIG.get(r);
          /prefers-color-scheme/i.test(l) &&
            (c.mediaText = l.replace(
              /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi,
              (f, m) =>
                m.toLowerCase() === n ? "(min-width: 0px)" : "(max-width: 0px)",
            ));
        }
        try {
          r.cssRules && o(r.cssRules);
        } catch {}
      }
    },
    s = a.matchMedia("(prefers-color-scheme: dark)").matches === t;
  for (const i of a.document.styleSheets)
    try {
      if (s && !SCHEME_ORIG.has(i)) continue;
      SCHEME_ORIG.has(i) || SCHEME_ORIG.set(i, i.media.mediaText);
      const r = SCHEME_ORIG.get(i);
      (/prefers-color-scheme/i.test(r) &&
        (i.media.mediaText = s
          ? r
          : r.replace(
              /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi,
              (c, l) =>
                l.toLowerCase() === n ? "(min-width: 0px)" : "(max-width: 0px)",
            )),
        o(i.cssRules));
    } catch {}
}
function setDark() {
  (document.body.classList.toggle("dark", !!prefs.dark),
    devEl?.classList.toggle("os-dark", devDark()),
    syncTheme());
  for (const e of units)
    (applyScheme(e),
      setTimeout(() => {
        try {
          applyTint(readTint(e.frame.contentDocument), e);
        } catch {
          applyTint(null, e);
        }
      }, 80));
}
function setFinish(e, t) {
  for (const [a, n] of Object.entries(finishVars(e, t)))
    devEl.style.setProperty(a, n);
  e === "duo" && d3?.setFinish(t);
  motor3d?.sincronizar();
}
function startUrl() {
  return (
    external ||
    (active && !active.needsPermission
      ? siteUrl(active, active.start || active.pages[0] || "")
      : "inicio.html" +
        (active?.needsPermission
          ? "?reabrir=" + encodeURIComponent(active.name)
          : ""))
  );
}
const siteUrl = (e, t) =>
  SITE + e.id + "/" + t.split("/").map(encodeURIComponent).join("/");
let zoomNow = 1;
function fit() {
  if (!devEl) return;
  const [e, t] = devSize(),
    a = getComputedStyle(stage),
    n =
      stage.clientWidth -
      parseFloat(a.paddingLeft) -
      parseFloat(a.paddingRight),
    o =
      stage.clientHeight -
      parseFloat(a.paddingTop) -
      parseFloat(a.paddingBottom);
  fitScale = Math.max(0.05, Math.min(n / e, o / t));
  const s = screenBox();
  let i = s
    ? Math.min(n / s.w, o / s.h)
    : prefs.zoom === "fit" || prefs.zoom === "screen"
      ? fitScale
      : prefs.zoom;
  const r = VPW();
  if (
    ((i = Math.max(1, Math.floor(i * r)) / r),
    (zoomNow = i),
    (deviceBox.style.zoom = i),
    deviceBox.style.setProperty(
      "--hp",
      (1 / i / (window.devicePixelRatio || 1)).toFixed(4) + "px",
    ),
    (holder.style.width = Math.ceil(e * i) + "px"),
    (holder.style.height = Math.ceil(t * i) + "px"),
    units.forEach(sizeFrame),
    ($("#zoomFit").textContent =
      prefs.zoom === "fit" || s ? "Ajustar" : Math.round(i * 100) + "%"),
    $("#zoomFit").classList.toggle(
      "on",
      prefs.zoom === "fit" || (prefs.zoom === "screen" && !s),
    ),
    $("#zoomScreen").classList.toggle("on", !!s),
    stage.classList.toggle("pannable", e * i > n + 1 || t * i > o + 1),
    s)
  ) {
    const c = stage.getBoundingClientRect(),
      l = $(".screen", focused.el).getBoundingClientRect();
    ((stage.scrollLeft +=
      l.left + l.width / 2 - (c.left + parseFloat(a.paddingLeft) + n / 2)),
      (stage.scrollTop +=
        l.top + l.height / 2 - (c.top + parseFloat(a.paddingTop) + o / 2)));
  }
  updateReadout();
}
const BIG = new Set(["imac", "mac", "macbook"]);
function screenBox() {
  if (prefs.zoom !== "screen" || !BIG.has(prefs.device) || !focused)
    return null;
  const e = $(".screen", focused.el);
  let t = 0,
    a = 0;
  for (let n = e; n && n !== devEl; n = n.offsetParent)
    ((t += n.offsetLeft), (a += n.offsetTop));
  return { x: t, y: a, w: e.offsetWidth, h: e.offsetHeight };
}
let fitScale = 1;
const ZSTEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3];
function setZoom(e, t, a) {
  const n = stage.getBoundingClientRect(),
    o = n.left + n.width / 2,
    s = n.top + n.height / 2,
    i = holder.getBoundingClientRect(),
    r = zoomNow;
  let c = t,
    l = a,
    f = !1;
  if (t == null)
    if ((prefs.zoom === "fit" || prefs.zoom === "screen") && focused) {
      const b = $(".screen", focused.el).getBoundingClientRect();
      ((c = b.left + b.width / 2), (l = b.top + b.height / 2), (f = !0));
    } else ((c = o), (l = s));
  const m = (c - i.left) / r,
    p = (l - i.top) / r;
  if (
    (e !== "fit" &&
      e !== "screen" &&
      ((e = Math.min(3, Math.max(0.1, e))),
      e <= fitScale * 1.001 && (e = "fit")),
    e === "fit" && stage.scrollTo(0, 0),
    (prefs.zoom = e),
    savePrefs(),
    fit(),
    e === "fit" || e === "screen")
  )
    return;
  const u = holder.getBoundingClientRect(),
    g = f ? o : c,
    h = f ? s : l;
  ((stage.scrollLeft += u.left + m * zoomNow - g),
    (stage.scrollTop += u.top + p * zoomNow - h));
}
function zoomStep(e) {
  const t = zoomNow,
    a =
      e > 0
        ? ZSTEPS.find((n) => n > t * 1.01)
        : [...ZSTEPS].reverse().find((n) => n < t * 0.99);
  flipHolder(() => setZoom(a ?? (e > 0 ? 3 : "fit")), 300);
}
function wheelZoom(e, t, a) {
  return e.ctrlKey || e.metaKey
    ? (e.preventDefault(),
      setZoom(
        zoomNow * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018)),
        t,
        a,
      ),
      !0)
    : !1;
}
stage.addEventListener("wheel", (e) => wheelZoom(e, e.clientX, e.clientY), {
  passive: !1,
});
let pan = null;
(stage.addEventListener("pointerdown", (e) => {
  if (!stage.classList.contains("pannable")) return;
  // a alça da tampa do MacBook no motor (.motor-alca) arrasta a tampa, não o palco
  const t = e.target.closest(".screen, button, input, .motor-alca");
  (e.button === 1 || (e.button === 0 && !t)) &&
    ((pan = {
      x: e.clientX,
      y: e.clientY,
      l: stage.scrollLeft,
      t: stage.scrollTop,
    }),
    stage.classList.add("panning"),
    stage.setPointerCapture(e.pointerId),
    e.preventDefault());
}),
  stage.addEventListener("pointermove", (e) => {
    pan &&
      ((stage.scrollLeft = pan.l - (e.clientX - pan.x)),
      (stage.scrollTop = pan.t - (e.clientY - pan.y)));
  }));
const endPan = () => {
  ((pan = null), stage.classList.remove("panning"));
};
(stage.addEventListener("pointerup", endPan),
  stage.addEventListener("pointercancel", endPan));
function sizeFrame(e) {
  const t = $(".viewport", e.el),
    a = VP(),
    n = VPW() / a,
    o = Math.round(t.offsetHeight * (a / t.offsetWidth));
  Object.assign(e.frame.style, {
    position: "absolute",
    inset: "auto",
    left: "0",
    top: "0",
    width: a + "px",
    height: o + "px",
    zoom: String(1 / (zoomNow * (e.el.closest(".compare") ? 1 : modelZoom()))),
    transform: `scale(${zoomNow * n})`,
    transformOrigin: "0 0",
  });
}
let siteIssues = [];
function checkSite(e) {
  if (e !== focused) return;
  let t, a;
  try {
    ((t = e.frame.contentWindow), (a = e.frame.contentDocument), a.body);
  } catch {
    ((siteIssues = []), updateReadout());
    return;
  }
  const n = [],
    o = a.documentElement.scrollWidth,
    s = t.innerWidth;
  if (o > s + 1) {
    let r = "";
    for (const c of a.body.querySelectorAll("*")) {
      const l = c.getBoundingClientRect();
      if (
        l.right > s + 1 &&
        l.width > 0 &&
        t.getComputedStyle(c).position !== "fixed"
      ) {
        r =
          c.tagName.toLowerCase() +
          (c.id ? "#" + c.id : c.classList[0] ? "." + c.classList[0] : "");
        break;
      }
    }
    n.push(
      `A p\xE1gina tem ${o - s} pt a mais que a tela e rola para o lado${r ? ` (come\xE7a em <code>${esc(r)}</code>)` : ""}.`,
    );
  }
  const i = [...a.images].filter(
    (r) => r.complete && r.currentSrc && !r.naturalWidth,
  );
  i.length &&
    n.push(
      `${i.length} ${i.length > 1 ? "imagens n\xE3o carregaram" : "imagem n\xE3o carregou"}: <code>${esc(i[0].getAttribute("src") || "")}</code>${i.length > 1 ? " e outras" : ""}.`,
    );
  try {
    const r = new Set();
    (a.fonts.forEach((c) => {
      c.status === "error" && r.add(c.family.replace(/["']/g, ""));
    }),
      r.size &&
        n.push(`Fonte que n\xE3o carregou: <b>${esc([...r].join(", "))}</b>.`));
  } catch {}
  ((siteIssues = n), updateReadout());
}
$("#readout").addEventListener("click", () => {
  siteIssues.length &&
    note("<b>Checagem do site</b><br>" + siteIssues.join("<br>"), 1e4);
});
function updateReadout() {
  let e, t;
  try {
    ((e = frame.contentWindow.innerWidth),
      (t = frame.contentWindow.innerHeight));
  } catch {}
  if (!e && focused) {
    const n = $(".viewport", focused.el);
    ((e = n.offsetWidth), (t = n.offsetHeight));
  }
  const a =
    prefs.device === "duo"
      ? prefs.duoOpen
        ? prefs.duoLand
          ? " aberto, deitado"
          : " aberto"
        : " fechado"
      : isLand()
        ? " deitado"
        : "";
  (($("#readout").innerHTML =
    `<b>${devName()}${a}</b> ${e} \xD7 ${t} pt \xB7 ${Math.round(zoomNow * 100)}%` +
    (siteIssues.length
      ? `<span class="issues" title="Clique para ver">\u26A0 ${siteIssues.length} ${siteIssues.length > 1 ? "avisos" : "aviso"}</span>`
      : "")),
    $("#readout").classList.toggle("has-issues", siteIssues.length > 0));
}
(window.addEventListener("resize", fit),
  new ResizeObserver(fit).observe(stage));
function tickClock() {
  const e = new Date(),
    t = e.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    a = e.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
    n = e.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
    o = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  (document
    .querySelectorAll('[data-clock="ios"]')
    .forEach((s) => (s.textContent = t)),
    document
      .querySelectorAll('[data-clock="mac"]')
      .forEach((s) => (s.textContent = `${o(a)} ${e.getDate()} de ${n}  ${t}`)),
    document
      .querySelectorAll('[data-clock="ipad"]')
      .forEach(
        (s) =>
          (s.innerHTML = `${t}<span>${o(a)} ${e.getDate()} de ${n}</span>`),
      ));
}
setInterval(tickClock, 15e3);
let lastTint = null;
const parseColor = (e) => {
  const t = e && e.match(/rgba?\(([^)]+)\)/);
  if (t) {
    const n = t[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
  }
  const a = e && e.match(/color\(srgb\s+([^)]+)\)/);
  if (a) {
    const n = a[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    return {
      r: Math.round(n[0] * 255),
      g: Math.round(n[1] * 255),
      b: Math.round(n[2] * 255),
      a: n[3] ?? 1,
    };
  }
  if (e && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.trim())) {
    let n = e.trim().slice(1);
    n.length === 3 && (n = [...n].map((s) => s + s).join(""));
    const o = parseInt(n, 16);
    return { r: o >> 16, g: (o >> 8) & 255, b: o & 255, a: 1 };
  }
  return null;
};
function readTint(e) {
  try {
    const t = [...e.querySelectorAll('meta[name="theme-color"]')].find(
      (a) => !a.media || e.defaultView.matchMedia(a.media).matches,
    );
    if (t) {
      const a = e.createElement("i");
      ((a.style.color = t.content), e.body.append(a));
      const n = parseColor(e.defaultView.getComputedStyle(a).color);
      if ((a.remove(), n)) return n;
    }
    return prefs.device === "android"
      ? devDark()
        ? { r: 31, g: 31, b: 31, a: 1 }
        : { r: 255, g: 255, b: 255, a: 1 }
      : colorAt(e, 2);
  } catch {}
  return { r: 255, g: 255, b: 255, a: 1 };
}
const colorAt = (e, t) => colorAtX(e, e.documentElement.clientWidth / 2, t);
function colorAtX(e, t, a) {
  try {
    const n = e.elementFromPoint(t, a);
    for (let o = n; o; o = o.parentElement) {
      const s = parseColor(e.defaultView.getComputedStyle(o).backgroundColor);
      if (s && s.a > 0.5) return s;
    }
    for (const o of [e.body, e.documentElement]) {
      const s =
        o && parseColor(e.defaultView.getComputedStyle(o).backgroundColor);
      if (s && s.a > 0.5) return s;
    }
  } catch {}
  return devDark()
    ? { r: 28, g: 28, b: 30, a: 1 }
    : { r: 255, g: 255, b: 255, a: 1 };
}
const isDark = (e) => (0.2126 * e.r + 0.7152 * e.g + 0.0722 * e.b) / 255 < 0.55;
function hexDark(e) {
  const t = parseInt(String(e).replace("#", ""), 16);
  return isDark({ r: t >> 16, g: (t >> 8) & 255, b: t & 255 });
}
function applyBottom(e = focused) {
  if (!e || !isTouch(prefs.device)) return;
  let t = devDark() ? { r: 28, g: 28, b: 30 } : { r: 255, g: 255, b: 255 };
  try {
    const n = e.frame.contentDocument;
    n && (t = colorAt(n, n.documentElement.clientHeight - 3));
  } catch {}
  const a = isDark(t);
  if (
    (e.el.style.setProperty("--bot", `rgb(${t.r},${t.g},${t.b})`),
    $(".dz-col", e.el))
  ) {
    let n = t;
    try {
      const s = e.frame.contentDocument;
      s &&
        (n = colorAtX(
          s,
          s.documentElement.clientWidth - 2,
          s.documentElement.clientHeight / 2,
        ));
    } catch {}
    const o = isDark(n);
    (e.el.style.setProperty("--col", `rgb(${n.r},${n.g},${n.b})`),
      e.el.style.setProperty("--colfg", o ? "#fff" : "#000"),
      $(".dz-col", e.el).classList.toggle("dark", o));
  }
  ($(".ios-safari", e.el)?.classList.toggle("dark", a),
    e.el.style.setProperty(
      "--home",
      a ? "rgba(255,255,255,.92)" : "rgba(0,0,0,.92)",
    ));
}
function applyTint(e, t = focused) {
  if (!t) return;
  ((t.tint = e),
    (e =
      e ||
      (devDark() ? { r: 28, g: 28, b: 30 } : { r: 255, g: 255, b: 255 })));
  const a = isDark(e);
  t.el.style.setProperty("--tint", `rgb(${e.r},${e.g},${e.b})`);
  let n = devDark() ? { r: 28, g: 28, b: 30 } : { r: 255, g: 255, b: 255 };
  try {
    const o = t.frame.contentDocument,
      s = o.defaultView;
    for (const i of [o.body, o.documentElement]) {
      const r = i && parseColor(s.getComputedStyle(i).backgroundColor);
      if (r && r.a > 0.5) {
        n = r;
        break;
      }
    }
  } catch {}
  (t.el.style.setProperty("--side", `rgb(${n.r},${n.g},${n.b})`),
    $(".saf-mac", t.el)?.classList.toggle("dark", a),
    t.el.style.setProperty(
      "--fg",
      $(".saf-mac", t.el)
        ? a
          ? "rgba(255,255,255,.88)"
          : "#3a3a3c"
        : a
          ? "#fff"
          : "#000",
    ));
  for (const o of [
    ".ios-status",
    ".ipad-status",
    ".and-status",
    ".and-chrome",
    ".sbr-bar",
  ])
    $(o, t.el)?.style.setProperty("--fg", a ? "#fff" : "#1f1f1f");
  ($(".and-chrome", t.el)?.classList.toggle("dark", a), applyBottom(t));
}
function framePath(e = focused) {
  const t = srcOf(e) || "";
  try {
    const a = new URL(t, location.href);
    if (a.origin === location.origin && a.pathname.startsWith(SITE)) {
      const n = decodeURIComponent(a.pathname.slice(SITE.length));
      return {
        site: !0,
        path: n.slice(n.indexOf("/") + 1) + a.search + a.hash,
      };
    }
    return a.origin === location.origin
      ? { site: !1, app: !0 }
      : { site: !1, url: a };
  } catch {
    return { site: !1 };
  }
}
function updateAddr() {
  if (!devEl) return;
  for (const a of units) {
    const n = framePath(a);
    let o = "",
      s = "";
    (n.site && active
      ? ((o = active.domain),
        (s =
          active.domain + "/" + n.path.replace(/(^|\/)index\.html?$/i, "$1")))
      : n.url
        ? ((o = n.url.host), (s = n.url.href.replace(/^https?:\/\//, "")))
        : ((o = "GR Frames"), (s = "")),
      a.el.querySelectorAll(".addr").forEach((i) => {
        document.activeElement !== i &&
          ((i.value = o),
          (i.dataset.long = s),
          (i.placeholder = "Endere\xE7o"));
      }));
  }
  const e = framePath();
  let t = e.site ? e.path.split(/[?#]/)[0] : null;
  (t != null && (t === "" || t.endsWith("/")) && (t += "index.html"),
    document
      .querySelectorAll("#pages button")
      .forEach((a) => a.classList.toggle("on", a.dataset.path === t)));
}
function go(e, t = focused) {
  if (((e = e.trim()), !!e)) {
    if (
      /^(https?:)?\/\//i.test(e) ||
      /^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?/i.test(e)
    ) {
      openExternal(e);
      return;
    }
    if (active && !active.needsPermission) {
      let a = e;
      const n = active.domain.toLowerCase();
      a.toLowerCase().startsWith(n) && (a = a.slice(n.length));
      const o = a.match(/^([^?#]*)(.*)$/);
      nav(siteUrl(active, o[1].replace(/^\/+/, "")) + o[2], t);
      return;
    }
    openExternal(e);
  }
}
function openExternal(e) {
  let t = e.trim();
  (/^https?:\/\//i.test(t) ||
    (t =
      (/^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/i.test(t)
        ? "http://"
        : "https://") + t.replace(/^\/\//, "")),
    (external = t),
    (active = null),
    (prefs.last = { url: t }),
    savePrefs(),
    renderProject(),
    units.forEach((a) => {
      ((a.hist = { list: [], i: -1, moving: !1 }),
        nav(t, a),
        applyTint(null, a));
    }),
    updateAddr());
}
(deviceBox.addEventListener("click", (e) => {
  const t = e.target.closest("[data-menu]");
  if (t) {
    const o = unitOf(t);
    (focusUnit(o), openMenu(t.dataset.menu, o, t));
    return;
  }
  const a = e.target.closest("[data-act]");
  if (!a) return;
  const n = unitOf(a);
  (focusUnit(n),
    MENU_ACTS.has(a.dataset.act)
      ? openMenu(a.dataset.act, n, a)
      : (closeMenu(), act(a.dataset.act, n)));
}),
  deviceBox.addEventListener("focusin", (e) => {
    if (e.target.classList.contains("addr")) {
      const t = e.target;
      (focusUnit(unitOf(t)),
        (t.value = t.dataset.long || t.value),
        requestAnimationFrame(() => t.select()));
    }
  }),
  deviceBox.addEventListener("focusout", (e) => {
    e.target.classList.contains("addr") &&
      (setTimeout(updateAddr, 0),
      unitOf(e.target)?.el.classList.remove("finding"));
  }),
  deviceBox.addEventListener("keydown", (e) => {
    e.target.classList.contains("addr") &&
      (e.key === "Enter" &&
        (e.preventDefault(),
        go(e.target.value, unitOf(e.target)),
        e.target.blur()),
      e.key === "Escape" && e.target.blur());
  }));
function act(e, t = focused) {
  switch (e) {
    case "back":
      histGo(-1, t);
      break;
    case "fwd":
      histGo(1, t);
      break;
    case "reload":
      reloadFrame(!1, t);
      break;
    case "home":
      active && !active.needsPermission
        ? nav(siteUrl(active, active.pages[0] || ""), t)
        : external && nav(external, t);
      break;
    case "pop": {
      if (
        direct &&
        t.frame.srcdoc &&
        t.frame.dataset.vurl?.includes("__site__")
      ) {
        window.open(
          URL.createObjectURL(
            new Blob([t.frame.srcdoc], { type: "text/html" }),
          ),
          "_blank",
        );
        break;
      }
      const a = srcOf(t);
      a && window.open(a, "_blank", "noopener");
      break;
    }
    case "find": {
      (t.el.classList.add("finding"), $(".dz-find .addr", t.el)?.focus());
      break;
    }
    case "top":
      // iPhone do motor: o sistema leva ao topo como o iOS (sem ele, a 2.6)
      motor3d?.topo(t) || scrollTop(t);
      break;
    case "full":
      $("#chromeTog").click();
      break;
    case "close":
    case "min":
      t.el
        .querySelector(".saf-mac")
        ?.animate(
          [
            { transform: "none" },
            { transform: "translateX(-5px)" },
            { transform: "translateX(5px)" },
            { transform: "translateX(-3px)" },
            { transform: "none" },
          ],
          { duration: 320 },
        );
      break;
  }
}
const isMacUnit = () => ["macbook", "imac", "mac"].includes(prefs.device);
function curPage(e) {
  const t = framePath(e);
  if (!t.site) return null;
  let a = t.path.split(/[?#]/)[0];
  return ((a === "" || a.endsWith("/")) && (a += "index.html"), a);
}
const pageLabel = (e) => {
  const t = e.replace(/(^|\/)index\.html?$/i, "$1");
  return t === "" ? "In\xEDcio" : t.replace(/\/$/, "").replace(/\.html?$/i, "");
};
function pageItems(e) {
  if (active && !active.needsPermission && active.pages.length) {
    const t = curPage(e);
    return active.pages.map((a) => ({
      label: pageLabel(a),
      sub: a,
      check: a === t,
      fn: () => nav(siteUrl(active, a), e),
    }));
  }
  return external
    ? [{ label: new URL(external).host, fn: () => nav(external, e) }]
    : [{ label: "Nenhum site aberto", off: !0 }];
}
function pageLink(e) {
  const t = framePath(e);
  return t.site && active
    ? "https://" +
        active.domain +
        "/" +
        t.path.replace(/(^|\/)index\.html?$/i, "$1")
    : t.url
      ? t.url.href
      : "";
}
function copyLink(e) {
  const t = pageLink(e);
  if (!t) return;
  const a = () => hud(e, "Link copiado");
  navigator.clipboard?.writeText
    ? navigator.clipboard.writeText(t).then(a, a)
    : a();
}
function scrollTop(e) {
  try {
    e.frame.contentWindow.scrollTo({ top: 0, behavior: "smooth" });
  } catch {}
}
function hud(e, t) {
  const a = $(".scr-in", e.el) || $(".screen", e.el);
  if (!a) return;
  a.querySelector(".dhud")?.remove();
  const n = document.createElement("div");
  ((n.className = "dhud" + (isMacUnit() ? " mac" : "")),
    (n.textContent = t),
    a.append(n),
    setTimeout(() => n.classList.add("out"), 1300),
    setTimeout(() => n.remove(), 1700));
}
function menuFor(e, t) {
  const a = pageItems(t);
  switch (e) {
    case "pages":
    case "tabs":
      return { title: active ? active.domain : "", items: a };
    case "sidebar":
      return { title: "Favoritos", items: a };
    case "share":
      return {
        items: [
          { label: "Copiar link", fn: () => copyLink(t) },
          { label: "Abrir no navegador", fn: () => act("pop", t) },
        ],
      };
    case "more":
      return {
        items: [
          ...(prefs.device === "android"
            ? [{ label: "Voltar", off: t.hist.i <= 0, fn: () => histGo(-1, t) }]
            : []),
          { label: "Compartilhar", fn: () => copyLink(t), key: "" },
          { label: "Nova aba", fn: () => act("home", t) },
          { label: "Voltar ao topo", fn: () => scrollTop(t) },
          { label: "Recarregar", fn: () => reloadFrame(!1, t) },
          { sep: !0 },
          {
            label: "Avan\xE7ar",
            off: t.hist.i >= t.hist.list.length - 1,
            fn: () => histGo(1, t),
          },
          { sep: !0 },
          ...a,
        ],
      };
  }
  const n = [...new Set(t.hist.list.slice().reverse())].slice(0, 8).map((o) => {
    let s = o;
    try {
      const i = new URL(o, location.href);
      s =
        i.pathname.startsWith(SITE) && active
          ? pageLabel(
              decodeURIComponent(i.pathname.slice(SITE.length)).replace(
                /^[^/]*\//,
                "",
              ),
            )
          : i.host;
    } catch {}
    return { label: s, fn: () => nav(o, t) };
  });
  return {
    apple: {
      items: [
        { label: "Sobre este Mac", off: !0 },
        { sep: !0 },
        { label: "Ajustes do Sistema\u2026", off: !0 },
        { sep: !0 },
        { label: "Ajustar e centralizar", fn: () => setZoom("fit") },
      ],
    },
    safari: {
      items: [
        { label: "Sobre o Safari", off: !0 },
        { sep: !0 },
        { label: "Ajustes\u2026", key: "\u2318,", off: !0 },
      ],
    },
    arquivo: {
      items: [
        { label: "Nova aba", key: "\u2318T", fn: () => act("home", t) },
        { sep: !0 },
        { label: "Compartilhar", fn: () => copyLink(t) },
        { label: "Abrir no navegador", fn: () => act("pop", t) },
      ],
    },
    editar: {
      items: [
        { label: "Copiar endere\xE7o", key: "\u2318C", fn: () => copyLink(t) },
        {
          label: "Editar endere\xE7o",
          key: "\u2318L",
          fn: () => {
            $(".addr", t.el)?.focus();
          },
        },
      ],
    },
    visualizar: {
      items: [
        {
          label: "Recarregar p\xE1gina",
          key: "\u2318R",
          fn: () => reloadFrame(!1, t),
        },
        { label: "Voltar ao topo", fn: () => scrollTop(t) },
        { sep: !0 },
        {
          label: prefs.chrome
            ? "Ocultar barra de ferramentas"
            : "Mostrar barra de ferramentas",
          fn: () => $("#chromeTog").click(),
        },
        {
          label: devDark() ? "Apar\xEAncia clara" : "Apar\xEAncia escura",
          fn: () => flipScheme(),
        },
      ],
    },
    historico: {
      items: [
        {
          label: "Voltar",
          key: "\u2318[",
          off: t.hist.i <= 0,
          fn: () => histGo(-1, t),
        },
        {
          label: "Avan\xE7ar",
          key: "\u2318]",
          off: t.hist.i >= t.hist.list.length - 1,
          fn: () => histGo(1, t),
        },
        { label: "P\xE1gina inicial", fn: () => act("home", t) },
        ...(n.length ? [{ sep: !0 }, ...n] : []),
      ],
    },
    favoritos: { items: a },
    janela: {
      items: [
        { label: "Entrar em tela cheia", key: "F", fn: () => present(!0) },
        {
          label: "Ajustar \xE0 tela",
          key: "T",
          off: !BIG.has(prefs.device),
          fn: () => setZoom("screen"),
        },
      ],
    },
    ajuda: { items: [{ label: "Ajuda do Safari", off: !0 }] },
  }[e];
}
let dmenuOpen = null;
/* Menus (plano de animações 006): nascem do botão que os abriu (160 ms) e
   saem em 120 ms; sem a mola de 420 ms que balançava. */
function closeMenu() {
  if (!dmenuOpen) return;
  const e = dmenuOpen.el;
  (dmenuOpen.anchor.classList.remove("menu-on"), (dmenuOpen = null));
  if (REDUCE.matches || !e.isConnected) return e.remove();
  ((e.style.pointerEvents = "none"),
    ensureEnds(
      e.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.98)" },
        ],
        { duration: 120, easing: EASE_OUT, fill: "forwards" },
      ),
      120,
    ).finished.then(
      () => e.remove(),
      () => e.remove(),
    ));
}
/* Garantia: se o navegador não avançar a animação (visto no Firefox), ela é
   concluída à força, para o menu nunca ficar invisível ou preso. */
function ensureEnds(e, t) {
  return (
    setTimeout(() => e.playState === "running" && e.finish(), t + 120),
    e
  );
}
/* Origem da animação = centro do botão, em coordenadas do menu. */
/* Dicas dos ícones: só a primeira espera 0,35 s; passando para o vizinho
   logo depois, a dica abre na hora (como no macOS). */
let tipOn = null,
  tipOff = null;
(document.addEventListener("pointerover", (e) => {
  e.target.closest?.("[data-tip]") &&
    (clearTimeout(tipOff),
    (tipOn = setTimeout(() => document.body.classList.add("tips-warm"), 350)));
}),
  document.addEventListener("pointerout", (e) => {
    e.target.closest?.("[data-tip]") &&
      (clearTimeout(tipOn),
      (tipOff = setTimeout(
        () => document.body.classList.remove("tips-warm"),
        500,
      )));
  }));
function originFrom(e, t) {
  const a = e.getBoundingClientRect(),
    n = t.getBoundingClientRect(),
    o = Math.max(0, Math.min(a.width, n.left + n.width / 2 - a.left)),
    s =
      n.top + n.height / 2 < a.top
        ? 0
        : n.top + n.height / 2 > a.bottom
          ? a.height
          : n.top + n.height / 2 - a.top;
  return `${Math.round(o)}px ${Math.round(s)}px`;
}
function popIn(e, t) {
  REDUCE.matches ||
    ((e.style.transformOrigin = t ? originFrom(e, t) : "50% 50%"),
    ensureEnds(
      e.animate(
        [
          { opacity: 0, transform: "scale(.96)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 160, easing: EASE_OUT },
      ),
      160,
    ));
}
/* Elementos abertos e fechados por .hidden em muitos pontos do código
   (menu de exportação, atalhos): o próprio .hidden passa a animar.
   Fechar: anima e só então esconde; abrir no meio cancela a saída. */
let lastPress = null;
document.addEventListener(
  "pointerdown",
  (e) => (lastPress = e.target.closest("button, label") || lastPress),
  !0,
);
function softHidden(e, t = e) {
  const a = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden");
  let n = null;
  Object.defineProperty(e, "hidden", {
    configurable: !0,
    get: () => !!n || a.get.call(e),
    set(o) {
      if (!o) {
        const s = a.get.call(e) || !!n;
        ((n = null),
          [e, t].forEach((i) => i.getAnimations().forEach((r) => r.cancel())),
          a.set.call(e, !1),
          s && popIn(t, t === e && lastPress?.isConnected ? lastPress : null),
          s &&
            t !== e &&
            !REDUCE.matches &&
            ensureEnds(
              e.animate([{ opacity: 0 }, { opacity: 1 }], {
                duration: 160,
                easing: EASE_OUT,
              }),
              160,
            ));
        return;
      }
      if (a.get.call(e) || n) return;
      if (REDUCE.matches) return a.set.call(e, !0);
      ((n = ensureEnds(
        t.animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "scale(.98)" },
          ],
          { duration: 120, easing: EASE_OUT, fill: "forwards" },
        ),
        120,
      )),
        t !== e &&
          ensureEnds(
            e.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 120,
              easing: EASE_OUT,
              fill: "forwards",
            }),
            120,
          ));
      const s = n;
      s.finished.then(
        () => {
          n === s &&
            ((n = null),
            a.set.call(e, !0),
            s.cancel(),
            e.getAnimations().forEach((i) => i.cancel()));
        },
        () => {},
      );
    },
  });
}
function openMenu(e, t, a) {
  const n = dmenuOpen && dmenuOpen.anchor === a;
  if ((closeMenu(), n)) return;
  const o = menuFor(e, t);
  if (!o) return;
  const s = $(".scr-in", t.el) || $(".screen", t.el),
    i = isMacUnit(),
    r = a.closest(".mac-menu"),
    c = document.createElement("div");
  ((c.className = "dmenu " + (i ? "mac" : "ios") + (r ? " mbar" : "")),
    o.title &&
      (c.insertAdjacentHTML("beforeend", '<div class="dm-t"></div>'),
      (c.lastChild.textContent = o.title)));
  for (const y of o.items) {
    if (y.sep) {
      c.insertAdjacentHTML("beforeend", '<i class="dm-sep"></i>');
      continue;
    }
    const x = document.createElement("button");
    ((x.type = "button"),
      (x.className = "dm-i" + (y.check ? " on" : "")),
      (x.disabled = !!y.off),
      (x.innerHTML = `<span class="ck">${y.check ? "\u2713" : ""}</span><span class="lb"></span><span class="ky"></span>`),
      (x.querySelector(".lb").textContent = y.label),
      (x.querySelector(".ky").textContent = y.key || ""),
      (x.onclick = (E) => {
        (E.stopPropagation(), closeMenu(), y.fn?.());
      }),
      c.append(x));
  }
  s.append(c);
  const l = (y) => {
      let x = 0,
        E = 0;
      for (
        let k = y;
        k &&
        k !== s &&
        ((x += k.offsetLeft),
        (E += k.offsetTop),
        !(k.offsetParent && !s.contains(k.offsetParent)));
        k = k.offsetParent
      );
      return { x, y: E };
    },
    f = s.offsetWidth,
    m = s.offsetHeight,
    p = c.offsetWidth,
    u = l(a),
    g = u.x,
    h = a.offsetWidth,
    b = u.y,
    v = u.y + a.offsetHeight;
  let d = r ? g - 8 : g + h / 2 - p / 2;
  ((d = Math.max(8, Math.min(f - p - 8, d))),
    (c.style.left = d + "px"),
    r
      ? (c.style.top = l(r).y + r.offsetHeight + "px")
      : b > m / 2
        ? (c.style.bottom = m - b + 8 + "px")
        : (c.style.top = v + 8 + "px"),
    (c.style.maxHeight =
      (r ? m - v - 12 : b > m / 2 ? b - 20 : m - v - 20) + "px"),
    a.classList.add("menu-on"),
    (dmenuOpen = { el: c, anchor: a, u: t }),
    popIn(c, a));
}
(document.addEventListener(
  "pointerdown",
  (e) => {
    dmenuOpen &&
      !e.target.closest(".dmenu") &&
      e.target !== dmenuOpen.anchor &&
      !dmenuOpen.anchor.contains(e.target) &&
      closeMenu();
  },
  !0,
),
  window.addEventListener("blur", () =>
    setTimeout(() => {
      document.activeElement?.tagName === "IFRAME" && closeMenu();
    }, 0),
  ),
  document.addEventListener("keydown", (e) => {
    e.key === "Escape" && closeMenu();
  }),
  deviceBox.addEventListener("pointerover", (e) => {
    const t = e.target.closest("[data-menu]");
    t &&
      dmenuOpen &&
      dmenuOpen.anchor !== t &&
      dmenuOpen.anchor.closest(".mac-menu") &&
      openMenu(t.dataset.menu, unitOf(t), t);
  }));
const MENU_ACTS = new Set(["pages", "tabs", "sidebar", "share", "more"]);
function nav(e, t = focused) {
  if (t) {
    if (direct) {
      setFrameUrl(t.frame, e);
      return;
    }
    try {
      const a = t.frame.contentWindow,
        n = new URL(e, location.href);
      if (
        (n.origin !== location.origin
          ? (t.frame.dataset.ext = n.href)
          : delete t.frame.dataset.ext,
        a && a.location.href !== "about:blank")
      ) {
        a.location.replace(n.href);
        return;
      }
    } catch {}
    setFrameUrl(t.frame, e);
  }
}
function histPush(e, t) {
  const a = e.hist;
  if (a.moving) {
    a.moving = !1;
    return;
  }
  a.list[a.i] !== t &&
    ((a.list = a.list.slice(0, a.i + 1)),
    a.list.push(t),
    (a.i = a.list.length - 1),
    a.list.length > 100 && (a.list.shift(), a.i--));
}
function histGo(e, t = focused) {
  const a = t.hist,
    n = a.i + e;
  n < 0 ||
    n >= a.list.length ||
    ((a.i = n), (a.moving = !0), nav(a.list[n], t));
}
const resetHist = () =>
  units.forEach((e) => (e.hist = { list: [], i: -1, moving: !1 }));
function reloadFrame(e = !1, t = null) {
  if (direct) {
    t || DIRECT.clear();
    for (const a of t ? [t] : units) {
      try {
        e &&
          (a.restore = {
            x: a.frame.contentWindow.scrollX,
            y: a.frame.contentWindow.scrollY,
          });
      } catch {}
      setFrameUrl(a.frame, a.frame.dataset.vurl || srcOf(a) || startUrl());
    }
    return;
  }
  for (const a of t ? [t] : units)
    try {
      (e &&
        (a.restore = {
          x: a.frame.contentWindow.scrollX,
          y: a.frame.contentWindow.scrollY,
        }),
        a.frame.contentWindow.location.reload());
    } catch {
      const n = a.frame.src;
      ((a.frame.src = "about:blank"), (a.frame.src = n));
    }
}
const TOUCH_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='30'%3E%3Ccircle cx='15' cy='15' r='12' fill='rgba(120,120,128,.35)' stroke='rgba(255,255,255,.85)' stroke-width='1.5'/%3E%3C/svg%3E") 15 15, auto`;
function onFrameLoad(e) {
  const t = srcOf(e);
  (t && t !== "about:blank" && histPush(e, t),
    e === focused && updateReadout());
  let a = null;
  try {
    a = e.frame.contentDocument;
  } catch {}
  if (a && a.documentElement) {
    const n = a.createElement("style");
    if (
      ((n.id = "grf-inject"),
      (n.textContent =
        "html,html *{scrollbar-width:none!important}*::-webkit-scrollbar{width:0!important;height:0!important;background:transparent!important}" +
        (isTouch(prefs.device)
          ? `html,html *{cursor:${TOUCH_CURSOR}!important}`
          : "")),
      (a.head || a.documentElement).append(n),
      applyScheme(e),
      a.addEventListener(
        "wheel",
        (o) => {
          const s = e.frame.getBoundingClientRect();
          wheelZoom(
            o,
            s.left + o.clientX * zoomNow,
            s.top + o.clientY * zoomNow,
          );
        },
        { passive: !1 },
      ),
      direct && hookLinks(e.frame, (o) => nav(o, e)),
      a.addEventListener("dragenter", (o) => {
        hasFiles(o) && showDrop(!0);
      }),
      a.addEventListener("keydown", (o) => {
        o.target.nodeType === 1 && handleKey(o);
      }),
      a.addEventListener("pointerdown", () => focusUnit(e), !0),
      a.addEventListener(
        "mousemove",
        (o) => {
          document.body.classList.contains("present") && poke();
          const s = e.frame.getBoundingClientRect();
          moveGlare(s.left + o.clientX * zoomNow, s.top + o.clientY * zoomNow);
        },
        { passive: !0 },
      ),
      e.restore)
    ) {
      const o = e.restore;
      e.restore = null;
      const s = e.frame.contentWindow,
        i = () => {
          try {
            o.ratio != null
              ? s.scrollTo(
                  0,
                  o.ratio *
                    (s.document.documentElement.scrollHeight - s.innerHeight),
                )
              : s.scrollTo(o.x, o.y);
          } catch {}
        };
      (requestAnimationFrame(i), setTimeout(i, 250));
    }
    setTimeout(() => applyTint(readTint(a), e), 60);
    try {
      const o = a.defaultView;
      (o.addEventListener("popstate", updateAddr),
        o.addEventListener("hashchange", updateAddr));
      let s = 0;
      o.addEventListener(
        "scroll",
        () => {
          s ||
            (s = requestAnimationFrame(() => {
              ((s = 0), applyBottom(e));
            }));
        },
        { passive: !0 },
      );
    } catch {}
  } else applyTint(null, e);
  updateAddr();
}
setInterval(() => {
  document.visibilityState === "visible" && updateAddr();
}, 700);
let polling = !1;
setInterval(async () => {
  if (!(
    polling ||
    !active ||
    active.mode !== "handle" ||
    active.needsPermission ||
    document.visibilityState !== "visible"
  )) {
    polling = !0;
    try {
      for (const [e, t] of active.watch) {
        const a = await readFile(active, e);
        if (!a) {
          active.watch.delete(e);
          continue;
        }
        if (a.lastModified !== t) {
          (active.watch.clear(), reloadFrame(!0));
          break;
        }
      }
    } finally {
      polling = !1;
    }
  }
}, 900);
function renderProject() {
  const e = $("#projBlock"),
    t = !!active && !active.needsPermission;
  if ((document.body.classList.toggle("has-proj", t), !t)) {
    ((e.hidden = !0), renderRecent());
    return;
  }
  ((e.hidden = !1), ($("#projName").textContent = active.name));
  const a = active.pages.length,
    n = a + (a === 1 ? " p\xE1gina" : " p\xE1ginas");
  (($("#projMode").textContent =
    active.mode === "handle"
      ? "Ao vivo \xB7 " + n
      : "C\xF3pia \xB7 " +
        active.files.size +
        (active.files.size === 1 ? " arquivo" : " arquivos")),
    $("#projLive").classList.toggle("on", active.mode === "handle"),
    ($("#projLive").title =
      active.mode === "handle"
        ? "A pasta \xE9 lida ao vivo: salvou o arquivo, o aparelho atualiza"
        : "C\xF3pia da pasta: use Atualizar para ver mudan\xE7as"),
    ($("#domainInput").value = active.domain),
    ($("#refreshFolder").hidden =
      active.mode !== "files" || active.name === window.GRF_SAMPLE?.name),
    ($("#pageCount").textContent = active.pages.length || ""));
  const o = $("#pages");
  o.innerHTML = "";
  const s = $("#pageFilter");
  ((s.hidden = active.pages.length < 7),
    active.pages.length ||
      (o.innerHTML =
        '<li class="hint" style="text-align:left">Nenhum .html nessa pasta.</li>'));
  for (const i of active.pages) {
    const r = document.createElement("li"),
      c = document.createElement("button"),
      l = i.lastIndexOf("/");
    ((c.innerHTML =
      (SFI.doc || "") +
      '<span class="nm">' +
      (l >= 0
        ? `<span class="dir">${esc(i.slice(0, l + 1))}</span>${esc(i.slice(l + 1))}`
        : esc(i)) +
      "</span>"),
      (c.dataset.path = i),
      (c.type = "button"),
      (c.title = i),
      (c.onclick = () => {
        (nav(siteUrl(active, i), focused),
          document.body.classList.remove("side-open"));
      }),
      r.append(c),
      o.append(r));
  }
  (filterPages(), renderRecent());
}
function filterPages() {
  const e = ($("#pageFilter").value || "").trim().toLowerCase();
  document.querySelectorAll("#pages li").forEach((t) => {
    const a = t.querySelector("button");
    t.hidden = !!e && a && !a.dataset.path.toLowerCase().includes(e);
  });
}
($("#pageFilter").addEventListener("input", filterPages),
  ($("#closeProj").onclick = () => {
    ((active = null),
      (prefs.last = null),
      savePrefs(),
      renderProject(),
      units.forEach((e) => {
        ((e.hist = { list: [], i: -1, moving: !1 }), nav(startUrl(), e));
      }),
      updateAddr());
  }));
const esc = (e) =>
  String(e).replace(
    /[&<>"]/g,
    (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[t],
  );
async function renderRecent() {
  let e = [];
  try {
    e = (await db.all("meta")).sort((n, o) => o.updated - n.updated);
  } catch {}
  const t = e
    .filter((n) => n.id !== active?.id || active?.needsPermission)
    .slice(0, 12);
  $("#recentBlock").hidden = !t.length;
  const a = $("#recent");
  a.innerHTML = "";
  for (const n of t) {
    const o = document.createElement("li"),
      s = document.createElement("button");
    ((s.className = "open"),
      (s.type = "button"),
      (s.innerHTML = `${SFI.folder || ""}<span class="txt"><span class="nm">${esc(n.name)}</span><small>${n.mode === "handle" ? "pasta ao vivo" : "c\xF3pia guardada"} \xB7 ${new Date(n.updated).toLocaleDateString("pt-BR")}</small></span>`),
      (s.onclick = () => openSaved(n.id)));
    const i = document.createElement("button");
    ((i.className = "rm"),
      (i.type = "button"),
      (i.title = "Tirar da lista"),
      (i.textContent = "\xD7"),
      (i.onclick = async () => {
        (await removeProject(n.id), renderRecent());
      }),
      o.append(s, i),
      a.append(o));
  }
}
async function openSaved(e) {
  try {
    const t = await loadProject(e, { ask: !0 });
    if (!t) {
      (note("Esse projeto n\xE3o est\xE1 mais salvo."), renderRecent());
      return;
    }
    await activate(t);
  } catch (t) {
    (console.warn(t),
      note("N\xE3o consegui reabrir essa pasta. Abra de novo pelo bot\xE3o."));
  }
}
async function activate(e) {
  if (((external = null), (active = e), !e.needsPermission)) {
    projects.set(e.id, e);
    try {
      await persist(e);
    } catch (a) {
      (console.warn(a),
        note(
          "A pasta abriu, mas \xE9 grande demais para guardar entre sess\xF5es.",
        ));
    }
  }
  const t = prefs.perProject?.[e.id];
  (t &&
    (Object.assign(prefs, JSON.parse(JSON.stringify(t))),
    ($("#chromeTog").checked = prefs.chrome),
    ($("#glareTog").checked = prefs.glare),
    ($("#darkTog").checked = prefs.dark),
    document.body.classList.toggle("dark", !!prefs.dark),
    syncTheme(),
    buildDevice()),
    (prefs.last = { id: e.id }),
    savePrefs(),
    renderProject(),
    resetHist(),
    units.forEach((a) => nav(startUrl(), a)),
    document.body.classList.remove("side-open"));
}
async function openSample() {
  const e = window.GRF_SAMPLE;
  if (!e) return;
  const t = new Map(
    Object.entries(e.files).map(([a, n]) => [
      a,
      new File([n], a.split("/").pop(), {
        type: GRDirect.mime(a),
        lastModified: 0,
      }),
    ]),
  );
  (await openFileMap(e.name, t),
    active &&
      ((active.domain = e.domain),
      (active.sample = !0),
      persist(active).catch(() => {}),
      renderProject(),
      updateAddr()),
    track("Exemplo"));
}
(($("#openSample").onclick = openSample),
  (window.GRF = {
    pick: () => pickFolder(),
    openHandle: (e) => openHandle(e),
    openInput: (e) => openInputFiles(e),
    needServer: () => needServer(),
    ready: () => !0,
    reopen: () => active?.needsPermission && openSaved(active.id),
    showDrop: () => showDrop(!0),
    sample: () => openSample(),
  }));
async function pickFolder() {
  if (window.showDirectoryPicker)
    try {
      const e = await window.showDirectoryPicker({
        id: "grframes",
        mode: "read",
      });
      await openHandle(e);
    } catch (e) {
      e.name !== "AbortError" && (console.warn(e), $("#dirInput").click());
    }
  else $("#dirInput").click();
}
async function openHandle(e) {
  note("Lendo a pasta\u2026", 0);
  const t = (await db.all("meta")).find(
    (o) => o.mode === "handle" && o.name === e.name,
  );
  let a = null;
  if (t)
    try {
      const o = await db.get("data", t.id);
      o?.handle && (await o.handle.isSameEntry(e)) && (a = t.id);
    } catch {}
  const n = await projectFromHandle(e, a);
  (hideNote(), await activate(n));
}
async function openFileMap(e, t) {
  if (!t.size) {
    note("Essa pasta est\xE1 vazia.");
    return;
  }
  const a = (await db.all("meta")).find(
      (s) => s.mode === "files" && s.name === e,
    ),
    n = a ? projects.get(a.id) : null;
  n && projects.delete(n.id);
  const o = projectFromFiles(e, t, a);
  await activate(o);
}
(($("#openFolder").onclick = pickFolder),
  ($("#refreshFolder").onclick = () => $("#dirInput").click()),
  $("#dirInput").addEventListener("change", async (e) => {
    const t = [...e.target.files];
    ((e.target.value = ""), await openInputFiles(t));
  }));
async function openInputFiles(e) {
  if (((e = [...e]), !e.length)) return;
  const t = (e[0].webkitRelativePath || e[0].name).split("/")[0],
    a = new Map();
  for (const n of e) {
    const o = (n.webkitRelativePath || n.name).split("/");
    (o.length > 1 && o.shift(), !o.some(skipName) && a.set(o.join("/"), n));
  }
  await openFileMap(t, a);
}
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files"),
  dropEl = $("#drop");
function showDrop(e) {
  dropEl.hidden = !e;
}
(window.addEventListener("dragenter", (e) => {
  hasFiles(e) && (e.preventDefault(), showDrop(!0));
}),
  dropEl.addEventListener("dragover", (e) => {
    (e.preventDefault(), (e.dataTransfer.dropEffect = "copy"));
  }),
  dropEl.addEventListener("dragleave", (e) => {
    e.target === dropEl && showDrop(!1);
  }),
  dropEl.addEventListener("drop", async (e) => {
    (e.preventDefault(), showDrop(!1));
    const t = [...e.dataTransfer.items].filter((s) => s.kind === "file");
    if (t.length && t[0].getAsFileSystemHandle) {
      const s = (
          await Promise.all(t.map((c) => c.getAsFileSystemHandle()))
        ).filter(Boolean),
        i = s.find((c) => c.kind === "directory");
      if (i) {
        await openHandle(i);
        return;
      }
      const r = new Map();
      for (const c of s) c.kind === "file" && r.set(c.name, await c.getFile());
      await openFileMap(s[0]?.name.replace(/\.[^.]+$/, "") || "arquivos", r);
      return;
    }
    const a = t
      .map((s) => s.webkitGetAsEntry && s.webkitGetAsEntry())
      .filter(Boolean);
    if (!a.length) return;
    note("Lendo a pasta\u2026", 0);
    const n = new Map();
    let o;
    if (a.length === 1 && a[0].isDirectory)
      ((o = a[0].name), await readEntryDir(a[0], "", n));
    else {
      o = a[0].name.replace(/\.[^.]+$/, "");
      for (const s of a)
        s.isDirectory
          ? await readEntryDir(s, s.name + "/", n)
          : n.set(s.name, await new Promise((i, r) => s.file(i, r)));
    }
    (hideNote(), await openFileMap(o, n));
  }));
async function readEntryDir(e, t, a) {
  const n = e.createReader(),
    o = [];
  for (;;) {
    const s = await new Promise((i, r) => n.readEntries(i, r));
    if (!s.length) break;
    o.push(...s);
  }
  for (const s of o)
    skipName(s.name) ||
      (s.isDirectory
        ? await readEntryDir(s, t + s.name + "/", a)
        : a.set(t + s.name, await new Promise((i, r) => s.file(i, r))));
}
let noteT;
function note(e, t = 4200) {
  const a = $("#notice"),
    n = !a.hidden;
  ((a.innerHTML = e),
    (a.hidden = !1),
    !n &&
      !REDUCE.matches &&
      a.animate(
        [
          { opacity: 0, transform: "translate(-50%,10px) scale(.97)" },
          { opacity: 1, transform: "translate(-50%,0)" },
        ],
        { duration: 260, easing: EASE },
      ),
    clearTimeout(noteT),
    t && (noteT = setTimeout(hideNote, t)));
}
function hideNote() {
  const e = $("#notice");
  if (!e.hidden) {
    if (REDUCE.matches) {
      e.hidden = !0;
      return;
    }
    e.animate(
      [
        { opacity: 1, transform: "translate(-50%,0)" },
        { opacity: 0, transform: "translate(-50%,4px)" },
      ],
      { duration: 150, easing: EASE_OUT },
    ).finished.then(
      () => (e.hidden = !0),
      () => (e.hidden = !0),
    );
  }
}
function needServer() {
  window.isSecureContext
    ? "serviceWorker" in navigator
      ? note(
          "O GR Frames ainda est\xE1 preparando a leitura de pastas. Recarregue a p\xE1gina e tente de novo.",
          7e3,
        )
      : note(
          "Este navegador n\xE3o deixa abrir pastas aqui (sem service worker). Use o Chrome, o Edge ou o Firefox atualizados, fora da janela an\xF4nima.",
          9e3,
        )
    : note(
        "Para abrir pastas, o GR Frames precisa estar em <b>https://</b> (ou em <code>localhost</code>). Abra pelo endere\xE7o com cadeado.",
        9e3,
      );
}
(document
  .querySelectorAll("#deviceSeg button")
  .forEach((e) => (e.onclick = () => switchDevice(e.dataset.device))),
  ($("#zoomIn").onclick = () => zoomStep(1)),
  ($("#zoomOut").onclick = () => zoomStep(-1)),
  ($("#zoomFit").onclick = () => flipHolder(() => setZoom("fit"), 320)),
  ($("#zoomScreen").onclick = () =>
    flipHolder(
      () => setZoom(prefs.zoom === "screen" ? "fit" : "screen"),
      340,
    )));
const tog = (e, t, a) => {
  const n = $(e);
  ((n.checked = prefs[t]),
    (n.onchange = () => {
      ((prefs[t] = n.checked), savePrefs(), a());
    }));
};
(tog("#chromeTog", "chrome", () => {
  (devEl.classList.toggle("no-chrome", !prefs.chrome),
    requestAnimationFrame(fit));
}),
  tog("#glareTog", "glare", () =>
    devEl.classList.toggle("no-glare", !prefs.glare),
  ),
  tog("#darkTog", "dark", () => {
    if (!document.startViewTransition || REDUCE.matches) {
      setDark();
      return;
    }
    (document.documentElement.classList.add("vt-theme"),
      document
        .startViewTransition(() => setDark())
        .finished.finally(() =>
          document.documentElement.classList.remove("vt-theme"),
        ));
  }),
  document.body.classList.toggle("dark", prefs.dark),
  ($("#themeBtn").onclick = (e) => themeMenu(e.currentTarget)),
  SYS_DARK.addEventListener(
    "change",
    () => prefs.scheme === "sistema" && setDark(),
  ),
  SCHEMES.includes(prefs.scheme) || (prefs.scheme = "sistema"),
  syncTheme(),
  ($("#reloadBtn").onclick = () => reloadFrame()));
let glareRaf = 0,
  glareX = 0.5,
  glareY = 0.5,
  lastHx = -1,
  lastHy = -1;
function moveGlare(e, t) {
  ((glareX = Math.min(1, Math.max(0, e / innerWidth))),
    (glareY = Math.min(1, Math.max(0, t / innerHeight))),
    !glareRaf &&
      (glareRaf = requestAnimationFrame(() => {
        if (((glareRaf = 0), !devEl)) return;
        (devEl.style.setProperty(
          "--gx",
          ((glareX - 0.5) * 16).toFixed(2) + "%",
        ),
          devEl.style.setProperty(
            "--gy",
            ((glareY - 0.5) * 10).toFixed(2) + "%",
          ));
        const a = Math.round(20 + glareX * 60),
          n = Math.round(glareY * 40);
        (a !== lastHx || n !== lastHy) &&
          ((lastHx = a),
          (lastHy = n),
          devEl.style.setProperty("--hx", a + "%"),
          devEl.style.setProperty("--hy", n + "%"));
      })));
}
document.addEventListener("mousemove", (e) => moveGlare(e.clientX, e.clientY), {
  passive: !0,
});
let libCode = null,
  libTag = null;
async function loadScript(e, t) {
  if (e.htmlToImage) return e.htmlToImage;
  if (e === window) {
    if (
      ((libTag ??= new Promise((a, n) => {
        const o = document.createElement("script");
        ((o.src = t),
          (o.onload = a),
          (o.onerror = () => n(new Error("n\xE3o consegui carregar " + t))),
          document.head.append(o));
      })),
      await libTag,
      !window.htmlToImage)
    )
      throw new Error("html-to-image n\xE3o carregou");
    return window.htmlToImage;
  }
  if (libCode == null)
    try {
      if (location.protocol === "file:") throw 0;
      const a = await fetch(t);
      libCode = a.ok ? await a.text() : "";
    } catch {
      libCode = "";
    }
  if (libCode) {
    const a = e.document.createElement("script");
    if (
      ((a.textContent = libCode),
      (e.document.head || e.document.documentElement).append(a),
      a.remove(),
      e.htmlToImage)
    )
      return e.htmlToImage;
  }
  return loadScript(window, t);
}
const fontData = new Map();
async function embedUrl(e) {
  return (
    fontData.has(e) ||
      fontData.set(
        e,
        fetch(e)
          .then((t) => {
            if (!t.ok) throw 0;
            return t.blob();
          })
          .then(
            (t) =>
              new Promise((a) => {
                const n = new FileReader();
                ((n.onload = () => a(n.result)), n.readAsDataURL(t));
              }),
          )
          .catch(() => null),
      ),
    fontData.get(e)
  );
}
async function fontCSS(e) {
  const t = new Set();
  try {
    e.fonts.forEach((i) => {
      i.status === "loaded" &&
        t.add(i.family.replace(/["']/g, "").trim().toLowerCase());
    });
  } catch {}
  if (!t.size) return "";
  const a = [],
    n = (i, r) => {
      for (const c of i.matchAll(/@font-face\s*{[^}]*}/g))
        a.push({ css: c[0], base: r });
    },
    o = async (i, r = 0) => {
      const c = i.href || e.baseURI;
      let l = null;
      try {
        l = i.cssRules;
      } catch {}
      if (!l) {
        if (!i.href) return;
        try {
          n(await (await fetch(i.href)).text(), i.href);
        } catch {}
        return;
      }
      for (const f of l)
        f.type === CSSRule.FONT_FACE_RULE
          ? a.push({ css: f.cssText, base: c })
          : f.type === CSSRule.IMPORT_RULE &&
            f.styleSheet &&
            r < 4 &&
            (await o(f.styleSheet, r + 1));
    };
  for (const i of [...e.styleSheets]) await o(i);
  const s = [];
  for (const i of a) {
    const r = (i.css.match(/font-family\s*:\s*([^;]+)/i)?.[1] || "")
      .replace(/["']/g, "")
      .trim()
      .toLowerCase();
    if (!t.has(r)) continue;
    const c = i.css.match(/unicode-range\s*:\s*([^;]+)/i)?.[1];
    if (c && !/U\+0000-00FF/i.test(c)) continue;
    let l = i.css;
    for (const f of [...l.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)]) {
      if (f[2].startsWith("data:")) continue;
      const m = await embedUrl(new URL(f[2], i.base).href);
      m && (l = l.split(f[0]).join(`url("${m}")`));
    }
    s.push(l);
  }
  return s.join(`
`);
}
async function captureSite(e, t = focused, { full: a = !1 } = {}) {
  const n = t.frame.contentWindow,
    o = t.frame.contentDocument;
  if (!o) throw new Error("cross");
  const s = await loadScript(n, "assets/vendor/html-to-image.js"),
    i = n.scrollX,
    r = n.scrollY;
  if (a) {
    const d = n.innerHeight * 0.8;
    for (let y = 0; y < o.documentElement.scrollHeight; y += d)
      (n.scrollTo(0, y), await new Promise((x) => setTimeout(x, 90)));
    (n.scrollTo(0, 0), await new Promise((y) => setTimeout(y, 250)));
  }
  const c = n.innerWidth,
    l = a ? 0 : n.scrollX,
    f = a ? 0 : n.scrollY,
    m = a
      ? Math.max(
          n.innerHeight,
          o.documentElement.scrollHeight,
          o.body?.scrollHeight || 0,
        )
      : n.innerHeight;
  a && (e = Math.max(0.5, Math.min(e, 16e3 / m, Math.sqrt(12e7 / (c * m)))));
  try {
    await o.fonts?.ready;
  } catch {}
  const p = await fontCSS(o).catch(() => ""),
    u = [],
    g = [];
  for (const d of o.querySelectorAll("*")) {
    const y = n.getComputedStyle(d),
      x = y.backdropFilter || y.webkitBackdropFilter;
    if (x && x !== "none") {
      const L = parseColor(y.backgroundColor) || {
          r: 255,
          g: 255,
          b: 255,
          a: 0,
        },
        S =
          L.a > 0.02
            ? L
            : isDark(readTint(o))
              ? { r: 28, g: 28, b: 30 }
              : { r: 250, g: 250, b: 250 };
      (g.push({ el: d, bg: d.style.backgroundColor }),
        (d.style.backgroundColor = `rgba(${S.r},${S.g},${S.b},${Math.max(L.a, 0.9)})`));
    }
    if (y.position !== "sticky") continue;
    const E = d.getBoundingClientRect().top,
      k = { el: d, pos: d.style.position, top: d.style.top };
    ((d.style.position = "relative"), (d.style.top = "0px"));
    const w = d.getBoundingClientRect().top;
    ((d.style.top = a ? "0px" : E - w + "px"), u.push(k));
  }
  const h =
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    b = (d) =>
      (a || (d.bottom > 0 && d.right > 0 && d.top < m && d.left < c)) &&
      d.width > 0,
    v = [];
  for (const d of [...o.images]) {
    const y = d.getBoundingClientRect();
    if (
      b(y) &&
      d.currentSrc &&
      ((!d.complete || !d.naturalWidth) &&
        ((d.loading = "eager"),
        await Promise.race([
          d.decode().catch(() => {}),
          new Promise((x) => setTimeout(x, 4e3)),
        ])),
      d.naturalWidth)
    ) {
      (d.currentSrc !== d.src ||
        d.srcset ||
        d.parentElement?.tagName === "PICTURE") &&
        (v.push({
          im: d,
          src: d.getAttribute("src"),
          srcset: d.getAttribute("srcset"),
          sizes: d.getAttribute("sizes"),
          w: d.style.width,
          h: d.style.height,
        }),
        (d.style.width = y.width + "px"),
        (d.style.height = y.height + "px"),
        d.removeAttribute("srcset"),
        d.removeAttribute("sizes"),
        (d.src = d.currentSrc));
      continue;
    }
    (v.push({
      im: d,
      src: d.getAttribute("src"),
      srcset: d.getAttribute("srcset"),
      sizes: d.getAttribute("sizes"),
      w: d.style.width,
      h: d.style.height,
    }),
      (d.style.width = y.width + "px"),
      (d.style.height = y.height + "px"),
      d.removeAttribute("srcset"),
      d.removeAttribute("sizes"),
      (d.src = h));
  }
  await Promise.all(v.map((d) => d.im.decode().catch(() => {})));
  try {
    const d = o.documentElement,
      y = n.getComputedStyle(d).backgroundColor,
      x = o.body ? n.getComputedStyle(o.body).backgroundColor : "",
      E = (k) => k && !/rgba\(.*,\s*0\)|transparent/.test(k);
    return await s.toCanvas(d, {
      width: c,
      height: m,
      canvasWidth: c,
      canvasHeight: m,
      pixelRatio: e,
      backgroundColor: E(y) ? y : E(x) ? x : "#ffffff",
      style: {
        margin: "0",
        marginTop: -f + "px",
        marginLeft: -l + "px",
        overflow: "hidden",
        height: "auto",
        zoom: "1",
        transform: "none",
      },
      filter: (k) =>
        !(
          k.nodeType === 8 ||
          k.id === "grf-inject" ||
          k.tagName === "SCRIPT" ||
          k.tagName === "SOURCE" ||
          k.tagName === "NOSCRIPT"
        ),
      cacheBust: !1,
      imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      ...(p ? { fontEmbedCSS: p } : {}),
    });
  } finally {
    for (const d of u)
      ((d.el.style.position = d.pos), (d.el.style.top = d.top));
    a && n.scrollTo(i, r);
    for (const d of g) d.el.style.backgroundColor = d.bg;
    for (const d of v) {
      const y = (x, E) =>
        E == null ? d.im.removeAttribute(x) : d.im.setAttribute(x, E);
      (y("srcset", d.srcset),
        y("sizes", d.sizes),
        y("src", d.src),
        (d.im.style.width = d.w),
        (d.im.style.height = d.h));
    }
  }
}
let exporting = !1;
function exportWhy(e) {
  const t = String(e?.message || e || "");
  return /carregar|html-to-image/i.test(t)
    ? ": o arquivo <code>assets/vendor/html-to-image.js</code> n\xE3o foi encontrado. Envie a pasta <code>assets</code> inteira junto com o app."
    : /tainted/i.test(t)
      ? ": o navegador bloqueou a c\xF3pia de uma imagem de outro endere\xE7o. Abra o GR Frames pelo seu dom\xEDnio (https://) e tente de novo."
      : /canvas|memory|size|toBlob|null/i.test(t)
        ? ": a imagem ficou grande demais para este navegador. Tente no Chrome ou diminua o zoom do sistema."
        : ". Detalhe: <code>" + esc(t.slice(0, 160)) + "</code>";
}
async function renderDevice(e, t = null) {
  const a = [];
  let n = "";
  // motor 3D: espera o giro acabar e a imagem parada da cor e do tema de agora
  // (a canvas viva não sai na cópia do html-to-image)
  await motor3d?.esperar();
  try {
    const o = await loadScript(window, "assets/vendor/html-to-image.js");
    for (const c of units)
      try {
        const l = await captureSite(e, c),
          f = document.createElement("img");
        ((f.className = "shot"),
          (f.src = l.toDataURL("image/png")),
          await f.decode(),
          $(".viewport", c.el).append(f),
          a.push(f));
      } catch (l) {
        console.warn(l);
        let f = !1;
        try {
          c.frame.contentDocument.body;
        } catch {
          f = !0;
        }
        n =
          f || !c.frame.contentDocument
            ? " Esse endere\xE7o \xE9 de outro dom\xEDnio e o navegador n\xE3o deixa copiar a p\xE1gina: a tela saiu em branco."
            : " N\xE3o consegui desenhar a p\xE1gina: a tela saiu em branco.";
      }
    devEl.classList.add("exporting", "with-stand");
    const [s, i] = devSize(!0);
    return (
      t == null && (t = Math.round(Math.max(s, i) * 0.06)),
      {
        canvas: await o.toCanvas(devEl, {
          pixelRatio: e,
          width: s + t * 2,
          height: i + t * 2,
          style: { margin: t + "px", zoom: "1" },
          filter: (c) => c.tagName !== "IFRAME",
          backgroundColor: null,
          ...(location.protocol === "file:" ? { skipFonts: !0 } : {}),
        }),
        warn: n,
        W: s,
        H: i,
        pad: t,
      }
    );
  } finally {
    (a.forEach((o) => o.remove()),
      devEl?.classList.remove("exporting", "with-stand"));
  }
}
const pngName = (e) => {
  const t = active?.domain || (external && new URL(external).host) || "mockup";
  return `${slug(t)}-${e}`;
};
function download(e, t) {
  const a = document.createElement("a");
  ((a.href = URL.createObjectURL(e)),
    (a.download = t),
    document.body.append(a),
    a.click(),
    a.remove(),
    setTimeout(() => URL.revokeObjectURL(a.href), 8e3));
}
const EXP_SIZES = {
    device: { label: "Tamanho original" },
    feed: { label: "Feed 4:5 \xB7 1080\xD71350", w: 1080, h: 1350 },
    story: { label: "Stories 9:16 \xB7 1080\xD71920", w: 1080, h: 1920 },
    square: { label: "Quadrado \xB7 1080\xD71080", w: 1080, h: 1080 },
    wide: { label: "Paisagem 16:9 \xB7 1920\xD71080", w: 1920, h: 1080 },
    page: { label: "P\xE1gina inteira, sem aparelho" },
  },
  EXP_FMT = {
    png: ["image/png", "png"],
    jpg: ["image/jpeg", "jpg"],
    webp: ["image/webp", "webp"],
  };
async function saveCanvas(e, t) {
  const a = EXP_FMT[prefs.expFmt] ? prefs.expFmt : "png";
  let [n, o] = EXP_FMT[a],
    s = e;
  if (a === "jpg") {
    ((s = document.createElement("canvas")),
      (s.width = e.width),
      (s.height = e.height));
    const c = s.getContext("2d");
    ((c.fillStyle = "#ffffff"),
      c.fillRect(0, 0, s.width, s.height),
      c.drawImage(e, 0, 0));
  }
  const i = await new Promise((c) => s.toBlob(c, n, 0.92));
  if (!i) throw new Error("canvas grande demais (toBlob)");
  i.type !== n && (o = i.type === "image/jpeg" ? "jpg" : "png");
  const r = pngName(`${t}.${o}`);
  return (download(i, r), shutter(), { name: r, w: e.width, h: e.height });
}
function shotSuffix() {
  const e =
      isLand()
        ? "-deitado"
        : prefs.device === "duo"
          ? prefs.duoOpen
            ? prefs.duoLand
              ? "-aberto-deitado"
              : "-aberto"
            : "-fechado"
          : "",
    t = MODELS[prefs.device] ? "-" + modelId() : "";
  return `${prefs.device}${t}${e}`;
}
async function exportPNG(e = 2) {
  if (d3) return exportD3();
  if (exporting || !devEl || d3Busy) return;
  exporting = !0;
  const t = $("#sidePng");
  t.disabled = !0;
  const a = EXP_SIZES[prefs.expSize] ? prefs.expSize : "device";
  note(
    a === "page"
      ? "Rolando e desenhando a p\xE1gina inteira\u2026"
      : "Gerando a imagem\u2026",
    0,
  );
  try {
    let n,
      o = "";
    if (a === "page") n = await captureSite(2, focused, { full: !0 });
    else {
      const i = await renderDevice(e);
      ((o = i.warn), (n = await composeExport(i.canvas, e)));
    }
    const s = await saveCanvas(
      n,
      a === "page"
        ? `pagina-inteira-${VP()}`
        : `${shotSuffix()}-${a === "device" ? e + "x" : a}`,
    );
    (track("Exportar", {
      tamanho: a,
      formato: prefs.expFmt || "png",
      aparelho: prefs.device,
    }),
      note(
        `Imagem salva: <b>${esc(s.name)}</b> (${s.w} \xD7 ${s.h}).` + o,
        o ? 9e3 : 4500,
      ));
  } catch (n) {
    (console.error(n),
      logErr(n, "exportar"),
      note("N\xE3o consegui gerar a imagem" + exportWhy(n), 9e3));
  } finally {
    ((exporting = !1), (t.disabled = !1));
  }
}
const MM_WIDE = { ipad: 134.8, imac: 547, mac: 623 },
  COMBO_DEVS = ["mac", "macbook", "ipad", "iphone", "android", "duo"],
  comboDevs = () => {
    const e = (prefs.combo || ["macbook", "ipad", "iphone"]).filter((t) =>
      COMBO_DEVS.includes(t),
    );
    return e.length >= 2 ? e : ["macbook", "ipad", "iphone"];
  },
  physMM = (e) =>
    e === "iphone" || e === "android" || e === "macbook"
      ? model(e).mm
      : e === "duo"
        ? (devSize(!0)[0] * 80) / 502
        : MM_WIDE[e];
function waitFrames() {
  return Promise.all(
    units.map(
      (e) =>
        new Promise((t) => {
          let a = !1;
          const n = () => {
            a || ((a = !0), t());
          };
          (e.frame.addEventListener("load", n, { once: !0 }),
            setTimeout(n, 6e3));
        }),
    ),
  ).then(() => new Promise((e) => setTimeout(e, 1400)));
}
async function exportCombo() {
  if (exporting || !devEl) return;
  exporting = !0;
  const e = $("#sidePng");
  e.disabled = !0;
  const t = {
      device: prefs.device,
      ipadLand: prefs.ipadLand,
      iphoneLand: prefs.iphoneLand,
      androidLand: prefs.androidLand,
      duoLand: prefs.duoLand,
    },
    a = comboDevs(),
    n = [];
  try {
    for (const [w, L] of a.entries()) {
      (note(
        `Montando a composi\xE7\xE3o: ${esc(devName(L))} (${w + 1} de ${a.length})<span class="prog"><i style="width:${(w / a.length) * 100}%"></i></span>`,
        0,
      ),
        (prefs.device = L),
        (prefs.ipadLand = !1),
        (prefs.iphoneLand = !1),
        (prefs.androidLand = !1),
        (prefs.duoLand = !1),
        buildDevice(),
        await waitFrames());
      const S = await renderDevice(2, 0);
      n.push({ d: L, c: S.canvas, mm: physMM(L) });
    }
    n.sort((w, L) => L.mm - w.mm);
    const o = n[0].c.width / n[0].mm;
    for (const w of n) {
      const L = (w.mm * o) / w.c.width;
      ((w.w = w.c.width * L), (w.h = w.c.height * L));
    }
    const s = n[0],
      i = n.filter((w, L) => L % 2 === 1),
      r = n.filter((w, L) => L && L % 2 === 0);
    let c = 0;
    for (const w of i) ((w.x = c - w.w * 0.6), (c = w.x));
    let l = s.w;
    for (const w of r) ((w.x = l - w.w * 0.4), (l = w.x + w.w));
    s.x = 0;
    const f = Math.min(0, ...n.map((w) => w.x)),
      m = Math.max(...n.map((w) => w.x + w.w)),
      p = Math.round(s.w * 0.08),
      u = Math.max(...n.map((w) => w.h)),
      g = Math.round(m - f + p * 2),
      h = Math.round(u + p * 2 + s.h * 0.03),
      b = Math.min(1, Math.sqrt(155e5 / (g * h))),
      v = document.createElement("canvas");
    ((v.width = Math.round(g * b)), (v.height = Math.round(h * b)));
    const d = v.getContext("2d"),
      y = h - p;
    (d.scale(b, b),
      n.forEach((w, L) =>
        d.drawImage(w.c, w.x - f + p, y - w.h + s.h * 0.012 * L, w.w, w.h),
      ));
    const x = await composeExport(v, 2),
      E =
        EXP_SIZES[prefs.expSize] && prefs.expSize !== "page"
          ? prefs.expSize
          : "device",
      k = await saveCanvas(
        x,
        `composicao-${a.join("-")}${E === "device" ? "" : "-" + E}`,
      );
    (track("Composi\xE7\xE3o", { aparelhos: a.join(",") }),
      note(
        `Composi\xE7\xE3o salva: <b>${esc(k.name)}</b> (${k.w} \xD7 ${k.h}).`,
        5e3,
      ));
  } catch (o) {
    (console.error(o),
      logErr(o, "exportar"),
      note("N\xE3o consegui montar a composi\xE7\xE3o" + exportWhy(o), 9e3));
  } finally {
    (Object.assign(prefs, t),
      savePrefs(),
      buildDevice(),
      (exporting = !1),
      (e.disabled = !1));
  }
}
function comboMenu(e) {
  const t = $("#resMenu");
  if (!t.hidden && t.dataset.for === "combo") {
    t.hidden = !0;
    return;
  }
  const a = new Set(comboDevs());
  ((t.dataset.for = "combo"),
    (t.innerHTML =
      '<div class="em-t">Aparelhos da composi\xE7\xE3o</div>' +
      COMBO_DEVS.map(
        (o) =>
          `<label class="em-check"><input type="checkbox" value="${o}" ${a.has(o) ? "checked" : ""}><span>${esc(devName(o))}</span></label>`,
      ).join("") +
      '<p class="em-note">Escolha dois ou mais. Cada um sai no tamanho real em rela\xE7\xE3o aos outros.</p><button type="button" class="btn btn--primary btn--wide" id="comboGo">Montar composi\xE7\xE3o</button>'));
  const n = () => {
    const o = [...t.querySelectorAll("input:checked")].map((s) => s.value);
    (($("#comboGo").disabled = o.length < 2), (prefs.combo = o), savePrefs());
  };
  (t.querySelectorAll("input").forEach((o) => (o.onchange = n)),
    ($("#comboGo").onclick = () => {
      ((t.hidden = !0), exportCombo());
    }),
    placeMenu(t, e));
}
function setScheme(e) {
  SCHEMES.includes(e) && ((prefs.scheme = e), savePrefs(), setDark());
}
const flipScheme = () => setScheme(devDark() ? "claro" : "escuro");
function syncTheme() {
  motor3d?.tema(devDark());
  const e = $("#themeBtn");
  e &&
    (e.classList.toggle("on", !!prefs.dark || devDark()),
    (e.dataset.tip = `Apar\xEAncia: app ${prefs.dark ? "escuro" : "claro"}, aparelho ${prefs.scheme === "sistema" ? "como o sistema" : prefs.scheme}`));
  const t = $("#resMenu");
  t &&
    !t.hidden &&
    t.dataset.for === "theme" &&
    (t.querySelectorAll("#devTheme .lg-opt").forEach((a) => {
      const n = a.dataset.value === prefs.scheme;
      (a.classList.toggle("on", n),
        a.setAttribute("aria-checked", n ? "true" : "false"));
    }),
    $("#devTheme")._lg?.place(!0));
}
function themeMenu(e) {
  const t = $("#resMenu");
  if (!t.hidden && t.dataset.for === "theme") {
    t.hidden = !0;
    return;
  }
  ((t.dataset.for = "theme"),
    (t.innerHTML = `<div class="em-t">App</div><div class="lgseg em-seg" id="appTheme"></div>
    <div class="em-t">Aparelho e site</div><div class="lgseg em-seg" id="devTheme"></div>
    <p class="em-note">O site recebe o modo do aparelho. Sistema segue o computador. A tecla A alterna entre claro e escuro.</p>`),
    LG.radios(
      $("#appTheme"),
      [
        { value: "claro", label: "Claro" },
        { value: "escuro", label: "Escuro" },
      ],
      prefs.dark ? "escuro" : "claro",
      (a) => {
        const n = $("#darkTog");
        ((n.checked = a === "escuro"),
          n.dispatchEvent(new Event("change")));
      },
    ),
    LG.radios(
      $("#devTheme"),
      [
        { value: "claro", label: "Claro" },
        { value: "escuro", label: "Escuro" },
        { value: "sistema", label: "Sistema" },
      ],
      prefs.scheme,
      setScheme,
    ),
    placeMenu(t, e));
}
function placeMenu(e, t) {
  e.hidden = !1;
  const a = t.getBoundingClientRect(),
    n = e.offsetWidth,
    o = e.offsetHeight,
    s = t.closest(".side");
  let i = s ? s.getBoundingClientRect().right + 12 : a.left,
    r = s ? a.top - o / 2 + a.height / 2 : a.bottom + 10;
  ((i = Math.max(8, Math.min(innerWidth - n - 8, i))),
    (r = Math.max(8, Math.min(innerHeight - o - 8, r))),
    (e.style.left = i + "px"),
    (e.style.top = r + "px"));
}
const VID_SPEED = {
    slow: ["Devagar", 0.6],
    normal: ["Normal", 1],
    fast: ["R\xE1pida", 1.7],
  },
  vidOpts = () => ({
    secs: [8, 15, 30, 60].includes(prefs.vidSecs) ? prefs.vidSecs : 15,
    speed: VID_SPEED[prefs.vidSpeed] ? prefs.vidSpeed : "normal",
    crop: prefs.vidCrop !== !1,
  }),
  canCrop = () => "CropTarget" in window;
function videoMenu(e) {
  const t = $("#resMenu");
  if (!t.hidden && t.dataset.for === "video") {
    t.hidden = !0;
    return;
  }
  t.dataset.for = "video";
  const a = vidOpts();
  ((t.innerHTML = `<div class="em-t">Dura\xE7\xE3o</div><div class="lgseg em-seg" id="vidSecs"></div>
    <div class="em-t">Velocidade da rolagem</div><div class="lgseg em-seg" id="vidSpeed"></div>
    <label class="switch em-sw" title="${canCrop() ? "Recorta o v\xEDdeo em volta do aparelho" : "Este navegador n\xE3o recorta: grava a tela de apresenta\xE7\xE3o inteira"}"><span>S\xF3 o aparelho</span><input type="checkbox" id="vidCrop" ${a.crop && canCrop() ? "checked" : ""} ${canCrop() ? "" : "disabled"}><i></i></label>
    <p class="em-note">O navegador vai pedir para escolher o que gravar: escolha <b>esta aba</b>. Esc encerra antes do fim.</p>
    <button type="button" class="btn btn--primary btn--wide" id="vidGo">Gravar ${a.secs} s</button>`),
    LG.radios(
      $("#vidSecs"),
      [8, 15, 30, 60].map((n) => ({ value: n, label: n + " s" })),
      a.secs,
      (n) => {
        ((prefs.vidSecs = n),
          savePrefs(),
          ($("#vidGo").textContent = `Gravar ${n} s`),
          syncVideoTile());
      },
    ),
    LG.radios(
      $("#vidSpeed"),
      Object.entries(VID_SPEED).map(([n, [o]]) => ({ value: n, label: o })),
      a.speed,
      (n) => {
        ((prefs.vidSpeed = n), savePrefs());
      },
    ),
    ($("#vidCrop").onchange = (n) => {
      ((prefs.vidCrop = n.target.checked), savePrefs());
    }),
    ($("#vidGo").onclick = () => {
      ((t.hidden = !0), recordVideo());
    }),
    placeMenu(t, e));
}
function syncVideoTile() {
  const e = $("#sideVideo small");
  e && (e.textContent = vidOpts().secs + " segundos");
}
let recording = null;
async function recordVideo() {
  if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) {
    note(
      "Este navegador n\xE3o grava a tela. Use o Chrome, o Edge ou o Firefox atualizados.",
      6e3,
    );
    return;
  }
  if (recording) {
    recording.stop();
    return;
  }
  const e = vidOpts();
  let t;
  try {
    t = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 60, displaySurface: "browser" },
      audio: !1,
      preferCurrentTab: !0,
      selfBrowserSurface: "include",
    });
  } catch {
    note("Grava\xE7\xE3o cancelada.", 3e3);
    return;
  }
  const a = t.getVideoTracks()[0],
    n =
      [
        "video/mp4;codecs=avc1.640028",
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4",
        "video/webm;codecs=vp9",
        "video/webm",
      ].find((p) => MediaRecorder.isTypeSupported(p)) || "";
  try {
    focused.frame.contentWindow.scrollTo(0, 0);
  } catch {}
  ((autoSpeed = VID_SPEED[e.speed][1]),
    present(!0, !1),
    document.body.classList.add("recording"),
    await new Promise((p) => setTimeout(p, 700)));
  let o = null;
  if (e.crop && canCrop() && a.cropTo)
    try {
      const p = holder.getBoundingClientRect(),
        u = Math.round(Math.max(p.width, p.height) * 0.06);
      ((o = document.createElement("div")),
        (o.className = "crop-box"),
        Object.assign(o.style, {
          left: p.left - u + "px",
          top: p.top - u + "px",
          width: p.width + u * 2 + "px",
          height: p.height + u * 2 + "px",
        }),
        document.body.append(o),
        await a.cropTo(await CropTarget.fromElement(o)));
    } catch (p) {
      console.warn(p);
    }
  const s = new MediaRecorder(t, { mimeType: n, videoBitsPerSecond: 16e6 }),
    i = [];
  ((s.ondataavailable = (p) => p.data.size && i.push(p.data)), s.start(500));
  const r = () => {
    s.state !== "inactive" && s.stop();
  };
  recording = { stop: r };
  const c = setTimeout(r, e.secs * 1e3);
  a.addEventListener("ended", r);
  const l = (p) => {
    p.key === "Escape" && r();
  };
  if (
    (document.addEventListener("keydown", l, !0),
    await new Promise((p) => (s.onstop = p)),
    document.removeEventListener("keydown", l, !0),
    clearTimeout(c),
    t.getTracks().forEach((p) => p.stop()),
    o?.remove(),
    (recording = null),
    (autoSpeed = 1),
    document.body.classList.remove("recording"),
    present(!1),
    !i.length)
  ) {
    note(
      'A grava\xE7\xE3o n\xE3o captou nada. Tente de novo escolhendo "esta aba".',
      6e3,
    );
    return;
  }
  const f = n.includes("mp4") ? "mp4" : "webm",
    m = pngName(`${shotSuffix()}-${e.secs}s.${f}`);
  (download(new Blob(i, { type: n || "video/webm" }), m),
    track("V\xEDdeo", { segundos: e.secs }),
    note(
      `V\xEDdeo salvo: <b>${esc(m)}</b>.` +
        (f === "webm"
          ? " Para o Instagram, converta para MP4 (o Chrome j\xE1 grava em MP4)."
          : ""),
      7e3,
    ));
}
let autoRaf = 0,
  autoPause = 0,
  autoLast = 0,
  autoHold = 0,
  autoV = 0,
  autoSeen = new Set(),
  autoSpeed = 1;
function autoScrollStep(e) {
  autoRaf = requestAnimationFrame(autoScrollStep);
  const t = autoLast ? Math.min(64, e - autoLast) : 16;
  if (((autoLast = e), e < autoPause || e < autoHold)) return;
  let a, n;
  try {
    ((a = focused.frame.contentWindow),
      (n = a.document.documentElement.scrollHeight - a.innerHeight));
  } catch {
    return;
  }
  if (n <= 4) return;
  if (a.scrollY >= n - 2) {
    ((autoHold = e + 2200),
      (autoSeen = new Set()),
      setTimeout(() => {
        try {
          a.scrollTo({ top: 0, behavior: "smooth" });
        } catch {}
      }, 1400),
      (autoHold = e + 4200));
    return;
  }
  let o = 1e9;
  for (const i of a.document.querySelectorAll("h1,h2,h3")) {
    const r = i.getBoundingClientRect().top;
    if (
      (r > -40 &&
        r < a.innerHeight &&
        (o = Math.min(o, Math.abs(r - a.innerHeight * 0.28))),
      r < a.innerHeight * 0.28 && r > 0 && !autoSeen.has(i))
    ) {
      (autoSeen.add(i), (autoHold = e + 1100));
      return;
    }
  }
  const s = 0.35 + 0.65 * Math.min(1, o / 260);
  ((autoV +=
    ((a.innerHeight / 9) * s * autoSpeed - autoV) * Math.min(1, t / 220)),
    a.scrollBy(0, (autoV * t) / 1e3));
}
function setAutoScroll(e) {
  (cancelAnimationFrame(autoRaf),
    (autoRaf = 0),
    (autoLast = 0),
    e &&
      ((autoHold = performance.now() + 1500),
      (autoV = 0),
      (autoSeen = new Set()),
      (autoRaf = requestAnimationFrame(autoScrollStep))));
}
function pauseAuto() {
  autoPause = performance.now() + 4e3;
}
let loupeOn = !1,
  loupe = null;
function loupeScale() {
  return Math.max(1, zoomNow * (VPW() / VP()) * 2);
}
function ensureLoupe(e) {
  loupe ||
    ((loupe = document.createElement("div")),
    (loupe.className = "loupe"),
    (loupe.hidden = !0),
    (loupe.innerHTML = '<iframe tabindex="-1" aria-hidden="true"></iframe>'),
    loupe.firstChild.addEventListener("load", () => {
      try {
        const n = loupe.firstChild.contentDocument,
          o = n.createElement("style");
        ((o.textContent =
          "html,html *{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}"),
          n.head.append(o));
      } catch {}
    }),
    document.body.append(loupe));
  const t = loupe.firstChild,
    a = srcOf(e);
  return (
    a &&
      loupe.dataset.src !== a &&
      ((loupe.dataset.src = a), setFrameUrl(t, a)),
    (t.style.width = VP() + "px"),
    (t.style.height = Math.round(e.frame.offsetHeight) + "px"),
    t
  );
}
function hookLoupe(e) {
  let t;
  try {
    ((t = e.frame.contentWindow), t.document);
  } catch {
    return;
  }
  (t.addEventListener(
    "mousemove",
    (a) => {
      loupeOn && showLoupe(e, a.clientX, a.clientY);
    },
    { passive: !0 },
  ),
    t.document.addEventListener("mouseleave", () => {
      loupe && ((loupe.hidden = !0), (lp = null));
    }),
    t.addEventListener(
      "scroll",
      () => {
        if (loupeOn && loupe)
          try {
            loupe.firstChild.contentWindow.scrollTo(t.scrollX, t.scrollY);
          } catch {}
      },
      { passive: !0 },
    ),
    loupeOn && ensureLoupe(e));
}
let lp = null;
function showLoupe(e, t, a) {
  ensureLoupe(e);
  const n = e.frame.getBoundingClientRect(),
    o = n.width / VP(),
    s = n.left + t * o,
    i = n.top + a * o;
  ((loupe.hidden || !lp) &&
    ((lp = { u: e, x: s, y: i, tx: s, ty: i, raf: 0 }),
    (loupe.hidden = !1),
    REDUCE.matches ||
      loupe.animate(
        [
          { scale: 0.9, opacity: 0 },
          { scale: 1, opacity: 1 },
        ],
        { duration: 150, easing: EASE_OUT },
      )),
    Object.assign(lp, { u: e, tx: s, ty: i }),
    lp.raf || (lp.raf = requestAnimationFrame(loupeStep)));
}
function loupeStep() {
  if (!lp || loupe.hidden) {
    lp && (lp.raf = 0);
    return;
  }
  const e = REDUCE.matches ? 1 : 0.28;
  ((lp.x += (lp.tx - lp.x) * e), (lp.y += (lp.ty - lp.y) * e));
  const t = 170,
    a = loupeScale(),
    n = lp.u,
    o = loupe.firstChild,
    s = n.frame.getBoundingClientRect(),
    i = s.width / VP(),
    r = (lp.x - s.left) / i,
    c = (lp.y - s.top) / i;
  ((loupe.style.transform = `translate(${lp.x - t}px,${lp.y - t}px)`),
    (o.style.transform = `translate(${t - r * a}px,${t - c * a}px) scale(${a})`));
  try {
    const l = n.frame.contentWindow,
      f = o.contentWindow;
    (f.scrollY !== l.scrollY || f.scrollX !== l.scrollX) &&
      f.scrollTo(l.scrollX, l.scrollY);
  } catch {}
  lp.raf =
    Math.abs(lp.tx - lp.x) + Math.abs(lp.ty - lp.y) > 0.3
      ? requestAnimationFrame(loupeStep)
      : 0;
}
function setLoupe(e) {
  ((loupeOn = e),
    $("#loupeBtn").classList.toggle("on", e),
    e
      ? (focused && ensureLoupe(focused),
        note(
          "Lupa ligada: passe o mouse sobre o site para ler em tamanho real. Tecla L desliga.",
          3500,
        ))
      : loupe && (loupe.hidden = !0));
}
$("#loupeBtn").onclick = () => setLoupe(!loupeOn);
const EXP_BG = {
  none: "Transparente",
  light: "Est\xFAdio claro",
  dark: "Est\xFAdio escuro",
  color: "Cor",
};
let wmIcon = null;
const WM_ICON =
    "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjIyLjUgMjIgODQgODQiIHdpZHRoPSI4NCIgaGVpZ2h0PSI4NCIgcm9sZT0iaW1nIiBhcmlhLWxhYmVsPSJHUkJyYW5kcyI+CiAgPHRpdGxlPkdSQnJhbmRzPC90aXRsZT4KICA8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgyNS4zMCwyNC4wMCkiPjxnIHRyYW5zZm9ybT0ic2NhbGUoMS4wMDEyNSkgdHJhbnNsYXRlKC0xNi4wLC04LjIpIj48ZGVmcz4KICAgIDxjbGlwUGF0aCBpZD0iZXQiPjxyZWN0IHg9Ii02MCIgeT0iLTYwIiB3aWR0aD0iMjIwIiBoZWlnaHQ9IjEwNyIvPjwvY2xpcFBhdGg+CiAgICA8Y2xpcFBhdGggaWQ9ImViIj48cmVjdCB4PSItNjAiIHk9IjUzIiB3aWR0aD0iMjIwIiBoZWlnaHQ9IjE2MCIvPjwvY2xpcFBhdGg+CiAgPC9kZWZzPgogIDxnIGZpbGw9IiMwRTBFMTAiIHRyYW5zZm9ybT0icm90YXRlKC0yMiA1MCA1MCkiPgogICAgPGcgY2xpcC1wYXRoPSJ1cmwoI2V0KSI+PGNpcmNsZSBjeD0iNTAiIGN5PSI1MCIgcj0iMzgiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEwLDApIi8+PC9nPgogICAgPGcgY2xpcC1wYXRoPSJ1cmwoI2ViKSI+PGNpcmNsZSBjeD0iNTAiIGN5PSI1MCIgcj0iMzgiLz48L2c+CiAgPC9nPjwvZz48L2c+Cjwvc3ZnPgo=",
  loadImg = (e) =>
    new Promise((t, a) => {
      const n = new Image();
      ((n.onload = () => t(n)), (n.onerror = a), (n.src = e));
    });
let bgImg = null,
  bgUrl = "";
async function loadBgImage() {
  try {
    const e = await db.get("data", "__bgimg");
    if (!e?.blob) return;
    (bgUrl && URL.revokeObjectURL(bgUrl),
      (bgUrl = URL.createObjectURL(e.blob)),
      (bgImg = await loadImg(bgUrl)));
    const t = $('#sideBg [data-value="image"] .lg-sw');
    t && (t.style.backgroundImage = `url("${bgUrl}")`);
  } catch {}
}
async function setBgImage(e) {
  e &&
    (await db.put("data", { id: "__bgimg", blob: e }).catch(() => {}),
    await loadBgImage(),
    (prefs.expBg = "image"),
    savePrefs(),
    renderSideExport());
}
const coverDraw = (e, t, a, n) => {
  const o = Math.max(a / t.width, n / t.height),
    s = t.width * o,
    i = t.height * o;
  e.drawImage(t, (a - s) / 2, (n - i) / 2, s, i);
};
async function composeExport(e, t) {
  let a = prefs.expBg || "none";
  const n = prefs.expWm !== !1;
  a === "image" && !bgImg && (a = "none");
  const o = EXP_SIZES[prefs.expSize]?.w ? EXP_SIZES[prefs.expSize] : null;
  if (!o && a === "none" && !n) return e;
  const s = o ? o.w : e.width,
    i = o ? o.h : e.height,
    r = document.createElement("canvas");
  ((r.width = s), (r.height = i));
  const c = r.getContext("2d");
  c.imageSmoothingQuality = "high";
  let l = !1;
  if (a === "image") {
    coverDraw(c, bgImg, s, i);
    const f = document.createElement("canvas");
    f.width = f.height = 16;
    const m = f.getContext("2d");
    coverDraw(m, bgImg, 16, 16);
    const p = m.getImageData(0, 0, 16, 16).data;
    let u = 0;
    for (let g = 0; g < p.length; g += 4)
      u += 0.2126 * p[g] + 0.7152 * p[g + 1] + 0.0722 * p[g + 2];
    l = u / (p.length / 4) / 255 < 0.55;
  } else if (a !== "none") {
    const f =
      a === "light"
        ? "#f2f2f4"
        : a === "dark"
          ? "#0e0e10"
          : prefs.expColor || "#E3362E";
    ((l = hexDark(f)), (c.fillStyle = f), c.fillRect(0, 0, s, i));
    const m = c.createRadialGradient(
      s / 2,
      i * 0.28,
      0,
      s / 2,
      i * 0.28,
      Math.max(s, i) * 0.8,
    );
    (m.addColorStop(0, l ? "rgba(255,255,255,.10)" : "rgba(255,255,255,.55)"),
      m.addColorStop(1, l ? "rgba(0,0,0,.35)" : "rgba(0,0,0,.06)"),
      (c.fillStyle = m),
      c.fillRect(0, 0, s, i));
  }
  if (o) {
    const f = Math.min((s * 0.84) / e.width, (i * (n ? 0.8 : 0.86)) / e.height),
      m = e.width * f,
      p = e.height * f;
    c.drawImage(e, (s - m) / 2, (i - p) / 2 - (n ? i * 0.02 : 0), m, p);
  } else c.drawImage(e, 0, 0);
  if (n) {
    try {
      wmIcon ||= await loadImg(WM_ICON);
    } catch {}
    await document.fonts.load("600 20px Inter").catch(() => {});
    const f = Math.round(
        o ? Math.min(s, i) * 0.028 : Math.max(16 * t, Math.min(s, i) * 0.03),
      ),
      m = Math.round(f * 1.4);
    ((c.font = `600 ${f}px Inter, sans-serif`), (c.textBaseline = "middle"));
    const p = "GR Brands",
      u = c.measureText(p).width,
      g = c.measureText(".").width,
      h = Math.round(f * 1.05),
      b = Math.round(f * 0.4),
      v = s - m - (h + b + u + g),
      d = i - m - f / 2,
      y =
        a === "none"
          ? prefs.dark
            ? "#ffffff"
            : "#0E0E10"
          : l
            ? "#ffffff"
            : "#0E0E10";
    if (((c.globalAlpha = 0.9), wmIcon))
      if (y === "#ffffff") {
        const E = document.createElement("canvas");
        E.width = E.height = h;
        const k = E.getContext("2d");
        (k.drawImage(wmIcon, 0, 0, h, h),
          (k.globalCompositeOperation = "source-in"),
          (k.fillStyle = "#fff"),
          k.fillRect(0, 0, h, h),
          c.drawImage(E, v, d - h / 2));
      } else c.drawImage(wmIcon, v, d - h / 2, h, h);
    ((c.fillStyle = y), c.fillText(p, v + h + b, d));
    const x =
      a === "color" &&
      /^#?(e|f|d|c)/i.test(prefs.expColor || "") &&
      parseInt((prefs.expColor || "#000").slice(3, 5), 16) < 110;
    ((c.fillStyle = x ? y : "#E3362E"),
      c.fillText(".", v + h + b + u, d),
      (c.globalAlpha = 1));
  }
  return r;
}
function renderSideExport() {
  const e = prefs.expColor || "#E3362E";
  (LG.radios(
    $("#sideBg"),
    [
      {
        value: "none",
        label: "Transp.",
        title: "Fundo transparente",
        swatch: "sw-none",
      },
      {
        value: "light",
        label: "Claro",
        title: "Est\xFAdio claro",
        swatch: "sw-light",
      },
      {
        value: "dark",
        label: "Escuro",
        title: "Est\xFAdio escuro",
        swatch: "sw-dark",
      },
      {
        value: "color",
        label: "Cor",
        title: "Fundo na cor escolhida (toque para trocar a cor)",
        swatch: "sw-color",
        color: e,
      },
      {
        value: "image",
        label: "Imagem",
        title: "Fundo com uma imagem sua (toque para escolher)",
        swatch: "sw-image",
      },
    ],
    prefs.expBg || "none",
    (a) => {
      ((prefs.expBg = a),
        savePrefs(),
        a === "color" && $("#sideColor").click(),
        a === "image" && $("#sideBgImg").click());
    },
  ),
    bgUrl &&
      ($('#sideBg [data-value="image"] .lg-sw').style.backgroundImage =
        `url("${bgUrl}")`),
    ($("#sideColor").value = e),
    ($("#sideWm").checked = prefs.expWm !== !1));
  const t = $("#sideSize");
  (t.options.length ||
    (t.innerHTML = Object.entries(EXP_SIZES)
      .map(([a, n]) => `<option value="${a}">${n.label}</option>`)
      .join("")),
    (t.value = EXP_SIZES[prefs.expSize] ? prefs.expSize : "device"),
    LG.radios(
      $("#sideFmt"),
      [
        { value: "png", label: "PNG" },
        { value: "jpg", label: "JPG" },
        { value: "webp", label: "WebP" },
      ],
      EXP_FMT[prefs.expFmt] ? prefs.expFmt : "png",
      (a) => {
        ((prefs.expFmt = a), savePrefs(), syncSaveLabel());
      },
    ),
    syncSaveLabel());
}
function syncSaveLabel() {
  const e = (EXP_FMT[prefs.expFmt] ? prefs.expFmt : "png").toUpperCase(),
    t = prefs.expSize === "page";
  $("#sidePng span").textContent = t
    ? `Salvar p\xE1gina inteira (${e})`
    : `Salvar ${e}`;
}
($("#sideSize").addEventListener("change", (e) => {
  ((prefs.expSize = e.target.value), savePrefs(), syncSaveLabel());
}),
  $("#sideBgImg").addEventListener("change", (e) => {
    const t = e.target.files[0];
    ((e.target.value = ""), setBgImage(t));
  }),
  $("#sideColor").addEventListener("input", (e) => {
    ((prefs.expColor = e.target.value), (prefs.expBg = "color"), savePrefs());
    const t = $('#sideBg [data-value="color"] .lg-sw');
    t && (t.style.background = e.target.value);
  }),
  $("#sideWm").addEventListener("change", (e) => {
    ((prefs.expWm = e.target.checked), savePrefs());
  }),
  loadBgImage(),
  ($("#sidePng").onclick = () => exportPNG(isPhone(prefs.device) ? 3 : 2)),
  ($("#sideCombo").onclick = (e) => comboMenu(e.currentTarget)),
  ($("#sideVideo").onclick = (e) => videoMenu(e.currentTarget)),
  syncVideoTile(),
  ($("#sidePop").onclick = () => act("pop")),
  ($("#sideKeys").onclick = () => toggleKeys()),
  renderSideExport(),
  LG.track($("#deviceSeg"), "button"));
/* Apresentar (014): o palco não pisca mais. Uma cópia do fundo antigo fica
   por cima do novo e some em 300 ms; o aparelho vai para o tamanho novo
   deslizando (flipHolder). */
function sceneFade() {
  if (REDUCE.matches) return;
  const e = getComputedStyle(stage),
    t = document.createElement("div");
  ((t.className = "scene-fade"),
    (t.style.backgroundColor = e.backgroundColor),
    (t.style.backgroundImage = e.backgroundImage),
    stage.prepend(t),
    t
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        easing: EASE_OUT,
        fill: "forwards",
      })
      .finished.then(
        () => t.remove(),
        () => t.remove(),
      ));
}
function present(e, t = !0) {
  (sceneFade(),
    flipHolder(
      () => (document.body.classList.toggle("present", e), fit()),
      300,
      EASE_OUT,
    ));
  const a = prefs.expBg === "image" && !bgUrl ? "light" : prefs.expBg;
  ((document.body.dataset.scene = e ? (a && a !== "none" ? a : "light") : ""),
    document.body.style.setProperty("--scene", prefs.expColor || "#E3362E"),
    document.body.style.setProperty(
      "--scene-img",
      bgUrl ? `url("${bgUrl}")` : "none",
    ),
    ($("#presentMark").hidden = !(e && prefs.expWm !== !1)),
    e
      ? (t && document.documentElement.requestFullscreen?.().catch(() => {}),
        poke(),
        prefs.zoom !== "fit" && setZoom("fit"))
      : document.fullscreenElement &&
        document.exitFullscreen?.().catch(() => {}),
    setAutoScroll(e && prefs.autoScroll !== !1),
    requestAnimationFrame(fit));
}
let pokeT;
function poke() {
  (document.body.classList.add("moved"),
    clearTimeout(pokeT),
    (pokeT = setTimeout(() => document.body.classList.remove("moved"), 1800)));
}
(document.addEventListener("mousemove", () => {
  document.body.classList.contains("present") && poke();
}),
  document.addEventListener("fullscreenchange", () => {
    !document.fullscreenElement &&
      document.body.classList.contains("present") &&
      present(!1);
  }));
function setRes(e) {
  const t = prefs.device;
  DESK[t] &&
    ((prefs.res = { ...(prefs.res || {}), [resKey(t)]: e }),
    savePrefs(),
    flipHolder(() => buildDevice(), 300));
}
(($("#scaleBtn").onclick = (e) => {
  e.stopPropagation();
  const t = $("#resMenu"),
    a = prefs.device;
  if (!t.hidden) {
    t.hidden = !0;
    return;
  }
  const n = deskRes(a)[0],
    s = (r) => Math.round((r * DESK[a].sh) / DESK[a].screen);
  ((t.innerHTML =
    `<div class="em-t">Resolu\xE7\xE3o da tela \xB7 ${devName(a)}</div>` +
    DESK[a].res
      .map(
        ([r, c]) =>
          `<button type="button" data-w="${r}" class="${r === n ? "on" : ""}"><b>${r} \xD7 ${s(r)}</b><span>${c}${r === DESK[a].def ? " \xB7 recomendada" : ""}</span></button>`,
      )
      .join("") +
    '<p class="em-note">Resolu\xE7\xF5es menores deixam o texto do site maior na vista, como em Ajustes &gt; Telas.</p>'),
    t.querySelectorAll("[data-w]").forEach(
      (r) =>
        (r.onclick = () => {
          ((t.hidden = !0), setRes(+r.dataset.w));
        }),
    ));
  const i = $("#scaleBtn").getBoundingClientRect();
  ((t.style.left = i.left + "px"),
    (t.style.top = i.bottom + 10 + "px"),
    (t.hidden = !1));
}),
  document.addEventListener("pointerdown", (e) => {
    const t = $("#resMenu");
    !t.hidden &&
      !e.target.closest(
        "#resMenu, #scaleBtn, #sizeBtn, #sideCombo, #sideVideo, #sidePresent, #themeBtn",
      ) &&
      (t.hidden = !0);
  }),
  ($("#modelBtn").onclick = () => cycleModel()));
function setFreeSize(e, t) {
  ((prefs.free = { w: Math.round(e), h: Math.round(t) }),
    savePrefs(),
    flipHolder(() => buildDevice(), 300));
}
(($("#sizeBtn").onclick = (e) => {
  e.stopPropagation();
  const t = $("#resMenu");
  if (!t.hidden) {
    t.hidden = !0;
    return;
  }
  const [a, n] = freeSize();
  ((t.innerHTML =
    '<div class="em-t">Tamanho da tela</div>' +
    FREE_PRESETS.map(
      ([s, i, r]) =>
        `<button type="button" data-w="${s}" data-h="${i}" class="${s === a && i === n ? "on" : ""}"><b>${s} \xD7 ${i}</b><span>${r}</span></button>`,
    ).join("") +
    `<form class="em-size" id="freeForm"><input type="number" min="240" max="3840" value="${a}" aria-label="Largura"><i>\xD7</i><input type="number" min="240" max="2400" value="${n}" aria-label="Altura"><button type="submit" class="btn btn--sm">Usar</button></form>`),
    t.querySelectorAll("[data-w]").forEach(
      (s) =>
        (s.onclick = () => {
          ((t.hidden = !0), setFreeSize(+s.dataset.w, +s.dataset.h));
        }),
    ),
    ($("#freeForm").onsubmit = (s) => {
      s.preventDefault();
      const [i, r] = [...s.target.querySelectorAll("input")].map(
        (c) => +c.value,
      );
      i && r && ((t.hidden = !0), setFreeSize(i, r));
    }));
  const o = $("#sizeBtn").getBoundingClientRect();
  ((t.style.left = o.left + "px"),
    (t.style.top = o.bottom + 10 + "px"),
    (t.hidden = !1));
}),
  ($("#rotateBtn").onclick = () => {
    const e = prefs.device,
      t = landKey(e),
      a = !prefs[t],
      n = (e === "duo" ? 1 : -1) * (a ? 1 : -1);
    morphDevice("rotate", {
      dir: n,
      apply: () => {
        prefs[t] = !prefs[t];
      },
    });
  }),
  ($("#foldBtn").onclick = () =>
    d3Busy ||
    (d3
      ? (d3.setOpen(!d3.open), syncD3())
      : morphDevice("fold", {
      open: !prefs.duoOpen,
      apply: () => {
        prefs.duoOpen = !prefs.duoOpen;
      },
    }))),
  ($("#exitBtn").onclick = () => present(!1)));
function flipHolder(e, t = 380, ease = "cubic-bezier(.3,0,.2,1)") {
  const a = holder.getBoundingClientRect();
  if ((e(), REDUCE.matches || holder.hidden)) return;
  const n = holder.getBoundingClientRect();
  if (!n.width || !a.width) return;
  const o = a.left - n.left,
    s = a.top - n.top,
    i = a.width / n.width;
  (Math.abs(o) < 1 && Math.abs(s) < 1 && Math.abs(i - 1) < 0.005) ||
    (holder.getAnimations().forEach((r) => r.cancel()),
    animateSoon(
      holder,
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${o}px,${s}px) scale(${i})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: t, easing: ease },
    ));
}
/* Painel lateral numa etapa só: painel, aparelho e barra se mexem JUNTOS
   (280 ms, curva de gaveta). Ao fechar, a coluna da grade fecha na hora e o
   painel fica preso no lugar antigo (.side-leaving) enquanto desliza para
   fora. Apertar P no meio inverte a partir de onde está. */
function toggleSide() {
  if (matchMedia("(max-width:1180px)").matches) {
    document.body.classList.toggle("side-open");
    return;
  }
  const e = $("#side"),
    t = getComputedStyle(e),
    a = {
      opacity: t.opacity,
      transform: t.transform === "none" ? "none" : t.transform,
    },
    n = e.getBoundingClientRect(),
    o = !prefs.sideClosed;
  ((prefs.sideClosed = o),
    savePrefs(),
    e.getAnimations().forEach((c) => c.cancel()));
  const s = barSnap();
  if (
    (o &&
      !REDUCE.matches &&
      (Object.assign(e.style, {
        left: n.left + "px",
        top: n.top + "px",
        width: n.width + "px",
        height: n.height + "px",
        padding: t.padding,
      }),
      e.classList.add("side-leaving")),
    o ||
      (e.classList.remove("side-leaving"),
      (e.style.left =
        e.style.top =
        e.style.width =
        e.style.height =
        e.style.padding =
          "")),
    flipHolder(
      () => {
        (document.body.classList.toggle("side-closed", o), fit());
      },
      280,
      EASE_DRAWER,
    ),
    REDUCE.matches)
  )
    return;
  (barItems().forEach((c) => c.getAnimations().forEach((l) => l.cancel())),
    barFlip(s, 280, EASE_DRAWER));
  const i = { transform: "translateX(-24px)", opacity: 0 },
    r = e.animate(
      o
        ? [a, i]
        : [
            a.opacity === "1" && !e.classList.contains("side-leaving") ? i : a,
            { transform: "none", opacity: 1 },
          ],
      {
        duration: 280,
        easing: EASE_DRAWER,
        fill: o ? "forwards" : "none",
      },
    );
  o &&
    r.finished.then(
      () => {
        (e.classList.remove("side-leaving"),
          (e.style.left =
            e.style.top =
            e.style.width =
            e.style.height =
            e.style.padding =
              ""),
          r.cancel());
      },
      () => {},
    );
}
(($("#toggleSide").onclick = toggleSide),
  document.body.classList.toggle("side-closed", !!prefs.sideClosed),
  ($("#urlForm").onsubmit = (e) => {
    e.preventDefault();
    const t = $("#urlInput").value;
    t.trim() && (openExternal(t), ($("#urlInput").value = ""));
  }),
  $("#domainInput").addEventListener("input", (e) => {
    active &&
      ((active.domain = e.target.value.trim() || slug(active.name)),
      updateAddr(),
      clearTimeout(e.target._t),
      (e.target._t = setTimeout(() => persist(active).catch(() => {}), 500)));
  }),
  document.addEventListener("click", (e) => {
    document.body.classList.contains("side-open") &&
      !e.target.closest(".side") &&
      !e.target.closest("#toggleSide") &&
      !e.target.closest('[data-act="pages"]') &&
      document.body.classList.remove("side-open");
  }),
  window.addEventListener("keydown", handleKey));
function handleKey(e) {
  const t = e.target;
  if (
    (t.closest && t.closest("input, textarea, select, [contenteditable]")) ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  const a = {
    1: "iphone",
    2: "duo",
    3: "ipad",
    4: "macbook",
    5: "mac",
    6: "android",
    7: "livre",
  };
  if (d3Active() && /^[lLtT0+=_-]$/.test(e.key)) return;
  if (e.key === "Escape" && d3Active()) return closeDuo3d();
  (a[e.key] && switchDevice(a[e.key]),
    (e.key === "d" || e.key === "D") &&
      prefs.device === "duo" &&
      setDuo3d(!d3Active()),
    (e.key === "r" || e.key === "R") && reloadFrame(),
    (e.key === "e" || e.key === "E") &&
      exportPNG(isPhone(prefs.device) ? 3 : 2),
    (e.key === "+" || e.key === "=") && zoomStep(1),
    (e.key === "-" || e.key === "_") && zoomStep(-1),
    e.key === "0" && setZoom("fit"),
    (e.key === "l" || e.key === "L") && setLoupe(!loupeOn),
    (e.key === "a" || e.key === "A") && flipScheme(),
    e.key === "?" && toggleKeys(),
    (e.key === "c" || e.key === "C") && setCompare(!compareOn),
    e.key === "Escape" &&
      ($("#keys").hidden || toggleKeys(!1), compareOn && setCompare(!1)),
    (e.key === "s" || e.key === "S") &&
      document.body.classList.contains("present") &&
      ((prefs.autoScroll = !autoRaf), savePrefs(), setAutoScroll(!autoRaf)),
    (e.key === "t" || e.key === "T") &&
      BIG.has(prefs.device) &&
      $("#zoomScreen").click(),
    (e.key === "f" || e.key === "F") &&
      present(!document.body.classList.contains("present")),
    (e.key === "p" || e.key === "P") && toggleSide(),
    e.key === "Escape" &&
      document.body.classList.contains("present") &&
      present(!1));
}
(async () => {
  const e = !!(prefs.last?.id || prefs.last?.url);
  (renderProject(),
    buildDevice({ defer: e }),
    (swReady = FORCE_DIRECT ? !1 : await startSW()),
    (direct = !swReady),
    document.documentElement.classList.toggle("direct", direct));
  const t = prefs.last;
  if (t?.url) external = t.url;
  else if (t?.id)
    try {
      const a = await loadProject(t.id);
      a && ((active = a), a.needsPermission || projects.set(a.id, a));
    } catch (a) {
      console.warn(a);
    }
  (renderProject(),
    (e || direct) &&
      units.forEach((a) => {
        ((a.pendingSrc = null), setFrameUrl(a.frame, startUrl()));
      }),
    updateAddr());
})();
/* ---------- iPhone Duo em 3D (2.5.0) ----------
   Como o visualizador do Galaxy Z Fold8 no site da Samsung: o aparelho vira
   um modelo 3D (assets/duo3d.js, three.js) que se gira 360° arrastando, abre
   e fecha pelo próprio botão Fechado/Aberto e troca de cor pelas bolinhas.
   As duas telas são capturas do site (a de fora com o Duo fechado e a de
   dentro com o Duo aberto deitado), tiradas com o mesmo desenho da
   exportação em PNG. */
// var e function: o syncControls roda no carregamento, antes desta parte
var d3 = null,
  d3Busy = !1,
  d3Mod = null;
function d3Active() {
  return !!d3 || d3Busy;
}
function duoFinishNow() {
  const e = finishesOf("duo");
  return e[prefs.finish[finishKey("duo")]] || Object.values(e)[0];
}
// desenha a tela do Duo (vidro preto + site) num canvas, no estado pedido
async function duoShot(e) {
  const t = srcOf(units[0]),
    a = !!prefs.duoOpen === e && (!e || !!prefs.duoLand);
  let n = devEl,
    o = units[0],
    s = null;
  if (!a) {
    if (!t || t === "about:blank") return null;
    ((s = duoGhost3d(devEl, e, t)),
      await Promise.race([s.ready, new Promise((l) => setTimeout(l, 9e3))]),
      await new Promise((l) => setTimeout(l, 350)),
      scrollToRatio(s.frame, scrollRatio(units[0].frame)),
      await new Promise((l) => setTimeout(l, 150)),
      (n = s.el),
      (o = { frame: s.frame }),
      Object.assign(n.style, {
        visibility: "visible",
        opacity: "0",
        pointerEvents: "none",
      }));
  }
  let i = null;
  try {
    const l = await loadScript(window, "assets/vendor/html-to-image.js");
    try {
      const f = await captureSite(2, o);
      ((i = document.createElement("img")),
        (i.className = "shot"),
        (i.src = f.toDataURL("image/png")),
        await i.decode(),
        $(".viewport", n).append(i));
    } catch (f) {
      console.warn(f);
    }
    return (
      n.classList.add("exporting"),
      await l.toCanvas($(".dz-bezel", n), {
        pixelRatio: 2,
        backgroundColor: null,
        style: { margin: "0", zoom: "1" },
        // o reflexo agora é de verdade, no 3D
        filter: (f) =>
          f.tagName !== "IFRAME" &&
          !(f.classList?.contains("glare") || f.classList?.contains("dz-find")),
        ...(location.protocol === "file:" ? { skipFonts: !0 } : {}),
      })
    );
  } finally {
    (i?.remove(), n.classList.remove("exporting"), s?.el.remove());
  }
}
function d3Overlay() {
  const e = document.createElement("div");
  ((e.className = "d3"), (e.id = "d3"));
  const t = [
    ["front", "Frente"],
    ["back", "Trás"],
    ["left", "Esquerda"],
    ["right", "Direita"],
    ["top", "Cima"],
    ["bottom", "Baixo"],
  ];
  return (
    (e.innerHTML = `<div class="d3-load" role="status"><i class="d3-spin"></i>Montando o Duo em 3D…</div>
    <div class="d3-views" role="group" aria-label="\xC2ngulo">${t.map(([a, n]) => `<button type="button" data-v="${a}">${n}</button>`).join("")}</div>
    <p class="d3-hint">Arraste para girar \xB7 roda do mouse aproxima \xB7 Esc sai</p>`),
    e.querySelector(".d3-views").addEventListener("click", (a) => {
      const n = a.target.closest("button[data-v]");
      n && d3?.view(n.dataset.v);
    }),
    e
  );
}
function syncD3() {
  const e = $("#d3Btn"),
    t = $("#foldBtn");
  (e.classList.toggle("on", d3Active()),
    e.setAttribute("aria-pressed", d3Active()),
    document.body.classList.toggle("d3-on", d3Active()),
    d3Active() &&
      (($("#rotateBtn").hidden = !0),
      d3 &&
        (t.classList.toggle("opened", d3.open),
        (t.querySelector("span").textContent = d3.open ? "Aberto" : "Fechado"))));
}
async function setDuo3d(e) {
  if (e === d3Active()) return;
  if (!e) return closeDuo3d();
  if (prefs.device !== "duo" || !devEl || morphing) return;
  (compareOn && setCompare(!1),
    document.body.classList.contains("present") && present(!1),
    loupeOn && setLoupe(!1),
    (d3Busy = !0));
  const t = d3Overlay();
  ($(".stagewrap").append(t), syncD3());
  REDUCE.matches ||
    t.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 220,
      easing: EASE_OUT,
    });
  try {
    d3Mod ??= import("./assets/duo3d.js?v=" + APP_VERSION);
    // em sequência: a exportação também desenha uma tela por vez
    const a = await duoShot(!0),
      n = d3Busy ? await duoShot(!1) : null,
      o = await d3Mod;
    if (!d3Busy) return;
    (a && n) ||
      note(
        "N\xE3o consegui copiar a p\xE1gina para a tela do 3D (endere\xE7o de outro dom\xEDnio?): a tela aparece apagada.",
      );
    ((d3 = o.createDuo3d(t, {
      open: !!prefs.duoOpen,
      inner: a,
      cover: n,
      finish: duoFinishNow(),
    })),
      t.classList.add("ready"));
  } catch (a) {
    (console.warn(a),
      note("N\xE3o consegui montar o 3D" + exportWhy(a)),
      closeDuo3d(!0));
  } finally {
    ((d3Busy = !1), syncD3());
  }
}
// sair do 3D; o aparelho de antes volta no mesmo estado (aberto ou fechado)
function closeDuo3d(e = !1) {
  const t = d3 ? d3.open : null;
  ((d3Busy = !1), d3?.dispose(), (d3 = null));
  const a = $("#d3");
  (a &&
    (REDUCE.matches
      ? a.remove()
      : a
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 180,
            easing: EASE_OUT,
          })
          .finished.then(
            () => a.remove(),
            () => a.remove(),
          )),
    syncD3(),
    syncControls(),
    !e &&
      t !== null &&
      t !== !!prefs.duoOpen &&
      prefs.device === "duo" &&
      $("#foldBtn").click());
}
async function exportD3() {
  if (!d3) return;
  note("Gerando a imagem…", 0);
  try {
    (download(await d3.png(3), pngName("duo-3d.png")), note("PNG do 3D salvo.", 2600));
  } catch (e) {
    note("N\xE3o consegui salvar o PNG" + exportWhy(e));
  }
}
$("#d3Btn").onclick = () => setDuo3d(!d3Active());
function toggleKeys(e) {
  const t = $("#keys");
  ((e = e ?? t.hidden), (t.hidden = !e));
}
(softHidden($("#keys"), $("#keys .keys__box")), softHidden($("#resMenu")));
$("#keys").addEventListener("click", (e) => {
  e.target.id === "keys" && toggleKeys(!1);
});
let compareOn = !1,
  cmp = null;
function setCompare(e) {
  if (((compareOn = e), $("#compareBtn").classList.toggle("on", e), !e)) {
    const y = cmp?.root;
    ((cmp = null), (holder.hidden = !1), fit());
    if (y && !REDUCE.matches) {
      ((y.style.position = "absolute"),
        (y.style.pointerEvents = "none"),
        y
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 180,
            easing: EASE_OUT,
          })
          .finished.then(
            () => y.remove(),
            () => y.remove(),
          ),
        holder.animate(
          [
            { opacity: 0, transform: "scale(.98)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 260, easing: EASE_OUT },
        ));
    } else y?.remove();
    return;
  }
  const t = document.createElement("div");
  t.className = "compare";
  const a = ["iphone", "macbook"],
    n = { iphone: 402, macbook: 1512 },
    o = srcOf(focused) || startUrl();
  ((t.innerHTML =
    '<div class="cmp-in">' +
    a
      .map((l) =>
        // comparar usa sempre o Pro 14 (as medidas do fitCompare são dele)
        (l === "iphone"
          ? TEMPLATES.iphone("pro", !1)
          : TEMPLATES.macbook("pro")
        ).replace(
          'unit"',
          'cmp-dev"',
        ),
      )
      .join("") +
    "</div>"),
    stage.append(t));
  const s = t.firstChild,
    i = [...s.children],
    r = [];
  (i.forEach((l, f) => {
    const m = a[f],
      p = DEVICES[m],
      u =
        prefs.finish[m] && p.finishes[prefs.finish[m]]
          ? prefs.finish[m]
          : Object.keys(p.finishes)[0];
    for (const [h, b] of Object.entries(finishVars(m, p.finishes[u])))
      l.style.setProperty(h, b);
    (l.classList.toggle("os-dark", devDark()),
      l.classList.toggle("no-glare", !prefs.glare),
      l.classList.toggle("no-chrome", !prefs.chrome),
      l.querySelectorAll(".addr").forEach((h) => {
        ((h.value = active?.domain || "GR Frames"), (h.readOnly = !0));
      }));
    const g = document.createElement("iframe");
    (setFrameUrl(g, o),
      (g.style.width = n[m] + "px"),
      $(".viewport", l).append(g),
      r.push(g));
  }),
    tickClock());
  let c = 0;
  (r.forEach((l, f) =>
    l.addEventListener("load", () => {
      let m;
      try {
        m = l.contentWindow;
        const u = m.document.createElement("style");
        ((u.textContent =
          "html,html *{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}"),
          m.document.head.append(u));
      } catch {
        return;
      }
      const p = r[1 - f];
      if (direct)
        (hookLinks(l, (u) => {
          (setFrameUrl(l, u), setFrameUrl(p, u));
        }),
          p.dataset.vurl !== l.dataset.vurl && setFrameUrl(p, l.dataset.vurl));
      else
        try {
          p.contentWindow.location.href !== m.location.href &&
            p.contentWindow.location.replace(m.location.href);
        } catch {}
      m.addEventListener(
        "scroll",
        () => {
          if (!(performance.now() < c))
            try {
              const u = p.contentWindow,
                g = m.document.documentElement.scrollHeight - m.innerHeight,
                h = u.document.documentElement.scrollHeight - u.innerHeight;
              ((c = performance.now() + 60),
                u.scrollTo(0, g > 0 ? (m.scrollY / g) * h : 0));
            } catch {}
        },
        { passive: !0 },
      );
    }),
  ),
    (cmp = { root: t, inner: s, els: i, frames: r }),
    compareIn(t, r));
}
/* 014: os dois aparelhos são montados escondidos, por cima do atual, e os
   sites carregam; só então o atual sai e os dois entram (260 ms). Antes o
   palco trocava na hora e travava montando. */
async function compareIn(e, t) {
  if (REDUCE.matches) {
    ((holder.hidden = !0), fitCompare());
    return;
  }
  // o aparelho atual sai do fluxo no mesmo lugar; os dois novos se centram
  const a = holder.getBoundingClientRect(),
    n = stage.getBoundingClientRect(),
    o = () =>
      Object.assign(holder.style, {
        position: "",
        left: "",
        top: "",
        margin: "",
        opacity: "",
      });
  (Object.assign(holder.style, {
    position: "absolute",
    left: a.left - n.left + stage.scrollLeft + "px",
    top: a.top - n.top + stage.scrollTop + "px",
    margin: "0",
  }),
    (e.style.opacity = "0"),
    fitCompare(),
    await Promise.race([
      Promise.all(
        t.map(
          (i) => new Promise((r) => i.addEventListener("load", r, { once: !0 })),
        ),
      ),
      wait(1200),
    ]),
    await nextFrames(1));
  if (cmp?.root !== e) return o();
  const s = holder.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 180,
    easing: EASE_OUT,
    fill: "forwards",
  });
  ((e.style.opacity = ""),
    e.animate(
      [
        { opacity: 0, transform: "scale(.98)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, easing: EASE_OUT },
    ),
    await done(s),
    s.cancel(),
    o(),
    cmp?.root === e && ((holder.hidden = !0), fitCompare()));
}
function fitCompare() {
  if (!cmp) return;
  // 2.6.0: medidas reais dos dois aparelhos (o MacBook tem 1842 × 1136 com a
  // base; os 1800 × 1068 fixos de antes deixavam a base cortada na borda)
  // tamanho relativo real: o iPhone 18 Pro tem 71,9 mm de largura e a tampa do
  // MacBook Pro 14″, 312,6 mm; o iPhone encolhe para a escala da tampa (antes
  // os dois iam em 1 px por ponto e o iPhone saía 22% maior que o real)
  const lid = cmp.els[1].querySelector(".mb-lid")?.offsetWidth || 1556,
    ks = (lid * 71.9) / 312.6 / (cmp.els[0].offsetWidth || 436),
    e = 140,
    t = cmp.els.map((l, f) => (l.offsetWidth || [436, 1842][f]) * (f ? 1 : ks)),
    a = cmp.els.map((l, f) => (l.offsetHeight || [908, 1136][f]) * (f ? 1 : ks)),
    n = t[0] + t[1] + e,
    o = Math.max(...a),
    s = getComputedStyle(stage),
    i =
      stage.clientWidth -
      parseFloat(s.paddingLeft) -
      parseFloat(s.paddingRight),
    r =
      stage.clientHeight -
      parseFloat(s.paddingTop) -
      parseFloat(s.paddingBottom),
    c = Math.min(i / n, r / o);
  (Object.assign(cmp.inner.style, {
    width: n + "px",
    height: o + "px",
    transform: `scale(${c})`,
    "--hp": (1 / c / devicePixelRatio).toFixed(3) + "px",
  }),
    (cmp.root.style.width = Math.ceil(n * c) + "px"),
    (cmp.root.style.height = Math.ceil(o * c) + "px"),
    (cmp.els[0].style.cssText += `;position:absolute;left:0;top:${o - a[0]}px;transform:scale(${ks});transform-origin:0 0`),
    (cmp.els[1].style.cssText += `;position:absolute;left:${t[0] + e}px;top:${o - a[1]}px`),
    cmp.frames.forEach((l, f) => {
      const m = l.parentElement;
      ((l.style.height =
        Math.round(m.offsetHeight * ([402, 1512][f] / m.offsetWidth)) + "px"),
        (l.style.transform = `scale(${m.offsetWidth / [402, 1512][f]})`));
    }));
}
(window.addEventListener("resize", fitCompare),
  ($("#compareBtn").onclick = () => setCompare(!compareOn)));
const APP_VERSION = "3.0.0-a5",
  CFG = Object.assign(
    { plausible: "", errorEndpoint: "" },
    window.GRF_CONFIG || {},
  );
if (CFG.plausible && location.protocol.startsWith("http")) {
  const e = document.createElement("script");
  ((e.defer = !0),
    (e.dataset.domain = CFG.plausible),
    (e.src = "https://plausible.io/js/script.js"),
    document.head.append(e),
    (window.plausible ||= function () {
      (window.plausible.q = window.plausible.q || []).push(arguments);
    }));
}
const track = (e, t) => {
  try {
    window.plausible?.(e, t ? { props: t } : void 0);
  } catch {}
};
let latest = null;
// pré-lançamento ("3.0.0-a1") vem antes da final: a1 < a2 < b1 < rc1 < 3.0.0.
// Sem o "-", a versão é a final (2.6.6 < 3.0.0-a1 < 3.0.0)
const vnum = (e) => {
  const [t, a] = String(e || "0").split("-"),
    n = t
      .split(".")
      .map((s) => +s || 0)
      .reduce((s, o) => s * 1e3 + o, 0),
    p = /^([a-z]*)\.?(\d*)/i.exec(a || "");
  return n * 1e3 + (a === void 0 ? 999 : ({ a: 1, alpha: 1, b: 2, beta: 2, rc: 3 }[p[1].toLowerCase()] || 0) * 100 + Math.min(99, +p[2] || 0));
};
async function checkUpdate() {
  if (location.protocol.startsWith("http"))
    try {
      const e = await fetch("version.json?t=" + Date.now(), {
        cache: "no-store",
      });
      if (!e.ok) return;
      if (
        ((latest = await e.json()),
        vnum(latest.version) > vnum(APP_VERSION) &&
          !document.querySelector(".update"))
      ) {
        const t = document.createElement("div");
        ((t.className = "update"),
          t.setAttribute("role", "status"),
          (t.innerHTML = `<span><b>Nova vers\xE3o ${esc(latest.version)}</b> do GR Frames dispon\xEDvel.</span><button type="button" class="btn btn--sm">Ver novidades</button><button type="button" class="btn btn--sm btn--primary">Atualizar</button>`),
          (t.querySelector(".btn--primary").onclick = () => location.reload()),
          (t.querySelector(".btn:not(.btn--primary)").onclick = () =>
            openAbout("novidades")),
          document.body.append(t));
      }
    } catch {}
}
(setTimeout(checkUpdate, 4e3),
  setInterval(checkUpdate, 1800 * 1e3),
  document.addEventListener("visibilitychange", () => {
    document.visibilityState === "visible" && checkUpdate();
  }));
function warmOffline() {
  const e = navigator.serviceWorker?.controller;
  if (!e) return;
  const t = new Set([
    location.href.replace(/[?#].*$/, ""),
    new URL("inicio.html", location.href).href,
    new URL("version.json", location.href).href,
  ]);
  for (const a of performance.getEntriesByType("resource")) {
    const n = new URL(a.name);
    n.origin === location.origin &&
      !n.pathname.startsWith(SITE) &&
      t.add(n.origin + n.pathname);
  }
  e.postMessage({ type: "grf-warm", urls: [...t] });
}
(window.addEventListener("load", () => setTimeout(warmOffline, 3e3)),
  addEventListener("online", () => document.body.classList.remove("offline")),
  addEventListener("offline", () => {
    (document.body.classList.add("offline"),
      note(
        "Sem internet: o GR Frames continua funcionando com as pastas do computador.",
        5e3,
      ));
  }));
const fmtBytes = (e) =>
  e < 1024
    ? e + " B"
    : e < 1048576
      ? (e / 1024).toFixed(0) + " KB"
      : e < 1073741824
        ? (e / 1048576).toFixed(1).replace(".", ",") + " MB"
        : (e / 1073741824).toFixed(2).replace(".", ",") + " GB";
async function projectSizes() {
  const e = await db.all("meta").catch(() => []),
    t = [];
  for (const a of e) {
    let n = 0;
    if (a.mode === "files")
      try {
        const o = await db.get("data", a.id);
        for (const [, s] of o?.files || []) n += s?.size || 0;
      } catch {}
    t.push({ ...a, size: n });
  }
  return t.sort((a, n) => n.updated - a.updated);
}
async function removeProject(e) {
  (await db.del("meta", e).catch(() => {}),
    await db.del("data", e).catch(() => {}),
    projects.delete(e),
    prefs.perProject && delete prefs.perProject[e],
    prefs.last?.id === e && (prefs.last = null),
    savePrefs());
}
(async () => {
  try {
    const e = new Set((await db.all("meta")).map((a) => a.id));
    let t = !1;
    for (const a of Object.keys(prefs.perProject || {}))
      e.has(a) || (delete prefs.perProject[a], (t = !0));
    t && savePrefs();
  } catch {}
})();
const ERR_KEY = "grframes:errors";
function errLog() {
  try {
    return JSON.parse(localStorage.getItem(ERR_KEY)) || [];
  } catch {
    return [];
  }
}
function logErr(e, t = "") {
  const a = {
    t: new Date().toISOString(),
    v: APP_VERSION,
    where: t,
    msg: String(e?.message || e || "").slice(0, 300),
    stack: String(e?.stack || "")
      .split(
        `
`,
      )
      .slice(0, 4)
      .join(
        `
`,
      )
      .slice(0, 600),
    ua: navigator.userAgent,
  };
  try {
    const n = errLog();
    (n.unshift(a),
      localStorage.setItem(ERR_KEY, JSON.stringify(n.slice(0, 40))));
  } catch {}
  if (CFG.errorEndpoint)
    try {
      navigator.sendBeacon(
        CFG.errorEndpoint,
        new Blob([JSON.stringify(a)], { type: "application/json" }),
      );
    } catch {}
}
(addEventListener("error", (e) => {
  (e.error || e.message) &&
    logErr(
      e.error || e.message,
      e.filename ? e.filename.split("/").pop() + ":" + e.lineno : "",
    );
}),
  addEventListener("unhandledrejection", (e) => logErr(e.reason, "promessa")));
async function openAbout(e = "sobre") {
  const t = $("#about");
  t.hidden = !1;
  const a = $("#aboutBody"),
    n = {
      sobre: "Sobre",
      novidades: "Novidades",
      dados: "Dados guardados",
      erros: "Erros",
    };
  if (
    (($("#aboutTabs").innerHTML = Object.entries(n)
      .map(
        ([o, s]) =>
          `<button type="button" data-tab="${o}" class="${o === e ? "on" : ""}">${s}</button>`,
      )
      .join("")),
    $("#aboutTabs")
      .querySelectorAll("button")
      .forEach((o) => (o.onclick = () => openAbout(o.dataset.tab))),
    LG.track($("#aboutTabs"), "button"),
    e === "sobre")
  ) {
    const o = direct
      ? "leitura direta (sem service worker)"
      : "completo (service worker)";
    ((a.innerHTML = `<div class="ab-hero"><img src="assets/Logo1-icone.svg" alt="" width="40" height="40"><div><b>GR Frames</b><span>Vers\xE3o ${APP_VERSION}${latest && vnum(latest.version) > vnum(APP_VERSION) ? ` \xB7 <a href="#" id="abUpd">atualizar para ${esc(latest.version)}</a>` : ""}</span></div></div>
      <dl class="ab-dl"><dt>Leitura de pastas</dt><dd>${o}</dd><dt>Funciona sem internet</dt><dd>${!direct && navigator.serviceWorker?.controller ? "sim, depois da primeira visita" : "n\xE3o neste modo"}</dd><dt>Navegador</dt><dd>${esc(browserName())}</dd></dl>
      <p class="ab-p">Os sites que voc\xEA abre n\xE3o saem do seu computador: tudo \xE9 lido e desenhado aqui no navegador.</p>`),
      $("#abUpd")?.addEventListener("click", (s) => {
        (s.preventDefault(), location.reload());
      }));
  } else if (e === "novidades") {
    a.innerHTML = '<p class="ab-p">Carregando\u2026</p>';
    let o = latest;
    if (!o)
      try {
        o = await (await fetch("version.json", { cache: "no-store" })).json();
      } catch {}
    const s = o?.history || (o ? [o] : []);
    a.innerHTML = s.length
      ? s
          .map(
            (i) =>
              `<section class="ab-rel"><h4>${esc(i.version)} <small>${esc(i.date || "")}</small></h4><ul>${(i.notes || []).map((r) => `<li>${esc(r)}</li>`).join("")}</ul></section>`,
          )
          .join("")
      : '<p class="ab-p">N\xE3o consegui ler as novidades (o app foi aberto do disco?).</p>';
  } else if (e === "dados") {
    a.innerHTML = '<p class="ab-p">Calculando\u2026</p>';
    const [o, s, i] = await Promise.all([
      navigator.storage?.estimate?.().catch(() => null),
      projectSizes(),
      navigator.storage?.persisted?.().catch(() => !1),
    ]);
    ((a.innerHTML = `<div class="ab-meter"><div><b>${o ? fmtBytes(o.usage || 0) : "\u2014"}</b> usados${o?.quota ? ` de ${fmtBytes(o.quota)} dispon\xEDveis` : ""}</div>${o?.quota ? `<i style="--p:${Math.min(100, (o.usage / o.quota) * 100).toFixed(2)}%"></i>` : ""}</div>
      <ul class="ab-list">${s.map((r) => `<li><span class="nm">${esc(r.name)}</span><small>${r.mode === "handle" ? "pasta ao vivo \xB7 n\xE3o ocupa espa\xE7o" : "c\xF3pia guardada \xB7 " + fmtBytes(r.size)}</small><button type="button" class="btn btn--sm" data-rm="${r.id}">Apagar</button></li>`).join("") || '<li class="empty">Nenhum projeto guardado.</li>'}</ul>
      <div class="ab-acts">${s.length ? '<button type="button" class="btn btn--sm" id="abClear">Apagar todos</button>' : ""}${navigator.storage?.persist && !i ? '<button type="button" class="btn btn--sm" id="abPersist" title="Pede ao navegador para n\xE3o apagar os projetos quando faltar espa\xE7o">Proteger os dados guardados</button>' : i ? '<span class="ab-ok">Dados protegidos contra limpeza autom\xE1tica</span>' : ""}</div>`),
      a.querySelectorAll("[data-rm]").forEach(
        (r) =>
          (r.onclick = async () => {
            (active?.id === r.dataset.rm &&
              ((active = null),
              (prefs.last = null),
              renderProject(),
              units.forEach((c) => nav(startUrl(), c))),
              await removeProject(r.dataset.rm),
              renderRecent(),
              openAbout("dados"));
          }),
      ),
      $("#abClear")?.addEventListener("click", async () => {
        if (
          confirm(
            "Apagar todos os projetos guardados neste navegador? As pastas no seu computador n\xE3o s\xE3o tocadas.",
          )
        ) {
          for (const r of s) await removeProject(r.id);
          ((active = null),
            (prefs.last = null),
            savePrefs(),
            renderProject(),
            units.forEach((r) => nav(startUrl(), r)),
            openAbout("dados"));
        }
      }),
      $("#abPersist")?.addEventListener("click", async () => {
        const r = await navigator.storage.persist().catch(() => !1);
        (note(
          r
            ? "Pronto: o navegador n\xE3o vai apagar os projetos guardados."
            : "O navegador n\xE3o liberou. Ele costuma liberar para sites que voc\xEA usa com frequ\xEAncia ou instala como app.",
          6e3,
        ),
          openAbout("dados"));
      }));
  } else if (e === "erros") {
    const o = errLog();
    ((a.innerHTML =
      (o.length
        ? `<ul class="ab-errs">${o.map((s) => `<li><small>${esc(new Date(s.t).toLocaleString("pt-BR"))} \xB7 v${esc(s.v)}${s.where ? " \xB7 " + esc(s.where) : ""}</small><code>${esc(s.msg)}</code></li>`).join("")}</ul>`
        : '<p class="ab-p">Nenhum erro registrado. \u{1F389}</p>') +
      `<div class="ab-acts">${o.length ? '<button type="button" class="btn btn--sm" id="abCopy">Copiar diagn\xF3stico</button><button type="button" class="btn btn--sm" id="abErrClear">Limpar</button>' : ""}</div>`),
      $("#abCopy")?.addEventListener("click", () => {
        navigator.clipboard
          ?.writeText(
            JSON.stringify(
              {
                version: APP_VERSION,
                ua: navigator.userAgent,
                direct,
                errors: o,
              },
              null,
              2,
            ),
          )
          .then(
            () =>
              note(
                "Diagn\xF3stico copiado. Cole numa mensagem para o suporte.",
                4e3,
              ),
            () => {},
          );
      }),
      $("#abErrClear")?.addEventListener("click", () => {
        (localStorage.removeItem(ERR_KEY), openAbout("erros"));
      }));
  }
}
function browserName() {
  const e = navigator.userAgent;
  return /Edg\//.test(e)
    ? "Edge"
    : /OPR\//.test(e)
      ? "Opera"
      : /Firefox\//.test(e)
        ? "Firefox"
        : /Chrome\//.test(e)
          ? "Chrome"
          : /Safari\//.test(e)
            ? "Safari"
            : "outro";
}
(($("#sideAbout").onclick = () => openAbout()),
  ($("#sideAbout").querySelector("span").textContent = "v" + APP_VERSION),
  $("#about").addEventListener("click", (e) => {
    (e.target.id === "about" || e.target.closest("#aboutClose")) &&
      ($("#about").hidden = !0);
  }),
  document.addEventListener("keydown", (e) => {
    e.key === "Escape" && !$("#about").hidden && ($("#about").hidden = !0);
  }));
const PKG_MAX_PAGES = 80,
  PKG_RUNTIME = String.raw`
(() => {
  const A = JSON.parse(document.getElementById('grf-assets').textContent);
  const P = JSON.parse(document.getElementById('grf-pages').textContent);
  const C = JSON.parse(document.getElementById('grf-cfg').textContent);
  const urls = {};
  const res = i => {
    if (urls[i]) return urls[i];
    const a = A[i]; let blob;
    if (a.t != null) blob = new Blob([sub(a.t)], { type: a.m });
    else { const s = atob(a.b), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); blob = new Blob([u], { type: a.m }); }
    return urls[i] = URL.createObjectURL(blob);
  };
  const sub = s => s.replace(/grf-asset:(\d+)/g, (_, i) => res(+i));
  const norm = p => { const o = []; for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') o.pop(); else o.push(s); } return o.join('/'); };
  const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
  const box = document.getElementById('device'), holder = document.getElementById('holder'), dev = box.firstElementChild;
  const vp = dev.querySelector('.viewport');
  const f = document.createElement('iframe'); f.title = 'Site'; vp.append(f);
  const hist = []; let cur = null;
  const LINKS = '<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");if(!h||h.charAt(0)==="#")return;e.preventDefault();parent.postMessage({grf:"go",href:h},"*")},true);<\/script>';
  function find(path) {
    const c = [path, path + '.html', path.replace(/\/?$/, '/') + 'index.html', path + 'index.html'].map(norm);
    return c.find(x => P[x] != null);
  }
  function show(path, push = true) {
    const p = find(path); if (p == null) return false;
    if (push && cur != null) hist.push(cur);
    cur = p;
    let html = sub(P[p]);
    const m = html.match(/<head[^>]*>/i);
    html = m ? html.slice(0, m.index + m[0].length) + LINKS + html.slice(m.index + m[0].length) : LINKS + html;
    f.srcdoc = html;
    dev.querySelectorAll('.addr').forEach(i => { i.value = C.domain + (p === C.start ? '' : '/' + p.replace(/(^|\/)index\.html$/, '$1')); });
    return true;
  }
  addEventListener('message', e => {
    if (e.source !== f.contentWindow || !e.data || e.data.grf !== 'go') return;
    const h = e.data.href;
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(h)) { if (/^https?:/i.test(h) || h.startsWith('//')) open(h, '_blank', 'noopener'); return; }
    const [path] = h.split(/[?#]/);
    show(path.startsWith('/') ? path.slice(1) : dirOf(cur) + path);
  });
  dev.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'back' && hist.length) show(hist.pop(), false);
    if (a === 'home') show(C.start);
    if (a === 'reload') show(cur, false);
    if (a === 'top') try { f.contentWindow.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { }
  });
  dev.querySelectorAll('.addr').forEach(i => i.readOnly = true);
  function fit() {
    const pad = innerWidth < 600 ? 16 : 56;
    const s = Math.min((innerWidth - pad * 2) / C.W, (innerHeight - pad * 2 - (C.title ? 40 : 0)) / C.H);
    box.style.zoom = s;
    holder.style.width = Math.ceil(C.W * s) + 'px'; holder.style.height = Math.ceil(C.H * s) + 'px';
    box.style.setProperty('--hp', (1 / s / (devicePixelRatio || 1)).toFixed(4) + 'px');
    const h = Math.round(vp.offsetHeight * (C.vp / vp.offsetWidth));
    Object.assign(f.style, { position: 'absolute', left: 0, top: 0, border: 0, width: C.vp + 'px', height: h + 'px', zoom: String(1 / (s * C.mz)), transform: 'scale(' + (s * C.k) + ')', transformOrigin: '0 0', background: '#fff' });
  }
  // cor das barras do sistema e do navegador, como no app: a cor do tema da página
  // (ou do topo) em cima, a do fim da página embaixo
  const lum = c => { const m = c && c.match(/[\d.]+/g); return m ? (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) / 255 : 1; };
  const bgAt = (d, y) => { let e = d.elementFromPoint(d.documentElement.clientWidth / 2, y); for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*,\s*0\)|transparent/.test(c)) return c; } return getComputedStyle(d.body).backgroundColor; };
  f.addEventListener('load', () => {
    try {
      const d = f.contentDocument, meta = d.querySelector('meta[name="theme-color"]');
      let top = bgAt(d, 2); if (meta) { const t = d.createElement('i'); t.style.color = meta.content; d.body.append(t); top = getComputedStyle(t).color; t.remove(); }
      const bot = bgAt(d, d.documentElement.clientHeight - 3), dt = lum(top) < .55, db = lum(bot) < .55;
      dev.style.setProperty('--tint', top); dev.style.setProperty('--bot', bot);
      dev.querySelectorAll('.ios-status,.ipad-status,.and-status,.and-chrome,.sbr-bar').forEach(e => e.style.setProperty('--fg', dt ? '#fff' : '#1f1f1f'));
      dev.querySelector('.and-chrome')?.classList.toggle('dark', dt);
      dev.querySelector('.ios-safari')?.classList.toggle('dark', db);
      dev.style.setProperty('--home', db ? 'rgba(255,255,255,.92)' : 'rgba(0,0,0,.92)');
    } catch (_) { }
  });
  addEventListener('resize', fit); fit();
  show(C.start, false);
})();
`;
async function fileToDataUrl(e) {
  return new Promise((t) => {
    const a = new FileReader();
    ((a.onload = () => t(a.result)),
      (a.onerror = () => t("")),
      a.readAsDataURL(e));
  });
}
async function buildPackage() {
  if (!active || active.needsPermission) {
    note(
      "A apresenta\xE7\xE3o em arquivo funciona com uma pasta aberta (um endere\xE7o de outro site n\xE3o pode ser copiado).",
      6e3,
    );
    return;
  }
  if (location.protocol === "file:") {
    note(
      "Para gerar o arquivo, abra o GR Frames pelo endere\xE7o (https:// ou localhost).",
      7e3,
    );
    return;
  }
  if (!exporting) {
    exporting = !0;
    try {
      note(
        'Montando a apresenta\xE7\xE3o\u2026<span class="prog"><i style="width:5%"></i></span>',
        0,
      );
      const e = [...document.styleSheets].find((v) =>
        /style(\.min)?\.css/.test(v.href || ""),
      );
      let t = await (await fetch(e.href)).text();
      for (const v of [
        ...new Set(
          [...t.matchAll(/url\(['"]?(assets\/fonts\/[^'")]+)['"]?\)/g)].map(
            (d) => d[1],
          ),
        ),
      ]) {
        const d = await fileToDataUrl(await (await fetch(v)).blob());
        t = t.split(v).join(d);
      }
      const a = GRDirect.create(
          { readFile: (v, d) => readFile(v, d), watch: () => {} },
          { inline: !0 },
        ),
        n = {},
        o = active.pages.slice(0, PKG_MAX_PAGES);
      for (const [v, d] of o.entries()) {
        note(
          `Montando a apresenta\xE7\xE3o: p\xE1gina ${v + 1} de ${o.length}<span class="prog"><i style="width:${10 + (v / o.length) * 80}%"></i></span>`,
          0,
        );
        const y = await readFile(active, active.root + d);
        y && (n[d] = await a.page(active, active.root + d, await y.text()));
      }
      // motor 3D: a cópia sai parada (sem o giro nem a canvas viva), com a imagem
      // parada da cor e do tema de agora, como no PNG (sem o motor, nada muda)
      motor3d && (await motor3d.esperar());
      const s = curPage(focused) || o[0],
        i = devEl.cloneNode(!0);
      (i
        .querySelectorAll(
          "iframe, .scr-off, .dmenu, .dhud, .fold-rig, .shot",
        )
        .forEach((v) => v.remove()),
        motor3d?.limparClone(i),
        (i.style.transform = ""),
        (i.style.opacity = ""));
      // a imagem parada do motor (o corpo do iPhone) é um blob: do app, que o
      // arquivo aberto do disco não lê: vai dentro do pacote. Se a leitura falhar,
      // a cópia sai com a foto da 2.6 (sem o motor)
      for (const v of i.querySelectorAll('img[src^="blob:"]'))
        try {
          v.src = await fileToDataUrl(await (await fetch(v.src)).blob());
        } catch (d) {
          (console.warn("motor 3D", d),
            i.querySelectorAll(".motor-host").forEach((x) => x.remove()),
            i.classList.remove("motor3d"));
          break;
        }
      const [r, c] = devSize();
      let l =
          "background:#f2f2f4;background-image:radial-gradient(90% 70% at 50% 25%,rgba(255,255,255,.7),rgba(0,0,0,.05))",
        f = "#0E0E10";
      if (
        (prefs.expBg === "dark" &&
          ((l =
            "background:#0e0e10;background-image:radial-gradient(90% 70% at 50% 25%,rgba(255,255,255,.08),rgba(0,0,0,.4))"),
          (f = "#fff")),
        prefs.expBg === "color")
      ) {
        const v = prefs.expColor || "#E3362E";
        ((l = `background:${v};background-image:radial-gradient(90% 70% at 50% 25%,rgba(255,255,255,.18),rgba(0,0,0,.18))`),
          (f = hexDark(v) ? "#fff" : "#0E0E10"));
      }
      if (prefs.expBg === "image" && bgImg) {
        const v = await db.get("data", "__bgimg").catch(() => null);
        v?.blob &&
          ((l = `background:#000 url("${await fileToDataUrl(v.blob)}") center/cover`),
          (f = "#fff"));
      }
      const m = active.domain,
        p = {
          start: s,
          domain: active.domain,
          vp: VP(),
          k: VPW() / VP(),
          mz: modelZoom(),
          W: r,
          H: c,
          title: m,
        },
        u = (v) => JSON.stringify(v).replace(/</g, "\\u003c"),
        g = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m)} \xB7 pr\xE9via em ${esc(devName())}</title>
<meta name="generator" content="GR Frames ${APP_VERSION}">
<style>${t}
html,body{height:100%;margin:0;overflow:hidden}
body.pkg{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;${l};font-family:Inter,system-ui,sans-serif}
.pkg #holder{position:relative;flex:none}
.pkg #device{position:absolute;left:0;top:0}
.pkg header{display:flex;align-items:center;gap:10px;color:${f};font:500 13px Inter,system-ui,sans-serif;opacity:.85}
.pkg header b{font-weight:600}
.pkg header img{width:16px;height:16px;${f === "#fff" ? "filter:invert(1)" : ""}}
</style>
</head>
<body class="pkg${prefs.dark ? " dark" : ""}">
<header><b>${esc(m)}</b><span>\xB7 ${esc(devName())}</span>${prefs.expWm !== !1 ? `<span>\xB7</span><img src="${WM_ICON}" alt=""><span>GR Brands</span>` : ""}</header>
<div id="holder"><div id="device">${i.outerHTML}</div></div>
<script type="application/json" id="grf-assets">${u(a.registry)}<\/script>
<script type="application/json" id="grf-pages">${u(n)}<\/script>
<script type="application/json" id="grf-cfg">${u(p)}<\/script>
<script>${PKG_RUNTIME}<\/script>
</body>
</html>`,
        h = new Blob([g], { type: "text/html" }),
        b = pngName(`apresentacao-${shotSuffix()}.html`);
      (download(h, b),
        track("Apresenta\xE7\xE3o em arquivo", {
          paginas: Object.keys(n).length,
        }),
        note(
          `Apresenta\xE7\xE3o salva: <b>${esc(b)}</b> (${fmtBytes(h.size)}, ${Object.keys(n).length} ${Object.keys(n).length === 1 ? "p\xE1gina" : "p\xE1ginas"}). Mande o arquivo para o cliente ou publique em qualquer lugar.` +
            (active.pages.length > PKG_MAX_PAGES
              ? ` Foram as primeiras ${PKG_MAX_PAGES} p\xE1ginas.`
              : ""),
          1e4,
        ));
    } catch (e) {
      (console.error(e),
        logErr(e, "apresenta\xE7\xE3o"),
        note(
          "N\xE3o consegui montar a apresenta\xE7\xE3o" + exportWhy(e),
          9e3,
        ));
    } finally {
      exporting = !1;
    }
  }
}
function presentMenu(e) {
  const t = $("#resMenu");
  if (!t.hidden && t.dataset.for === "present") {
    t.hidden = !0;
    return;
  }
  ((t.dataset.for = "present"),
    (t.innerHTML = `<div class="em-t">Apresentar</div>
    <button type="button" id="prFull"><b>Tela cheia, aqui</b><span>S\xF3 o aparelho, com o site rolando sozinho (F)</span></button>
    <button type="button" id="prFile"><b>Arquivo para o cliente</b><span>Um .html com o aparelho e o site naveg\xE1vel, para mandar ou publicar</span></button>`),
    ($("#prFull").onclick = () => {
      ((t.hidden = !0), present(!0));
    }),
    ($("#prFile").onclick = () => {
      ((t.hidden = !0), buildPackage());
    }),
    placeMenu(t, e));
}
$("#sidePresent").onclick = (e) => presentMenu(e.currentTarget);
// palco em WebGPU: luz de estúdio atrás dos aparelhos. DESLIGADO por padrão
// desde a 2.6.2: com a tela inteira em WebGPU por baixo, rolar o site travava
// (Firefox 161: 24 quadros longos e até 233 ms em 4 s de rolagem; sem o palco,
// nenhum). Só liga com ?palco=gpu, para teste.
"gpu" in navigator &&
  /[?&]palco=gpu\b/.test(location.search) &&
  window.addEventListener("load", () =>
    import("./assets/palco.js")
      .then((m) => m.start({ force: /[?&]palco=gpu\b/.test(location.search) }))
      .catch((e) => console.warn("palco", e)),
  );
// motor 3D (3.0): desde a 3.0.0-a2 liga por padrão. Ordem: ?motor=css ou
// prefs.motor = "css" ficam no caminho da 2.6 (nada do motor é baixado); ?motor=3d
// ou prefs.motor = "3d" pedem o motor; sem nada, motor. Como o "3d" e o padrão dão
// no mesmo, basta olhar o "css". Sem placa de vídeo, fica o aparelho de CSS.
// O iPhone vem do motor (src/motor/palco3d.js); o MacBook Pro também, com ?mac=3d
// (a .mb-photo do template recebe a imagem parada). Parado, um quadro
// de frente, congelado numa imagem (img.motor-parado), toma o lugar da foto da
// .ip-photo e gira e amplia (Pro Max) junto com o .ip-body, como a foto da 2.6; a
// canvas dorme. Girando, o modelo gira de verdade na canvas e a tela do HTML (o
// site, a ilha e as barras) fica presa à tela do modelo. Os outros aparelhos
// continuam no CSS.
!(/[?&]motor=css\b/.test(location.search) || prefs.motor === "css") &&
  window.addEventListener("load", () =>
    import("./assets/motor.js?v=" + APP_VERSION)
      .then(async (m) => {
        // nitidez da imagem parada: o dobro da tela (a foto da 2.6 é 3×), até 3×
        const host = document.createElement("div"),
          dpr = Math.min(3, 2 * (devicePixelRatio || 1)),
          motor = await m.criarMotor(host, { dpr });
        if (!motor) return;
        let ligado = !0,
          // o iPhone de agora funciona como iPhone (src/sistema/iphone.js): barras,
          // gestos e botões; desligado ao sair do aparelho ou do motor
          sisDev = null,
          sisOff = null,
          // o palco já estava no MacBook Pro: a tampa abre só ao entrar nele (vindo
          // de outro aparelho, ou na primeira carga), não a cada remontagem ou cor
          naMac = !1;
        const corIphone = () => prefs.finish[finishKey("iphone")],
          noIphone = () => prefs.device === "iphone" && !!devEl?.querySelector(".ip-photo"),
          // MacBook Pro com ?mac=3d (o template só tem a .mb-photo nesse caso)
          corMac = () => prefs.finish[finishKey("macbook")],
          noMac = () =>
            MAC3D &&
            prefs.device === "macbook" &&
            modelId("macbook") === "pro" &&
            !!devEl?.querySelector(".mb-photo"),
          sistema = () => {
            sisDev !== devEl &&
              (sisOff?.(),
              (sisDev = devEl),
              (sisOff = m.ligarSistemaIphone(devEl, devEl.querySelector("iframe"), {
                motor,
                medir: () => units.forEach(sizeFrame),
              })));
          },
          semSistema = () => {
            (sisOff?.(), (sisOff = sisDev = null));
          },
          // a placa caiu de vez ou congelar falhou: fica a 2.6 pelo resto da sessão
          desligar = (e) => {
            ligado &&
              (e && console.warn("motor 3D", e),
              (ligado = !1),
              (motor3d = null),
              semSistema(),
              palco.descartar(),
              motor.descartar());
          },
          palco = m.criarPalco3d(null, null, motor, { dpr, aoFalhar: desligar });
        host.addEventListener("motor:perdido", () => desligar());
        palco.tema(devDark());
        (noIphone() || noMac()) && palco.prender(devEl, devEl.querySelector("iframe"));
        try {
          // o modelo do aparelho de agora (o MacBook só com ?mac=3d, e a tampa abre);
          // os outros aparelhos começam com o iPhone carregado, para quando ele vier
          await ((naMac = noMac())
            ? palco.trocar(m.MACBOOK, corMac(), { abrir: !0 })
            : palco.trocar(m.IPHONE, corIphone()));
        } catch (e) {
          // sem canvas escondida, contexto vivo nem ResizeObserver
          throw (desligar(), e);
        }
        if (!ligado) return;
        // escala do .dev durante o giro (o modelo gira; o .dev só cresce ou
        // encolhe para o zoom novo), na curva do motor, e cabendo no palco girado
        const escalaKF = ([e, t], a, n, o, ease) => {
          const c = getComputedStyle(stage),
            l = stage.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + 40,
            f = stage.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) + 40,
            k = [];
          for (let u = 0; u <= 18; u++) {
            const g = u / 18,
              h = ease(g),
              v = (Math.abs(n * h) * Math.PI) / 180,
              d = a * (e * Math.abs(Math.cos(v)) + t * Math.abs(Math.sin(v))),
              y = a * (e * Math.abs(Math.sin(v)) + t * Math.abs(Math.cos(v)));
            let x = 1 + (o - 1) * h;
            (prefs.zoom === "fit" && u > 0 && u < 18 && (x = Math.min(x, l / d, f / y)),
              k.push({ offset: g, transform: `scale(${x})` }));
          }
          return k;
        };
        motor3d = {
          // chamado a cada setFinish (troca de cor e de aparelho): o palco vai para
          // o iPhone de agora (ou sai); aparelho novo, mostra; cor nova, muda direto
          sincronizar() {
            if (noMac()) {
              const abrir = !naMac;
              return (
                (naMac = !0),
                semSistema(),
                palco.prender(devEl, devEl.querySelector("iframe"))
                  ? palco.trocar(m.MACBOOK, corMac(), { abrir }).catch(desligar)
                  : palco.cor(corMac())
              );
            }
            if (((naMac = !1), !noIphone())) return (semSistema(), palco.soltar());
            (palco.prender(devEl, devEl.querySelector("iframe"))
              ? palco.trocar(m.IPHONE, corIphone()).catch(desligar)
              : palco.cor(corIphone()),
              sistema());
          },
          // toque na barra de status (false: o site é de outro domínio)
          topo: (u) => sisDev === u?.el && !!sisOff?.topo(),
          // a cópia do aparelho na apresentação sai sem o sistema (tela de início,
          // barra encolhida, ilha carregando): o site à mostra
          // e sem a alça da tampa do MacBook (só serve para arrastar no app)
          limparClone: (el) => (el?.querySelectorAll(".motor-alca").forEach((x) => x.remove()), m.limparCloneIphone(el)),
          tema: (e) => palco.tema(e),
          esperar: () => palco.esperar(),
          // o giro vai pelo motor: iPhone de agora com a imagem (ou a canvas) do motor
          ativo: () => noIphone() && palco.preso(devEl),
          // o mesmo que o rotateNow faz no iPhone, com o modelo girando no lugar do .dev
          async girar(e) {
            const t = devEl,
              a = devSize(),
              n = zoomNow;
            e.apply();
            const land = !!prefs[landKey()],
              o = devSize(),
              s = prefs.zoom === "fit" ? fitScaleFor(o) : n,
              i = Math.min((s * o[0]) / (n * a[1]), (s * o[1]) / (n * a[0])),
              anim = t.animate(escalaKF(a, n, e.dir * 90, i, m.EASE_IO), {
                duration: m.GIRO_MS,
                easing: "linear",
                fill: "forwards",
              });
            let feito = !1;
            const assentar = () => {
              ((feito = !0),
                anim.cancel(),
                savePrefs(),
                t.classList.toggle("land", land),
                syncControls(),
                fit(),
                units.forEach((u) =>
                  setTimeout(() => {
                    try {
                      applyTint(readTint(u.frame.contentDocument), u);
                    } catch {}
                  }, 30),
                ),
                softReflow());
            };
            try {
              await palco.girar(land, { assentar });
            } finally {
              // cancelado com o mesmo aparelho (o motor caiu): o CSS fica certo
              feito || t !== devEl || assentar();
            }
          },
        };
        motor3d.sincronizar();
        // com ?mac=3d, o MacBook fica pronto na memória (sem esperar o clique): ao
        // escolhê-lo, a tampa começa a abrir no quadro seguinte. Depois da imagem
        // parada de agora, num momento ocioso
        MAC3D &&
          !naMac &&
          palco
            .esperar()
            .then(() => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 3000 }) : setTimeout(r, 1000))))
            .then(() => ligado && motor.preparar(m.MACBOOK))
            .catch((e) => console.warn("motor 3D: MacBook", e));
      })
      .catch((e) => console.warn("motor 3D", e)),
  );
// percurso roteirizado de 60 s, para medir quadros e GPU (abra com ?percurso)
/[?&]percurso\b/.test(location.search) &&
  window.addEventListener("load", () =>
    setTimeout(() => import("./assets/percurso.js").then((m) => m.run()), 600),
  );
