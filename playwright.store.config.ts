import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

// Store screenshots and promo images only; see tests/store/store-assets.spec.ts.
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/browsers');
export default defineConfig({
  testDir: './tests/store',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
});
