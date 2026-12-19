import { expect, test } from '@playwright/test';
import { PEN_Y_GHENT_HIKE, chooseSport, mockHikes, nav } from './fixtures';

test('the Summits tab only shows while Hiking is the selected activity type', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'all');
  await page.goto('#/home');
  await expect(nav(page).getByRole('button', { name: /Summits/ })).toHaveCount(0);
  await chooseSport(page, 'run');
  await page.goto('#/home');
  await expect(nav(page).getByRole('button', { name: /Summits/ })).toHaveCount(0);
});

test('with Hiking selected the Summits tab opens its sections', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/home');
  await nav(page).getByRole('button', { name: /Summits/ }).click();
  await expect(page).toHaveURL(/#\/summits$/);
  for (const name of ['Summits', 'Longest hikes and biggest climbs', 'By location', 'Challenges and checklists']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  await expect(page.getByText('National Three Peaks')).toBeVisible();
  await expect(page.getByText('Yorkshire Three Peaks')).toBeVisible();
});

test('a #/summits link selects Hiking even if another activity type was chosen', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'run');
  await page.goto('#/summits');
  await expect(nav(page).getByRole('button', { name: /Summits/ })).toHaveAttribute('aria-current', 'page');
});

test('a hike over Pen-y-ghent ticks it off the Yorkshire Three Peaks, from Strava data alone', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/summits');
  const yorkshire = page.getByRole('button', { name: /Yorkshire Three Peaks/ });
  await expect(yorkshire).toContainText('1/3');
  await yorkshire.click();
  await expect(page.locator('#summits-challenges').getByRole('listitem').filter({ hasText: 'Pen-y-ghent' })).toContainText('climbed');
  await expect(page.locator('#summits-challenges').getByRole('listitem').filter({ hasText: 'Whernside' })).toContainText('not yet');
  await expect(page.getByRole('button', { name: /National Three Peaks/ })).toContainText('0/3');
});

test('hikes are tagged with distance, ascent and the peaks they summited', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/summits');
  const longest = page.locator('#summits-records .card').first();
  await expect(longest).toContainText('Pen-y-ghent from Horton');
  await expect(longest).toContainText('16.4 km · 640 m up · 1 peak');
});

test('hikes are grouped by location, and a group lists its best hikes', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/summits');
  const group = page.getByRole('button', { name: /Yorkshire Dales/ });
  await expect(group).toContainText('1 hike');
  await group.click();
  await expect(group).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { level: 3, name: /Best hikes · Yorkshire Dales/ })).toBeVisible();
  await expect(page.getByText('Summited: Pen-y-ghent')).toBeVisible();
});

test('the Summits tab fits a phone screen with no sideways scrolling', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/summits');
  await expect(page.getByRole('heading', { level: 2, name: 'By location' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the route heatmap has an opacity slider that is remembered', async ({ page }) => {
  await mockHikes(page, [PEN_Y_GHENT_HIKE]);
  await chooseSport(page, 'hike');
  await page.goto('#/maps');
  const slider = page.getByRole('slider', { name: 'Route opacity' });
  await expect(slider).toHaveValue('15');
  await slider.fill('60');
  await expect(slider).toHaveValue('60');
  await page.reload();
  await expect(page.getByRole('slider', { name: 'Route opacity' })).toHaveValue('60');
});
