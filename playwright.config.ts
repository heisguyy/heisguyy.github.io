import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4329', launchOptions: { args: [] } },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: 'behavior.spec.ts' },
  ],
  webServer: { command: 'npm run build && npx astro preview --port 4329', port: 4329, reuseExistingServer: true, env: { PUBLIC_REMARK_HOST: 'http://localhost:8088' } },
});
