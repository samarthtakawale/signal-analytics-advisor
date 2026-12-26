import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

test('chart bubbles take keyboard focus and open the tool sheet with Enter and Space', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'overview');
  const points = page.locator('.chart-point');
  const dialog = page.locator('#tool-dialog');
  await expect(points).toHaveCount(10);

  await page.locator('#tradeoffs .text-link').focus();
  await page.keyboard.press('Tab');
  const first = points.first();
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute('role', 'button');
  expect(await first.evaluate((el) => el.matches(':focus-visible'))).toBe(true);

  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  const firstName = await page.locator('#tool-dialog-title').textContent();
  expect(firstName?.trim().length).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(first).toBeFocused();

  await page.keyboard.press('Tab');
  const second = points.nth(1);
  await expect(second).toBeFocused();
  await page.keyboard.press('Space');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#tool-dialog-title')).not.toHaveText(firstName);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  expect(errors).toEqual([]);
});
