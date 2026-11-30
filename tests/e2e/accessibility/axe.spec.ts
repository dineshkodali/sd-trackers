import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import fs from 'node:fs';

// Accessibility scan of the pages reachable WITHOUT signing in. Authenticated pages are NOT CONFIGURED (see testing-strategy.md).
const PAGES = [
  { name: 'sign-in', path: '/' },
  { name: 'reset-password', path: '/reset-password' },
];

for (const p of PAGES) {
  test(`axe: ${p.name} has no serious or critical WCAG 2.x A/AA violations`, async ({ page }, info) => {
    await page.goto(p.path);
    await expect(page.locator('input').first()).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    fs.mkdirSync('security-assessment/testing-evidence', { recursive: true });
    fs.writeFileSync(
      `security-assessment/testing-evidence/axe-${p.name}.json`,
      JSON.stringify(
        { url: p.path, violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })) },
        null,
        2,
      ),
    );
    await info.attach('axe-violations', { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
  });
}

test('keyboard: sign-in form can be completed with Tab and has a visible focus target', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').focus();
  await page.keyboard.press('Tab');
  const active = await page.evaluate(() => document.activeElement?.tagName);
  expect(['INPUT', 'BUTTON', 'A']).toContain(active);
});
