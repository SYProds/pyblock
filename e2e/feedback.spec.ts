import { expect, test } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { S } from '../src/ui/strings';
import { runCode, watch } from './helpers';

const pos = (page: import('@playwright/test').Page) => page.evaluate(() => (window as any).__pyblock.shown.pos);

test('level 4: the first failed action is told on its line, not the water after it', async ({ page }) => {
  const w = watch(page);
  await page.goto('/?level=4');
  await runCode(page, LEVELS[3].reference.replace('"plank"', '"stone"'));
  const first = S.ui.placeNone('stone', 'plank 1');
  await expect(page.locator('#console')).toContainText(S.ui.atLine(2, first), { timeout: 15_000 });
  await expect(page.locator('#bubble')).toHaveText(first);
  await expect(page.locator('.cm-line.cm-error-line')).toHaveCount(1);
  await expect(page.locator('.cm-line').nth(1)).toHaveClass(/cm-error-line/);
  expect(w.errors).toEqual([]);
});

test('level 4: a success with a failed dig names that line in the panel and the console, and marks it', async ({ page }) => {
  await page.goto('/?level=4');
  await runCode(page, LEVELS[3].reference.replace('bot.dig()\n', 'bot.dig()\nbot.dig()\n'));
  await expect(page.locator('#result')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#result-stars')).toHaveText('★★☆');
  const note = S.ui.atLine(5, S.ui.digEmpty);
  await expect(page.locator('#result-msg')).toContainText(note);
  await expect(page.locator('#console')).toContainText(note);
  await expect(page.locator('.cm-line.cm-error-line')).toHaveCount(1);
  await expect(page.locator('.cm-line').nth(4)).toHaveClass(/cm-error-line/);
});

test('a failed run after a success shows the level line again, not the cheer', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#npc')).toHaveText(S.ui.npcSuccess, { timeout: 10_000 });
  await runCode(page, 'bot.move("back")');
  await expect(page.locator('#npc')).toHaveText(S.levels[1].npc);
  await expect(page.locator('#console')).toContainText(S.ui.reachAway, { timeout: 10_000 });
  await expect(page.locator('#npc')).toHaveText(S.levels[1].npc);
});

test('too many actions: the first steps replay before the error shows', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'while True:\n    bot.move("forward")');
  // The robot walks while the console still has no error: the error waits for the short replay.
  await page.waitForFunction(() => (window as any).__pyblock.shown.pos.z < 4, null, { timeout: 10_000 });
  await expect(page.locator('#console .err')).toHaveCount(0);
  await expect(page.locator('#console .err')).toContainText(S.err.tooMany, { timeout: 20_000 });
  expect(await pos(page)).toEqual({ x: 3, y: 1, z: 0 }); // walked to the edge of the map, as the run did
  await expect(page.locator('#console')).toContainText(S.ui.atLine(2, S.ui.edge));
});

test('level 11: a function that calls itself is named within 5 s, with the call line marked', async ({ page }) => {
  await page.goto('/?level=11');
  const code = 'def pillar():\n    bot.turn("right")\n    bot.place("stone")\n    bot.place("stone", "up")\n    bot.turn("left")\n    bot.move("forward", 3)\n    pillar()\n\npillar()';
  await runCode(page, code);
  await expect(page.locator('#console .err')).toHaveText(S.err.selfCall('pillar', 7), { timeout: 5_000 });
  await expect(page.locator('.cm-line.cm-error-line')).toHaveCount(1);
  await expect(page.locator('.cm-line').nth(6)).toHaveClass(/cm-error-line/);
});

test('level 5: an extra move indented into the loop says so first, and its five failures are one console line', async ({ page }) => {
  await page.goto('/?level=5');
  await runCode(page, 'for i in range(6):\n    bot.place("plank", "down")\n    bot.move()\n    bot.move()');
  await expect(page.locator('#result')).toBeVisible({ timeout: 20_000 });
  const loop = S.ui.atLine(4, S.ui.loopRepeat('bot.move()'));
  await expect(page.locator('#result-msg')).toContainText(loop);
  await expect(page.locator('#console > div')).toHaveText([loop, `${S.ui.atLine(4, S.ui.waterPlace('plank'))} (×5)`]);
});

test('level 11: a pillar called one step short says how far its spot is, from the line of the call; the pillar count stays (D1)', async ({ page }) => {
  await page.goto('/?level=11');
  await runCode(page, `${LEVELS[10].startCode}bot.move("forward", 1)\npillar()\n`);
  const off = S.ui.offBy(9, 2, 0);
  await expect(page.locator('#console > div')).toHaveText([S.ui.pillarsEmpty(4, 2, 'stone'), off], { timeout: 20_000 });
  await expect(page.locator('#bubble')).toHaveText(off);
  expect(off).toBe('9번째 줄에서 놓은 블록은 자리 밖이에요. 그 자리에서 앞으로 2칸 더 가야 반투명한 자리예요.');
});

test('a run that ends in a Python error: the bubble says the error, not an earlier failed action, which names its call (D6, D2c)', async ({ page }) => {
  await page.goto('/?level=11');
  await runCode(page, LEVELS[10].startCode.replace('\npillar()\n', '\n    pillar()\npillar()\n')); // review shot-081
  await expect(page.locator('#console .err')).toHaveText(S.err.selfCall('pillar', 7), { timeout: 10_000 });
  await expect(page.locator('#bubble')).toHaveText(S.err.selfCall('pillar', 7));
  await expect(page.locator('#console')).toContainText(S.ui.atCall(3, 8, 'pillar()', S.ui.placeAgain));
});

test('level 3: a missing ) is named on its own line, not the next one', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'bot.move("forward", 6\nbot.move()');
  await expect(page.locator('#console .err')).toHaveText(S.err.unclosed(1, ')'), { timeout: 10_000 });
  await expect(page.locator('.cm-line').nth(0)).toHaveClass(/cm-error-line/);
});
