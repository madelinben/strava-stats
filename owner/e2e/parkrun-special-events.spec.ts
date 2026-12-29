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

const SECTION = '#parkrun-special-events';

function cells(page: Page) {
  const group = page.getByRole('group', { name: 'Special event days' });
  return {
    group,
    christmas: group.getByRole('button', { name: /^Christmas Day parkrun/ }),
    newYear: group.getByRole('button', { name: /^New Year's Day parkrun/ }),
  };
}

test('special events are their own section below the Alphabeteer, with red cells until done', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#parkrun');

  // The letter grid is back to A–Z only; the festive cells live in their own section.
  await expect(page.getByRole('group', { name: 'Alphabet letters' }).getByRole('button')).toHaveCount(26);
  const { group, christmas, newYear } = cells(page);
  await expect(group.getByRole('button')).toHaveCount(2);
  await expect(page.locator(SECTION).getByRole('heading', { level: 2 })).toHaveText('Parkrun special events');
  await expect(christmas).toHaveClass(/letter-todo/);
  await expect(christmas.locator('svg')).toBeVisible();
  await expect(newYear).toHaveClass(/letter-todo/);
});

test('sections run location, achievements, Alphabeteer, special events from the top', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#parkrun');
  await expect(cells(page).christmas).toBeVisible();

  const tops = await page.evaluate(() =>
    ['parkrun-location', 'parkrun-achievements', 'parkrun-finder', 'parkrun-special-events'].map(
      (id) => document.getElementById(id)!.getBoundingClientRect().top,
    ),
  );
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(page.locator('#parkrun-location').getByRole('heading', { level: 2 })).toHaveText('Your location');
});

test('a parkrun on 25 December turns the Christmas cell green only', async ({ page }) => {
  await mockDashboard(page, [{ name: 'Parkrun 99', date: '2026-12-25' }]);
  await mockSpecialEvents(page, { chester: '09:00' });
  await page.goto('#parkrun');

  const { christmas, newYear } = cells(page);
  await expect(christmas).toHaveClass(/letter-done/);
  await expect(christmas).toHaveAccessibleName(/done$/);
  await expect(newYear).toHaveClass(/letter-todo/);

  await expect(page.locator(SECTION).getByRole('heading', { name: /Christmas Day/ })).toBeVisible();
  await expect(page.getByText('Completed:').last()).toBeVisible();
  await expect(page.getByText('Chester (2026-12-25)')).toBeVisible();
});

test('lists the nearest events running each day, nearest first', async ({ page }) => {
  await mockDashboard(page);
  // No saved location in a fresh browser, so distances are from London.
  await mockSpecialEvents(page, { chester: '09:00', bushy: '09:00', delamere: '10:00' }, { chester: '10:30' });
  await page.goto('#parkrun');

  const items = page.locator(`${SECTION} .alphabeteer-list li`);
  // London to Chester is well outside the 20 mile default.
  await page.locator(SECTION).getByRole('slider').fill('300');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('Bushy Park');
  await expect(items.nth(0)).toContainText('09:00 start');
  await expect(items.nth(2)).toContainText('Chester');

  await cells(page).newYear.click();
  await expect(page.locator(SECTION).getByRole('heading', { name: /New Year's Day/ })).toBeVisible();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('10:30 start');
});

test('the Your location section sets the search origin for both sections', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00', bushy: '09:00' });
  await page.goto('#parkrun');

  const special = page.locator(`${SECTION} .alphabeteer-list li`);
  await page.locator(SECTION).getByRole('slider').fill('300');
  const letterC = page.locator('#parkrun-finder .alphabeteer-list li');
  await expect(page.getByText(/Fallback · London/)).toBeVisible();
  await expect(special.first()).toContainText('Bushy Park');

  await page.locator('#parkrun-location').getByRole('combobox').fill('Chester');
  await page.getByRole('listbox', { name: 'Matching places' }).getByRole('option').first().click();

  await expect(page.getByText(/Searching from Chester/)).toBeVisible();
  await expect(special.first()).toContainText('Chester');
  await expect(letterC.first()).toContainText('Chester');
});

test('shows a message when no special events list has been published', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#parkrun');

  await expect(page.getByText(/No Christmas Day parkruns listed yet/)).toBeVisible();
});

test('events page does not scroll sideways', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00' });
  await page.goto('#parkrun');
  await expect(cells(page).christmas).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the committed special events data lists events for both days', async ({ page }) => {
  await mockDashboard(page);
  await page.goto('#parkrun');

  for (const [cell, heading] of [
    [cells(page).christmas, /Christmas Day/],
    [cells(page).newYear, /New Year's Day/],
  ] as const) {
    await cell.click();
    await expect(page.locator(SECTION).getByRole('heading', { name: heading })).toBeVisible();
    await page.locator(SECTION).getByRole('slider').fill('300');
    await expect(page.locator(`${SECTION} .alphabeteer-list li`).first()).toBeVisible();
    await expect(page.locator(SECTION).getByText(/list from/)).toBeVisible();
  }
});

test('results are limited to 20 miles by default and the slider widens them', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00', bushy: '09:00', delamere: '10:00' });
  await page.goto('#parkrun');

  const section = page.locator(SECTION);
  const items = section.locator('.alphabeteer-list li');
  await expect(section.getByRole('slider')).toHaveValue('20');
  await expect(section.getByText(/within 20 miles/)).toBeVisible();
  await expect(items).toHaveCount(1); // only Bushy Park is near London
  await expect(items.first()).toContainText('Bushy Park');
  await expect(items.first()).toContainText(' mi');

  await section.getByRole('slider').fill('300');
  await expect(items).toHaveCount(3);
});

test('nothing in range says how far the nearest one is', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00' });
  await page.goto('#parkrun');

  await expect(page.locator(SECTION).getByText(/Nearest is Chester, \d+ mi away/)).toBeVisible();
});

test('the map view numbers a pin for each result, and the choice is remembered', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, { chester: '09:00', bushy: '09:00', delamere: '10:00' });
  await page.goto('#parkrun');

  const section = page.locator(SECTION);
  await section.getByRole('slider').fill('300');
  await section.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Map' }).click();
  await expect(section.locator('.leaflet-container')).toBeVisible();
  await expect(section.locator('.pk-pin')).toHaveCount(3);
  await expect(section.locator('.pk-pin').first()).toHaveText('1');

  await page.reload();
  await expect(page.locator(SECTION).locator('.leaflet-container')).toBeVisible();
});

test('the Alphabeteer can search every new letter and number pins by letter', async ({ page }) => {
  await mockDashboard(page);
  await mockSpecialEvents(page, {});
  await page.goto('#parkrun');

  const finder = page.locator('#parkrun-finder');
  await finder.getByRole('button', { name: 'Every new letter' }).click();
  await finder.getByRole('slider').fill('300');
  await finder.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Map' }).click();
  await finder.getByRole('group', { name: 'Number pins by' }).getByRole('button', { name: 'Letter' }).click();
  const pins = finder.locator('.pk-pin');
  await expect(pins.first()).toBeVisible();
  await expect(pins.first()).toHaveText(/^[A-Z]$/);
});
