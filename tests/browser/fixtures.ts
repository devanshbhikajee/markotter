import {
  test as base,
  chromium,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test';
import { resolve } from 'node:path';

export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
  worker: Worker;
  popup: Page;
}>({
  // Playwright requires this destructured argument for fixture dependency discovery.
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const path = resolve('.output/chrome-mv3');
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      ignoreDefaultArgs: ['--disable-extensions'],
      headless: true,
      viewport: { width: 360, height: 600 },
      recordVideo: process.env.MARKOTTER_MOTION_PREVIEW
        ? { dir: 'outputs/previews/motion', size: { width: 360, height: 600 } }
        : undefined,
      args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
    });
    // A fresh Chrome profile has Developer mode off. Command-line loading works
    // initially, but Chrome disables the unpacked extension on runtime.reload().
    // Match the documented installation workflow in this disposable profile only.
    const setup = context.pages()[0]!;
    await setup.goto('chrome://extensions');
    const developerMode = setup.locator('extensions-toolbar #devMode');
    await developerMode.click();
    await setup.goto('about:blank');
    await use(context);
    await context.close();
  },
  worker: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(worker);
  },
  extensionId: async ({ worker }, use) => {
    await use(new URL(worker.url()).hostname);
  },
  popup: async ({ context, extensionId }, use) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.getByRole('button', { name: 'Build a UTM link' }).waitFor();
    await use(page);
  },
});
export { expect } from '@playwright/test';
