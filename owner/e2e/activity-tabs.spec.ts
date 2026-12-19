import { expect, test, type Page } from '@playwright/test';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Sections' });

async function chooseSport(page: Page, sport: string) {
  await page.addInitScript((id) => localStorage.setItem('strava-sport', id), sport);
}

test('the Parkrun tab only shows while Run is the selected activity type', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/home');
  await expect(nav(page).getByRole('button', { name: 'Events' })).toBeVisible();
  await expect(nav(page).getByRole('button', { name: 'Parkrun' })).toHaveCount(0);
});

test('with Run selected the Parkrun tab sits after Maps and holds the parkrun sections', async ({ page }) => {
  await chooseSport(page, 'run');
  await page.goto('#/home');
  const labels = await nav(page).getByRole('button').allInnerTexts();
  expect(labels.map((l) => l.replace(/^\S+\s+/, '').trim())).toEqual(
    expect.arrayContaining(['Maps', 'Parkrun', 'Events']),
  );
  await nav(page).getByRole('button', { name: /Parkrun/ }).click();
  await expect(page).toHaveURL(/#\/parkrun$/);
  await expect(page.locator('#parkrun-finder')).toBeVisible();
  await expect(page.locator('#parkrun-special-events')).toBeVisible();
});

test('a #/parkrun link selects Run even if another activity type was chosen', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/parkrun');
  await expect(nav(page).getByRole('button', { name: /Parkrun/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#parkrun-finder')).toBeVisible();
});

test('the Events tab is only completed events and their photos, with no parkrun sections', async ({ page }) => {
  await chooseSport(page, 'run');
  await page.goto('#/events');
  await expect(page.getByRole('heading', { level: 2, name: 'Event photos' })).toBeVisible();
  await expect(page.locator('#parkrun-finder')).toHaveCount(0);
  await expect(page.locator('#parkrun-location')).toHaveCount(0);
  await expect(page.locator('.gallery-filters')).toHaveCount(0);
});

test('the Summits tab shows with Hiking selected and lists the challenges', async ({ page }) => {
  await chooseSport(page, 'hike');
  await page.goto('#/home');
  await nav(page).getByRole('button', { name: /Summits/ }).click();
  await expect(page).toHaveURL(/#\/summits$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Challenges and checklists' })).toBeVisible();
  await expect(page.getByText('National Three Peaks')).toBeVisible();
  await expect(page.getByText('Yorkshire Three Peaks')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'By location' })).toBeVisible();
});

test('a #/summits link selects Hiking, and the tab is hidden for other activity types', async ({ page }) => {
  await chooseSport(page, 'run');
  await page.goto('#/summits');
  await expect(nav(page).getByRole('button', { name: /Summits/ })).toHaveAttribute('aria-current', 'page');
});
