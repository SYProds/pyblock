import { expect, test, type Page } from '@playwright/test';
import { runCode, watch } from './helpers';

// Starts with nothing saved (the config opens every level for the other specs).
test.use({ storageState: { cookies: [], origins: [] } });

const options = (page: Page) => page.locator('#levelpick option').allTextContents();
const beatLevel1 = async (page: Page) => {
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
};

test('beating level 1 opens level 2 with 3 stars, and it survives a reload', async ({ page }) => {
  const w = watch(page);
  await page.goto('/');
  expect(await options(page)).toEqual(['1']);
  await beatLevel1(page);
  await expect(page.locator('#result-stars')).toHaveText('★★★');
  expect(await options(page)).toEqual(['1 ★★★', '2']);
  await page.reload();
  expect(await options(page)).toEqual(['1 ★★★', '2']);
  await page.locator('#levelpick').selectOption('2');
  expect(await page.evaluate(() => (window as any).__pyblock.levelIndex)).toBe(1);
  expect(w.errors).toEqual([]);
});

test('?level=N opens at most the highest open level', async ({ page }) => {
  await page.goto('/?level=9');
  expect(await page.evaluate(() => (window as any).__pyblock.levelIndex)).toBe(0);
});

test('a one-star success tells how many lines earn 3 stars', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'a = 1\nb = 2\nc = 3\nbot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#result-stars')).toHaveText('★☆☆');
  await expect(page.locator('#result-msg')).toContainText('4줄로 성공!');
  await expect(page.locator('#result-msg')).toContainText('별 3개는 1줄 이하');
});

test('with localStorage blocked the kid still goes from level 1 to 2', async ({ page }) => {
  const w = watch(page);
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }));
  await page.goto('/');
  await beatLevel1(page);
  await page.locator('#next').click();
  expect(await page.evaluate(() => (window as any).__pyblock.levelIndex)).toBe(1);
  expect(await options(page)).toEqual(['1 ★★★', '2']);
  expect(w.errors).toEqual([]);
});

test('x2 makes the same replay about twice as fast, and the choice is remembered', async ({ page }) => {
  await page.goto('/');
  const replayMs = async () => {
    await page.evaluate(() => { (window as any).__last = (window as any).__pyblock.lastResult; });
    await runCode(page, 'for i in range(4):\n    bot.move("back")\n    bot.move("forward")\nbot.move("forward")');
    await page.waitForFunction(() => (window as any).__pyblock.lastResult !== (window as any).__last);
    const t0 = Date.now();
    await expect(page.locator('#result')).toBeVisible({ timeout: 15_000 });
    return Date.now() - t0;
  };
  const slow = await replayMs();
  await page.locator('#speed').click();
  await expect(page.locator('#speed')).toHaveText('×2');
  const fast = await replayMs();
  expect(fast).toBeLessThan(slow * 0.7);
  expect(fast).toBeGreaterThan(slow * 0.3);
  await page.reload();
  await expect(page.locator('#speed')).toHaveText('×2');
});

test('on level 4 the bag line counts down as the plank is placed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pyblock.progress', JSON.stringify({ stars: { 1: 3, 2: 3, 3: 3 } })));
  await page.goto('/?level=4');
  await expect(page.locator('#inv')).toHaveText('🎒 plank 1');
  await runCode(page, 'bot.move("forward", 2)\nbot.place("plank", "down")');
  await expect(page.locator('#inv')).toHaveText('🎒 plank 0', { timeout: 10_000 });
  await page.locator('#run').click(); // a new run starts from a full bag again
  await expect(page.locator('#inv')).toHaveText('🎒 plank 1');
});

test('levels without a bag show no inventory line', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#inv')).toBeHidden();
});
