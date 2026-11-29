import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  // caminhos relativos: o app funciona na raiz do domínio ou numa subpasta (/frames/)
  base: './',
  plugins: [svelte()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: ['chrome111', 'edge111', 'firefox115', 'safari16.4'],
    assetsDir: 'app',
    cssMinify: true,
    sourcemap: false,
  },
  server: { port: 4747 },
  preview: { port: 4747 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
