import { test, expect } from './fixtures';
import { collectSeo, jumpToHeading, seoObservations } from '../../src/lib/seo';
import { installFontInspector } from '../../src/lib/font-inspector';

const fixture = `<!doctype html><html lang="en"><head><title>Fixture title</title><meta name="description" content="A useful description"><link rel="canonical" href="/canonical"><meta name="robots" content="noindex"><meta property="og:title" content="Share title"></head><body><h1>Page title</h1><h3>Skipped level</h3><h2>Repeated</h2><h2>Repeated</h2><p id="text" style="font-family:Georgia,serif;font-size:24px;font-weight:700">Inspect this text</p><img src="/a" alt=""><img src="/b"><a href="/inside">Inside</a><a href="https://elsewhere.test" rel="nofollow">Outside</a><div id="shadow"></div></body></html>`;

test('collects bounded DOM observations and rejects stale heading navigation', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: fixture }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('https://markotter.test/');
  const snapshot = await page.evaluate(collectSeo);
  expect(snapshot.title).toBe('Fixture title');
  expect(snapshot.description).toBe('A useful description');
  expect(snapshot.robots).toBe('noindex');
  expect(snapshot.headings.map((h) => h.level)).toEqual([1, 3, 2, 2]);
  expect(snapshot.images).toEqual({ total: 2, missingAlt: 1, emptyAlt: 1 });
  expect(snapshot.links).toEqual({ total: 2, internal: 1, external: 1, nofollow: 1, unnamed: 0 });
  expect(seoObservations(snapshot)).toContain('The heading outline skips a level.');
  expect(seoObservations(snapshot)).toContain('Some heading text is repeated.');
  expect(
    await page.evaluate(({ token, url }) => {
      const state = (window as Window & { __markotterSeo?: { token: string } }).__markotterSeo;
      return state?.token === token && location.href === url;
    }, snapshot),
  ).toBe(true);
  expect(
    await page.evaluate(jumpToHeading, { token: snapshot.token, index: 0, url: snapshot.url }),
  ).toBe(true);
  await page.evaluate(() => history.pushState({}, '', '/changed'));
  expect(
    await page.evaluate(jumpToHeading, { token: snapshot.token, index: 0, url: snapshot.url }),
  ).toBe(false);
  const stale = await page.evaluate(collectSeo);
  expect(stale.token).not.toBe(snapshot.token);
  await page.evaluate(() => {
    for (let i = 0; i < 310; i++) document.body.append(document.createElement('h2'));
  });
  expect((await page.evaluate(collectSeo)).headings).toHaveLength(300);
  expect((await page.evaluate(collectSeo)).limited).toBe(true);
});

test('font inspector replaces itself, handles open shadow text, and cleans up', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: fixture }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('https://markotter.test/');
  await page.evaluate(installFontInspector);
  await page.evaluate(installFontInspector);
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(1);
  await page.locator('#text').hover();
  await expect(page.locator('[data-markotter-inspector="font"] dd').first()).toContainText(
    'Georgia',
  );
  await expect(page.locator('[data-markotter-inspector="font"] dd').nth(1)).toHaveText('24px');
  await page.locator('#text').click();
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(0);
  await page.evaluate(() => {
    const root = document.querySelector('#shadow')!.attachShadow({ mode: 'open' });
    const text = document.createElement('span');
    text.textContent = 'Shadow text';
    root.append(text);
  });
  await page.evaluate(installFontInspector);
  await page.locator('#shadow span').hover();
  await page.locator('#shadow span').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(0);
  await page.evaluate(installFontInspector);
  await page.evaluate(collectSeo);
  await expect(page.locator('[data-markotter-inspector="font"]')).toHaveCount(0);
});

test('color history is bounded and formats can be copied without new permissions', async ({
  popup,
  worker,
}) => {
  await worker.evaluate(() => chrome.storage.local.set({ colors: ['#ff0000', '#00ff00'] }));
  await popup.getByRole('button', { name: 'Pick a color' }).click();
  await expect(popup.getByLabel('Selected color #FF0000')).toBeVisible();
  await popup.getByRole('button', { name: 'Copy RGB', exact: true }).click();
  await expect(popup.getByRole('status')).toContainText('RGB copied.');
  await popup.getByRole('button', { name: 'Select #00FF00', exact: true }).click();
  await expect(popup.getByText('hsl(120, 100%, 50%)', { exact: true })).toBeVisible();
  await popup.screenshot({ path: 'outputs/previews/color-light.png', animations: 'disabled' });
});

test('restricted page inspection fails with an actionable explanation', async ({
  popup,
  context,
  extensionId,
}) => {
  await popup.getByRole('button', { name: 'Find a font' }).click();
  await popup.getByRole('button', { name: 'Inspect page text' }).click();
  await expect(popup.getByRole('alert')).toContainText('regular webpage');
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(panel.getByRole('alert')).toContainText('Return to the inspected tab');
});

test('font targeting resolves visual text when a layout wrapper receives pointer events', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Layered text</title><div style="font:12px sans-serif"><h1 style="font:48px Georgia;pointer-events:none">Visible headline</h1></div>',
    }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 750 });
  await page.goto('https://markotter.test/');
  await page.evaluate(installFontInspector);
  const text = await page.locator('h1').boundingBox();
  await page.mouse.click(text!.x + 40, text!.y + text!.height / 2);
  await expect(page.locator('[data-markotter-inspector="font"] dd').first()).toContainText(
    'Georgia',
  );
  await expect(page.locator('[data-markotter-inspector="font"] dd').nth(1)).toHaveText('48px');
});

test('font card stays fixed across targets, can be moved, and stays in a resized viewport', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Anchored inspector</title><p style="position:absolute;left:30px;top:130px;width:220px;font-size:24px">Select this text</p>',
    }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 750 });
  await page.goto('https://markotter.test/');
  await page.evaluate(installFontInspector);
  await page.locator('body > p').hover();
  const target = await page.locator('body > p').boundingBox();
  const card = page.locator('[data-markotter-inspector="font"] section');
  const initial = await card.boundingBox();
  expect(initial!.x).toBe(664);
  expect(initial!.y).toBe(16);
  await page.mouse.move(target!.x + target!.width + 40, target!.y + 90);
  expect(await card.boundingBox()).toEqual(initial);
  await page.locator('body > p').hover();
  await page.locator('body > p').click();
  const handle = page.locator('[data-markotter-inspector="font"] h2');
  const rect = await handle.boundingBox();
  await page.mouse.move(rect!.x + 20, rect!.y + 10);
  await page.mouse.down();
  await page.mouse.move(rect!.x + 100, rect!.y + 60);
  await page.mouse.up();
  expect((await card.boundingBox())!.y).toBeGreaterThan(initial!.y + 30);
  await page.setViewportSize({ width: 370, height: 540 });
  await expect
    .poll(async () => {
      const bounds = await card.boundingBox();
      return (
        bounds!.x >= 0 &&
        bounds!.y >= 0 &&
        bounds!.x + bounds!.width <= 370 &&
        bounds!.y + bounds!.height <= 540
      );
    })
    .toBe(true);
});

test('font copy failure is visible and selecting again cannot copy stale styles', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: fixture }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('https://markotter.test/');
  // Direct function tests run in the page world; emulate the live extension
  // runtime so its one-second invalidation cleanup does not end the test.
  await page.evaluate(() =>
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: { runtime: { id: 'test-runtime' } },
    }),
  );
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('Denied')) },
    }),
  );
  await page.evaluate(installFontInspector);
  await page.locator('#text').click();
  await page.getByRole('button', { name: 'Copy styles' }).click();
  const error = page.getByRole('status');
  await expect(error).toContainText('Could not copy');
  expect((await error.boundingBox())!.height).toBeGreaterThan(10);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    }),
  );
  await page.getByRole('button', { name: 'Copy styles' }).click();
  await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Select another' }).click();
  await expect(page.getByRole('button', { name: 'Copy styles' })).toBeDisabled();
});

test('large-page SEO limits work and retained heading references', async ({ context }) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Large page</title><body></body>',
    }),
  );
  const page = await context.newPage();
  await page.goto('https://markotter.test/');
  await page.evaluate(() => {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 12000; i++) {
      const link = document.createElement('a');
      link.href = '/item';
      link.textContent = 'Item';
      fragment.append(link);
      if (i < 6000) fragment.append(document.createElement('img'));
      if (i < 400) fragment.append(document.createElement('h2'));
    }
    document.body.append(fragment);
  });
  const started = Date.now();
  const snapshot = await page.evaluate(collectSeo);
  console.log(`Large-page SEO wall time: ${Date.now() - started}ms (18,400 elements)`);
  expect(snapshot.limited).toBe(true);
  expect(snapshot.links.total).toBe(12000);
  expect(snapshot.links.internal).toBe(10000);
  expect(snapshot.images).toEqual({ total: 6000, missingAlt: 5000, emptyAlt: 0 });
  expect(snapshot.headings).toHaveLength(300);
});

test('page elements cannot clobber cleanup hooks or drive the font overlay', async ({
  context,
}) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      // Elements with these ids appear as window properties (DOM clobbering).
      body: fixture.replace(
        '<div id="shadow"></div>',
        '<div id="shadow"></div><div id="__markotterFontCleanup"></div><div id="__markotterSeoHighlightCleanup"></div><div id="__markotterSeo"></div>',
      ),
    }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('https://markotter.test/');
  expect(await page.evaluate(() => typeof Reflect.get(window, '__markotterFontCleanup'))).toBe(
    'object',
  );
  const snapshot = await page.evaluate(collectSeo);
  expect(snapshot.title).toBe('Fixture title');
  expect(
    await page.evaluate(jumpToHeading, { token: snapshot.token, index: 0, url: snapshot.url }),
  ).toBe(true);
  expect(await page.evaluate(installFontInspector)).toEqual({ installed: true });
  const overlay = page.locator('[data-markotter-inspector="font"]');
  await expect(overlay).toHaveCount(1);

  // Synthetic events from page script must not pin, close or copy.
  await page.evaluate(() => {
    document.querySelector('#text')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const root = document.querySelector('[data-markotter-inspector="font"]')!.shadowRoot!;
    for (const button of root.querySelectorAll('button')) button.click();
  });
  await expect(overlay).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Select another' })).toBeDisabled();

  // Real input still works.
  await page.locator('#text').hover();
  await page.locator('#text').click();
  await expect(page.getByRole('button', { name: 'Select another' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
});

test('heading navigation works on pages with very long URLs', async ({ context }) => {
  await context.route('https://markotter.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: fixture }),
  );
  const page = await context.newPage();
  await page.goto('https://markotter.test/?q=' + 'a'.repeat(9000));
  const snapshot = await page.evaluate(collectSeo);
  expect(snapshot.url).toHaveLength(8192);
  expect(
    await page.evaluate(jumpToHeading, { token: snapshot.token, index: 0, url: snapshot.url }),
  ).toBe(true);
  await page.evaluate(() => history.pushState({}, '', location.href + 'b'));
  expect(
    await page.evaluate(jumpToHeading, { token: snapshot.token, index: 0, url: snapshot.url }),
  ).toBe(false);
});
