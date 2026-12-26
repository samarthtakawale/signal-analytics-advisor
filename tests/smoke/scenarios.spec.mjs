import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

const saveButton = '#scenario-form button[type="submit"]';

test('named profiles compare shortlists side by side and survive a reload', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('.scenario-empty')).toBeVisible();

  await page.locator(saveButton).click();
  await expect(page.locator('#toast')).toContainText('Enter a scenario name first');
  await expect(page.locator('.scenario-name')).toHaveCount(0);

  await page.locator('#scenario-name').fill('Now');
  await page.locator(saveButton).click();
  await expect(page.locator('#toast')).toContainText('Scenario “Now” saved');
  await expect(page.locator('.scenario-name')).toHaveText(['Now']);

  await page.locator('#scenario-name').fill('Now');
  await page.locator(saveButton).click();
  await expect(page.locator('#toast')).toContainText('already exists');
  await expect(page.locator('.scenario-name')).toHaveText(['Now']);

  await page.locator('.switch-row').filter({ hasText: 'HIPAA / BAA' }).click();
  await expect(page.locator('.pick-card h2')).toHaveText('Piwik PRO');
  await page.locator('#scenario-name').fill('After HIPAA BAA');
  await page.locator(saveButton).click();
  await expect(page.locator('.scenario-name')).toHaveText(['Now', 'After HIPAA BAA']);
  await expect(page.locator('[data-scenario-row="eligible"] td')).toContainText(['10 of 10', '3 of 10']);
  await expect(page.locator('[data-scenario-row="best-fit"] td')).toContainText(['Matomo', 'Piwik PRO']);
  await expect(page.locator('[data-scenario-row="profile"] td').first()).not.toContainText('HIPAA');
  await expect(page.locator('[data-scenario-row="profile"] td').nth(1)).toContainText('HIPAA / BAA');

  await page.reload();
  await expect(page.locator('.scenario-name')).toHaveText(['Now', 'After HIPAA BAA']);
  await expect(page.locator('[data-scenario-row="eligible"] td')).toContainText(['10 of 10', '3 of 10']);
  await expect(page.locator('[data-scenario-row="best-fit"] td')).toContainText(['Matomo', 'Piwik PRO']);
  expect(errors).toEqual([]);
});

test('a saved scenario loads its profile and weights back, and can be deleted', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  await page.locator('.main-nav a[href="#/lab"]').click();
  await page.locator('#weight-privacy').fill('50');
  await page.locator('.main-nav a[href="#/advisor"]').click();
  const weightedTop = (await page.locator('.pick-card h2').textContent())?.trim();

  await page.locator('#scenario-name').fill('Privacy first');
  await page.locator(saveButton).click();
  await expect(page.locator('.scenario-name')).toHaveText(['Privacy first']);

  await page.locator('[data-action="reset-profile"]').first().click();
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await page.locator('.main-nav a[href="#/lab"]').click();
  await expect(page.locator('#weight-privacy')).toHaveValue('22');

  await page.locator('.main-nav a[href="#/advisor"]').click();
  await page.locator('[data-action="load-scenario"]').click();
  await expect(page.locator('#toast')).toContainText('Loaded scenario “Privacy first”');
  await expect(page.locator('.pick-card h2')).toHaveText(weightedTop);
  await page.locator('.main-nav a[href="#/lab"]').click();
  await expect(page.locator('#weight-privacy')).toHaveValue('50');

  await page.locator('.main-nav a[href="#/advisor"]').click();
  await page.locator('[data-action="delete-scenario"]').click();
  await expect(page.locator('#toast')).toContainText('Removed scenario “Privacy first”');
  await expect(page.locator('.scenario-name')).toHaveCount(0);
  await expect(page.locator('.scenario-empty')).toBeVisible();
  await page.reload();
  await expect(page.locator('.scenario-empty')).toBeVisible();
  expect(errors).toEqual([]);
});
