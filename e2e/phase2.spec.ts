import { expect, test } from '@playwright/test';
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
