import { test, expect } from './fixtures';

test('saves the final keystroke even when the extension document immediately closes', async ({
  popup,
  context,
  extensionId,
}) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await popup.getByLabel('Campaign', { exact: true }).pressSequentially('last-keystroke');
  await popup.close();
  const reopened = await context.newPage();
  await reopened.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(reopened.getByLabel('Campaign', { exact: true })).toHaveValue('last-keystroke');
});

test('copies a PNG image without clipboard permissions in the manifest', async ({ popup }) => {
  await popup.getByRole('button', { name: 'Make a QR code' }).click();
  await popup.getByLabel('URL').fill('https://example.com');
  await popup.getByRole('button', { name: 'Copy image', exact: true }).click();
  await expect(popup.getByRole('status')).toContainText('QR image copied');
});

test('shows a useful response when the current page URL is unavailable', async ({ popup }) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await expect(popup.getByRole('button', { name: 'Use current page' })).toHaveCount(0);
  await expect(popup.getByLabel('Destination URL')).toBeEditable();
  await expect(popup.getByText('Edit this address or paste another URL.')).toBeVisible();
});

test('keeps the draft usable after the background service worker is stopped', async ({
  popup,
  context,
}) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await popup.getByLabel('Campaign', { exact: true }).fill('before-worker-stop');
  const session = await context.newCDPSession(popup);
  const versionEvent = new Promise<string>((resolve) => {
    session.on('ServiceWorker.workerVersionUpdated', ({ versions }) => {
      const version = versions.find(
        (v) => v.scriptURL.includes('/background.js') && v.runningStatus === 'running',
      );
      if (version) resolve(version.versionId);
    });
  });
  await session.send('ServiceWorker.enable');
  const versionId = await versionEvent;
  await session.send('ServiceWorker.stopWorker', { versionId });
  await popup.reload();
  await expect(popup.getByLabel('Campaign', { exact: true })).toHaveValue('before-worker-stop');
  await popup.getByLabel('Campaign', { exact: true }).fill('after-worker-stop');
  await popup.reload();
  await expect(popup.getByLabel('Campaign', { exact: true })).toHaveValue('after-worker-stop');
});

test('extension reload clears session drafts while preserving explicit preferences', async ({
  popup,
  context,
  worker,
  extensionId,
}) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await popup.getByLabel('Campaign', { exact: true }).fill('temporary-campaign');
  await popup.getByRole('button', { name: 'Settings', exact: true }).click();
  await popup.getByRole('combobox', { name: 'Appearance' }).click();
  await popup.getByRole('option', { name: 'Dark', exact: true }).click();
  await expect
    .poll(() => worker.evaluate(() => chrome.storage.local.get('theme')))
    .toEqual({ theme: 'dark' });
  await worker.evaluate(() => {
    setTimeout(() => chrome.runtime.reload(), 0);
  });
  const reopened = await context.newPage();
  // Playwright can retain the same worker handle across a restart; wait for the
  // actual extension document to be available instead of expecting a new worker event.
  try {
    await expect(async () => {
      await reopened.goto(`chrome-extension://${extensionId}/popup.html`);
      await expect(reopened.getByRole('button', { name: 'Build a UTM link' })).toBeVisible();
    }).toPass({ timeout: 5000 });
  } catch (error) {
    const diagnostics = await context.newPage();
    await diagnostics.goto('chrome://extensions');
    console.log('Reload diagnostic:', await diagnostics.locator('extensions-item').ariaSnapshot());
    throw error;
  }
  await reopened.getByRole('button', { name: 'Build a UTM link' }).click();
  await expect(reopened.getByLabel('Campaign', { exact: true })).toHaveValue('');
  await expect(reopened.locator('html')).toHaveAttribute('data-theme', 'dark');
});
