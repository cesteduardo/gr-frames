<script lang="ts">
  import Icon from './Icon.svelte';
  import Popover from './Popover.svelte';
  import { app, prefs } from '../lib/state.svelte';
  import {
    canPickLive, closeProject, goPage, openAddress, openFiles, openInTab, openRecent, openSample, pickFolder, refreshCopy, setDomain,
  } from '../lib/actions';
  import { removeRecent, listRecents, recentKey } from '../lib/recents';
  import { exportImage, SIZES, BACKGROUNDS } from '../lib/export';
  import { recordVideo } from '../lib/video';
  import { exportClientFile } from '../lib/handoff';
  import { setBgImage } from '../lib/bgimage';
  import { startPresenting } from '../lib/present';
  import { setLayout } from '../lib/controls';
  import { DEVICES } from '../lib/devices';
  import { specFor } from '../lib/state.svelte';
  import type { DeviceId } from '../lib/devices';

  let { mobile = false }: { mobile?: boolean } = $props();

  let dirInput: HTMLInputElement;
  let refreshInput: HTMLInputElement;
  let colorInput: HTMLInputElement;
  let imageInput: HTMLInputElement;
  let videoBtn: HTMLButtonElement | undefined = $state();
  let videoOpen = $state(false);
  let presentBtn: HTMLButtonElement | undefined = $state();
  let presentOpen = $state(false);
  const SECONDS = [8, 15, 30, 60] as const;

  function pickBg(id: (typeof BACKGROUNDS)[number]['id']) {
    if (id === 'color' && prefs.exp.bg === 'color') return colorInput.click();
    if (id === 'image' && (prefs.exp.bg === 'image' || !app.bgThumb)) return imageInput.click();
    prefs.exp.bg = id;
  }
  let address = $state('');
  let filter = $state('');
  let groupBtn: HTMLButtonElement | undefined = $state();
  let groupOpen = $state(false);

  const p = $derived(app.project);
  const pages = $derived(
    p && filter ? p.pages.filter((x) => x.toLowerCase().includes(filter.toLowerCase())) : (p?.pages ?? []),
  );
  const modeLabel = $derived(
    !p ? '' : p.mode === 'live' ? 'Ao vivo' : p.mode === 'copy' ? 'Cópia' : p.mode === 'sample' ? 'Exemplo' : 'Endereço',
  );
  const recents = $derived(app.recents.filter((r) => !p || r.key !== recentKey(p)));
  const transparentOk = $derived(prefs.exp.format !== 'jpeg');

  const ALL_REFS: { ref: string; name: string }[] = DEVICES.flatMap((d) =>
    d.id === 'livre' ? [] : d.models.map((m) => ({ ref: `${d.id}:${m.id}`, name: m.name })),
  );

  function toggleRef(ref: string) {
    const has = prefs.group.includes(ref);
    prefs.group = has ? prefs.group.filter((r) => r !== ref) : [...prefs.group, ref];
  }
  function showGroup() {
    groupOpen = false;
    if (app.layout !== 'group') setLayout('group');
  }

  function submitAddress(e: SubmitEvent) {
    e.preventDefault();
    const v = address;
    (document.activeElement as HTMLElement | null)?.blur();
    openAddress(v);
    address = '';
  }

  async function forget(key: string) {
    await removeRecent(key);
    app.recents = await listRecents();
  }

  const bytes = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const when = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  const pageLabel = (page: string) => page.replace(/\.html?$/i, '').replace(/(^|\/)index$/, '$1') || 'Início';
</script>

<aside class="side glass" class:closed={!prefs.sidebar || app.presenting} class:mobile aria-label="Projeto e exportação" inert={!prefs.sidebar || app.presenting}>
  <header class="head">
    <a class="brand" href="./" aria-label="GR Frames">
      <img src="assets/Logo1-app.webp" alt="GR Brands" width="92" height="24" />
      <span>Frames</span>
    </a>
    <span class="ver">3.0</span>
  </header>

  <div class="scroll">
    {#if p}
      <section class="card">
        <div class="ptop">
          <span class="pic"><Icon name={p.mode === 'url' ? 'globe' : 'folder'} /></span>
          <span class="ptxt">
            <strong title={p.name}>{p.name}</strong>
            <small><i class="dot {p.mode}"></i>{modeLabel}{#if p.mode !== 'url'} · {p.files.size} arquivos{/if}</small>
          </span>
          <button class="btn icon ghost sm" type="button" title="Fechar o projeto" aria-label="Fechar o projeto" onclick={closeProject}><Icon name="close" size={16} /></button>
        </div>
        {#if p.mode !== 'url'}
          <label class="field">
            <span>Endereço mostrado no navegador</span>
            <span class="in"><i>https://</i><input type="text" spellcheck="false" value={p.domain} onchange={(e) => setDomain(e.currentTarget.value)} /></span>
          </label>
        {/if}
        <div class="acts">
          <button class="btn sm" type="button" onclick={openInTab}><Icon name="external" size={16} />Nova aba</button>
          {#if p.mode === 'copy'}
            <button class="btn sm" type="button" title="Escolher a pasta de novo para ver as mudanças" onclick={() => refreshInput.click()}><Icon name="upload" size={16} />Atualizar</button>
          {/if}
        </div>
        {#if p.mode === 'copy'}<p class="hint">Neste navegador a pasta é copiada. Use Atualizar depois de salvar.</p>{/if}
      </section>

      {#if p.pages.length}
        <section class="block">
          <h2>Páginas <span class="count">{p.pages.length}</span></h2>
          {#if p.pages.length > 8}
            <input class="filter" type="search" placeholder="Buscar página" bind:value={filter} aria-label="Buscar página" />
          {/if}
          <ul class="pages">
            {#each pages as page}
              <li>
                <button type="button" class:on={app.page === page} onclick={() => goPage(page)} title={page}>
                  <Icon name="file" size={16} /><span>{page}</span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    {/if}

    <section class="block">
      <h2>Abrir</h2>
      <button class="drop" class:compact={!!p} type="button" onclick={() => pickFolder(() => dirInput.click())}>
        <span class="dic"><Icon name="folder" size={p ? 18 : 26} /></span>
        {#if p}
          <span>Abrir outra pasta</span>
        {:else}
          <strong>Arraste a pasta do site</strong>
          <small>ou clique para escolher · precisa ter um <code>index.html</code>{#if canPickLive()} · fica ao vivo{/if}</small>
        {/if}
      </button>
      <input bind:this={dirInput} type="file" webkitdirectory multiple hidden onchange={(e) => { openFiles(e.currentTarget.files!); e.currentTarget.value = ''; }} />
      <input bind:this={refreshInput} type="file" webkitdirectory multiple hidden onchange={(e) => { refreshCopy(e.currentTarget.files!); e.currentTarget.value = ''; }} />
      <button class="link" type="button" onclick={openSample}><Icon name="star" size={16} />Ver com um site de exemplo</button>
      <form class="url" onsubmit={submitAddress} autocomplete="off">
        <span class="uic"><Icon name="globe" size={16} /></span>
        <input type="text" placeholder="Pesquise ou digite o site" bind:value={address} spellcheck="false" enterkeyhint="go" aria-label="Pesquisar no Google ou abrir um endereço" />
        <button class="btn sm" type="submit">Ir</button>
      </form>
    </section>

    <section class="block">
      <h2>Exportar</h2>
      <div class="bgs" role="radiogroup" aria-label="Fundo da imagem">
        {#each BACKGROUNDS as b}
          {@const disabled = b.id === 'transparent' && !transparentOk}
          <button
            type="button"
            role="radio"
            aria-checked={prefs.exp.bg === b.id}
            class="bg"
            class:on={prefs.exp.bg === b.id}
            {disabled}
            title={disabled ? 'JPG não tem transparência' : b.title}
            data-bg={b.id}
            onclick={() => pickBg(b.id)}
          >
            <i
              class="chip {b.id}"
              style={b.id === 'color' ? `background:${prefs.exp.color}` : b.id === 'image' && app.bgThumb ? `background-image:url(${app.bgThumb})` : ''}
            ></i>
            <span>{b.label}</span>
          </button>
        {/each}
        <input bind:this={colorInput} class="sr" type="color" bind:value={prefs.exp.color} tabindex="-1" aria-label="Cor do fundo" />
        <input bind:this={imageInput} class="sr" type="file" accept="image/*" tabindex="-1" aria-label="Imagem do fundo" onchange={(e) => { setBgImage(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
      <div class="row2">
        <label class="sel">
          <span class="sr">Tamanho</span>
          <select bind:value={prefs.exp.size} aria-label="Tamanho da imagem">
            {#each SIZES as s}<option value={s.id}>{s.label}</option>{/each}
          </select>
          <Icon name="chevronDown" size={14} />
        </label>
        <div class="mini" role="radiogroup" aria-label="Formato">
          {#each [['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP']] as [id, lbl]}
            <button type="button" role="radio" aria-checked={prefs.exp.format === id} class:on={prefs.exp.format === id} onclick={() => { prefs.exp.format = id as typeof prefs.exp.format; if (id === 'jpeg' && prefs.exp.bg === 'transparent') prefs.exp.bg = 'light'; }}>{lbl}</button>
          {/each}
        </div>
      </div>
      {#if prefs.exp.size === 'device' || prefs.exp.size === 'page'}
        <div class="row2">
          <span class="lbl2">Resolução</span>
          <div class="mini" role="radiogroup" aria-label="Resolução">
            {#each [1, 2, 3] as sc}
              <button type="button" role="radio" aria-checked={prefs.exp.scale === sc} class:on={prefs.exp.scale === sc} onclick={() => (prefs.exp.scale = sc as 1 | 2 | 3)}>{sc}×</button>
            {/each}
          </div>
        </div>
      {/if}
      <label class="switch">
        <span>Marca d'água GR Brands.</span>
        <input type="checkbox" bind:checked={prefs.exp.watermark} />
        <i></i>
      </label>
      <button class="btn primary wide" type="button" onclick={exportImage} disabled={app.exporting || !p}>
        <Icon name="download" />{app.exporting ? 'Gerando…' : `Salvar ${prefs.exp.format === 'jpeg' ? 'JPG' : prefs.exp.format.toUpperCase()}`}
        <kbd>E</kbd>
      </button>
      <div class="tiles">
        <button class="tile" class:on={app.layout === 'group'} type="button" bind:this={groupBtn} onclick={() => (groupOpen = !groupOpen)} aria-haspopup="dialog">
          <Icon name="layers" /><span>Composição</span><small>escala real</small>
        </button>
        <button class="tile" class:busy={app.recording >= 0} type="button" bind:this={videoBtn} onclick={() => (videoOpen = !videoOpen)} aria-haspopup="dialog" data-act="video">
          <Icon name="video" /><span>Vídeo</span><small>{app.recording >= 0 ? Math.round(app.recording * 100) + '%' : prefs.exp.seconds + ' s rolando'}</small>
          {#if app.recording >= 0}<i class="bar" style="transform:scaleX({app.recording})"></i>{/if}
        </button>
        <button class="tile" type="button" bind:this={presentBtn} onclick={() => (presentOpen = !presentOpen)} aria-haspopup="menu" data-act="present">
          <Icon name="play" /><span>Apresentar</span><small>tela ou arquivo</small>
        </button>
      </div>
      <Popover anchor={videoBtn} bind:open={videoOpen} label="Vídeo" width={264}>
        <div class="hd">Vídeo da página rolando</div>
        <div class="vrow">
          <div class="mini" role="radiogroup" aria-label="Duração">
            {#each SECONDS as sec}
              <button type="button" role="radio" aria-checked={prefs.exp.seconds === sec} class:on={prefs.exp.seconds === sec} onclick={() => (prefs.exp.seconds = sec)}>{sec} s</button>
            {/each}
          </div>
        </div>
        <p class="vnote">A página inteira desce devagar dentro do aparelho, no tamanho e no fundo escolhidos acima. Sai em MP4 (WebM onde não houver MP4). Esc cancela.</p>
        <div class="gfoot">
          <button class="btn sm primary" type="button" disabled={app.recording >= 0 || !p} onclick={() => { videoOpen = false; recordVideo(); }} data-act="record">
            <Icon name="video" size={16} />{app.recording >= 0 ? 'Gerando…' : 'Gerar vídeo'}<kbd>V</kbd>
          </button>
        </div>
      </Popover>
      <Popover anchor={presentBtn} bind:open={presentOpen} label="Apresentar" width={280}>
        <button type="button" class="opt two" onclick={() => { presentOpen = false; startPresenting(); }}>
          <Icon name="fullscreen" size={18} /><span><b>Tela cheia, aqui</b><small>Só o aparelho, com rolagem automática (S)</small></span><kbd>F</kbd>
        </button>
        <button type="button" class="opt two" disabled={!p} onclick={() => { presentOpen = false; exportClientFile(); }} data-act="handoff">
          <Icon name="download" size={18} /><span><b>Arquivo para o cliente</b><small>Um .html com o aparelho e o site navegável</small></span><kbd>H</kbd>
        </button>
      </Popover>
      <Popover anchor={groupBtn} bind:open={groupOpen} label="Aparelhos da composição" width={260}>
        <div class="hd">Aparelhos da composição</div>
        {#each ALL_REFS as r}
          <label class="opt check">
            <input type="checkbox" checked={prefs.group.includes(r.ref)} onchange={() => toggleRef(r.ref)} />
            {r.name}
            <small>{specFor(r.ref.split(':')[0] as DeviceId, r.ref.split(':')[1]).mm} mm</small>
          </label>
        {/each}
        <div class="sep"></div>
        <div class="gfoot">
          {#if app.layout === 'group'}
            <button class="btn sm" type="button" onclick={() => { groupOpen = false; setLayout('single'); }}>Voltar a um aparelho</button>
          {/if}
          <button class="btn sm primary" type="button" disabled={prefs.group.length < 2} onclick={showGroup}>Mostrar</button>
        </div>
      </Popover>
    </section>

    {#if recents.length}
      <section class="block">
        <h2>Recentes</h2>
        <ul class="recent">
          {#each recents as r (r.key)}
            <li>
              <button type="button" class="ritem" onclick={() => openRecent(r)}>
                <Icon name={r.mode === 'url' ? 'globe' : 'folder'} size={16} />
                <span class="rt"><b>{r.name}</b><small>{r.mode === 'live' ? 'Ao vivo' : r.mode === 'copy' ? 'Cópia · ' + bytes(r.bytes) : r.domain} · {when(r.savedAt)}</small></span>
              </button>
              <button type="button" class="rx" aria-label="Tirar dos recentes" title="Tirar dos recentes" onclick={() => forget(r.key)}><Icon name="close" size={14} /></button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>

  <footer class="foot">
    <button class="link" type="button" onclick={() => (app.dialog = 'about')}><Icon name="info" size={16} />Sobre</button>
    <button class="link" type="button" onclick={() => (app.dialog = 'keys')} title="Atalhos do teclado"><Icon name="keyboard" size={16} /><kbd>?</kbd></button>
    <a class="credit" href="https://grbrands.com.br" target="_blank" rel="noopener"><img src="assets/Logo1-icone.svg" alt="" width="12" height="12" /><b>GR Brands<span>.</span></b></a>
  </footer>
</aside>

<style>
  .side {
    position: absolute;
    top: 12px;
    bottom: 12px;
    left: 12px;
    width: 296px;
    z-index: 30;
    display: flex;
    flex-direction: column;
    border-radius: 18px;
    overflow: hidden;
    transition: transform 0.38s var(--ease-out), opacity 0.3s;
  }
  .side.closed { transform: translateX(calc(-100% - 24px)); opacity: 0; pointer-events: none; }
  .side.mobile { top: 8px; bottom: 8px; left: 8px; width: min(320px, calc(100vw - 16px)); }
  .head { display: flex; align-items: center; gap: 10px; padding: 16px 16px 10px; }
  .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--text); }
  .brand img { height: 18px; width: auto; }
  :global([data-theme='dark']) .brand img { filter: invert(1); }
  .brand span { padding-left: 10px; border-left: 1px solid var(--panel-line); font-weight: 500; color: var(--text-2); font-size: 14px; }
  .ver { margin-left: auto; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 6px; background: var(--raise); color: var(--text-2); }
  .scroll { flex: 1; overflow-y: auto; padding: 4px 12px 12px; scrollbar-width: thin; }
  .block { padding: 12px 4px 4px; }
  .block + .block { border-top: 1px solid var(--panel-line); margin-top: 8px; }
  h2 { display: flex; justify-content: space-between; margin: 0 0 8px; font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-3); }
  .count { font-variant-numeric: tabular-nums; }

  .card { margin: 4px 0 4px; padding: 12px; border-radius: 14px; background: var(--panel-solid); border: 1px solid var(--panel-line); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04); }
  .ptop { display: flex; align-items: center; gap: 10px; }
  .pic { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #4aa3ff, #0a7cff); flex: none; }
  .ptxt { display: grid; min-width: 0; flex: 1; }
  .ptxt strong { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ptxt small { color: var(--text-2); display: flex; align-items: center; gap: 5px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--text-3); }
  .dot.live { background: var(--ok); box-shadow: 0 0 0 3px rgba(48, 164, 108, 0.18); }
  .dot.sample { background: #f5a524; }
  .field { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; margin-top: 12px; font-size: 11px; color: var(--text-2); }
  .in { display: flex; align-items: center; height: 32px; border-radius: 9px; background: var(--raise); padding: 0 10px; gap: 2px; font-size: 13px; }
  .in i { font-style: normal; color: var(--text-3); }
  .in input { flex: 1; min-width: 0; width: 100%; border: 0; background: none; outline: none; padding: 0; }
  .acts { display: flex; gap: 6px; margin-top: 10px; }
  .acts .btn { flex: 1; }
  .hint { margin: 8px 0 0; color: var(--text-3); font-size: 11.5px; }

  .filter { width: 100%; height: 30px; margin-bottom: 6px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--panel-line); background: var(--raise); }
  .pages { list-style: none; margin: 0; padding: 0; display: grid; gap: 1px; }
  .pages button { display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; padding: 0 10px; border-radius: 8px; color: var(--text-2); text-align: left; }
  .pages button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pages button:hover { background: var(--raise); color: var(--text); }
  .pages button.on { background: var(--raise-on); color: var(--text); font-weight: 500; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08); }

  .drop {
    width: 100%;
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 22px 14px;
    border-radius: 14px;
    border: 1.5px dashed color-mix(in srgb, var(--text-3) 60%, transparent);
    color: var(--text);
    text-align: center;
    transition: background-color 0.15s, border-color 0.15s;
  }
  .drop:hover { background: var(--raise); border-color: var(--accent); }
  .drop .dic { color: var(--accent); margin-bottom: 4px; }
  .drop strong { font-size: 14px; }
  .drop small { color: var(--text-2); font-size: 12px; }
  .drop code { font-size: 11px; padding: 1px 4px; border-radius: 4px; background: var(--raise); }
  .drop.compact { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0; height: 36px; border-style: solid; border-width: 1px; border-color: var(--panel-line); background: var(--raise); font-weight: 500; }
  .drop.compact .dic { margin: 0; }
  .link { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; padding: 10px 0 6px; color: var(--text-2); font-size: 12.5px; }
  .link:hover { color: var(--text); }
  .url { display: flex; align-items: center; gap: 6px; margin-top: 4px; }
  .url .uic { position: absolute; margin-left: 10px; color: var(--text-3); display: flex; }
  .url input { flex: 1; min-width: 0; height: 34px; padding: 0 10px 0 32px; border-radius: 9px; border: 1px solid var(--panel-line); background: var(--raise); outline: none; }
  .url input:focus { box-shadow: var(--focus); }
  .url .btn { height: 34px; }

  .bgs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px; padding: 3px; border-radius: 11px; background: var(--raise); }
  .bg { display: grid; justify-items: center; gap: 4px; padding: 7px 0 5px; border-radius: 8px; font-size: 10.5px; color: var(--text-2); }
  .bg:hover:not(:disabled) { color: var(--text); }
  .bg.on { background: var(--raise-on); color: var(--text); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }
  .chip { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15); }
  .chip.transparent { background: repeating-conic-gradient(#d4d4d8 0 25%, #fff 0 50%) 0 0 / 8px 8px; }
  .chip.light { background: #f5f5f7; }
  .chip.dark { background: #111113; }
  .chip.studio { background: radial-gradient(circle at 50% 35%, #fff, #c9c9d0); }
  .chip.image { background: linear-gradient(135deg, #f6c177, #d76b5e 50%, #6a6fd1) center / cover; }
  .row2 { display: flex; gap: 6px; margin-top: 8px; align-items: center; }
  .lbl2 { flex: 1; color: var(--text-2); padding-left: 4px; }
  .sel { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; }
  .sel select { appearance: none; width: 100%; height: 32px; padding: 0 26px 0 10px; border-radius: 9px; border: 0; background: var(--raise); cursor: pointer; text-overflow: ellipsis; }
  .sel :global(svg) { position: absolute; right: 8px; pointer-events: none; color: var(--text-2); }
  .mini { display: flex; padding: 2px; border-radius: 9px; background: var(--raise); flex: none; }
  .mini button { height: 28px; padding: 0 9px; border-radius: 7px; font-size: 12px; font-weight: 500; color: var(--text-2); }
  .mini button.on { background: var(--raise-on); color: var(--text); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }

  .switch { display: flex; align-items: center; justify-content: space-between; margin: 10px 0; padding: 0 4px; color: var(--text-2); cursor: pointer; }
  .switch input { position: absolute; opacity: 0; pointer-events: none; }
  .switch i { position: relative; width: 36px; height: 22px; border-radius: 11px; background: var(--raise-hover); transition: background-color 0.2s; flex: none; }
  .switch i::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); transition: transform 0.22s var(--ease-out); }
  .switch input:checked + i { background: var(--ok); }
  .switch input:checked + i::after { transform: translateX(14px); }
  .switch input:focus-visible + i { box-shadow: var(--focus); }
  .wide { width: 100%; height: 38px; border-radius: 11px; }
  .wide kbd { margin-left: 4px; background: rgba(255, 255, 255, 0.16); color: inherit; border-color: transparent; opacity: 0.8; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
  .tile { display: grid; justify-items: center; gap: 2px; padding: 10px 4px; border-radius: 11px; background: var(--raise); color: var(--text); }
  .tile:hover { background: var(--raise-hover); }
  .tile.on { background: var(--raise-on); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12); }
  .tile { position: relative; overflow: hidden; }
  .tile small { font-variant-numeric: tabular-nums; }
  .tile .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--accent); transform-origin: 0 50%; transition: transform 0.2s linear; }
  .vrow { padding: 4px 6px; }
  .vrow .mini { width: 100%; }
  .vrow .mini button { flex: 1; }
  .vnote { margin: 6px 10px 8px; color: var(--text-2); font-size: 12px; line-height: 1.45; }
  :global(.opt.two) { align-items: flex-start; }
  :global(.opt.two span) { display: grid; gap: 2px; flex: 1; }
  :global(.opt.two small) { margin: 0 !important; color: var(--text-3); font-size: 11.5px; }
  :global(.opt.two kbd) { margin-left: auto; }
  :global(.opt:disabled) { opacity: 0.45; }
  .tile span { font-weight: 500; }
  .tile small { color: var(--text-3); font-size: 11px; }
  :global(.opt.check) { cursor: pointer; }
  :global(.opt.check input) { accent-color: var(--accent); }
  .gfoot { display: flex; gap: 6px; justify-content: flex-end; padding: 2px 4px 4px; }

  .recent { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .recent li { display: flex; align-items: center; border-radius: 9px; }
  .recent li:hover { background: var(--raise); }
  .ritem { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 7px 10px; text-align: left; color: var(--text-2); }
  .rt { display: grid; min-width: 0; }
  .rt b { font-weight: 500; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rt small { color: var(--text-3); font-size: 11px; }
  .rx { width: 28px; height: 28px; display: grid; place-items: center; color: var(--text-3); border-radius: 7px; opacity: 0; }
  .recent li:hover .rx, .rx:focus-visible { opacity: 1; }
  .rx:hover { color: var(--text); }

  .foot { display: flex; align-items: center; gap: 4px; padding: 10px 14px; border-top: 1px solid var(--panel-line); }
  .foot .link { width: auto; padding: 6px 8px; }
  .credit { margin-left: auto; display: flex; align-items: center; gap: 6px; text-decoration: none; color: var(--text-2); font-size: 12px; }
  :global([data-theme='dark']) .credit img { filter: invert(1); }
  .credit span { color: #ff5a1f; }
</style>
