import { expect, test } from '@playwright/test';
import { chooseSport, mockEventWithPhotos, mockPhotos } from './fixtures';

async function noSidewaysScroll(page: import('@playwright/test').Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(wide).toBe(false);
}

test.describe('photo recap and diagonal strips', () => {
  test('the gallery Recap view titles each year and month in letters made of photos', async ({ page }) => {
    await mockPhotos(page, 4, 1);
    await chooseSport(page, 'all');
    await page.goto('#/gallery');
    await page.getByRole('radio', { name: 'Recap' }).click();
    const recap = page.locator('.photo-recap');
    await expect(recap).toBeVisible();
    const year = recap.locator('.photo-recap-head svg.photo-word');
    await expect(year).toHaveAttribute('aria-label', '2026');
    await expect(year.locator('image').first()).toBeAttached();
    await expect(recap.locator('.photo-recap-month').first()).toBeVisible();
    await expect(recap.locator('.photo-recap-month svg.photo-word').first()).toBeVisible();
    await noSidewaysScroll(page);
  });

  test('a recap month opens the photo viewer', async ({ page }) => {
    await mockPhotos(page, 4, 1);
    await chooseSport(page, 'all');
    await page.goto('#/gallery');
    await page.getByRole('radio', { name: 'Recap' }).click();
    await page.locator('.photo-recap-month').first().click();
    await expect(page.getByLabel(/Photo 1 of/)).toBeVisible();
  });

  test('a completed event card shows up to three of its photos split by diagonal dividers', async ({ page }) => {
    await mockEventWithPhotos(page);
    await chooseSport(page, 'all');
    await page.goto('#/events');
    const card = page.locator('.event-photo-card', { hasText: 'E2E Test Event' });
    await expect(card).toBeVisible();
    const strip = card.locator('.photo-strip');
    await expect(strip).toHaveAttribute('data-count', '3');
    await expect(strip.locator('.photo-strip-panel')).toHaveCount(3);
    const clip = await strip.locator('.photo-strip-panel').nth(1).evaluate((el) => getComputedStyle(el).clipPath);
    expect(clip).toContain('polygon');
    await noSidewaysScroll(page);
  });

  test('a recap label opens an editor to change the text, reorder, remove and add photos, and download', async ({ page }) => {
    await mockPhotos(page, 4, 1);
    await chooseSport(page, 'all');
    await page.goto('#/gallery');
    await page.getByRole('radio', { name: 'Recap' }).click();
    await page.getByRole('button', { name: 'Edit and download 2026 photo label' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit photo label' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Text', { exact: true })).toHaveValue('2026');
    const rows = dialog.locator('.photo-art-list li');
    const before = await rows.count();
    expect(before).toBeGreaterThan(1);
    await dialog.getByRole('button', { name: /^Move .* later$/ }).first().click();
    await dialog.getByRole('button', { name: /^Remove / }).first().click();
    await expect(rows).toHaveCount(before - 1);
    await dialog.locator('.photo-art-pool button:enabled').first().click();
    await expect(rows).toHaveCount(before);
    await dialog.getByLabel('Text', { exact: true }).fill('Best');
    await dialog.getByRole('group', { name: 'Style' }).getByRole('button', { name: 'Diagonal strip' }).click();
    await expect(dialog.getByLabel('Slant', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Download PNG' })).toBeVisible();
    await expect(dialog.locator('canvas').first()).toBeVisible();
  });
});
