import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

const WEIGHT_IDS = ['goalFit', 'privacy', 'cost', 'ease', 'depth', 'ownership'];
const sum = (values) => values.reduce((total, value) => total + value, 0);

test('sliders update shares and ranking, zero weights split evenly, reset restores defaults', async ({ page }) => {
  await openApp(page, 'lab');
  const shares = async () =>
    (await page.locator('[data-share]').allTextContents()).map((text) => Number.parseInt(text, 10));
  const firstRow = page.locator('#lab-ranking .rank-row').first();

  expect(sum(await shares())).toBe(100);
  await expect(firstRow).toContainText('Matomo');
  await expect(firstRow.locator('.rank-score strong')).toHaveText('90');

  const privacyBefore = Number.parseInt(await page.locator('[data-share="privacy"]').textContent(), 10);
  await page.locator('#weight-privacy').fill('50');
  const privacyAfter = Number.parseInt(await page.locator('[data-share="privacy"]').textContent(), 10);
  expect(privacyAfter).toBeGreaterThan(privacyBefore);
  expect(sum(await shares())).toBe(100);
  await expect(page.locator('#weight-privacy')).toHaveAttribute(
    'aria-valuetext',
    `${privacyAfter}% effective share`,
  );
  await expect(firstRow).toBeVisible();

  for (const id of WEIGHT_IDS) {
    await page.locator(`#weight-${id}`).fill('0');
  }
  const evenShares = await shares();
  expect(sum(evenShares)).toBe(100);
  expect(evenShares.every((value) => value === 16 || value === 17)).toBe(true);
  await expect(page.locator('#lab-ranking .rank-row')).not.toHaveCount(0);

  await page.locator('[data-action="reset-weights"]').click();
  await expect(page.locator('[data-share="privacy"]')).toHaveText('22%');
  expect(sum(await shares())).toBe(100);
  await expect(page.locator('#lab-ranking .rank-row').first()).toContainText('Matomo');
  await expect(page.locator('#lab-ranking .rank-row').first().locator('.rank-score strong')).toHaveText('90');
});
