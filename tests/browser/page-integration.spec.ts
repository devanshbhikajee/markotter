import { test as base, expect } from './fixtures';
import { chromium } from '@playwright/test';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Only this disposable test copy grants the synthetic fixture origin. The distributed
// manifest remains activeTab-only and is independently checked by check-package.
const test = base.extend({
  // Playwright requires a destructured fixture argument.
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const folder = await mkdtemp(join(tmpdir(), 'markotter-inspection-test-'));
    const extension = join(folder, 'extension');
    await cp(resolve('.output/chrome-mv3'), extension, { recursive: true });
    const manifestPath = join(extension, 'manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.host_permissions = ['https://markotter.test/*'];
    await writeFile(manifestPath, JSON.stringify(manifest));
    const context = await chromium.launchPersistentContext(join(folder, 'profile'), {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
      viewport: { width: 1100, height: 800 },
    });
    try {
      await use(context);
    } finally {
      await context.close();
      await rm(folder, { recursive: true, force: true });
    }
  },
});

test('real scripting and document IDs power the panel, invalidate navigation, and enforce scope', async ({
  context,
  worker,
  extensionId,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Integration page</title><meta name="description" content="Inspection fixture"><h1>Fixture heading</h1><p style="height:1000px">Body</p><h2>Bottom heading</h2>',
    }),
  );
  const page = await context.newPage();
  await page.goto('https://markotter.test/');
  const tabs = await worker.evaluate(() => chrome.tabs.query({}));
  const tabId = tabs.find((tab) => tab.url === 'https://markotter.test/')!.id!;
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html?tab=${tabId}`);
  await page.bringToFront();
  await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(panel.getByText('Integration page', { exact: true })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Heading outline' }).locator('ol')).toHaveCount(1);
  await panel.setViewportSize({ width: 360, height: 800 });
  expect(await panel.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
  await panel.screenshot({
    path: 'outputs/previews/seo-light.png',
    fullPage: true,
    animations: 'disabled',
  });
  const disclosure = panel.locator('summary').filter({ hasText: 'More metadata' });
  await disclosure.focus();
  await panel.keyboard.press('Enter');
  await expect(panel.getByText('Canonical', { exact: true })).toBeVisible();
  await panel.keyboard.press('Enter');
  await expect(panel.getByText('Canonical', { exact: true })).not.toBeVisible();
  await expect(panel.getByRole('button', { name: 'Copy snapshot' })).toHaveCount(0);
  await expect(panel.getByRole('heading', { name: 'Recommended actions' })).toHaveCount(0);
  const headingPosition = await panel.getByRole('heading', { name: /Headings/ }).boundingBox();
  expect(headingPosition!.y).toBeLessThan(400);
  await panel.getByRole('button', { name: 'H2 Bottom heading' }).click();
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.goto('https://markotter.test/next');
  await expect(panel.getByRole('status').filter({ hasText: 'Page changed' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toBeDisabled();
  await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toBeEnabled();
  await panel.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toBeEnabled();
  const other = await context.newPage();
  await other.goto('https://markotter.test/other');
  await other.bringToFront();
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toBeDisabled();
  await page.bringToFront();
  await expect(panel.getByRole('button', { name: 'H2 Bottom heading' })).toBeEnabled();
  await other.bringToFront();
  await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText('Return to the inspected tab');
  await page.close();
  await expect(panel.getByRole('alert')).toContainText('has closed');
});

test('font popup installs the isolated overlay on an authorized fixture and preserves host-page interaction', async ({
  context,
  popup,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: { 'Content-Security-Policy': "default-src 'none'; style-src 'none'" },
      body: '<!doctype html><title>Font page</title><h1>Inspect me</h1><a href="/next">A page link</a>',
    }),
  );
  const page = await context.newPage();
  await page.goto('https://markotter.test/');
  await page.bringToFront();
  await popup.getByRole('button', { name: 'Find a font' }).click();
  await popup.getByRole('button', { name: 'Inspect page text' }).click();
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(1);
  await page.locator('h1').hover();
  await expect(page.locator('[data-markotter-inspector="font"] dd').first()).not.toBeEmpty();
  expect(
    await page
      .locator('[data-markotter-inspector="font"] section')
      .evaluate((el) => getComputedStyle(el).position),
  ).toBe('fixed');
  await page.locator('h1').click();
  await page.screenshot({ path: 'outputs/previews/font-light.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Select another' }).click();
  await page.locator('a').hover();
  await page.locator('a').click();
  expect(page.url()).toBe('https://markotter.test/');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(0);
  await page.locator('a').click();
  await expect(page).toHaveURL('https://markotter.test/next');
});
