import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.002,
      animations: 'disabled',
    },
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [/bfcache\.spec\.ts/, /fixtures\//],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'fixtures',
      testMatch: /fixtures\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4176',
      },
    },
    {
      name: 'e2e-firefox',
      grep: /@firefox/,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'bfcache',
      testMatch: /bfcache\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        launchOptions: {
          ignoreDefaultArgs: ['--disable-back-forward-cache'],
        },
      },
    },
    {
      name: 'visual',
      testDir: './tests/visual',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
  },
  webServer: [
    {
      command: 'python3 -m http.server 4173 --directory dist',
      port: 4173,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run proof:lab-dev',
      port: 4174,
      reuseExistingServer: !process.env.CI,
    },
    ...(process.env.FR_PLAYWRIGHT_FIXTURES === '1'
      ? [
          {
            command: 'python3 -m http.server 4176 --directory dist-fixtures',
            port: 4176,
            reuseExistingServer: !process.env.CI,
          },
        ]
      : []),
  ],
});
