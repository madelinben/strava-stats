import { expect, test } from '@playwright/test';
import { PEN_Y_GHENT_HIKE, chooseSport, mockHikes, mockPreviousYear } from './fixtures';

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
    await expect(months.first()).toBeVisible();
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

  test('this year is compared with last year, over the same days', async ({ page }) => {
    await mockPreviousYear(page);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const card = page.locator('#year-vs-last-year');
    await expect(card).toContainText('2026 vs 2025');
    await expect(card.locator('svg.yr-line')).toBeVisible();
    for (const row of ['Distance', 'Activities', 'Time', 'Active days']) {
      await expect(card.getByRole('rowheader', { name: row })).toBeVisible();
    }
    await expect(card).toContainText('Same days in both');
    await noSidewaysScroll(page);
  });

  test('without last year\'s data the comparison says so instead of showing zeros', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    await expect(page.locator('#year-vs-last-year')).toContainText('no 2025 data to compare');
  });

  test('this month is compared with the month before', async ({ page }) => {
    await mockPreviousYear(page);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const card = page.locator('#month-vs-last-month');
    await expect(card).toBeVisible();
    await expect(card.getByRole('columnheader').nth(1)).not.toHaveText('');
    await expect(card.getByRole('rowheader', { name: 'Distance' })).toBeVisible();
    await noSidewaysScroll(page);
  });
});

test('All time shows lifetime highlights, for everything or one group', async ({ page }) => {
  await mockHikes(page, [{ ...PEN_Y_GHENT_HIKE, name: 'CHSTR hill walk' }]);
  await chooseSport(page, 'hike');
  await page.goto('#/stats');
  await page.getByRole('button', { name: 'All time' }).first().click();
  const section = page.locator('#lifetime');
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Lifetime · Hiking');
  await page.getByRole('group', { name: 'Activity group' }).getByRole('button', { name: 'CHSTR' }).click();
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Lifetime · CHSTR');
  const designs = section.getByRole('group', { name: 'Poster design' });
  await expect(designs.getByRole('button', { name: 'Photo year' })).toHaveCount(0);
  await designs.getByRole('button', { name: 'Fireworks' }).click();
  await expect(section.locator('canvas')).toHaveAttribute('data-ready', 'true');
  await noSidewaysScroll(page);
});

test('Choosing a group limits the Stats page to it, and Everything brings the rest back', async ({ page }) => {
  await mockHikes(page, [{ ...PEN_Y_GHENT_HIKE, name: 'CHSTR hill walk' }]);
  await chooseSport(page, 'hike');
  await page.goto('#/stats');
  await page.getByRole('button', { name: 'All time' }).first().click();
  const filter = page.getByRole('group', { name: 'Activity group' });
  await filter.getByRole('button', { name: 'CHSTR' }).click();
  await expect(page.locator('#group-panel').getByRole('heading', { level: 2 })).toHaveText('CHSTR stats');
  await expect(page.locator('#hiking-stats')).toHaveCount(0);
  await expect(page.locator('#strava-achievements')).toHaveCount(0);
  await noSidewaysScroll(page);
  await filter.getByRole('button', { name: 'Everything' }).click();
  await expect(page.locator('#group-panel')).toHaveCount(0);
  await expect(page.locator('#hiking-stats')).toBeVisible();
});
