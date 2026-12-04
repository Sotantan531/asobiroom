import { defineConfig, devices } from '@playwright/test';
import smoke from './playwright.config.mjs';

const mobileViewport = { width: 390, height: 844 };
const mobileChromium = {
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
  viewport: mobileViewport,
  screen: mobileViewport,
  userAgent: devices['Pixel 7'].userAgent,
};
export default defineConfig({
  ...smoke,
  testMatch: ['audit.spec.mjs', 'audit-audio.spec.mjs'],
  workers: 1,
  timeout: 105000,
  outputDir: process.env.ASOBI_AUDIT_OUTPUT_DIR || 'audit-results',
  reporter: 'list',
  projects: process.env.ASOBI_AUDIT_MOBILE_CHROMIUM === '1'
    ? [smoke.projects[0], { name: 'mobile-chromium', use: mobileChromium }]
    : [smoke.projects[0], {
      ...smoke.projects[1],
      use: { ...smoke.projects[1].use, viewport: mobileViewport, screen: mobileViewport },
    }],
});
