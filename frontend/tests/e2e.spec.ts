import { test, expect } from '@playwright/test';

test.describe('DataIntel Frontend E2E Verification', () => {
  test('renders login page with role presets', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText('Sign in to DataIntel')).toBeVisible();
    await expect(page.getByText('Quick Demo Role Presets')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('admin can sign in, search, inspect imports, quality, orders, and analytics', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Data Ecosystem Overview')).toBeVisible({ timeout: 15000 });

    await page.getByRole('navigation').getByRole('link', { name: 'AI & Search Engine' }).click();
    await expect(page.getByText('AI-Assisted Natural Language Filter Translator')).toBeVisible();
    await page.getByRole('button', { name: 'Translate to Filters' }).click();
    await expect(page.getByText('Filters translated from natural language')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Run Query & Count' }).click();
    await expect(page.getByText('Matching Records:')).toBeVisible({ timeout: 15000 });

    await page.getByRole('navigation').getByRole('link', { name: 'Import Management' }).click();
    await expect(page.getByText('10-Step Staging Import Management')).toBeVisible();
    await expect(page.getByText('Google Sheets Export URL')).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Data Verification' }).click();
    await expect(page.getByText('Actionable Verification & Remediation Worklist')).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Reports & Analytics' }).click();
    await expect(page.getByText('Students by District')).toBeVisible({ timeout: 20000 });
  });
});
