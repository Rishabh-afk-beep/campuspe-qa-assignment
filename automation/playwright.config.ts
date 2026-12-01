import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

/**
 * NOTE ON HEADED MODE
 * The CampusPe preprod API rejects headless browsers with
 *   403 "Automated access to CampusPe is not allowed"
 * We do NOT spoof user agents or use stealth plugins. Tests run in a normal,
 * visible (headed) browser. Set HEADLESS=1 to reproduce the block itself.
 */
const headless = process.env.HEADLESS === '1';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,          // be gentle with a shared preprod environment
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'https://preprod-5927.campuspe.com',
    headless,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  // Full suite on Chromium; a tagged @cross subset on the other engines/devices.
  // This keeps total API traffic below the server's rate limit (RateLimit-Policy: 50 per 15 min).
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', grep: /@cross/, use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } } },
    { name: 'webkit', grep: /@cross/, use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-chrome', grep: /@cross/, use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', grep: /@cross/, use: { ...devices['iPhone 14'] } },
  ],
});
