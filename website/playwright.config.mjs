// Browser tests for the website: npm run website:test
// They run in the installed Chrome at the five sizes the site is designed for.
import { defineConfig } from '@playwright/test';

// Its own port, so a preview on 4317 (npm run website:serve) can keep running.
const PORT = Number(process.env.WEBSITE_TEST_PORT) || 4327;

const size = (name, width, height, extra = {}) => ({
  name,
  use: { viewport: { width, height }, ...extra },
});

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.mjs',
  // Chrome draws the Thought Field and its WebGL in software here (SwiftShader), so frames
  // come slowly when several pages run at once: three at a time, with room to breathe.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // Every test starts as a visitor who answered "No thanks" to analytics, so the bar is out of
    // the way and nothing reaches Google. The analytics tests start with no answer instead.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://127.0.0.1:${PORT}`,
          localStorage: [{ name: 'analytics-choice', value: 'no' }],
        },
      ],
    },
    channel: 'chrome',
    launchOptions: {
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: `node scripts/serve.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    cwd: '.',
  },
  projects: [
    size('desktop-1440', 1440, 900),
    size('laptop-1280', 1280, 800),
    size('tablet-768', 768, 1024, { hasTouch: true }),
    size('mobile-390', 390, 844, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }),
    size('small-360', 360, 800, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }),
  ],
});
