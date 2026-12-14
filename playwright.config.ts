import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'off',
    locale: 'fr-FR',
  },
  projects: [
    {
      name: 'mobile',
      testIgnore: /electron/,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'desktop',
      testIgnore: /electron/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'electron',
      testMatch: /electron\.spec\.ts/,
    },
  ],
  // A packaged app is tested as is: no web build or server needed.
  webServer: process.env.INVESTINFO_PACKAGED ? undefined : [
    {
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173/',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      // Same app built with a fake Supabase project: account.spec.ts answers its requests.
      // --bypass-lock: Vite allows one preview per project by default; this one serves its own folder and port.
      command: 'npx vite build --outDir node_modules/.cache/e2e-account --emptyOutDir && npx vite preview --outDir node_modules/.cache/e2e-account --port 4174 --strictPort --bypass-lock',
      url: 'http://localhost:4174/',
      env: { VITE_SUPABASE_URL: 'https://supabase.test', VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
})
