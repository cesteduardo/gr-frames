window.GRF_SAMPLE=(()=>{const r=(o,a="")=>`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#1b1410">
<title>${o} \xB7 Aurora Caf\xE9</title>
<link rel="stylesheet" href="style.css">${a}
</head>`,i=o=>`<header class="top">
  <a class="logo" href="index.html"><img src="img/logo.svg" alt="" width="28" height="28">Aurora</a>
  <nav>${[["index.html","In\xEDcio"],["cardapio.html","Card\xE1pio"],["sobre.html","Sobre"]].map(([a,p])=>`<a href="${a}"${a===o?' aria-current="page"':""}>${p}</a>`).join("")}</nav>
  <a class="cta" href="cardapio.html">Pedir</a>
</header>`,s=`<footer class="foot">
  <div><b>Aurora Caf\xE9</b><span>Rua das Flores, 120 \xB7 S\xE3o Paulo</span></div>
  <div><span>Seg a s\xE1b \xB7 7h \xE0s 19h</span><span>\xA9 2026 \xB7 Site de exemplo do GR Frames</span></div>
</footer>
</body>
</html>`,e=(o,a,p,n)=>`<article class="card"><img src="img/${o}.svg" alt="" loading="lazy"><div><h3>${a}</h3><p>${p}</p><b>R$ ${n}</b></div></article>`,t=(o,a)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="7" stroke-linecap="round"><path d="M140 130h120v52a44 44 0 0 1-44 44h-32a44 44 0 0 1-44-44z"/><path d="M260 146h14a22 22 0 0 1 0 44h-16"/><path d="M168 88c0 14 12 14 12 28M200 80c0 16 12 16 12 32M232 88c0 14 12 14 12 28" stroke-opacity=".6"/></g><path d="M120 248h160" stroke="#fff" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/></svg>`;return{name:"Exemplo \xB7 Aurora Caf\xE9",domain:"auroracafe.com.br",files:{"index.html":`${r("In\xEDcio")}
<body>
${i("index.html")}
<section class="hero">
  <div class="hero__txt">
    <p class="kicker">Torra pr\xF3pria \xB7 desde 2014</p>
    <h1>Caf\xE9 de origem, feito devagar.</h1>
    <p>Gr\xE3os de pequenos produtores da Mantiqueira, torrados toda semana aqui na casa.</p>
    <div class="btns"><a class="btn" href="cardapio.html">Ver o card\xE1pio</a><a class="btn btn--ghost" href="sobre.html">Nossa hist\xF3ria</a></div>
  </div>
  <img class="hero__img" src="img/hero.svg" alt="">
</section>
<section class="strip">
  <div><b>4,9</b><span>nota no Google</span></div>
  <div><b>12</b><span>origens por ano</span></div>
  <div><b>72 h</b><span>da torra \xE0 x\xEDcara</span></div>
</section>
<section class="sec">
  <h2>Os favoritos da casa</h2>
  <div class="grid">
    ${e("espresso","Espresso da casa","Blend de Mantiqueira, notas de chocolate e caramelo.","8")}
    ${e("latte","Latte de aveia","Leite de aveia vaporizado e dose dupla.","14")}
    ${e("coado","Coado do dia","Um microlote diferente toda semana, no V60.","12")}
  </div>
</section>
<section class="quote"><p>\u201CO melhor caf\xE9 coado da cidade, e ainda d\xE1 para trabalhar a tarde toda.\u201D</p><span>Marina, cliente desde 2019</span></section>
${s}`,"cardapio.html":`${r("Card\xE1pio")}
<body>
${i("cardapio.html")}
<section class="sec sec--top">
  <h1>Card\xE1pio</h1>
  <p class="lead">Tudo feito na hora. Pergunte pelo caf\xE9 da semana.</p>
  <h2>Caf\xE9s</h2>
  <div class="grid">
    ${e("espresso","Espresso","Curto e encorpado.","8")}
    ${e("latte","Cappuccino","Com canela, se quiser.","13")}
    ${e("coado","Coado V60","Microlote da semana.","12")}
    ${e("gelado","Cold brew","18 horas de extra\xE7\xE3o a frio.","15")}
  </div>
  <h2>Para comer</h2>
  <ul class="menu">
    <li><span>P\xE3o de queijo (3 un.)</span><b>R$ 9</b></li>
    <li><span>Croissant de manteiga</span><b>R$ 12</b></li>
    <li><span>Bolo de laranja</span><b>R$ 10</b></li>
    <li><span>Tostada de cogumelos</span><b>R$ 24</b></li>
  </ul>
</section>
${s}`,"sobre.html":`${r("Sobre")}
<body>
${i("sobre.html")}
<section class="sec sec--top narrow">
  <h1>Nossa hist\xF3ria</h1>
  <img class="wide" src="img/hero.svg" alt="">
  <p>A Aurora come\xE7ou numa garagem com uma torradora de 1 kg e a vontade de servir o caf\xE9 que a gente bebia nas fazendas. Hoje compramos direto de doze produtores e torramos toda ter\xE7a e sexta.</p>
  <p>Cada lote chega com o nome de quem plantou. Voc\xEA encontra essa hist\xF3ria no r\xF3tulo e, se perguntar, a gente conta o resto no balc\xE3o.</p>
  <a class="btn" href="index.html">Voltar ao in\xEDcio</a>
</section>
${s}`,"style.css":`:root{--bg:#fbf7f2;--ink:#1b1410;--ink2:#6b5d52;--card:#fff;--line:rgba(27,20,16,.1);--accent:#c2581f;--accent2:#e9a23b;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#14100d;--ink:#f5ede6;--ink2:#b5a597;--card:#1f1915;--line:rgba(245,237,230,.12)}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%}
a{color:inherit}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:20px;padding:14px clamp(16px,4vw,48px);background:color-mix(in srgb,var(--bg) 82%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.logo{display:flex;align-items:center;gap:8px;font-weight:700;font-size:18px;letter-spacing:-.02em;text-decoration:none}
.top nav{display:flex;gap:18px;margin-left:auto}
.top nav a{text-decoration:none;color:var(--ink2);font-size:15px}
.top nav a[aria-current]{color:var(--ink);font-weight:600}
.cta{padding:8px 16px;border-radius:999px;background:var(--ink);color:var(--bg);text-decoration:none;font-weight:600;font-size:14px}
@media (max-width:560px){.top nav{display:none}.cta{margin-left:auto}}
.hero{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(24px,5vw,64px);align-items:center;padding:clamp(32px,7vw,96px) clamp(16px,4vw,48px)}
.kicker{margin:0 0 10px;color:var(--accent);font-weight:600;font-size:14px;letter-spacing:.04em;text-transform:uppercase}
h1{margin:0 0 16px;font-size:clamp(34px,6vw,64px);line-height:1.02;letter-spacing:-.035em}
.hero p{color:var(--ink2);font-size:clamp(16px,1.6vw,19px);max-width:34ch}
.hero__img{width:100%;border-radius:28px;box-shadow:0 30px 60px -30px rgba(80,40,10,.5)}
@media (max-width:760px){.hero{grid-template-columns:1fr}.hero__img{order:-1}}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.btn{display:inline-block;padding:13px 22px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-weight:600}
.btn--ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}
.strip{display:grid;grid-template-columns:repeat(3,1fr);margin:0 clamp(16px,4vw,48px);border-block:1px solid var(--line)}
.strip div{padding:22px 0;text-align:center}
.strip b{display:block;font-size:clamp(24px,3vw,34px);letter-spacing:-.03em}
.strip span{color:var(--ink2);font-size:14px}
.sec{padding:clamp(40px,7vw,88px) clamp(16px,4vw,48px)}
.sec--top{padding-top:clamp(28px,5vw,56px)}
.narrow{max-width:760px;margin:0 auto}
h2{font-size:clamp(24px,3vw,34px);letter-spacing:-.025em;margin:0 0 22px}
.sec h2:not(:first-child){margin-top:48px}
.lead{color:var(--ink2);font-size:18px;margin:-6px 0 36px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px}
.card{background:var(--card);border-radius:22px;overflow:hidden;box-shadow:0 1px 0 var(--line),0 12px 30px -18px rgba(60,30,10,.35)}
.card img{aspect-ratio:4/3;width:100%;object-fit:cover}
.card div{padding:16px 18px 18px}
.card h3{margin:0 0 4px;font-size:18px}
.card p{margin:0 0 10px;color:var(--ink2);font-size:14.5px}
.card b{color:var(--accent)}
.menu{list-style:none;margin:0;padding:0;max-width:560px}
.menu li{display:flex;justify-content:space-between;padding:14px 0;border-bottom:1px dashed var(--line)}
.quote{margin:0 clamp(16px,4vw,48px) clamp(40px,7vw,88px);padding:clamp(28px,5vw,56px);border-radius:28px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff}
.quote p{margin:0 0 12px;font-size:clamp(20px,2.6vw,30px);line-height:1.25;letter-spacing:-.02em;font-weight:600;max-width:30ch}
.wide{width:100%;border-radius:24px;margin:8px 0 24px}
.foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding:28px clamp(16px,4vw,48px) 40px;border-top:1px solid var(--line);color:var(--ink2);font-size:14px}
.foot div{display:flex;flex-direction:column;gap:2px}
.foot b{color:var(--ink)}`,"img/logo.svg":'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="14" fill="#c2581f"/><path d="M8 17a6 6 0 0 1 12 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M14 6v3M7.5 9l2 2M20.5 9l-2 2" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',"img/hero.svg":'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3c27a"/><stop offset=".55" stop-color="#d06a2c"/><stop offset="1" stop-color="#5a2410"/></linearGradient><radialGradient id="b" cx=".7" cy=".25" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="600" height="450" fill="url(#a)"/><rect width="600" height="450" fill="url(#b)"/><circle cx="420" cy="120" r="54" fill="#fff4e0" opacity=".85"/><ellipse cx="300" cy="372" rx="190" ry="26" fill="#2a1208" opacity=".35"/><path d="M190 210h220v80a90 90 0 0 1-90 90h-40a90 90 0 0 1-90-90z" fill="#fff8ef"/><path d="M410 236h22a38 38 0 0 1 0 76h-30" fill="none" stroke="#fff8ef" stroke-width="18"/><ellipse cx="300" cy="212" rx="110" ry="16" fill="#6b2e12"/><path d="M250 160c0 22 18 22 18 44M300 148c0 24 18 24 18 48M350 160c0 22 18 22 18 44" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="8" stroke-linecap="round"/></svg>',"img/espresso.svg":t("#8a3c14","#3a160a"),"img/latte.svg":t("#e2b07a","#a5612c"),"img/coado.svg":t("#d0782f","#6e2c10"),"img/gelado.svg":t("#4f6f8a","#1f2d3d")}}})();
