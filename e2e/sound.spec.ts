import { expect, test } from '@playwright/test';
import { runCode, watch } from './helpers';

test('the sound toggle flips and is remembered after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#sound')).toHaveText('🔊');
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveText('🔇');
  await page.reload();
  await expect(page.locator('#sound')).toHaveText('🔇');
});

test('running level 1 with sound on gives no console errors', async ({ page }) => {
  const { errors } = watch(page);
  await page.goto('/?level=1');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('a throwing AudioContext does not stop the game', async ({ page }) => {
  await page.addInitScript(() => { (window as any).AudioContext = function () { throw new Error('blocked'); }; });
  await page.goto('/?level=1');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
});
