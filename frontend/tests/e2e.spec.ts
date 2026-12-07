import { test, expect } from '@playwright/test';

test.describe('DataIntel Frontend E2E Verification', () => {
  test('renders public landing page, contact/footer, signup, and login presets', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Verified talent & HR data')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#contact').getByText('Contact Us')).toBeVisible();
    await expect(page.getByText('Send an Inquiry')).toBeVisible();
    await expect(page.getByText('All rights reserved.')).toBeVisible();

    await page.getByRole('link', { name: 'Sign Up', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Create Customer Account' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Sign up with Google' })).toBeVisible();

    await page.getByRole('link', { name: 'Sign In' }).first().click();
    await expect(page.getByText('Sign in to DataIntel')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByText('Fixed Super Admin Demo Login')).toBeVisible();
    await expect(page.getByRole('button', { name: /Super Admin Demo Login/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('admin can sign in, search, inspect imports, quality, orders, and analytics', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /Super Admin Demo Login/ }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Data Ecosystem Overview')).toBeVisible({ timeout: 15000 });

    await page.getByRole('navigation').getByRole('link', { name: 'AI & Search Engine' }).click();
    await expect(page.getByText('AI-Assisted Natural Language Filter Translator')).toBeVisible();
    await page.getByRole('button', { name: 'Translate to Filters' }).click();
    await expect(page.getByText('Filters translated from natural language')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Run Query & Count' }).click();
    await expect(page.getByText('Matching Records:')).toBeVisible({ timeout: 15000 });

    await page.getByRole('navigation').getByRole('link', { name: 'HR Database' }).click();
    await expect(page.getByText('HR Contacts Database')).toBeVisible();
    await page.getByRole('button', { name: 'Upload Excel' }).click();
    await expect(page.getByText('Upload HR Contacts via Excel')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download .xlsx Template' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('navigation').getByRole('link', { name: 'Import Management' }).click();
    await expect(page.getByText('10-Step Staging Import Management')).toBeVisible();
    await expect(page.getByText('Google Sheets Export URL')).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Data Verification' }).click();
    await expect(page.getByText('Actionable Verification & Remediation Worklist')).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Reports & Analytics' }).click();
    await expect(page.getByText('Students by District')).toBeVisible({ timeout: 20000 });
  });

  test('customer can sign in and navigate workspace options', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('customer@acmehire.com');
    await page.locator('input[type="password"]').fill('Customer@12345');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByRole('heading', { name: 'Customer Workspace Overview' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('navigation').getByRole('link', { name: /My orders/ })).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', { name: /My datasets/ })).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', { name: /New request/ })).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', { name: /Profile & access/ })).toBeVisible();

    await page.locator('header button[title="Sign Out"]').click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('link', { name: /Back to Home/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Sign In' }).first()).toBeVisible({ timeout: 10000 });
  });
});
