import { test, expect } from './fixtures';

test('uses compact descriptive action rows in the launcher and lets keyboard users choose a preset without a native menu', async ({
  popup,
}) => {
  const color = await popup
    .getByRole('button', { name: 'Pick a color', exact: true })
    .boundingBox();
  const font = await popup.getByRole('button', { name: 'Find a font', exact: true }).boundingBox();
  expect(font!.y).toBeGreaterThan(color!.y);
  expect(color!.height).toBeGreaterThanOrEqual(44);
  await expect(
    popup.getByRole('button', { name: 'Pick a color', exact: true }),
  ).toHaveAccessibleDescription('Pick any color from your screen');
  await expect(
    popup.getByRole('button', { name: 'Find a font', exact: true }),
  ).toHaveAccessibleDescription('Inspect typefaces and text styles');
  const utm = await popup.getByRole('button', { name: /Build a UTM link/ }).boundingBox();
  const qr = await popup.getByRole('button', { name: /Make a QR code/ }).boundingBox();
  expect(qr!.y).toBeGreaterThan(utm!.y);
  const app = await popup.locator('#markotter-app').boundingBox();
  expect(app!.width).toBe(360);
  expect(app!.height).toBeLessThanOrEqual(380);
  await popup.getByRole('button', { name: /Build a UTM link/ }).click();
  const picker = popup.getByRole('combobox', { name: 'Preset' });
  await picker.focus();
  await popup.keyboard.press('ArrowDown');
  await expect(popup.getByRole('listbox', { name: 'Preset' })).toBeVisible();
  await popup.keyboard.press('ArrowDown');
  await popup.keyboard.press('Enter');
  await expect(popup.getByLabel('Source', { exact: true })).toHaveValue('linkedin');
  await expect(picker).toBeFocused();
  await picker.click();
  await popup.keyboard.press('Escape');
  await expect(popup.getByRole('heading', { name: 'UTM builder' })).toBeVisible();
  await expect(popup.getByRole('listbox')).toHaveCount(0);
});

test('keeps the color swatch beside its values and gives QR size controls keyboard support', async ({
  popup,
  worker,
}) => {
  await worker.evaluate(() => chrome.storage.local.set({ colors: ['#fcc902'] }));
  await popup.getByRole('button', { name: 'Pick a color', exact: true }).click();
  const swatch = await popup.getByLabel('Selected color #FCC902').boundingBox();
  const hex = await popup.getByRole('button', { name: 'Copy HEX', exact: true }).boundingBox();
  expect(swatch!.width).toBeLessThan(90);
  expect(hex!.x).toBeGreaterThan(swatch!.x + swatch!.width);
  await popup.getByRole('button', { name: 'All tools' }).click();
  await popup.getByRole('button', { name: /Make a QR code/ }).click();
  await popup.getByRole('radio', { name: /Web/ }).focus();
  await popup.keyboard.press('ArrowRight');
  await expect(popup.getByRole('radio', { name: /Slides/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});
