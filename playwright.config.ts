import { defineConfig } from '@playwright/test';

// E2E_PORT lets two worktrees run the suite at the same time.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // Pre-installed browser; never run `playwright install` here.
    launchOptions: { executablePath: '/opt/pw-browsers/chromium' },
    viewport: { width: 1280, height: 800 },
    // Every level open, so specs can jump with ?level=N; e2e/progress.spec.ts starts from nothing instead.
    storageState: { cookies: [], origins: [{ origin: `http://127.0.0.1:${port}`, localStorage: [{ name: 'pyblock.progress', value: JSON.stringify({ stars: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 3])) }) }] }] },
    locale: 'ko-KR', // the suite checks Korean text; e2e/i18n.spec.ts covers the other languages
  },
  webServer: { command: `bun run build && bunx vite preview --strictPort --host 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: false, timeout: 60_000 },
});
