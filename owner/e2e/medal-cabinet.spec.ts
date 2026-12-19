import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { chooseSport } from './fixtures';

const MEDAL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets', 'medal.png');

test('a scanned medal is cut out and hung in the honeycomb cabinet, and stays after a reload', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  const cabinet = page.locator('#medal-cabinet');
  await expect(cabinet.getByRole('heading', { level: 2, name: 'Medal cabinet' })).toBeVisible();
  const frame = cabinet.locator('.hex-frame').first();
  await expect(frame).not.toHaveClass(/has-medal/);

  await frame.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Add to cabinet' })).toBeDisabled();
  await dialog.getByLabel('Medal photo').setInputFiles(MEDAL);
  await expect(dialog.getByRole('slider', { name: 'Size' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Add to cabinet' }).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(frame).toHaveClass(/has-medal/);
  await expect(frame.locator('img')).toBeVisible();

  await page.reload();
  await expect(page.locator('#medal-cabinet .hex-frame').first()).toHaveClass(/has-medal/);
});

test('the medal cabinet fits a phone screen with no sideways scrolling', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  await expect(page.locator('#medal-cabinet .hex-frame').first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
