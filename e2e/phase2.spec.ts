import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { S } from '../src/ui/strings';
import { runCode, setCode, watch } from './helpers';

test('running empty code during a replay lets the replay finish', async ({ page }) => {
  const w = watch(page);
  await page.goto('/?level=3');
  await runCode(page, 'bot.move("forward", 6)');
  const start = await page.evaluate(() => (window as any).__pyblock.shown.pos);
  await page.waitForFunction((s) => { const p = (window as any).__pyblock.shown.pos; return p.x !== s.x || p.z !== s.z; }, start);
  await setCode(page, '');
  await page.locator('#run').click();
  // The replay keeps going and ends where the program left the robot.
  await page.waitForFunction(() => {
    const r = (window as any).__pyblock.lastResult, p = (window as any).__pyblock.shown.pos;
    return r && p.x === r.final.pos.x && p.z === r.final.pos.z;
  }, null, { timeout: 10_000 });
  expect(w.errors).toEqual([]);
});

test('running again does not grow GPU memory', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.cm-content')).toContainText('bot.move("back")');
  const geometries = () => page.evaluate(() => (window as any).__pyblock.view.renderer.info.memory.geometries as number);
  const runOnce = async (code: string) => {
    await page.evaluate(() => { (window as any).__last = (window as any).__pyblock.lastResult; });
    await runCode(page, code);
    await page.waitForFunction(() => (window as any).__pyblock.lastResult !== (window as any).__last);
    await page.waitForTimeout(500); // let the replay of that run finish
  };
  await runOnce('bot.move("back")');
  const first = await geometries();
  for (let i = 0; i < 4; i++) await runOnce('bot.move("back")');
  expect(await geometries()).toBe(first);
  // Level 1 has no block goal, so also drive the ghost path directly: the same ghosts again must not allocate.
  const ghosts = await page.evaluate(async () => {
    const v = (window as any).__pyblock.view;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    const goal = { blocks: [{ at: { x: 1, y: 1, z: 1 }, block: 1 }] };
    v.setGoal(goal); await frame(); await frame();
    const before = v.renderer.info.memory.geometries;
    for (let i = 0; i < 5; i++) { v.setGoal(goal); await frame(); }
    return [before, v.renderer.info.memory.geometries];
  });
  expect(ghosts[1]).toBe(ghosts[0]);
});

/** Runs the level's reference and waits for its result panel. */
async function solve(page: Page, code: string) {
  await page.evaluate(() => { (window as any).__last = (window as any).__pyblock.lastResult; });
  await runCode(page, code);
  await page.waitForFunction(() => (window as any).__pyblock.lastResult !== (window as any).__last);
  await expect(page.locator('#result')).toBeVisible({ timeout: 20_000 });
}

for (const id of [4, 10])
  test(`level ${id}: after the replay the page world is the world the worker judged`, async ({ page }) => {
    await page.goto(`/?level=${id}`);
    await solve(page, LEVELS[id - 1].reference);
    const diff = await page.evaluate(() => {
      const { world, lastResult } = (window as any).__pyblock, out: string[] = [];
      const { x: X, y: Y, z: Z } = world.size;
      for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++)
        if (world.get(x, y, z) !== lastResult.world.get(x, y, z)) out.push(`${x},${y},${z}`);
      return out;
    });
    expect(diff).toEqual([]);
  });

test('level 8: every run shows the robot where the worker left it, whichever variant it picked', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?level=8');
  for (let i = 0; i < 5; i++) {
    await solve(page, LEVELS[7].reference);
    const { final, shown, success } = await page.evaluate(() => {
      const p = (window as any).__pyblock;
      return { final: p.lastResult.final, shown: p.shown, success: p.lastResult.success };
    });
    expect(success).toBe(true);
    expect(shown).toEqual(final);
  }
});

test('levels 4 to 12 can be played through with their reference solutions', async ({ page }) => {
  test.setTimeout(180_000);
  const w = watch(page);
  await page.goto('/?level=4');
  for (const level of LEVELS.slice(3)) {
    await expect(page.locator('#title')).toHaveText(S.ui.level(level.id, S.levels[level.id].title));
    await solve(page, level.reference);
    await expect(page.locator('#result')).toContainText(S.ui.success);
    if (level !== LEVELS.at(-1)) await page.locator('#next').click();
  }
  await expect(page.locator('#result')).toContainText(S.ui.allDone);
  await expect(page.locator('#npc')).toHaveText(S.ui.npcAllDone);
  await expect(page.locator('#next')).toBeHidden();
  expect(w.errors).toEqual([]);
});

test('water ahead on a level with blocks to place says to fill it, not to stop', async ({ page }) => {
  await page.goto('/?level=5');
  await runCode(page, 'bot.move("forward", 3)');
  await expect(page.locator('#console')).toContainText(S.ui.waterPlace('plank'), { timeout: 10_000 });
});
