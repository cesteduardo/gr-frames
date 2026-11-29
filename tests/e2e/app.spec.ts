import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const FIXTURE = fileURLToPath(new URL('../fixtures/site', import.meta.url));

const site = (p: Page) => p.frameLocator('.device iframe').first();
const frameEval = <T>(p: Page, fn: string) =>
  p.locator('.device iframe').first().evaluate((f: HTMLIFrameElement, src) => new Function('w', `return (${src})(w)`)(f.contentWindow), fn) as Promise<T>;

/** espera as animações (View Transitions incluídas) terminarem */
const settle = (p: Page) => p.waitForFunction(() => document.getAnimations().length === 0);

async function openSample(p: Page) {
  await p.goto('./');
  await p.getByRole('button', { name: 'Ver com um site de exemplo' }).first().click();
  await expect(site(p).locator('h1')).toHaveText('Café de origem, feito devagar.');
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test('abre sem erros, com a tela inicial no aparelho', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.start h2')).toContainText('Abra um site');
  await expect(page.locator('.readout')).toContainText('iPhone 18 Pro');
});

test('site de exemplo abre servido pelo service worker', async ({ page }) => {
  await openSample(page);
  await expect(page.locator('.pages button')).toHaveCount(3);
  await expect(page.locator('.pages button.on')).toHaveText('index.html');
});

test('trocar de aparelho, modelo e girar não recarrega o site', async ({ page }) => {
  await openSample(page);
  await frameEval(page, '(w) => (w.__marca = 42)');
  for (const k of ['4', '5', '6', '3', '1', 'm', 'g']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(250);
  }
  expect(await frameEval<number>(page, '(w) => w.__marca')).toBe(42);
});

test('iPhone em pé e deitado dão ao site a área certa', async ({ page }) => {
  await openSample(page);
  expect(await frameEval<number[]>(page, '(w) => [w.innerWidth, w.innerHeight]')).toEqual([402, 726]);
  await page.getByRole('button', { name: /Em pé/ }).click();
  await expect(page.locator('.readout')).toContainText('750 × 342');
  expect(await frameEval<number>(page, '(w) => w.innerWidth')).toBe(750);
});

test('Duo abre e fecha na dobradiça', async ({ page }) => {
  await openSample(page);
  await page.keyboard.press('2');
  await expect(page.locator('.readout')).toContainText('iPhone Duo fechado');
  await page.locator('[data-act=fold]').click();
  await expect(page.locator('.leaf')).toBeVisible();
  await expect(page.locator('.readout')).toContainText('iPhone Duo aberto');
  await expect(page.locator('.leaf')).toHaveCount(0);
  expect(await frameEval<number>(page, '(w) => w.innerWidth')).toBe(800);
  await page.keyboard.press('o');
  await expect(page.locator('.readout')).toContainText('iPhone Duo fechado', { timeout: 4000 });
  expect(await frameEval<number>(page, '(w) => w.innerWidth')).toBe(380);
});

test('páginas: o painel abre e acompanha os links clicados no site', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'cardapio.html' }).click();
  await expect(site(page).locator('h1')).toHaveText('Cardápio');
  await page.keyboard.press('4');
  await settle(page);
  await site(page).locator('nav a', { hasText: 'Sobre' }).click();
  await expect(page.locator('.pages button.on')).toHaveText('sobre.html');
});

test('pasta escolhida: caminhos absolutos (/contato.html) ficam no projeto', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
  await expect(site(page).locator('h1')).toHaveText('Um site de teste');
  await expect(page.locator('.pages button')).toHaveCount(3);
  await page.keyboard.press('4');
  await settle(page);
  await site(page).locator('a', { hasText: 'Contato' }).click();
  await expect(page.locator('.pages button.on')).toHaveText('contato.html');
  await site(page).locator('body').waitFor();
  expect(await frameEval<string>(page, '(w) => w.location.pathname')).toMatch(/__site__\/\w+\/contato\.html$/);
});

test('modo escuro troca o CSS do próprio site', async ({ page }) => {
  await openSample(page);
  const bg = () => frameEval<string>(page, '(w) => w.getComputedStyle(w.document.body).backgroundColor');
  await page.evaluate(() => (document.documentElement.dataset.theme = 'light'));
  const light = await bg();
  await page.getByRole('button', { name: /Modo escuro/ }).click();
  await expect.poll(bg).not.toBe(light);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('exportar PNG no tamanho do aparelho, com margem', async ({ page }) => {
  await openSample(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('e')]);
  expect(dl.suggestedFilename()).toBe('auroracafe.com.br-iphone-pro@2x.png');
  const png = readFileSync((await dl.path())!);
  const w = png.readUInt32BE(16);
  const h = png.readUInt32BE(20);
  // corpo de 438 × 910 a 2×, mais 8% de margem de cada lado
  const pad = Math.round(910 * 2 * 0.08);
  expect([w, h]).toEqual([876 + pad * 2, 1820 + pad * 2]);
});

test('exportar nos formatos de rede social', async ({ page }) => {
  await openSample(page);
  await page.locator('.sel select').selectOption('story');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('e')]);
  const png = readFileSync((await dl.path())!);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
});

test('comparar e composição; Esc volta a um aparelho', async ({ page }) => {
  await openSample(page);
  await page.keyboard.press('c');
  await expect(page.locator('.device')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.device')).toHaveCount(1);
  await page.keyboard.press('k');
  await expect(page.locator('.device')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('.device')).toHaveCount(1);
});

test('menus fecham com Esc e com clique fora', async ({ page }) => {
  await openSample(page);
  await page.keyboard.press('4');
  await page.locator('[data-act=res]').click();
  await expect(page.locator('.pop')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pop')).toHaveCount(0);
  await page.locator('[data-act=res]').click();
  await page.mouse.click(900, 860);
  await expect(page.locator('.pop')).toHaveCount(0);
});

test('digitar no campo de endereço não aciona atalhos', async ({ page }) => {
  await openSample(page);
  await page.locator('.url input').fill('');
  await page.locator('.url input').pressSequentially('4567');
  await expect(page.locator('.readout')).toContainText('iPhone 18 Pro');
});

test('endereço do mesmo domínio abre no aparelho', async ({ page }) => {
  await openSample(page);
  await page.locator('.url input').fill('localhost:4810/exemplo/sobre.html');
  await page.locator('.url input').press('Enter');
  await expect(site(page).locator('h1')).toHaveText('Nossa história');
  await expect(page.locator('.ptxt strong')).toHaveText('localhost:4810');
});

test('apresentar esconde a interface; Esc sai', async ({ page }) => {
  await openSample(page);
  await page.keyboard.press('f');
  await expect(page.locator('.side')).toHaveClass(/closed/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).not.toHaveClass(/closed/);
});

test('no celular, nada vaza para os lados', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page.locator('.device')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.locator('.side')).toHaveClass(/closed/);
  await ctx.close();
});

test('quem usou a 2.x: o banco antigo é migrado e os recentes funcionam', async ({ page }) => {
  // recria o banco como a 2.5.1 deixava, numa página que não é o app (o app
  // abriria o banco antes e bloquearia a recriação)
  await page.goto('./exemplo/index.html');
  await page.evaluate(async () => {
    await new Promise<void>((ok, fail) => {
      const del = indexedDB.deleteDatabase('grframes');
      del.onsuccess = () => ok();
      del.onerror = del.onblocked = () => fail(new Error('não apagou'));
    });
    await new Promise<void>((ok, fail) => {
      const r = indexedDB.open('grframes', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('meta', { keyPath: 'id' });
        r.result.createObjectStore('data', { keyPath: 'id' });
      };
      r.onsuccess = () => (r.result.close(), ok());
      r.onerror = () => fail(r.error);
    });
  });
  await page.goto('./');
  await page.locator('input[type=file]').first().setInputFiles(FIXTURE);
  await expect(site(page).locator('h1')).toHaveText('Um site de teste');
  await page.getByRole('button', { name: 'Fechar o projeto' }).click();
  await expect(page.locator('.recent .ritem')).toHaveCount(1);
  await page.reload();
  // reabre sozinho o último projeto
  await expect(site(page).locator('h1')).toHaveText('Um site de teste');
});
