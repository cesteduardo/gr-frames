import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
// servidor só para gerar as molduras (os modelos 3D ficam fora do app)
export default defineConfig({
  root,
  publicDir: false,
  server: { port: 4930, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  resolve: { alias: { '/node_modules': fileURLToPath(new URL('../../node_modules', import.meta.url)) } },
});
