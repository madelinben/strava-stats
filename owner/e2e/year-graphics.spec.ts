import { expect, test, type Page } from '@playwright/test';
import { PEN_Y_GHENT_HIKE, chooseSport, mockEventWithPhotos, mockHikes, mockNewYear } from './fixtures';

const card = (page: Page) => page.locator('#year-so-far .yr-poster-card');
const design = (page: Page, name: string) =>
  card(page).getByRole('group', { name: 'Poster design' }).getByRole('button', { name, exact: true });

/** True when the canvas has more than one colour on it. */
const isDrawn = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    for (let i = 4; i < d.length; i += 4000) if (d[i - (i % 4)] !== d[0]) return true;
    return false;
  });

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test.describe('year posters and videos', () => {
  test('each photo poster is drawn and downloads under its own name', async ({ page }) => {
    await mockEventWithPhotos(page);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    for (const [name, file] of [
      ['Photo year', /^photo-year-2026\.png$/],
      ['Photo month', /^photo-month-2026-\d\d\.png$/],
      ['Big events', /^big-events-2026\.png$/],
    ] as const) {
      await design(page, name).click();
      await expect(card(page).locator('canvas[data-ready="true"]')).toBeVisible();
      await expect.poll(() => isDrawn(page, '#year-so-far .yr-poster canvas')).toBe(true);
      const [download] = await Promise.all([page.waitForEvent('download'), card(page).getByRole('button', { name: 'Download poster' }).click()]);
      expect(download.suggestedFilename()).toMatch(file);
    }
    await noSidewaysScroll(page);
  });

  test('the photo video opens, plays, scrubs and closes', async ({ page }) => {
    await mockEventWithPhotos(page);
    await chooseSport(page, 'all');
    await page.goto('#/stats');
    await card(page).getByRole('button', { name: /Play photo video/ }).click();
    const player = page.getByRole('dialog', { name: 'Photo video' });
    await expect(player).toContainText('1 event');
    await player.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect.poll(async () => Number(await player.getByLabel('Position in video').inputValue())).toBeGreaterThan(0.3);
    await player.getByLabel('Position in video').fill('8');
    await expect.poll(() => isDrawn(page, '.route-player canvas')).toBe(true);
    await noSidewaysScroll(page);
    await page.keyboard.press('Escape');
    await expect(player).toHaveCount(0);
  });

  test('the route video opens and draws', async ({ page }) => {
    await mockHikes(page, [PEN_Y_GHENT_HIKE]);
    await chooseSport(page, 'hike');
    await page.goto('#/stats');
    await card(page).getByRole('button', { name: /Play route video/ }).click();
    const player = page.getByRole('dialog', { name: 'Route video' });
    await expect(player).toContainText('1 routes');
    await expect.poll(() => isDrawn(page, '.route-player canvas')).toBe(true);
    await player.getByRole('button', { name: 'Close route video' }).click();
    await expect(player).toHaveCount(0);
  });
});

test.describe('new year', () => {
  test('2027 starts empty without breaking, and 2026 keeps its posters and videos', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await mockNewYear(page);
    await chooseSport(page, 'run');
    for (const view of ['home', 'events', 'gallery', 'target', 'parkrun', 'stats']) {
      await page.goto(`#/${view}`);
      await expect(page.locator('main')).not.toBeEmpty();
    }
    const section = page.locator('#year-so-far');
    // Running is still selected although nothing has been logged in 2027.
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Year so far · 2027');
    await expect(section).toContainText('No running activities logged in 2027 yet');
    await section.getByRole('button', { name: 'See your 2026' }).click();
    await expect(section.getByRole('heading', { level: 2 })).toContainText('Your year · 2026');
    await expect(card(page).getByRole('button', { name: 'Download poster' })).toBeVisible();
    await design(page, 'Photo month').click();
    await expect(card(page).getByRole('group', { name: 'Month', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
