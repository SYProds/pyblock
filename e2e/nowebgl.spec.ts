import { expect, test } from '@playwright/test';
import { S } from '../src/ui/strings';

test.use({ launchOptions: { executablePath: '/opt/pw-browsers/chromium', args: ['--disable-webgl', '--disable-webgl2'] } });

test('without WebGL the page explains itself instead of going blank', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#stage')).toContainText(S.ui.noWebgl);
});
