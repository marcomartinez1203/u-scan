import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results/frontend',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/pwa.spec.ts',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      },
    },
  ],
  webServer: {
    env: {
      VITE_SUPABASE_URL: 'https://uscan-test.example.invalid',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only',
      VITE_API_BASE_URL: '/api',
    },
    command: 'npm run dev -- --mode e2e',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
  },
});
