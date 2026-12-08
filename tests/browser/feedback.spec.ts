import { test, expect } from './fixtures';

test('keeps the launcher minimal without number shortcuts', async ({ popup }) => {
  await expect(popup.locator('kbd, [aria-keyshortcuts]')).toHaveCount(0);
  await expect(popup.getByText(/Made for the details|Small tools|Sharp work/)).toHaveCount(0);
  await popup.keyboard.press('4');
  await expect(popup.getByRole('button', { name: 'Build a UTM link', exact: true })).toBeVisible();
  await expect(popup.getByLabel('Destination URL')).toHaveCount(0);
});

test('copy feedback animates without moving controls, taking focus, or blocking typing', async ({
  popup,
}) => {
  await popup.getByRole('button', { name: 'Build a UTM link' }).click();
  await popup.getByLabel('Destination URL').fill('https://example.com');
  await popup.getByLabel('Source', { exact: true }).fill('newsletter');
  await popup.getByLabel('Medium', { exact: true }).fill('email');
  await popup.getByLabel('Campaign', { exact: true }).fill('launch');
  const copy = popup.getByRole('button', { name: 'Copy link', exact: true });
  const before = await copy.boundingBox();
  await copy.click();
  await expect(popup.getByRole('status')).toHaveText('Link copied');
  const copied = popup.getByRole('button', { name: 'Copied', exact: true });
  await expect(copied).toBeFocused();
  expect(await copied.boundingBox()).toEqual(before);
  const toast = popup.getByRole('status').locator('div');
  await expect.poll(() => toast.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await popup.locator('#markotter-app').screenshot({ path: 'outputs/previews/link-copied.png' });
  // Click a point in the Source field covered by the visible feedback card.
  // Unlike fill(), click() performs real pointer hit testing.
  const sourceBounds = (await popup.getByLabel('Source', { exact: true }).boundingBox())!;
  const toastBounds = (await toast.boundingBox())!;
  const left = Math.max(sourceBounds.x, toastBounds.x);
  const right = Math.min(sourceBounds.x + sourceBounds.width, toastBounds.x + toastBounds.width);
  const top = Math.max(sourceBounds.y, toastBounds.y);
  const bottom = Math.min(sourceBounds.y + sourceBounds.height, toastBounds.y + toastBounds.height);
  expect(right).toBeGreaterThan(left);
  expect(bottom).toBeGreaterThan(top);
  await popup.mouse.click((left + right) / 2, (top + bottom) / 2);
  await expect(popup.getByLabel('Source', { exact: true })).toBeFocused();
  await expect(popup.getByRole('status')).toHaveText('Link copied');
  await popup.keyboard.type('-edited');
  await popup.getByLabel('Campaign', { exact: true }).fill('still working');
  await expect(popup.getByLabel('Campaign', { exact: true })).toBeFocused();
  await expect(popup.getByRole('status')).toHaveText('', { timeout: 3000 });
  await popup.emulateMedia({ reducedMotion: 'reduce' });
  await popup.getByRole('button', { name: 'Copy link', exact: true }).click();
  await expect(popup.getByRole('status')).toHaveText('Link copied');
  expect(await toast.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  if (process.env.MARKOTTER_MOTION_PREVIEW) {
    const video = popup.video();
    await popup.close();
    await video?.saveAs('outputs/previews/copy-feedback.webm');
  }
});
