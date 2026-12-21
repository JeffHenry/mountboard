import { defineConfig, devices } from '@playwright/test';

const PORT = 3000;
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: isCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  // Phone first: shop screens are designed for a phone in one hand.
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: isCi ? 'npm run build && npm run start' : 'npm run dev',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCi,
    timeout: 180_000,
  },
});
