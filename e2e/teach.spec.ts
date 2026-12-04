import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { Block } from '../src/shared/blocks';
import { S, TABLES } from '../src/ui/strings';
import { setCode } from './helpers';

const lines = (page: Page) => page.locator('.cm-line').allInnerTexts();

test('a chip puts its code at the cursor and the NPC box says what it means until the next action', async ({ page }) => {
  await page.goto('/?level=4');
  await setCode(page, 'bot.move("forward", 2)'); // the cursor is at the end of a finished line
  const meaning = TABLES.ko.chips['bot.dig()'];
  await page.locator('#chips button', { hasText: 'bot.dig()' }).click();
  expect(await lines(page)).toEqual(['bot.move("forward", 2)', 'bot.dig()']); // a statement gets its own line
  await expect(page.locator('#npc')).toContainText(meaning);
  await expect(page.locator('#npc')).toContainText(TABLES.ko.levels[4].npc); // the goal stays
  await page.locator('#hint').click();
  await expect(page.locator('#npc')).not.toContainText(meaning);
  // A value goes right where the cursor is.
  await page.goto('/?level=1');
  await setCode(page, 'bot.move()');
  await page.keyboard.press('ArrowLeft');
  await page.locator('#chips button', { hasText: '"forward"' }).click();
  expect(await lines(page)).toEqual(['bot.move("forward")']);
});

test('a fresh level puts the cursor at the end of the start code, so a chip lands on a new line', async ({ page }) => {
  await page.goto('/?level=2');
  await page.locator('#chips button', { hasText: 'bot.turn("right")' }).click();
  expect((await lines(page)).join('\n')).toBe(`${LEVELS[1].startCode}bot.turn("right")`);
});

for (const vp of [{ width: 390, height: 664 }, { width: 1280, height: 720 }])
  test(`chips at ${vp.width}x${vp.height}: one row on a phone, at most two on a desktop, every level`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/');
    for (const [i, level] of LEVELS.entries()) {
      await page.evaluate((i) => (window as any).__pyblock.load(i), i);
      await expect(page.locator('#chips button')).toHaveCount(level.chips.length);
      const tops = await page.locator('#chips button').evaluateAll((b) => [...new Set(b.map((e) => Math.round(e.getBoundingClientRect().top)))]);
      expect(tops.length, `level ${level.id}`).toBeLessThanOrEqual(vp.width < 760 ? 1 : 2);
    }
  });

/** Every robot part is see-through ('ghost'), or every part is solid ('solid'). */
const robotIs = (page: Page, want: 'ghost' | 'solid') =>
  page.waitForFunction((w) => {
    const o: number[] = [];
    (window as any).__pyblock.view.robot.traverse((m: any) => m.material && o.push(m.material.opacity));
    return w === 'ghost' ? o.every((v) => v < 1) : o.every((v) => v === 1);
  }, want, { timeout: 15_000 });

test('the level 4 demo says it is a demo, digs the wall with the command over the robot, then puts it back', async ({ page }) => {
  await page.goto('/?level=4');
  await robotIs(page, 'ghost');
  await expect(page.locator('#note')).toHaveText(S.ui.demo);
  await page.waitForFunction(() => document.getElementById('bubble')!.textContent === 'bot.dig()', null, { timeout: 15_000 });
  await page.waitForFunction((air) => (window as any).__pyblock.world.get(2, 1, 5) === air, Block.Air, { timeout: 15_000 });
  await robotIs(page, 'solid');
  await expect(page.locator('#note')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__pyblock.world.get(2, 1, 5))).toBe(Block.Stone);
  await expect(page.locator('.cm-content')).toContainText(LEVELS[3].startCode.split('\n')[1]); // the kid's code is still the start code
});

test('the level 8 demo walks the robot with a while loop', async ({ page }) => {
  await page.goto('/?level=8');
  await page.waitForFunction((z) => {
    let ghost = true;
    (window as any).__pyblock.view.robot.traverse((m: any) => m.material && m.material.opacity === 1 && (ghost = false));
    return ghost && (window as any).__pyblock.shown.pos.z < z - 2;
  }, LEVELS[7].bot.pos.z, { timeout: 15_000 });
  await expect(page.locator('#note')).toBeVisible();
});
