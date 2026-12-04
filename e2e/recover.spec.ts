import { expect, test } from '@playwright/test';
import { S } from '../src/ui/strings';
import { runCode } from './helpers';

const lastLines = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as any).__pyblock.lastResult?.events.map((e: any) => e.line));

test('line numbers still work after a runaway recursion', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'def f(n):\n    return f(n + 1)\nf(0)');
  await expect(page.locator('#console .err')).toBeVisible({ timeout: 5_000 });
  await runCode(page, 'x = 1\nbot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  expect(await lastLines(page)).toEqual([2]);
});

test('if python cannot load, the kid is told and can press run again', async ({ page }) => {
  await page.route('**/*.wasm', (r) => r.abort());
  await page.goto('/');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#console')).toContainText(S.err.load, { timeout: 5_000 });
  await expect(page.locator('#run')).toBeEnabled();
});

test('if the worker script cannot load, it is not refetched in a loop', async ({ page }) => {
  let fetches = 0;
  await page.route('**/worker-*.js', (r) => (fetches++, r.abort()));
  await page.goto('/');
  await page.waitForTimeout(1500);
  expect(fetches).toBeLessThanOrEqual(1);
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#console')).toContainText(S.err.load, { timeout: 5_000 });
  await expect(page.locator('#run')).toBeEnabled();
  expect(fetches).toBeLessThanOrEqual(3);
});
