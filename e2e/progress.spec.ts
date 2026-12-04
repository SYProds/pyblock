import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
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
  /** Replay time measured inside the page (Python start-up excluded), from the start of the replay to its end. */
  const replayMs = async () => {
    await page.evaluate(() => {
      const w = window as any, r = w.__pyblock.replayer, play = r.play;
      w.__ms = 0;
      r.play = (ev: unknown) => { r.play = play; const t0 = performance.now(); return play.call(r, ev).then((how: string) => ((w.__ms = performance.now() - t0), how)); };
    });
    await runCode(page, 'for i in range(4):\n    bot.move("back")\n    bot.move("forward")\nbot.move("forward")');
    await page.waitForFunction(() => (window as any).__ms > 0, null, { timeout: 15_000 });
    return page.evaluate(() => (window as any).__ms as number);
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

test('a reload opens the level the kid was on; a saved level that is not open falls back to level 1', async ({ page }) => {
  await page.goto('/');
  await beatLevel1(page);
  await page.locator('#next').click();
  await page.reload();
  expect(await page.evaluate(() => (window as any).__pyblock.levelIndex)).toBe(1);
  await page.evaluate(() => localStorage.setItem('pyblock.level', '9'));
  await page.reload();
  expect(await page.evaluate(() => (window as any).__pyblock.levelIndex)).toBe(0);
});

test('a broken star value in storage does not stop the game from starting', async ({ page }) => {
  const w = watch(page);
  await page.addInitScript(() => localStorage.setItem('pyblock.progress', JSON.stringify({ stars: { 1: 7, 2: -2 } })));
  await page.goto('/');
  expect(await options(page)).toEqual(['1 ★★★', '2']);
  expect(w.errors).toEqual([]);
});

test('progress changes only on a success: not by the demo, not by a failed run', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pyblock.progress', JSON.stringify({ stars: { 1: 3, 2: 3, 3: 3 } })));
  await page.goto('/?level=4');
  const saved = () => page.evaluate(() => localStorage.getItem('pyblock.progress'));
  const before = await saved();
  const opacity = () => page.evaluate(() => { let o = 1; (window as any).__pyblock.view.robot.traverse((m: any) => m.material && (o = Math.min(o, m.material.opacity))); return o; });
  await expect.poll(opacity, { timeout: 10_000 }).toBeLessThan(1); // the entry demo plays...
  await expect.poll(opacity, { timeout: 15_000 }).toBe(1); // ...and ends
  expect(await saved()).toBe(before);
  await runCode(page, LEVELS[3].startCode);
  await expect(page.locator('#console')).not.toBeEmpty({ timeout: 10_000 });
  expect(await saved()).toBe(before);
  expect(await options(page)).toEqual(['1 ★★★', '2 ★★★', '3 ★★★', '4']);
  await runCode(page, LEVELS[3].reference);
  await expect(page.locator('#result')).toBeVisible({ timeout: 15_000 });
  expect(JSON.parse((await saved())!).stars[4]).toBe(3);
});
