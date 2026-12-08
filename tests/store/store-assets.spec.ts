// Generates Chrome Web Store screenshots and promo tiles from the real, built extension.
// Run: pnpm build && pnpm store:assets   (not part of the normal test suite)
import { test, chromium, type BrowserContext, type Page } from '@playwright/test';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const captures = resolve('outputs/store/captures');
const out = resolve('outputs/store');
const demoUrl = 'https://example.com/platform';

let context: BrowserContext;
let folder: string;
let extensionId: string;

test.beforeAll(async () => {
  await mkdir(captures, { recursive: true });
  folder = await mkdtemp(join(tmpdir(), 'markotter-store-assets-'));
  const extension = join(folder, 'extension');
  await cp(resolve('.output/chrome-mv3'), extension, { recursive: true });
  // Only this disposable copy may access the fictional demo page (served locally below).
  const manifestPath = join(extension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.host_permissions = ['https://example.com/*'];
  await writeFile(manifestPath, JSON.stringify(manifest));
  context = await chromium.launchPersistentContext(join(folder, 'profile'), {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    deviceScaleFactor: 2,
    colorScheme: 'light',
    viewport: { width: 360, height: 600 },
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const demo = await readFile(resolve('assets/store/demo-site.html'), 'utf8');
  // Nothing leaves the machine: every example.com request is answered locally.
  await context.route('https://example.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: demo }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  extensionId = new URL(worker.url()).hostname;
  // Colors a user would pick from the demo page, most recent first.
  await worker.evaluate(() =>
    chrome.storage.local.set({
      colors: ['#3e7391', '#1c3442', '#c2a68a', '#55704d', '#9aa3a8', '#ece5d9'],
    }),
  );
});

test.afterAll(async () => {
  await context?.close();
  if (folder) await rm(folder, { recursive: true, force: true });
});

async function openPopup(): Promise<Page> {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.locator('#markotter-app').waitFor();
  // Reopening restores the last tool; start each capture from the launcher.
  const launcher = popup.getByRole('button', { name: 'Build a UTM link' });
  if (!(await launcher.isVisible()))
    await popup.getByRole('button', { name: 'Markotter home' }).click();
  await launcher.waitFor();
  await popup.mouse.move(350, 590); // keep hover styles out of the captures
  return popup;
}

async function openDemo(width = 1180, height = 760): Promise<Page> {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  await page.goto(demoUrl);
  await page.bringToFront();
  return page;
}

const shot = (page: Page, name: string) =>
  page.locator('#markotter-app').screenshot({ path: join(captures, `${name}.png`) });

test('captures the real interface', async () => {
  test.setTimeout(120000);

  const home = await openPopup();
  await shot(home, 'home');
  await home.close();

  const utm = await openPopup();
  await utm.getByRole('button', { name: 'Build a UTM link' }).click();
  await utm.getByLabel('Destination URL').fill(demoUrl);
  await utm.getByRole('combobox', { name: 'Preset' }).click();
  await utm.getByRole('option', { name: /Newsletter/ }).click();
  await utm.getByLabel('Campaign', { exact: true }).fill('rock_launch');
  // Keep the focus ring out of the capture.
  await utm.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await shot(utm, 'utm');
  await utm.getByRole('button', { name: 'Copy link', exact: true }).click();
  await utm.waitForTimeout(450);
  await shot(utm, 'utm-copied');
  await utm.close();

  const qr = await openPopup();
  await qr.getByRole('button', { name: 'Make a QR code' }).click();
  await qr.getByLabel('URL', { exact: true }).fill(`${demoUrl}?utm_source=print`);
  await qr.getByRole('radio', { name: /Print/ }).click();
  await qr.getByRole('img', { name: 'Generated QR code' }).waitFor();
  await qr.locator('input').first().blur();
  await shot(qr, 'qr');
  await qr.close();

  const color = await openPopup();
  await color.getByRole('button', { name: 'Pick a color' }).click();
  await color.getByText('#3E7391').first().waitFor();
  await shot(color, 'color');
  await color.close();

  const plain = await openDemo();
  await plain.screenshot({ path: join(captures, 'page.png'), fullPage: true });
  // A narrower window keeps the inspected headline and the overlay side by side.
  await plain.setViewportSize({ width: 900, height: 640 });

  const fontPopup = await openPopup();
  await plain.bringToFront();
  await fontPopup.getByRole('button', { name: 'Find a font' }).click();
  await fontPopup.getByRole('button', { name: 'Inspect page text' }).click();
  const heading = plain.locator('h1');
  await plain.locator('[data-markotter-inspector="font"]').waitFor({ state: 'attached' });
  await heading.hover();
  await heading.click();
  await plain.getByRole('button', { name: 'Select another' }).waitFor();
  await plain.mouse.move(5, 700);
  await plain.waitForTimeout(300);
  await plain.screenshot({ path: join(captures, 'page-font.png') });
  await plain.keyboard.press('Escape');
  await fontPopup.close();

  const tabs = await context.serviceWorkers()[0]!.evaluate(() => chrome.tabs.query({}));
  const tabId = tabs.find((tab) => tab.url === demoUrl)!.id!;
  const panel = await context.newPage();
  await panel.setViewportSize({ width: 360, height: 760 });
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html?tab=${tabId}`);
  await plain.bringToFront();
  await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
  await panel.getByRole('list', { name: 'Heading outline' }).waitFor();
  await panel.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await panel.mouse.move(0, 700);
  await panel.screenshot({ path: join(captures, 'seo.png'), animations: 'disabled' });
  await panel.close();
  await plain.close();
});

test('composes store images', async () => {
  const browser = await chromium.launch({ channel: 'chromium', headless: true });
  const template = pathToFileURL(resolve('assets/store/slides.html')).href;
  const files: [string, number, number, string][] = [
    ['1', 1280, 800, 'markotter-screenshot-1-overview.png'],
    ['2', 1280, 800, 'markotter-screenshot-2-campaign-links.png'],
    ['3', 1280, 800, 'markotter-screenshot-3-qr-codes.png'],
    ['4', 1280, 800, 'markotter-screenshot-4-fonts-colors.png'],
    ['5', 1280, 800, 'markotter-screenshot-5-seo.png'],
    ['promo', 440, 280, 'markotter-promo-small-440x280.png'],
    ['marquee', 1400, 560, 'markotter-promo-marquee-1400x560.png'],
  ];
  for (const [slide, width, height, name] of files) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(`${template}?slide=${slide}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() =>
      Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
    );
    // Opaque PNG (no alpha channel), as the Store expects.
    await page.screenshot({ path: join(out, name), omitBackground: false });
    await page.close();
  }
  await browser.close();
});
