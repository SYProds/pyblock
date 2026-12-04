import { expect, test } from '@playwright/test';
import { S } from '../src/ui/strings';
import { runCode, watch } from './helpers';

test('level 1 is solved by typing real python and pressing run', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  await expect(page.locator('.cm-content')).toContainText('bot.move("back")');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#result')).toContainText(S.ui.success);
  expect(w.errors).toEqual([]);
  expect(w.urls.every((u) => u.startsWith('http://127.0.0.1:4173/') || u.startsWith('blob:') || u.startsWith('data:'))).toBe(true);
});

test('an endless loop times out kindly and the next run still works', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'while True:\n    x = 1');
  await expect(page.locator('#console')).toContainText(S.err.tired, { timeout: 4_000 });
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
});

test('a direction typo shows the korean hint and marks line 1', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'bot.move("foward")');
  await expect(page.locator('#console')).toContainText("'foward'는 없는 방향이에요. 'forward'를 말한 건가요?");
  await expect(page.locator('.cm-line.cm-error-line')).toHaveCount(1);
  await expect(page.locator('.cm-line').nth(0)).toHaveClass(/cm-error-line/);
});
