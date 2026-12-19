import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { chooseSport } from './fixtures';

const MEDAL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets', 'medal.png');

test('a scanned medal is cut out and hung in the honeycomb cabinet, and stays after a reload', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  const cabinet = page.locator('#medal-cabinet');
  await expect(cabinet.getByRole('heading', { level: 2, name: 'Medal cabinet' })).toBeVisible();
  const frame = cabinet.locator('.hex-frame').first();
  await expect(frame).not.toHaveClass(/has-medal/);

  await frame.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Add to cabinet' })).toBeDisabled();
  await dialog.getByLabel('Medal photo').setInputFiles(MEDAL);
  await expect(dialog.getByRole('slider', { name: 'Size' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Add to cabinet' }).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(frame).toHaveClass(/has-medal/);
  await expect(frame.locator('img')).toBeVisible();

  await page.reload();
  await expect(page.locator('#medal-cabinet .hex-frame').first()).toHaveClass(/has-medal/);
});

test('the medal cabinet fits a phone screen with no sideways scrolling', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  await expect(page.locator('#medal-cabinet .hex-frame').first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the wall never overlaps the section below it', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  const wall = page.locator('#medal-cabinet .honeycomb');
  await expect(wall).toBeVisible();
  const lastBottom = await wall.locator('.hex-frame').evaluateAll((els) =>
    Math.max(...els.map((e) => e.getBoundingClientRect().bottom)),
  );
  const nextTop = await page
    .getByRole('heading', { level: 2, name: /Completed events/ })
    .evaluate((h) => h.getBoundingClientRect().top);
  expect(nextTop).toBeGreaterThanOrEqual(lastBottom);
});

test('the carousel scrolls sideways inside itself, newest on the left', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  await page.getByRole('button', { name: 'Carousel' }).click();
  const carousel = page.locator('.medal-carousel');
  await expect(carousel).toBeVisible();
  const dates = await carousel.locator('.hex-caption small').allTextContents();
  const asTime = (d: string) => new Date(`1 ${d}`).getTime();
  expect(dates.map(asTime)).toEqual([...dates.map(asTime)].sort((a, b) => b - a));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the timeline lists medals newest first as a vertical trail, and the choice is remembered', async ({ page }) => {
  await chooseSport(page, 'all');
  await page.goto('#/events');
  await page.getByRole('button', { name: 'Timeline' }).click();
  const items = page.locator('.medal-timeline .timeline-item');
  await expect(items.first()).toBeVisible();
  const tops = await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  const dates = await items.locator('.timeline-text small:first-child').allTextContents();
  const times = dates.map((d) => new Date(d).getTime());
  expect(times).toEqual([...times].sort((a, b) => b - a));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
});
