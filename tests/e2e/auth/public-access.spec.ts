import { expect, test } from '@playwright/test';

test.describe('unauthenticated visitor', () => {
  test('API health endpoint answers', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
  });

  test('sees the sign-in form with labelled fields', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  for (const path of ['/su-users', '/finance', '/room-checks', '/property-management']) {
    test(`direct URL ${path} does not expose the page and asks for sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await expect(page.getByLabel('Password')).toBeVisible();
    });
  }

  test('unknown routes do not render a blank page', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });
});

test.describe('unauthenticated API access', () => {
  for (const path of ['/api/db/service_users', '/api/finance/summary', '/api/page-access']) {
    test(`GET ${path} is rejected`, async ({ request }) => {
      const res = await request.get(path);
      expect([401, 403, 404]).toContain(res.status());
      expect(res.status()).not.toBe(200);
    });
  }
});
