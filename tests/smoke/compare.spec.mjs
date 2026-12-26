import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

test('compare basket: use top three, full-basket toast, and swap a tool', async ({ page }) => {
  await openApp(page, 'compare');
  await expect(page.locator('.compare-swipe-hint')).toBeHidden();
  const selectedChips = page.locator('.tool-chip.is-selected');
  await expect(selectedChips).toHaveCount(3);
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Google Analytics 4',
    'Matomo',
    'Piwik PRO',
  ]);

  await page.locator('[data-action="clear-compare"]').click();
  await expect(page.locator('.empty-compare')).toBeVisible();
  await expect(selectedChips).toHaveCount(0);

  await page.locator('.empty-compare [data-action="use-top-three"]').click();
  await expect(selectedChips).toHaveCount(3);
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Matomo',
    'Fathom Analytics',
    'Google Analytics 4',
  ]);

  await page.locator('.tool-chip[data-tool="hotjar"]').click();
  await expect(page.locator('#toast')).toContainText('Compare holds three tools');
  await expect(selectedChips).toHaveCount(3);

  await page.locator('.tool-chip[data-tool="fathom"]').click();
  await expect(selectedChips).toHaveCount(2);
  await page.locator('.tool-chip[data-tool="hotjar"]').click();
  await expect(selectedChips).toHaveCount(3);
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Matomo',
    'Google Analytics 4',
    'Hotjar (Contentsquare)',
  ]);
});

test('tool sheet opens from the compare table and closes with Escape', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'compare');
  await page.locator('.compare-tool-btn').first().click();
  const dialog = page.locator('#tool-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#tool-dialog-title')).toHaveText('Google Analytics 4');
  await expect(page.locator('body')).toHaveClass(/dialog-open/);

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('body')).not.toHaveClass(/dialog-open/);
  expect(errors).toEqual([]);
});
