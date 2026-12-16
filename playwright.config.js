import { defineConfig, devices } from '@playwright/test';

// Browser tests run against the PRODUCTION build (vite preview of dist/).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'off',
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 600 } } },
    {
      name: 'iphone-landscape-emulated',
      use: {
        // Chromium emulating an iPhone 14 in landscape (touch + DPR 3).
        // This is NOT real Safari/WebKit; real-device testing is still required.
        browserName: 'chromium',
        viewport: { width: 844, height: 390 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        userAgent: devices['iPhone 14'].userAgent,
      },
    },
  ],
});
