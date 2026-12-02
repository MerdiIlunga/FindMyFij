const { defineConfig } = require('playwright/test');
const { existsSync } = require('node:fs');

const installedChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browserPath = process.env.FIJ_TEST_BROWSER_PATH || (existsSync(installedChrome) ? installedChrome : undefined);
const baseURL = `http://127.0.0.1:${process.env.FIJ_TEST_PORT || '3101'}`;

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.cjs',
  workers: 1,
  timeout: 90000,
  globalSetup: process.env.FIJ_TEST_REUSE_SERVER === '1' ? undefined : require.resolve('./scripts/playwright-global-setup.cjs'),
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: {
      ...(browserPath ? { executablePath: browserPath } : {}),
      slowMo: Number(process.env.FIJ_TEST_SLOWMO ?? '1000'),
    },
  },
});
