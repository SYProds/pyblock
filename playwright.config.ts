import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    // Pre-installed browser; never run `playwright install` here.
    launchOptions: { executablePath: '/opt/pw-browsers/chromium' },
    viewport: { width: 1280, height: 800 },
    locale: 'ko-KR', // the suite checks Korean text; e2e/i18n.spec.ts covers the other languages
  },
  webServer: { command: 'bun run build && bun run preview --host 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 60_000 },
});
