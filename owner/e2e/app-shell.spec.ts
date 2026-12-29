import { expect, test } from '@playwright/test';
import { chooseSport, nav } from './fixtures';

const BASE_TABS = [
  { label: 'Home', hash: 'home', h1: 'Home' },
  { label: 'Stats', hash: 'stats', h1: 'Stats' },
  { label: 'Maps', hash: 'maps', h1: 'Maps' },
  { label: 'Events', hash: 'events', h1: 'Events' },
  { label: 'Gallery', hash: 'gallery', h1: 'Gallery' },
  { label: 'Target', hash: 'target', h1: 'Target' },
];

async function noSidewaysScroll(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe('navigation', () => {
  for (const tab of BASE_TABS) {
    test(`the ${tab.label} tab opens by click and by link, and fits the screen`, async ({ page }) => {
      await chooseSport(page, 'all');
      await page.goto('#/home');
      await nav(page).getByRole('button', { name: new RegExp(tab.label) }).click();
      await expect(page).toHaveURL(new RegExp(`#/${tab.hash}$`));
      await expect(nav(page).getByRole('button', { name: new RegExp(tab.label) })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(tab.h1);
      await noSidewaysScroll(page);

      await page.goto(`#/${tab.hash}`);
      await expect(nav(page).getByRole('button', { name: new RegExp(tab.label) })).toHaveAttribute('aria-current', 'page');
    });
  }

  test('older links still land on the right tab, and unknown links land on Home', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/sports');
    await expect(nav(page).getByRole('button', { name: /Stats/ })).toHaveAttribute('aria-current', 'page');
    await page.goto('#/plan');
    await expect(nav(page).getByRole('button', { name: /Target/ })).toHaveAttribute('aria-current', 'page');
    await page.goto('#/no-such-tab');
    await expect(nav(page).getByRole('button', { name: /Home/ })).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('home', () => {
  test('shows the last activity and jump links that open the matching tab', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/home');
    await expect(page.getByText(/Last activity ·/)).toBeVisible();
    await page.locator('.jump-chips').getByRole('button', { name: /Gallery/ }).click();
    await expect(page).toHaveURL(/#\/gallery$/);
  });
});

test.describe('stats and maps', () => {
  test('Stats holds the activity heatmap and Maps does not', async ({ page }) => {
    await chooseSport(page, 'run');
    await page.goto('#/stats');
    await expect(page.getByRole('heading', { level: 2, name: 'Activity heatmap' })).toBeVisible();
    await page.goto('#/maps');
    await expect(page.getByRole('heading', { level: 2, name: 'Activity heatmap' })).toHaveCount(0);
  });

  test('with All sports on Stats, picking a sport card selects that activity type', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    await expect(page.getByRole('heading', { level: 2, name: 'All sports' })).toBeVisible();
    await page.locator('.sport-card').first().click();
    await expect(page.getByLabel('Sport')).not.toHaveValue('all');
  });
});

test.describe('activity type and year', () => {
  test('the activity type sets the accent colour and is remembered after a reload', async ({ page }) => {
    // No chooseSport here: its init script would reset the choice on reload and hide what is being tested.
    await page.goto('#/home');
    const accent = () => page.locator('.app').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--accent'));
    const before = await accent();
    await page.getByLabel('Sport').selectOption('run');
    await expect.poll(accent).not.toBe(before);
    await page.reload();
    await expect(page.getByLabel('Sport')).toHaveValue('run');
  });

  test('the all-time switch toggles', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    const allTime = page.getByRole('button', { name: /all.?time/i }).first();
    await expect(allTime).toHaveAttribute('aria-pressed', 'false');
    await allTime.click();
    await expect(allTime).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('site preferences', () => {
  test('choosing the dark theme applies it and keeps it after a reload', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/home');
    await page.getByRole('button', { name: /site preferences/ }).click();
    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /site preferences/ }).click();
    await page.getByRole('radio', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('events, gallery and target', () => {
  test('Gallery shows the photos section', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/gallery');
    await expect(page.getByRole('heading', { level: 2, name: 'Photos' })).toBeVisible();
  });

  test('Events shows the upcoming events above the completed ones', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/events');
    const upcoming = page.getByRole('heading', { level: 2, name: /Upcoming events/ });
    const completed = page.getByRole('heading', { level: 2, name: /Completed events/ });
    await expect(upcoming).toBeVisible();
    await expect(completed).toBeVisible();
    expect((await upcoming.boundingBox())!.y).toBeLessThan((await completed.boundingBox())!.y);
  });

  test('Target shows this week against the plan and the upcoming events', async ({ page }) => {
    await chooseSport(page, 'all');
    await page.goto('#/target');
    await expect(page.getByRole('heading', { level: 2, name: 'This week vs plan' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /Upcoming events/ })).toBeVisible();
  });
});

test.describe('achievements', () => {
  test('Strava milestones sit on Stats, tagged Strava, and never in the Parkrun tab', async ({ page }) => {
    await chooseSport(page, 'run');
    await page.goto('#/stats');
    const strava = page.locator('#strava-achievements');
    await expect(strava.getByText('50 activities', { exact: true })).toBeVisible();
    await expect(strava.locator('.badge-tag').first()).toHaveText('Strava');

    await page.goto('#/parkrun');
    const parkrun = page.locator('#achievements');
    await expect(parkrun.getByText('First parkrun', { exact: true })).toBeVisible();
    await expect(parkrun.getByText('50 activities', { exact: true })).toHaveCount(0);
    await expect(parkrun.locator('.badge-tag').first()).toHaveText('Parkrun');
  });
});
