import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { Block } from '../src/shared/blocks';
import { S, TABLES } from '../src/ui/strings';
import { runCode, setCode } from './helpers';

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

/** The robot, the flag and every ghost box corner that is off the 3D view or under the controls, the bag, the title or the result panel. */
const hidden = (page: Page) => page.evaluate(() => {
  const p = (window as any).__pyblock, v = p.view, V = v.robot.position.constructor, c = v.canvas.getBoundingClientRect(), r = v.robot.position;
  const pts = [r.clone(), r.clone().setY(r.y + 1)];
  if (v.flag.visible) pts.push(v.flag.position.clone(), v.flag.position.clone().setY(v.flag.position.y + 1.4));
  for (const b of p.runLevel.goal.blocks ?? []) for (let i = 0; i < 8; i++) pts.push(new V(b.at.x + (i & 1), b.at.y + ((i >> 1) & 1), b.at.z + (i >> 2)));
  const covers = ['tools', 'inv', 'title', 'result'].map((id) => document.getElementById(id)!).filter((e) => !e.hidden).map((e) => e.getBoundingClientRect());
  return pts.filter((q) => {
    const s = v.worldToScreen(q), x = s && c.left + s.x, y = s && c.top + s.y;
    return !s || x < c.left || x > c.right || y < c.top || y > c.bottom || covers.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
  }).map((q) => `${q.x},${q.y},${q.z}`);
});

for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 664 }, { width: 681, height: 402 }])
  test(`camera at ${vp.width}x${vp.height}: robot, flag and ghost boxes in view and clear of the overlays, at the start and after the reference run, every level`, async ({ page }) => {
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

test('the first touch on the 3D view says how to look around, once', async ({ page }) => {
  await page.goto('/?level=1');
  await expect(page.locator('#note')).toBeHidden();
  await page.locator('#world').click({ position: { x: 100, y: 300 } });
  await expect(page.locator('#note')).toHaveText(S.ui.controls);
  await expect(page.locator('#note')).toBeHidden({ timeout: 8_000 });
  await page.locator('#world').click({ position: { x: 100, y: 300 } });
  await page.waitForTimeout(200);
  await expect(page.locator('#note')).toBeHidden();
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

test('on a phone the NPC box is two lines until tapped, and the editor shows at least 8 lines', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?level=11');
  await setCode(page, Array.from({ length: 12 }, (_, i) => `x${i} = ${i}`).join('\n'));
  await page.locator('#hint').click(); // a hint over the goal: more than two lines
  const lineH = await page.locator('.cm-line').first().evaluate((e) => e.getBoundingClientRect().height);
  const rows = await page.locator('#goal').evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
  const box = await rect(page, '#npc');
  expect(box.height).toBeLessThanOrEqual(2 * rows + 24);
  expect((await rect(page, '.cm-scroller')).height).toBeGreaterThanOrEqual(8 * lineH);
  await page.locator('#npc').click();
  await expect(page.locator('#tip')).toBeInViewport(); // the hint the kid asked for is what shows
  expect((await rect(page, '#npc')).height).toBeGreaterThan(box.height);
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
