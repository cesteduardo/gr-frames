import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4810/',
    viewport: { width: 1440, height: 900 },
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4810 --strictPort',
    url: 'http://localhost:4810/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
