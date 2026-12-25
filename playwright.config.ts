import { defineConfig } from '@playwright/test';

/**
 * Browser tests of the web app, as built by `npm run build:web`, in the installed Chrome (no
 * browser download), at the three sizes onboarding is checked at. Accounts are the demo sign-in,
 * so no real Google, email or Firebase is involved; nothing leaves the computer.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8091',
    channel: 'chrome',
    headless: true,
    trace: 'off',
  },
  projects: [
    { name: 'mobile-390x844', use: { viewport: { width: 390, height: 844 }, isMobile: false } },
    { name: 'small-360x800', use: { viewport: { width: 360, height: 800 } } },
    { name: 'desktop-1440x900', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'node e2e/serve-dist.mjs dist 8091',
    url: 'http://127.0.0.1:8091',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
