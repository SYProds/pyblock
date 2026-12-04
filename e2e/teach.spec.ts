import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { Block } from '../src/shared/blocks';
import { S, TABLES } from '../src/ui/strings';
import { runCode, setCode } from './helpers';

const lines = (page: Page) => page.locator('.cm-line').allTextContents();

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
});

const tapChip = (page: Page, chip: string) => page.locator('#chips button', { hasText: chip }).click();
/** Puts the cursor after the first n characters of the code, the way a kid tapping there would. */
async function cursorAt(page: Page, n: number) {
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+Home');
  for (let i = 0; i < n; i++) await page.keyboard.press('ArrowRight');
}

/** Puts the cursor at the end of line n (1-based), the way a kid tapping there would (End would stop at the end of a wrapped row). */
const endOf = async (page: Page, n: number) => cursorAt(page, (await lines(page)).slice(0, n).join('\n').length);

test('a value chip waits for the kid to place the cursor, then swaps the string there (level 1)', async ({ page }) => {
  await page.goto('/?level=1');
  await tapChip(page, '"forward"');
  expect(await lines(page)).toEqual(['bot.move("back")', '']); // nothing went in
  await expect(page.locator('#tip')).toContainText(S.ui.chipWhereWord('"forward"', '"back"'));
  await cursorAt(page, 'bot.move("ba'.length);
  await tapChip(page, '"forward"');
  expect(await lines(page)).toEqual(['bot.move("forward")', '']);
  await expect(page.locator('#tip')).not.toContainText(S.ui.chipWhereWord('"forward"', '"back"'));
  // The end of the line works too: its one string is swapped.
  await setCode(page, 'bot.move("back")');
  await endOf(page, 1);
  await tapChip(page, '"forward"');
  expect(await lines(page)).toEqual(['bot.move("forward")']);
});

test('word chips: != swaps the line\'s == from the line end (level 8), a colour joins the list from after the ] (level 10)', async ({ page }) => {
  await page.goto('/?level=8');
  await endOf(page, 1);
  await tapChip(page, '!=');
  expect(await lines(page)).toEqual(['while bot.look() != "brick":', '    bot.move()', '']);
  await endOf(page, 3);
  await tapChip(page, 'while');
  await tapChip(page, '!=');
  expect((await lines(page)).at(-1)).toBe('while != '); // while and the operator stay apart
  await page.evaluate(() => (window as any).__pyblock.load(9)); // level 10
  await tapChip(page, '"yellow"');
  expect((await lines(page)).join('\n')).toBe(LEVELS[9].startCode); // no stray line
  await expect(page.locator('#tip')).toContainText(S.ui.chipWhereList('"orange"'));
  await cursorAt(page, 'colors = ["red", "orange"'.length);
  await tapChip(page, '"yellow"');
  expect((await lines(page))[0]).toBe('colors = ["red", "orange", "yellow"]');
  await endOf(page, 1);
  await tapChip(page, '"green"');
  expect((await lines(page))[0]).toBe('colors = ["red", "orange", "yellow", "green"]');
});

test('a line chip with no placed cursor puts nothing in and says to tap a line first (levels 2, 5)', async ({ page }) => {
  for (const id of [2, 5]) {
    await page.goto(`/?level=${id}`);
    await tapChip(page, LEVELS[id - 1].chips[0]);
    expect((await lines(page)).join('\n')).toBe(LEVELS[id - 1].startCode);
    await expect(page.locator('#tip')).toContainText(S.ui.chipWhereLine);
  }
  // Tapped on the loop line, the for chip takes its place (level 5).
  await cursorAt(page, 'for i in ran'.length);
  await tapChip(page, 'for i in range(3):');
  expect((await lines(page))[0]).toBe('for i in range(3):');
  await expect(page.locator('#tip')).not.toContainText(S.ui.chipWhereLine);
});

test('level 7: else: then the plank line, with no cursor placed, makes code that solves the level', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pyblock.speed', '2'));
  await page.goto('/?level=7');
  await tapChip(page, 'else:');
  await tapChip(page, 'bot.place("plank", "down")');
  expect((await lines(page)).join('\n')).toBe(LEVELS[6].reference);
  await page.locator('#run').click();
  await expect(page.locator('#result-stars')).toHaveText('★★★', { timeout: 30_000 });
});

test('level 7: else: on an if that has its else already puts nothing in and says so; the next chip goes under that else: (D4)', async ({ page }) => {
  const ref = LEVELS[6].reference;
  await page.goto('/?level=7');
  await setCode(page, ref);
  await cursorAt(page, ref.indexOf('bot.dig()')); // in the if's body (review shot-053)
  await tapChip(page, 'else:');
  expect((await lines(page)).join('\n')).toBe(ref);
  await expect(page.locator('#tip')).toContainText(S.ui.elseExists);
  await tapChip(page, 'bot.place("plank", "down")'); // the cursor waits at the end of the else: line
  expect((await lines(page)).join('\n')).toBe(ref.replace('    else:\n', '    else:\n        bot.place("plank", "down")\n'));
});

test('level 12: the call chip is an example call whose meaning says so (D10)', async ({ page }) => {
  await page.goto('/?level=12');
  await expect(page.locator('#chips button')).toHaveText(LEVELS[11].chips);
  await endOf(page, 6); // after bridge("red", 3)
  await tapChip(page, 'bridge("green", 4)');
  expect((await lines(page))[6]).toBe('bridge("green", 4)');
  await expect(page.locator('#tip')).toContainText(TABLES.ko.chips['bridge("green", 4)']);
  expect(TABLES.ko.chips['bridge("green", 4)']).toContain('(값은 예시예요. 필요한 만큼 바꿔요.)');
});

test('on a phone the console hides until the first run, so level 11\'s start code shows whole; taller code scrolls to its last line (D2)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=11');
  const code = () => page.evaluate(() => {
    const sc = document.querySelector('.cm-scroller')!.getBoundingClientRect(), l = [...document.querySelectorAll('.cm-line')].filter((e) => e.textContent!.trim());
    return { first: l[0].getBoundingClientRect().top >= sc.top - 1, last: l.at(-1)!.getBoundingClientRect().bottom <= sc.bottom + 1 };
  });
  await expect(page.locator('#console')).toBeHidden();
  expect(await code()).toEqual({ first: true, last: true });
  await page.locator('#run').click();
  await expect(page.locator('#console')).toBeVisible();
  // A shorter screen: the start code is taller than the editor, and the level opens on its last line, pillar().
  await page.setViewportSize({ width: 390, height: 560 });
  await page.evaluate(() => (window as any).__pyblock.load(10));
  await expect(page.locator('#console')).toBeHidden();
  await page.waitForTimeout(300);
  expect(await code()).toEqual({ first: false, last: true });
});

for (const vp of [{ width: 390, height: 664 }, { width: 1280, height: 720 }])
  test(`chips at ${vp.width}x${vp.height}: at most two rows inside the screen on every level; on a phone 36 px tall, with 6 lines of code`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/');
    for (const [i, level] of LEVELS.entries()) {
      await page.evaluate((i) => (window as any).__pyblock.load(i), i);
      await expect(page.locator('#chips button')).toHaveCount(level.chips.length);
      const m = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#chips button')].map((e) => e.getBoundingClientRect()), c = document.getElementById('chips')!;
        const lineH = document.querySelector('.cm-line')!.getBoundingClientRect().height;
        return { rows: new Set(b.map((r) => Math.round(r.top))).size, inside: b.every((r) => r.left >= 0 && r.right <= innerWidth), over: c.scrollWidth - c.clientWidth, h: Math.min(...b.map((r) => r.height)), lines: document.querySelector('.cm-scroller')!.getBoundingClientRect().height / lineH };
      });
      expect(m.rows, `level ${level.id}`).toBeLessThanOrEqual(2);
      expect([m.inside, m.over], `level ${level.id}`).toEqual([true, 0]);
      if (vp.width < 760) {
        expect(m.h, `level ${level.id}`).toBeGreaterThanOrEqual(36);
        expect(m.lines, `level ${level.id}`).toBeGreaterThanOrEqual(6);
      }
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
  await expect(page.locator('#note')).toHaveText(S.ui.controls); // after the demo: how to look around
  expect(await page.evaluate(() => (window as any).__pyblock.world.get(2, 1, 5))).toBe(Block.Stone);
  await expect(page.locator('.cm-content')).toContainText(LEVELS[3].startCode.split('\n')[1]); // the kid's code is still the start code
});

test('one button stops a run or a demo, then puts the stage back to its start: world, bag and robot; the code stays (D11)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pyblock.speed', '2'));
  await page.goto('/?level=4');
  const stop = page.locator('#stop');
  const stage = () => page.evaluate(() => {
    const p = (window as any).__pyblock, { x: X, y: Y, z: Z } = p.runLevel.size, cells: number[] = [];
    for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) cells.push(p.world.get(x, y, z));
    return { shown: p.shown, inv: { ...p.inv }, cells };
  });
  await robotIs(page, 'ghost'); // the demo plays: ■ stops it
  await expect(stop).toHaveText(S.ui.stop);
  await expect(stop).toBeEnabled();
  await robotIs(page, 'solid');
  await expect(stop).toHaveText(S.ui.restart); // at the level start there is nothing to put back
  await expect(stop).toBeDisabled();
  const start = await stage();
  // After a run that places a plank and digs the wall, one press puts all of it back and closes the panel.
  await runCode(page, LEVELS[3].reference);
  await expect(page.locator('#result')).toBeVisible({ timeout: 30_000 });
  await expect(stop).toHaveText(S.ui.restart);
  await expect(stop).toBeEnabled();
  const end = await stage();
  expect(end.inv).toEqual({ plank: 0, stone: 1 });
  expect(end.cells).not.toEqual(start.cells);
  await stop.click();
  expect(await stage()).toEqual(start);
  await expect(page.locator('#result')).toBeHidden();
  await expect(stop).toBeDisabled();
  expect((await lines(page)).join('\n')).toBe(LEVELS[3].reference);
  // Stopped mid-run, the robot stays where it stopped; a second press puts it back.
  await runCode(page, 'for i in range(40):\n    bot.turn("left")');
  await page.waitForFunction(() => (window as any).__pyblock.shown.facing !== 0, null, { timeout: 10_000 });
  await expect(stop).toHaveText(S.ui.stop);
  await stop.click();
  await expect(page.locator('#console')).toContainText(S.ui.stopped);
  const stopped = await stage();
  expect(stopped.shown.facing).not.toBe(0);
  await page.waitForTimeout(400);
  expect(await stage()).toEqual(stopped);
  await expect(stop).toHaveText(S.ui.restart);
  await stop.click();
  expect(await stage()).toEqual(start);
  await expect(stop).toBeDisabled();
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

/**
 * The corners of the robot's cell (feet to head), the flag and every ghost box corner that are not in the free part of the 3D view:
 * 8 px inside the canvas and 8 px clear of the bands the overlays take across its top (tools, bag) and bottom (title, result, note).
 */
const hidden = (page: Page) => page.evaluate(() => {
  const p = (window as any).__pyblock, v = p.view, V = v.robot.position.constructor, c = v.canvas.getBoundingClientRect(), r = v.robot.position;
  const pts = Array.from({ length: 8 }, (_, i) => new V(r.x + (i & 1) - 0.5, r.y + ((i >> 1) & 1) * 1.2, r.z + (i >> 2) - 0.5));
  if (v.flag.visible) pts.push(v.flag.position.clone(), v.flag.position.clone().setY(v.flag.position.y + 1.4));
  for (const b of p.runLevel.goal.blocks ?? []) for (let i = 0; i < 8; i++) pts.push(new V(b.at.x + (i & 1), b.at.y + ((i >> 1) & 1), b.at.z + (i >> 2)));
  const free = { left: c.left + 8, right: c.right - 8, top: c.top + 8, bottom: c.bottom - 8 };
  const box = (id: string) => { const e = document.getElementById(id)!; return !e.hidden && e.offsetParent !== null ? e.getBoundingClientRect() : null; };
  for (const id of ['tools', 'inv']) free.top = Math.max(free.top, (box(id)?.bottom ?? -1e9) + 8);
  for (const id of ['title', 'result', 'note']) free.bottom = Math.min(free.bottom, (box(id)?.top ?? 1e9) - 8);
  return pts.filter((q) => {
    const s = v.worldToScreen(q), x = s && c.left + s.x, y = s && c.top + s.y;
    return !s || x < free.left || x > free.right || y < free.top || y > free.bottom;
  }).map((q) => `${q.x},${q.y},${q.z}`);
});

for (const vp of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }, { width: 390, height: 664 }, { width: 681, height: 402 }])
  test(`camera at ${vp.width}x${vp.height}: the robot's whole cell, the flag and the ghost boxes 8 px inside the free view, at the start and after the reference run, every level`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.addInitScript(() => localStorage.setItem('pyblock.speed', '2'));
    await page.setViewportSize(vp);
    for (const level of LEVELS) {
      await page.goto(`/?level=${level.id}`);
      if (level.demo) {
        await robotIs(page, 'ghost');
        await robotIs(page, 'solid');
      }
      await page.waitForTimeout(800); // the camera settles
      expect(await hidden(page), `level ${level.id} start`).toEqual([]);
      await runCode(page, level.reference);
      await expect(page.locator('#result')).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(800);
      expect(await hidden(page), `level ${level.id} end`).toEqual([]);
    }
  });

for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 664 }])
  test(`dragging the 3D view down looks from above, as the controls line says, with the robot, flag and ghosts in view (D3, ${vp.width}x${vp.height})`, async ({ page }) => {
    await page.setViewportSize(vp);
    expect(S.ui.controls).toContain('화면을 아래로 끌면 위에서 내려다봐요');
    expect(S.ui.controlsTouch).toContain('화면을 아래로 끌면 위에서 내려다봐요');
    for (const id of [3, 6, 11]) {
      await page.goto(`/?level=${id}`);
      if (LEVELS[id - 1].demo) {
        await robotIs(page, 'ghost');
        await robotIs(page, 'solid');
      }
      await expect(page.locator('#note')).toHaveText(S.ui.controls);
      const pitch = () => page.evaluate(() => (window as any).__pyblock.view.orbit.pitch);
      const before = await pitch(), b = (await page.locator('#world').boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.4); // below the tools
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.95, { steps: 10 });
      await page.mouse.up();
      expect(await pitch(), `level ${id}`).toBeGreaterThan(before + 0.4);
      await page.waitForTimeout(800); // the camera settles
      expect(await hidden(page), `level ${id}`).toEqual([]);
    }
  });

test('on a phone after a failed run the last console line is whole inside the console, and no row shows cut at its top (D9)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=11');
  await runCode(page, `${LEVELS[10].startCode}bot.move("forward", 2)\npillar()\n`); // run2p shot-142
  await expect(page.locator('#console > div')).toHaveCount(2, { timeout: 20_000 });
  await page.waitForTimeout(200);
  const m = await page.locator('#console').evaluate((c) => {
    const r = c.getBoundingClientRect(), last = c.lastElementChild!.getBoundingClientRect();
    const first = [...c.children].map((e) => e.getBoundingClientRect()).find((e) => e.bottom > r.top)!;
    return { box: [r.top, r.bottom], last: [last.top, last.bottom], above: r.top - first.top, row: parseFloat(getComputedStyle(c).lineHeight) };
  });
  expect(m.last[0]).toBeGreaterThanOrEqual(m.box[0]);
  expect(m.last[1]).toBeLessThanOrEqual(m.box[1]);
  const cut = Math.max(0, m.above) % m.row;
  expect(Math.min(cut, m.row - cut)).toBeLessThan(1); // the top edge falls between rows
});

test('a flat arrow on the ground points where the robot faces and turns with it', async ({ page }) => {
  await page.goto('/?level=2');
  const tip = () => page.evaluate(() => {
    const r = (window as any).__pyblock.view.robot, arrow = r.children.find((c: any) => c.geometry?.type === 'ShapeGeometry');
    const t = arrow.localToWorld(new r.position.constructor(0, 0.95, 0)).sub(r.position);
    return { x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100, z: Math.round(t.z * 100) / 100 };
  });
  expect(await tip()).toEqual({ x: 0, y: 0.03, z: -0.95 }); // facing north (-z), lying on the ground
  await runCode(page, 'bot.turn("right")');
  await page.waitForFunction(() => (window as any).__pyblock.shown.facing === 1, null, { timeout: 10_000 });
  await page.waitForTimeout(400);
  expect(await tip()).toEqual({ x: 0.95, y: 0.03, z: 0 }); // now east (+x)
});

test('the avatar fades while it stands between the camera and the robot', async ({ page }) => {
  await page.goto('/?level=1');
  const opacity = () => page.evaluate(() => { let o = 1; (window as any).__pyblock.view.avatar.traverse((m: any) => m.material && (o = Math.min(o, m.material.opacity))); return o; });
  await page.waitForTimeout(300);
  expect(await opacity()).toBe(1);
  await page.evaluate(() => {
    // On the ground just in front of the robot, its middle (0.7 up) on the line from the camera to the robot.
    const v = (window as any).__pyblock.view, r = v.robot.position.clone().setY(v.robot.position.y + 0.5), c = v.camera.position;
    const p = r.clone().lerp(c, 0.2 / (c.y - r.y));
    v.avatar.position.set(p.x, v.robot.position.y, p.z);
  });
  await page.waitForTimeout(200);
  expect(await opacity()).toBeLessThan(1);
});

test('how to look around shows at the first level start, then once more at the first touch of the 3D view', async ({ page }) => {
  await page.goto('/?level=1');
  await expect(page.locator('#note')).toHaveText(S.ui.controls);
  await expect(page.locator('#note')).toBeHidden({ timeout: 8_000 });
  await page.locator('#world').click({ position: { x: 100, y: 300 } });
  await expect(page.locator('#note')).toHaveText(S.ui.controls);
  await expect(page.locator('#note')).toBeHidden({ timeout: 8_000 });
  await page.locator('#world').click({ position: { x: 100, y: 300 } });
  await page.evaluate(() => (window as any).__pyblock.load(1)); // another level start
  await page.waitForTimeout(300);
  await expect(page.locator('#note')).toBeHidden();
});

test('a demo cut short by Run does not show the controls line over the run; the next level start shows it', async ({ page }) => {
  await page.goto('/?level=4');
  await robotIs(page, 'ghost');
  await page.locator('#run').click();
  await page.waitForTimeout(1500); // past the demo's 800 ms hold
  await expect(page.locator('#note')).toBeHidden();
  await page.evaluate(() => (window as any).__pyblock.load(1)); // level 2: no demo
  await expect(page.locator('#note')).toHaveText(S.ui.controls);
});

test('the avatar stays hidden until the kid presses a walk key, and hides again on a new level', async ({ page }) => {
  await page.goto('/?level=3');
  const shown = () => page.evaluate(() => (window as any).__pyblock.view.avatar.visible);
  await page.locator('#world').click({ position: { x: 100, y: 300 } });
  await page.waitForTimeout(200);
  expect(await shown()).toBe(false);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowUp');
  expect(await shown()).toBe(true);
  await page.evaluate(() => (window as any).__pyblock.load(3));
  expect(await shown()).toBe(false);
});

for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 664 }])
  test(`the lines for three stars show in the title chip before the first run, clear of the tools (${vp.width}x${vp.height})`, async ({ page }) => {
    await page.setViewportSize(vp);
    for (const id of [6, 12]) {
      await page.goto(`/?level=${id}`);
      await expect(page.locator('#title small')).toHaveText(S.ui.starGoal(LEVELS[id - 1].stars[0]));
      await expect(page.locator('#title small')).toBeVisible({ timeout: 15_000 }); // on a phone, once the demo and the controls line are done
      await expect(page.locator('#title small')).toBeInViewport({ ratio: 1 });
      expect(apart(await rect(page, '#title'), await rect(page, '#tools'))).toBe(true);
      expect((await rect(page, '#title')).height).toBeLessThanOrEqual(40); // one line
    }
  });

test('demos play at half speed, each one within about 8 s', async ({ page }) => {
  test.setTimeout(120_000);
  for (const level of LEVELS.filter((l) => l.demo)) {
    await page.goto(`/?level=${level.id}`);
    await robotIs(page, 'ghost');
    const t0 = Date.now();
    await robotIs(page, 'solid');
    const ms = Date.now() - t0;
    expect(ms, `level ${level.id}`).toBeLessThanOrEqual(8_500);
    if (level.id === 4) expect(ms).toBeGreaterThan(4_000); // 7 steps of 600 ms
  }
});

const rect = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; });
type Rect = Awaited<ReturnType<typeof rect>>;
const apart = (a: Rect, b: Rect) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;

test('the editor wraps level 10\'s long colour line instead of scrolling sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=10');
  await setCode(page, LEVELS[9].reference);
  const m = await page.evaluate(() => {
    const s = document.querySelector('.cm-scroller')!, l = document.querySelectorAll('.cm-line');
    return { wide: s.scrollWidth - s.clientWidth, first: l[0].getBoundingClientRect().height, second: l[1].getBoundingClientRect().height };
  });
  expect(m.wide).toBeLessThanOrEqual(1);
  expect(m.first).toBeGreaterThan(m.second * 1.5); // the colour list takes two rows
});

test('↺ puts the start code back on the second tap', async ({ page }) => {
  await page.goto('/?level=3');
  await setCode(page, 'bot.turn("left")');
  await page.locator('#reset').click();
  await expect(page.locator('#reset')).toContainText(S.ui.resetAsk);
  await expect(page.locator('.cm-content')).toHaveText('bot.turn("left")');
  await page.locator('#reset').click();
  expect((await page.locator('.cm-line').allTextContents()).join('\n')).toBe(LEVELS[2].startCode);
  // For a few seconds ↶ gets the kid's code back; typing ends that.
  await expect(page.locator('#reset')).toHaveText('↶');
  await page.locator('#reset').click();
  await expect(page.locator('.cm-content')).toHaveText('bot.turn("left")');
  await expect(page.locator('#reset')).toHaveText('↺');
  await page.locator('#reset').click();
  await page.locator('#reset').click();
  await expect(page.locator('#reset')).toHaveText('↶');
  await page.locator('.cm-content').click();
  await page.keyboard.type('x');
  await expect(page.locator('#reset')).toHaveText('↺');
  // A new level forgets a pending question.
  await page.locator('#reset').click();
  await expect(page.locator('#reset')).toContainText(S.ui.resetAsk);
  await page.evaluate(() => (window as any).__pyblock.load(3));
  await expect(page.locator('#reset')).toHaveText('↺');
});

test('a short portrait screen (keyboard open) stays stacked with a 3D view at least 120 px tall', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 380 });
  await page.goto('/?level=3');
  const [w, p] = await Promise.all([rect(page, '#world'), rect(page, '#panel')]);
  expect(w.height).toBeGreaterThanOrEqual(120);
  expect(w.width).toBe(390);
  expect(p.top).toBeGreaterThanOrEqual(w.bottom - 1);
});

test('on a phone the NPC box is two lines until tapped; a hint opens it whole until the next run', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=7');
  const rows = await page.locator('#goal').evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
  const box = await rect(page, '#npc');
  expect(box.height).toBeLessThanOrEqual(2 * rows + 24);
  for (let i = 0; i < 3; i++) await page.locator('#hint').click(); // the last hint ends with a line of code
  await expect(page.locator('#npc')).toHaveClass(/open/);
  await expect(page.locator('#tip')).toContainText('bot.place("plank", "down")');
  const m = await page.locator('#npc').evaluate((e) => ({ clipped: e.scrollHeight - e.clientHeight, tip: document.getElementById('tip')!.getBoundingClientRect().bottom, box: e.getBoundingClientRect().bottom }));
  expect(m.clipped).toBeLessThanOrEqual(1);
  expect(m.tip).toBeLessThanOrEqual(m.box);
  await expect(page.locator('#tip')).toBeInViewport({ ratio: 1 });
  await page.locator('#run').click();
  await expect(page.locator('#npc')).not.toHaveClass(/open/);
  expect((await rect(page, '#npc')).height).toBeLessThanOrEqual(2 * rows + 24);
});

test('on a phone a chip that puts nothing in opens the NPC box: its meaning first, then where to tap, all of it shown (D5)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=4');
  await tapChip(page, 'bot.dig()');
  await expect(page.locator('#npc')).toHaveClass(/open/);
  await expect(page.locator('#tip')).toHaveText(`bot.dig() → ${TABLES.ko.chips['bot.dig()']}\n${S.ui.chipWhereLine}`);
  const m = await page.locator('#npc').evaluate((e) => ({ clipped: e.scrollHeight - e.clientHeight, tip: document.getElementById('tip')!.getBoundingClientRect().bottom, box: e.getBoundingClientRect().bottom }));
  expect(m.clipped).toBeLessThanOrEqual(1);
  expect(m.tip).toBeLessThanOrEqual(m.box);
  // Once a line is tapped the chip goes in, and the box is two lines again.
  await endOf(page, 2);
  await tapChip(page, 'bot.dig()');
  await expect(page.locator('#npc')).not.toHaveClass(/open/);
  expect((await lines(page))[2]).toBe('bot.dig()');
});

test('the 💡 button on a 360 px phone shows its word in every language', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 664 });
  for (const lang of Object.keys(TABLES)) {
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator('#hint')).toHaveText(`💡 ${TABLES[lang as keyof typeof TABLES].ui.hint}`);
    const m = await page.evaluate(() => ['run', 'stop', 'hint'].map((id) => { const e = document.getElementById(id)!; return e.scrollWidth - e.clientWidth; }));
    expect(m, lang).toEqual([0, 0, 0]);
  }
});

test('a hint keeps the goal in view, and the third says it is the last', async ({ page }) => {
  await page.goto('/?level=2');
  for (let i = 0; i < 3; i++) await page.locator('#hint').click();
  await expect(page.locator('#goal')).toHaveText(TABLES.ko.levels[2].npc);
  await expect(page.locator('#tip')).toContainText(`3/3 — ${S.ui.lastHint}`);
  await expect(page.locator('#tip')).toContainText(TABLES.ko.levels[2].hints[2]);
});

for (const id of [10, 12])
  test(`level ${id} on a phone: the bag is one line of colour chips`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto(`/?level=${id}`);
    const m = await page.locator('#inv').evaluate((e) => ({ h: e.getBoundingClientRect().height, tops: new Set([...e.querySelectorAll('span')].map((s) => Math.round(s.getBoundingClientRect().top))).size, over: e.scrollWidth - e.clientWidth, n: e.querySelectorAll('i').length }));
    expect(m).toEqual({ h: m.h, tops: 1, over: 0, n: 6 });
    expect(m.h).toBeLessThanOrEqual(30);
  });

for (const vp of [{ width: 390, height: 664 }, { width: 681, height: 402 }])
  test(`at ${vp.width}x${vp.height} the success panel stays clear of the controls, and a failed run's bubble clear of the bag`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/?level=4');
    await runCode(page, 'bot.move("forward", 2)\nbot.place("plank", "down")\nbot.move("forward", 4)'); // bonks on the wall
    await expect(page.locator('#bubble')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(200);
    for (const sel of ['#inv', '#tools']) expect(apart(await rect(page, '#bubble'), await rect(page, sel)), sel).toBe(true);
    await runCode(page, LEVELS[3].reference);
    await expect(page.locator('#result')).toBeVisible({ timeout: 15_000 });
    expect(apart(await rect(page, '#result'), await rect(page, '#tools'))).toBe(true);
  });

test('on a phone the console shows the first line of its newest message', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=9');
  await runCode(page, `bot.say(${'x'.repeat(200)})`); // the error's English line, last, is taller than the console
  await expect(page.locator('#console .raw')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(300);
  expect(await page.locator('#console .raw').evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThan(await page.locator('#console').evaluate((e) => e.clientHeight));
  const m = await page.locator('#console').evaluate((c) => { const l = c.lastElementChild as HTMLElement; return { top: l.getBoundingClientRect().top, box: c.getBoundingClientRect().top }; });
  expect(m.top).toBeGreaterThanOrEqual(m.box);
});

/** Whether the robot's feet and head project inside the 3D view, at least 6 px apart (big enough to see). */
const robotInView = (page: Page) => page.evaluate(() => {
  const v = (window as any).__pyblock.view, r = v.robot.position, W = v.canvas.clientWidth, H = v.canvas.clientHeight;
  const [a, b] = [0, 1].map((dy) => v.worldToScreen(r.clone().setY(r.y + dy)));
  return [a, b].every((q) => !!q && q.x >= 0 && q.x <= W && q.y >= 0 && q.y <= H) && Math.hypot(a.x - b.x, a.y - b.y) >= 6;
});

for (const id of [4, 10])
  test(`level ${id} with a phone keyboard open (390x380): the robot stays in the small 3D view, with and without the result panel`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pyblock.speed', '2'));
    await page.setViewportSize({ width: 390, height: 380 });
    await page.goto(`/?level=${id}`);
    await expect(page.locator('#inv')).toBeHidden(); // the chips name the blocks
    await page.waitForTimeout(800);
    expect(await robotInView(page)).toBe(true);
    await runCode(page, LEVELS[id - 1].reference);
    await expect(page.locator('#result')).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    expect(await robotInView(page)).toBe(true);
  });

test('zoomed all the way out on a small phone, the camera stays in front of the fog', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 }); // a far framing to begin with
  await page.goto('/?level=7');
  await page.evaluate(() => ((window as any).__pyblock.view.orbit.dist = 20));
  await page.waitForTimeout(1500);
  // From the camera to the middle of what it frames: the robot's cell and the flag.
  const d = await page.evaluate(() => {
    const p = (window as any).__pyblock, v = p.view, r = v.robot.position, f = v.flag.position, V = r.constructor;
    const lo = new V(Math.min(r.x - 0.5, f.x), Math.min(r.y, f.y), Math.min(r.z - 0.5, f.z)), hi = new V(Math.max(r.x + 0.5, f.x), Math.max(r.y + 1.2, f.y + 1.4), Math.max(r.z + 0.5, f.z));
    return v.camera.position.distanceTo(lo.add(hi).multiplyScalar(0.5));
  });
  expect(d).toBeLessThan(38.5); // the fog starts at 40
});

test('on a phone the ▾ follows the width of the NPC box, and a new level closes the box', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 664 });
  await page.goto('/?level=11');
  await expect(page.locator('#npc')).toHaveClass(/more/); // three lines at this width
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(page.locator('#npc')).not.toHaveClass(/more/);
  await page.locator('#npc').click();
  await expect(page.locator('#npc')).toHaveClass(/open/);
  await page.evaluate(() => (window as any).__pyblock.load(9));
  await expect(page.locator('#npc')).not.toHaveClass(/open/);
});
