<script lang="ts">
  import Icon from './Icon.svelte';
  import { app, onEscape, toast } from '../lib/state.svelte';
  import { SHORTCUTS } from '../lib/keys';
  import { clearRecents, storageEstimate } from '../lib/recents';
  import { closeProject } from '../lib/actions';

  let usage = $state<{ usage: number; quota: number } | null>(null);
  let box: HTMLDivElement | undefined = $state();

  $effect(() => {
    if (!app.dialog || app.dialog === 'group') return;
    const un = onEscape(() => (app.dialog = ''));
    if (app.dialog === 'about') storageEstimate().then((u) => (usage = u));
    queueMicrotask(() => box?.focus());
    return un;
  });

  const mb = (n: number) => (n / 1048576).toFixed(n > 104857600 ? 0 : 1) + ' MB';

  async function wipe() {
    await clearRecents();
    app.recents = [];
    closeProject();
    try {
      localStorage.removeItem('grframes.prefs.v3');
    } catch {}
    usage = await storageEstimate();
    toast('Dados apagados deste navegador.', 'ok');
  }
</script>

{#if app.dialog === 'about' || app.dialog === 'keys'}
  <div class="scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && (app.dialog = '')}>
    <div class="box glass" role="dialog" aria-modal="true" aria-label={app.dialog === 'about' ? 'Sobre o GR Frames' : 'Atalhos do teclado'} tabindex="-1" bind:this={box}>
      <button class="btn icon ghost x" type="button" aria-label="Fechar" onclick={() => (app.dialog = '')}><Icon name="close" size={16} /></button>
      {#if app.dialog === 'keys'}
        <h3>Atalhos</h3>
        <dl>
          {#each SHORTCUTS as [k, v]}<dt><kbd>{k}</kbd></dt><dd>{v}</dd>{/each}
        </dl>
      {:else}
        <h3>GR Frames <span class="v">{__APP_VERSION__}</span></h3>
        <p class="lead">Seu site dentro do aparelho, em segundos. Feito pela <a href="https://grbrands.com.br" target="_blank" rel="noopener">GR Brands</a>.</p>
        <h4>Novidades da 3.0</h4>
        <ul>
          <li>Reescrito do zero, em TypeScript e Svelte: mais leve, sem travar e sem telas piscando.</li>
          <li>Animações feitas pela placa de vídeo: trocar de aparelho, girar, dobrar o Duo, zoom e arrasto.</li>
          <li>O site não recarrega ao trocar de aparelho, de modelo ou girar: só muda de tamanho.</li>
          <li>Pasta ao vivo no Chrome e no Edge: salvou o CSS, a página atualiza sem perder a rolagem.</li>
          <li>Modo escuro de verdade no site, pelas regras do próprio CSS.</li>
          <li>Exportação com sombra desenhada pelo canvas, sem cortes, e a página inteira de cima a baixo.</li>
          <li>Esc fecha qualquer menu; os atalhos funcionam mesmo com o foco dentro do site.</li>
        </ul>
        <h4>Dados neste navegador</h4>
        <p class="muted">Os projetos ficam guardados só aqui; nada vai para servidor nenhum.{#if usage}{' '}Em uso: {mb(usage.usage)}.{/if}</p>
        <button class="btn sm" type="button" onclick={wipe}><Icon name="trash" size={16} />Apagar os dados guardados</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: grid;
    place-items: center;
    padding: 16px;
    background: rgba(0, 0, 0, 0.18);
    animation: fade 0.18s ease;
  }
  .box {
    position: relative;
    width: min(520px, 100%);
    max-height: calc(100vh - 32px);
    overflow: auto;
    padding: 24px 26px;
    border-radius: 20px;
    background: var(--panel-solid);
    box-shadow: var(--shadow-pop);
    animation: rise 0.22s var(--ease-out);
    outline: none;
  }
  .x { position: absolute; top: 12px; right: 12px; }
  h3 { margin: 0 0 14px; font-size: 18px; letter-spacing: -0.2px; }
  .v { font-size: 12px; font-weight: 500; color: var(--text-3); margin-left: 6px; }
  h4 { margin: 18px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-3); }
  .lead { margin: 0; color: var(--text-2); }
  .lead a { color: inherit; }
  ul { margin: 0; padding-left: 18px; color: var(--text-2); display: grid; gap: 4px; }
  .muted { color: var(--text-2); margin: 0 0 10px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 8px 16px; margin: 0; align-items: center; }
  dt { text-align: right; }
  dd { margin: 0; color: var(--text-2); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
</style>
