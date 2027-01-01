import { expect, test } from '@playwright/test';

test('two places are compared for every letter still to do, and remembered', async ({ page }) => {
  await page.goto('#parkrun');
  const section = page.locator('#parkrun-compare');
  await expect(section.getByText('Add two places to compare.')).toBeVisible();

  for (const town of ['Chester', 'Woking']) {
    await section.getByRole('combobox').fill(town);
    await section.getByRole('option').first().click();
    await expect(section.getByRole('button', { name: `${town}, remove` })).toBeVisible();
    await expect(section.getByRole('combobox')).toHaveValue('');
  }

  const near = section.locator('.pc-group').filter({ has: page.getByRole('heading', { name: 'Nearer to Woking' }) });
  await expect(near.getByText(/^From Chester: .+ mi$/).first()).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Nearer to Chester' })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.reload();
  await expect(near).toBeVisible();
  await section.getByRole('button', { name: 'Woking, remove' }).click();
  await expect(section.getByText('Add one more place to compare.')).toBeVisible();
});
