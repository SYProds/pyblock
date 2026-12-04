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
  const origin = new URL(page.url()).origin + '/';
  expect(w.urls.every((u) => u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:'))).toBe(true);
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
  await expect(page.locator('#console')).toContainText("없는 방향이에요: 'foward'. 혹시 'forward' 말인가요?");
  await expect(page.locator('.cm-line.cm-error-line')).toHaveCount(1);
  await expect(page.locator('.cm-line').nth(0)).toHaveClass(/cm-error-line/);
});

test('the result that crosses the worker is a working World again', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  const w = await page.evaluate(() => {
    const r = (window as any).__pyblock.lastResult;
    return { block: r.world.get(0, 0, 0), size: r.world.clone().size, said: r.said, inBounds: r.world.inBounds(0, 0, 0) };
  });
  expect(w.block).toBeGreaterThan(0);
  expect(w.size.x).toBeGreaterThan(0);
  expect(w.inBounds).toBe(true);
  expect(w.said).toBeNull();
});
