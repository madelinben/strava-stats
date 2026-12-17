import { expect, test, type Page } from '@playwright/test';

interface Point {
  id: number;
  lat: number;
  lng: number;
  name: string;
  date: string;
}

interface Dashboard {
  years: Record<string, { pointsByBucket: Record<string, Point[]> }>;
}

const SPECIAL_EVENT_DATE = /-(12-25|01-01)$/;
const CHESTER = { lat: 53.2078, lng: -2.90237 };

/**
 * Serve the seeded dashboard with any 25 Dec / 1 Jan runs removed, then add
 * `extraRuns` to every year so the test controls which special event cell is done.
 */
async function mockDashboard(page: Page, extraRuns: Array<Pick<Point, 'name' | 'date'>> = []) {
  await page.route('**/data/dashboard.json', async (route) => {
    const res = await route.fetch();
    const data = (await res.json()) as Dashboard;
    for (const year of Object.values(data.years)) {
      const runs = (year.pointsByBucket.run ?? []).filter((p) => !SPECIAL_EVENT_DATE.test(p.date));
      extraRuns.forEach((r, i) => runs.push({ id: 9_000_000 + i, ...CHESTER, ...r }));
      year.pointsByBucket.run = runs;
    }
    await route.fulfill({ response: res, json: data });
  });
}

async function mockSpecialEvents(page: Page, christmas: Record<string, string>, newYear: Record<string, string> = {}) {
  await page.route('**/data/parkrun-special-events.json', (route) =>
    route.fulfill({
      json: { updatedAt: '2026-12-01', season: '2026/27', source: 'test', christmas, newYear },
    }),
  );
}

function cells(page: Page) {
  const grid = page.getByRole('group', { name: 'Alphabet letters' });
  return {
    grid,
    christmas: grid.getByRole('button', { name: /^Christmas Day parkrun/ }),
    newYear: grid.getByRole('button', { name: /^New Year's Day parkrun/ }),
  };
}

test('special event cells sit after Z and are red when not done', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#events');

  const { grid, christmas, newYear } = cells(page);
  await expect(grid.getByRole('button')).toHaveCount(28);
  await expect(grid.getByRole('button').nth(25)).toHaveText('Z');
  await expect(christmas).toHaveClass(/letter-todo/);
  await expect(christmas.locator('svg')).toBeVisible();
  await expect(newYear).toHaveClass(/letter-todo/);
});

test('a parkrun on 25 December turns the Christmas cell green only', async ({ page }) => {
  await mockDashboard(page, [{ name: 'Parkrun 99', date: '2026-12-25' }]);
  await mockSpecialEvents(page, { chester: '09:00' });
  await page.goto('#events');

  const { christmas, newYear } = cells(page);
  await expect(christmas).toHaveClass(/letter-done/);
  await expect(christmas).toHaveAccessibleName(/done$/);
  await expect(newYear).toHaveClass(/letter-todo/);

  await christmas.click();
  await expect(page.getByRole('heading', { name: /Christmas Day/ })).toBeVisible();
  await expect(page.getByText('Completed:')).toBeVisible();
  await expect(page.getByText('Chester (2026-12-25)')).toBeVisible();
});

test('Christmas cell lists the nearest events running that day, nearest first', async ({ page }) => {
  await mockDashboard(page);
  // No saved location in a fresh browser, so distances are from London.
  await mockSpecialEvents(page, { chester: '09:00', bushy: '09:00', delamere: '10:00' }, { chester: '10:30' });
  await page.goto('#events');

  await cells(page).christmas.click();
  const items = page.locator('.alphabeteer-list li');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('Bushy Park');
  await expect(items.nth(0)).toContainText('09:00 start');
  await expect(items.nth(2)).toContainText('Chester');

  await cells(page).newYear.click();
  await expect(page.getByRole('heading', { name: /New Year's Day/ })).toBeVisible();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('10:30 start');
});

test('shows a message when no special events list has been published', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#events');

  await cells(page).christmas.click();
  await expect(page.getByText(/No Christmas Day parkruns listed yet/)).toBeVisible();
});

test('events page does not scroll sideways', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00' });
  await page.goto('#events');
  await expect(cells(page).christmas).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the committed special events data lists events for both days', async ({ page }) => {
  await mockDashboard(page);
  await page.goto('#events');

  for (const [cell, heading] of [
    [cells(page).christmas, /Christmas Day/],
    [cells(page).newYear, /New Year's Day/],
  ] as const) {
    await cell.click();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page.locator('.alphabeteer-list li')).toHaveCount(3);
    await expect(page.getByText(/list from/)).toBeVisible();
  }
});
