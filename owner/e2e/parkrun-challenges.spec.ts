import { expect, test } from '@playwright/test';

test('each challenge opens to show the nearest parkruns still to find, and fits a phone', async ({ page }) => {
  await page.goto('#parkrun');
  const snakes = page.locator('#parkrun-challenge-snakes');
  await expect(snakes.getByRole('heading', { name: 'Snakes' })).toBeVisible();
  await expect(page.locator('[id^="parkrun-challenge-"]')).toHaveCount(8);

  await snakes.locator('summary').click();
  await expect(snakes.getByRole('link').first()).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
