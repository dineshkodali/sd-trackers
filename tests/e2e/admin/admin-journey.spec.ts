import { expect, test } from '@playwright/test';

// BLOCKED unless a dedicated TEST Supabase project and a synthetic admin account are provided.
// Never point these at production or at a real employee.
const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;

test.describe('admin journey (needs isolated test Supabase project)', () => {
  test.skip(!email || !password, 'BLOCKED: E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not configured (no isolated test backend)');

  test('admin signs in and reaches the dashboard, then signs out', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Email').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeHidden();
    await page
      .getByRole('button', { name: /sign out|log ?out/i })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('wrong password is rejected', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Email').fill(email!);
    await page.getByLabel('Password').fill('definitely-wrong-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });
});
