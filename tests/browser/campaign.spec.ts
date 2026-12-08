import { test, expect } from './fixtures';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import jsQR from 'jsqr';

async function fillCampaign(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Build a UTM link' }).click();
  await page.getByLabel('Destination URL').fill('https://example.com/launch?ref=one%20two#details');
  await page.getByRole('combobox', { name: 'Preset' }).click();
  await page.getByRole('option', { name: /LinkedIn organic/ }).click();
  await page.getByLabel('Campaign', { exact: true }).fill('autumn launch');
}

test('builds a link and independently exports a decodable URL QR', async ({ popup }) => {
  await fillCampaign(popup);
  await expect(
    popup.getByText(
      'https://example.com/launch?ref=one%20two&utm_source=linkedin&utm_medium=social&utm_campaign=autumn%20launch#details',
      { exact: true },
    ),
  ).toBeVisible();
  await popup.getByRole('button', { name: 'Copy link', exact: true }).click();
  await expect(popup.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  await popup
    .getByLabel('URL', { exact: true })
    .fill('https://example.com/?utm_campaign=autumn%20launch');
  await expect(popup.getByLabel('URL')).toHaveValue(/utm_campaign=autumn%20launch/);
  const [download] = await Promise.all([
    popup.waitForEvent('download'),
    popup.getByRole('button', { name: 'Download PNG' }).click(),
  ]);
  const path = await download.path();
  expect(path).not.toBeNull();
  const base64 = (await readFile(path!)).toString('base64');
  const image = await popup.evaluate(async (data) => {
    const blob = new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], {
      type: 'image/png',
    });
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    return {
      width: bitmap.width,
      height: bitmap.height,
      data: Array.from(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data),
    };
  }, base64);
  expect(jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data).toBe(
    await popup.getByLabel('URL').inputValue(),
  );
  const [svgDownload] = await Promise.all([
    popup.waitForEvent('download'),
    popup.getByRole('button', { name: 'SVG', exact: true }).click(),
  ]);
  expect(await readFile((await svgDownload.path())!, 'utf8')).toContain(
    'shape-rendering="crispEdges"',
  );
});

test('requires renewed consent after changing existing campaign replacements', async ({
  popup,
}) => {
  await fillCampaign(popup);
  await popup
    .getByLabel('Destination URL')
    .fill('https://example.com/?utm_source=old&utm_medium=email&utm_campaign=old');
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeDisabled();
  await popup.getByRole('checkbox').check();
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeEnabled();
  await popup.getByLabel('Campaign', { exact: true }).fill('changed again');
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeDisabled();
  await popup.getByRole('button', { name: 'Load existing tags' }).click();
  await expect(popup.getByLabel('Source', { exact: true })).toHaveValue('old');
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeEnabled();
});

test('restores a closed extension document and never persists full URLs to local storage', async ({
  popup,
  context,
  extensionId,
  worker,
}) => {
  await fillCampaign(popup);
  await expect
    .poll(async () =>
      worker.evaluate(async () => JSON.stringify(await chrome.storage.session.get('utm'))),
    )
    .toContain('autumn launch');
  await popup.close();
  const reopened = await context.newPage();
  await reopened.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(reopened.getByLabel('Campaign', { exact: true })).toHaveValue('autumn launch');
  await expect(reopened.getByLabel('Destination URL')).toHaveValue(/example.com\/launch/);
  const local = await worker.evaluate(() => chrome.storage.local.get(null));
  expect(JSON.stringify(local)).not.toContain('example.com');
});

test('presets are editable, save explicit fields, and clear-data resets everything', async ({
  popup,
  worker,
}) => {
  await fillCampaign(popup);
  await popup.getByRole('button', { name: 'Save / edit' }).click();
  await popup.getByLabel('Preset name').fill('My autumn preset');
  await popup.getByRole('button', { name: 'Save as new' }).click();
  await expect(popup.getByRole('status')).toContainText('Preset saved');
  const local = await worker.evaluate(() => chrome.storage.local.get(null));
  expect(JSON.stringify(local)).toContain('My autumn preset');
  expect(JSON.stringify(local)).not.toContain('example.com');
  await popup.getByRole('button', { name: 'Settings', exact: true }).click();
  await popup.getByRole('button', { name: 'Clear saved data', exact: true }).click();
  await popup.getByRole('button', { name: 'Clear everything' }).click();
  await expect(popup.getByRole('status')).toContainText('Saved data cleared');
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toEqual({});
  expect(await worker.evaluate(() => chrome.storage.session.get(null))).toEqual({});
});

test('treats malicious content as text and blocks unsafe navigation input', async ({ popup }) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await popup.getByLabel('Destination URL').fill('javascript:alert(1)');
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeDisabled();
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  await popup.getByLabel('URL').fill('<img src=x onerror="window.hacked=true">');
  await expect(popup.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
  expect(await popup.locator('img:not([src="/brand/peek.webp"])').count()).toBe(0);
  expect(await popup.evaluate(() => Reflect.get(window, 'hacked'))).toBeUndefined();
});

test('accepts only web URLs and keeps default workflows within the popup', async ({ popup }) => {
  await fillCampaign(popup);
  await expect(popup.getByRole('button', { name: 'Create QR' })).toHaveCount(0);
  expect(await popup.locator('main').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  for (const value of [
    'Hello',
    'javascript:alert(1)',
    'https://user:secret@example.com',
    // The URL parser drops inner tabs, but the QR would still encode them.
    'https://goo\tgle.com',
    'https://example.com/a b',
  ]) {
    await popup.getByLabel('URL', { exact: true }).fill(value);
    await expect(popup.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
  }
  await popup.getByLabel('URL', { exact: true }).fill('https://example.com');
  await expect(popup.getByRole('button', { name: 'Download PNG' })).toBeEnabled();
  await expect(popup.locator('input[type="color"]')).toHaveCount(0);
  expect(await popup.locator('main').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  await popup.getByLabel('URL', { exact: true }).fill('https://example.com/' + 'a'.repeat(1800));
  await expect(popup.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
});

test('print export preserves every module without a full-size JavaScript pixel buffer', async ({
  popup,
}) => {
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  const payload = 'https://example.com/?campaign=print%20review#details';
  await popup.getByLabel('URL', { exact: true }).fill(payload);
  await popup.getByRole('radio', { name: /Print/ }).click();
  const [download] = await Promise.all([
    popup.waitForEvent('download'),
    popup.getByRole('button', { name: 'Download PNG' }).click(),
  ]);
  const data = (await readFile((await download.path())!)).toString('base64');
  // Compare every pixel to the displayed vector at the exported integer size.
  // The separate QR round-trip test decodes the exported PNG with jsQR.
  const comparison = await popup.evaluate(async (base64) => {
    const png = await createImageBitmap(
      new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], {
        type: 'image/png',
      }),
    );
    const svg = document
      .querySelector('[aria-label="Generated QR code"]')!
      .cloneNode(true) as SVGElement;
    svg.setAttribute('width', String(png.width));
    svg.setAttribute('height', String(png.height));
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    // Chromium's ImageBitmap path does not decode SVG blobs; Image does.
    const vector = new Image();
    const vectorUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
    );
    vector.src = vectorUrl;
    await vector.decode();
    const canvas = document.createElement('canvas');
    canvas.width = png.width;
    canvas.height = png.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(png, 0, 0);
    const actual = ctx.getImageData(0, 0, png.width, png.height).data;
    ctx.clearRect(0, 0, png.width, png.height);
    ctx.drawImage(vector, 0, 0);
    const expected = ctx.getImageData(0, 0, png.width, png.height).data;
    URL.revokeObjectURL(vectorUrl);
    png.close();
    return {
      size: canvas.width,
      matches: actual.every((value, index) => value === expected[index]),
    };
  }, data);
  expect(comparison.size).toBeGreaterThanOrEqual(2048);
  expect(comparison.matches).toBe(true);
});

test('keyboard navigation restores focus and honors dark mode without horizontal overflow', async ({
  popup,
}) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).focus();
  await popup.keyboard.press('Enter');
  await expect(popup.getByRole('heading', { name: 'UTM builder' })).toBeFocused();
  await popup.keyboard.press('Escape');
  await expect(popup.getByRole('button', { name: 'Build a UTM link' })).toBeFocused();
  await popup.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  expect(await popup.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(36, 35, 34)',
  );
  expect(await popup.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);
});

test('recovers from corrupt stored drafts without executing their contents', async ({
  popup,
  worker,
}) => {
  await worker.evaluate(() =>
    chrome.storage.session.set({
      utm: {
        version: 1,
        expiresAt: Date.now() + 10000,
        value: { destination: ['bad'], fields: null },
      },
      screen: { version: 1, expiresAt: Date.now() + 10000, value: 'utm' },
    }),
  );
  await popup.reload();
  await expect(popup.getByLabel('Destination URL')).toHaveValue('');
  await expect(popup.getByRole('button', { name: 'Copy link', exact: true })).toBeDisabled();
});

test('makes no HTTP requests during campaign generation and QR export', async ({
  popup,
  context,
}) => {
  const requests: string[] = [];
  context.on('request', (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  await fillCampaign(popup);
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  await popup
    .getByLabel('URL', { exact: true })
    .fill('https://example.com/?utm_campaign=autumn%20launch');
  await popup.getByRole('img', { name: 'Generated QR code' }).waitFor();
  expect(requests).toEqual([]);
});

test('captures the reviewable interface in light and dark themes', async ({ popup }) => {
  await mkdir(resolve('outputs/previews'), { recursive: true });
  await popup
    .locator('#markotter-app')
    .screenshot({ animations: 'disabled', path: 'outputs/previews/home-light.png' });
  await fillCampaign(popup);
  await popup
    .locator('#markotter-app')
    .screenshot({ animations: 'disabled', path: 'outputs/previews/utm-light.png' });
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  await popup
    .getByLabel('URL', { exact: true })
    .fill('https://example.com/?utm_campaign=autumn%20launch');
  await popup
    .locator('#markotter-app')
    .screenshot({ animations: 'disabled', path: 'outputs/previews/qr-light.png' });
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.emulateMedia({ colorScheme: 'dark' });
  await popup
    .locator('#markotter-app')
    .screenshot({ animations: 'disabled', path: 'outputs/previews/home-dark.png' });
});
