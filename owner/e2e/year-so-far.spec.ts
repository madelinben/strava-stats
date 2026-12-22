import { expect, test } from '@playwright/test';
import { PEN_Y_GHENT_HIKE, chooseSport, mockHikes } from './fixtures';

async function noSidewaysScroll(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('year so far', () => {
  test('Stats opens with the year round-up: totals, the shape-of-my-year poster, months and facts', async ({ page }) => {
    await mockHikes(page, [PEN_Y_GHENT_HIKE]);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const section = page.locator('#year-so-far');
    await expect(section.getByRole('heading', { level: 2, name: /Year so far · 2026/ })).toBeVisible();
    await expect(section.locator('.yr-hero')).toContainText('kilometres');
    await expect(section.locator('.yr-poster svg')).toBeVisible();
    await expect(section.locator('.yr-poster svg path').first()).toBeVisible();
    await expect(section.getByText('Month by month')).toBeVisible();
    await expect(section.locator('.yr-month').first()).toContainText('2026');
    await expect(section.getByText('Longest streak')).toBeVisible();
    await noSidewaysScroll(page);
  });

  test('the month round-ups scroll sideways inside their own strip, newest month first', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const months = page.locator('#year-so-far .yr-months .yr-month');
    expect(await months.count()).toBeGreaterThan(0);
    const kickers = await months.locator('.yr-kicker').allTextContents();
    const order = kickers.map((k) => new Date(`1 ${k}`).getTime());
    expect(order).toEqual([...order].sort((a, b) => b - a));
    await noSidewaysScroll(page);
  });

  test('picking an activity type narrows the round-up to it', async ({ page }) => {
    await mockHikes(page, [PEN_Y_GHENT_HIKE]);
    await chooseSport(page, 'hike');
    await page.goto('#/stats');
    await expect(page.locator('#year-so-far').getByRole('heading', { level: 2 })).toContainText('Hiking');
    await expect(page.locator('#year-so-far .yr-hero')).toContainText('1');
  });

  test('the poster downloads as an image', async ({ page }) => {
    await mockHikes(page, [PEN_Y_GHENT_HIKE]);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download poster' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('shape-of-my-2026.png');
  });
});
