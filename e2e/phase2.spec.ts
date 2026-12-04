import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { Block } from '../src/shared/blocks';
import { S, TABLES } from '../src/ui/strings';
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
    await expect(page.locator('#title')).toContainText(S.ui.level(level.id, S.levels[level.id].title));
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

/** Waits until every robot part is see-through ('ghost') or every part is solid ('solid'). */
const robotIs = (page: Page, want: 'ghost' | 'solid') =>
  page.waitForFunction((w) => {
    const o: number[] = [];
    (window as any).__pyblock.view.robot.traverse((m: any) => m.material && o.push(m.material.opacity));
    return w === 'ghost' ? o.every((v) => v < 1) : o.every((v) => v === 1);
  }, want, { timeout: 10_000 });

/** The robot has left its start cell while still see-through: the demo is mid-replay. */
const ghostMoved = (page: Page, z: number) =>
  page.waitForFunction((z) => {
    let ghost = true;
    (window as any).__pyblock.view.robot.traverse((m: any) => m.material && m.material.opacity === 1 && (ghost = false));
    return ghost && (window as any).__pyblock.shown.pos.z < z;
  }, z, { timeout: 10_000 });

const L5 = LEVELS[4];

test('entering a demo level plays its start code with a see-through robot, then puts everything back', async ({ page }) => {
  const w = watch(page);
  await page.goto('/?level=5');
  await ghostMoved(page, L5.bot.pos.z);
  await robotIs(page, 'solid');
  const after = await page.evaluate(() => { const p = (window as any).__pyblock; return { shown: p.shown, bridge: p.world.get(2, 0, 9), last: p.lastResult }; });
  expect(after.shown).toEqual(L5.bot);
  expect(after.bridge).toBe(Block.Water); // the demo's planks are gone
  // A demo is not a run: no result, no message, nothing recorded, and the start code stays for the kid to edit.
  expect(after.last).toBeNull();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#console')).toBeEmpty();
  await expect(page.locator('.cm-content')).toContainText('range(2)');
  expect(w.errors).toEqual([]);
});

test('the demo plays on the first entry to each level only, and again after a reload', async ({ page }) => {
  await page.goto('/?level=5');
  await robotIs(page, 'ghost');
  await robotIs(page, 'solid');
  const solidNow = () => page.evaluate(() => { let s = true; (window as any).__pyblock.view.robot.traverse((m: any) => m.material && m.material.opacity < 1 && (s = false)); return s; });
  await page.evaluate(() => (window as any).__pyblock.load(4)); // level 5 again
  expect(await solidNow()).toBe(true);
  await page.evaluate(() => (window as any).__pyblock.load(3)); // level 4 for the first time
  expect(await solidNow()).toBe(false);
  await page.reload();
  await robotIs(page, 'ghost');
});

test('💡 shows hints 1, 2 and 3 in order, then stays on 3; hint 2 replays the demo', async ({ page }) => {
  await page.goto('/?level=5');
  await robotIs(page, 'ghost');
  await robotIs(page, 'solid');
  const hints = TABLES.ko.levels[5].hints, npc = page.locator('#npc');
  await page.locator('#hint').click();
  await expect(npc).toContainText(hints[0]);
  await expect(npc).toContainText('1/3');
  await page.locator('#hint').click();
  await expect(npc).toContainText(hints[1]);
  await expect(npc).toContainText('2/3');
  await robotIs(page, 'ghost');
  await page.locator('#hint').click();
  await expect(npc).toContainText(hints[2]);
  await page.locator('#hint').click();
  await expect(npc).toContainText(hints[2]);
  await expect(npc).toContainText('3/3');
});

test('Run during the demo cancels it: one solid robot and a normal result', async ({ page }) => {
  const w = watch(page);
  await page.goto('/?level=5');
  await robotIs(page, 'ghost');
  await robotIs(page, 'solid');
  await setCode(page, L5.reference);
  await page.locator('#hint').click();
  await page.locator('#hint').click(); // hint 2 replays the demo
  await ghostMoved(page, L5.bot.pos.z);
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText(S.ui.success, { timeout: 20_000 });
  await page.waitForTimeout(300); // anything the cancelled demo might still do
  const end = await page.evaluate(() => {
    const p = (window as any).__pyblock, diff: string[] = [], o: number[] = [];
    p.view.robot.traverse((m: any) => m.material && o.push(m.material.opacity));
    const { x: X, y: Y, z: Z } = p.world.size;
    for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++)
      if (p.world.get(x, y, z) !== p.lastResult.world.get(x, y, z)) diff.push(`${x},${y},${z}`);
    return { robots: p.view.scene.children.filter((c: any) => c.userData.arms).length, solid: o.every((v) => v === 1), shown: p.shown, final: p.lastResult.final, diff };
  });
  expect(end.shown).toEqual(end.final);
  expect({ ...end, shown: 0, final: 0 }).toEqual({ robots: 1, solid: true, shown: 0, final: 0, diff: [] });
  expect(w.errors).toEqual([]);
});

test('Stop during the demo puts the robot back at the start, solid', async ({ page }) => {
  await page.goto('/?level=5');
  await ghostMoved(page, L5.bot.pos.z);
  await page.locator('#stop').click();
  await robotIs(page, 'solid');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => { const p = (window as any).__pyblock; return { shown: p.shown, bridge: p.world.get(2, 0, 9) }; });
  expect(after).toEqual({ shown: L5.bot, bridge: Block.Water });
});

test('a new level starts the hints from the beginning', async ({ page }) => {
  await page.goto('/?level=5');
  await page.locator('#hint').click();
  await page.locator('#hint').click();
  await solve(page, L5.reference);
  await expect(page.locator('#npc')).toHaveText(S.ui.npcSuccess);
  await page.locator('#next').click();
  await expect(page.locator('#npc')).toHaveText(TABLES.ko.levels[6].npc);
  await page.locator('#hint').click();
  await expect(page.locator('#npc')).toContainText(TABLES.ko.levels[6].hints[0]);
  await expect(page.locator('#npc')).toContainText('1/3');
});

test('a short program with a failed action earns 2 stars and the panel says why', async ({ page }) => {
  await page.goto('/?level=7');
  // No else: the blind plank fails on ore cells but still gets across.
  await solve(page, 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    bot.place("plank", "down")\n    bot.move()\nbot.move()');
  await expect(page.locator('#result-stars')).toHaveText('★★☆');
  await expect(page.locator('#result-msg')).toContainText(S.ui.cleanRun);
  await expect(page.locator('#result-msg')).not.toContainText(S.ui.moreStars(LEVELS[6].stars[0]));
});

test('a function named without () is told to add the brackets, on its line', async ({ page }) => {
  await page.goto('/?level=11');
  const code = LEVELS[10].startCode.replace('\npillar()\n', '\npillar\n');
  await runCode(page, code);
  await expect(page.locator('#console')).toContainText(S.ui.callParens('pillar'), { timeout: 10_000 });
  await expect(page.locator('.cm-line').nth(code.split('\n').indexOf('pillar'))).toHaveClass(/cm-error-line/);
});

test('💡 during a run shows only the hint; after a success, hint 2 keeps the result panel and plays no demo', async ({ page }) => {
  const w = watch(page);
  await page.goto('/?level=5');
  await robotIs(page, 'ghost');
  await robotIs(page, 'solid');
  await setCode(page, L5.reference);
  await page.locator('#run').click();
  await page.waitForFunction((z) => (window as any).__pyblock.shown.pos.z < z, L5.bot.pos.z, { timeout: 10_000 });
  await page.locator('#hint').click();
  await page.locator('#hint').click();
  await expect(page.locator('#npc')).toContainText(TABLES.ko.levels[5].hints[1]);
  await expect(page.locator('#result')).toContainText(S.ui.success, { timeout: 20_000 });
  expect(await page.evaluate(() => { let s = true; (window as any).__pyblock.view.robot.traverse((m: any) => m.material && m.material.opacity < 1 && (s = false)); return s; })).toBe(true);
  await page.locator('#hint').click();
  await page.locator('#hint').click(); // hint 2 again, nothing running, but the stars are showing: text only
  await expect(page.locator('#npc')).toContainText(TABLES.ko.levels[5].hints[1]);
  await page.waitForTimeout(1500); // a demo would have turned the robot see-through by now
  await expect(page.locator('#result')).toBeVisible();
  expect(await page.evaluate(() => { let s = true; (window as any).__pyblock.view.robot.traverse((m: any) => m.material && m.material.opacity < 1 && (s = false)); return s; })).toBe(true);
  expect(w.errors).toEqual([]);
});

const rotation = (page: Page) => page.evaluate(() => {
  const p = (window as any).__pyblock, r = p.view.robot;
  return { x: r.rotation.x, y: r.rotation.y, z: r.rotation.z, yaw: (-p.shown.facing * Math.PI) / 2, lift: r.position.y - p.shown.pos.y };
});

test('Stop in the middle of a turn or a bonk leaves the robot upright, facing the way it shows', async ({ page }) => {
  await page.goto('/?level=2');
  await runCode(page, 'for i in range(20):\n    bot.turn("left")');
  await page.waitForFunction(() => (window as any).__pyblock.shown.facing !== 0, null, { timeout: 10_000 });
  await page.waitForTimeout(120);
  await page.locator('#stop').click();
  await page.waitForTimeout(100);
  let r = await rotation(page);
  expect(r.y).toBeCloseTo(r.yaw, 5);
  await runCode(page, 'for i in range(20):\n    bot.move("back")'); // water behind: every step is a bonk
  await page.waitForFunction(() => (window as any).__pyblock.lastResult?.events.length === 20, null, { timeout: 10_000 });
  await page.waitForTimeout(450);
  await page.locator('#stop').click();
  await page.waitForTimeout(100);
  r = await rotation(page);
  expect([r.x, r.z, r.lift]).toEqual([0, 0, 0]);
  expect(r.y).toBeCloseTo(r.yaw, 5);
});

test('the ghost demo makes no sound, while a real run does', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any, start = AudioBufferSourceNode.prototype.start;
    w.__sounds = 0;
    AudioBufferSourceNode.prototype.start = function (...a: any[]) { w.__sounds++; return start.apply(this, a as any); };
  });
  await page.goto('/?level=5');
  await robotIs(page, 'ghost');
  await robotIs(page, 'solid');
  await page.locator('#hint').click(); // the first click also unlocks audio
  await page.locator('#hint').click(); // hint 2: the demo again, now that sound could play
  await ghostMoved(page, L5.bot.pos.z);
  await robotIs(page, 'solid');
  expect(await page.evaluate(() => (window as any).__sounds)).toBe(0);
  await runCode(page, L5.startCode);
  await page.waitForFunction(() => (window as any).__sounds > 0, null, { timeout: 10_000 });
});

for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 664 }])
  test(`level 11 at ${vp.width}x${vp.height}: all three pillar spots stay in view while the robot builds`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/?level=11');
    await runCode(page, LEVELS[10].reference);
    const spots = LEVELS[10].goal.blocks!.map((b) => b.at);
    const margins: number[] = [];
    await page.waitForTimeout(600); // the camera turns to the robot
    while (!(await page.locator('#result').isVisible())) {
      margins.push(await page.evaluate((spots) => {
        const v = (window as any).__pyblock.view, V = v.robot.position.constructor, W = v.canvas.clientWidth, H = v.canvas.clientHeight;
        let m = Infinity;
        for (const s of spots) for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) {
          const q = v.worldToScreen(new V(s.x + dx, s.y + dy, s.z + dz));
          m = Math.min(m, q ? Math.min(q.x, W - q.x, q.y, H - q.y) : -1);
        }
        return m;
      }, spots));
      await page.waitForTimeout(250);
    }
    expect(margins.length).toBeGreaterThan(3);
    expect(Math.min(...margins)).toBeGreaterThan(0);
  });
