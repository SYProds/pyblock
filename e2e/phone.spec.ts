import { devices, expect, test, type Page } from '@playwright/test';

const { defaultBrowserType: _, ...iphone } = devices['iPhone 17 Pro'];
test.use(iphone);
import { LEVELS } from '../src/levels';
import { S } from '../src/ui/strings';
import { runCode, setCode } from './helpers';

const orbit = (page: Page) => page.evaluate(() => ({ ...(window as any).__pyblock.view.orbit }));
const centerOf = async (page: Page, sel: string) => { const b = (await page.locator(sel).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

async function touchDrag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  const c = await page.context().newCDPSession(page);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= 10; i++) {
    await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (dx * i) / 10, y: from.y + (dy * i) / 10 }] });
    await page.waitForTimeout(16);
  }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}


  test('one-finger drag on the 3D view orbits the camera and does not scroll the page', async ({ page }) => {
    await page.goto('/?level=3');
    await page.waitForTimeout(400);
    const before = await orbit(page);
    await touchDrag(page, await centerOf(page, '#world'), 160, 0);
    const after = await orbit(page);
    expect(Math.abs(after.yaw - before.yaw)).toBeGreaterThan(0.8);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('pinch on the 3D view zooms the camera, not the page', async ({ page }) => {
    await page.goto('/?level=3');
    await page.waitForTimeout(400);
    const c = await page.context().newCDPSession(page);
    const m = await centerOf(page, '#world');
    const before = await orbit(page);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.x - 20, y: m.y, id: 0 }, { x: m.x + 20, y: m.y, id: 1 }] });
    for (let i = 1; i <= 10; i++) {
      await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: m.x - 20 - 8 * i, y: m.y, id: 0 }, { x: m.x + 20 + 8 * i, y: m.y, id: 1 }] });
      await page.waitForTimeout(16);
    }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect((await orbit(page)).dist).toBeLessThan(before.dist * 0.8);
    expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
  });

  for (const vp of [{ width: 402, height: 681 }, { width: 390, height: 664 }, { width: 681, height: 402 }]) {
    test(`everything fits without page scrolling at ${vp.width}x${vp.height}, even with long code`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/?level=3');
      // A long line too: it must scroll inside the editor, not widen the panel past the screen.
      await setCode(page, ['colors = ["red", "orange", "yellow", "green", "blue", "purple"]', ...Array.from({ length: 40 }, (_, i) => `x${i} = ${i}`)].join('\n'));
      const m = await page.evaluate(() => {
        const r = document.getElementById('run')!.getBoundingClientRect(), w = document.getElementById('world')!.getBoundingClientRect();
        const h = document.getElementById('hint')!.getBoundingClientRect(), stopRight = document.getElementById('stop')!.getBoundingClientRect().right;
        const sc = document.querySelector('.cm-scroller')!;
        const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect();
        const row = ['levelpick', 'lang', 'speed', 'sound'].map(rect);
        const all = ['run', 'stop', 'hint', ...['levelpick', 'lang', 'speed', 'sound']].map(rect);
        const disjoint = all.every((a, i) => all.every((b, j) => i >= j || a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5));
        const fits = all.every((b) => b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight);
        const inside = row.every((b) => b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= w.bottom);
        const apart = row.every((b, i) => i === 0 || b.left >= row[i - 1].right);
        return { disjoint, fits, inside, apart, stopRight, hintRight: h.right, rowTops: [r.top, h.top], runBottom: r.bottom, worldH: w.height, docH: document.documentElement.scrollHeight, scrolls: sc.scrollHeight > sc.clientHeight };
      });
      expect(m.runBottom).toBeLessThanOrEqual(vp.height);
      expect(m.stopRight).toBeLessThanOrEqual(vp.width);
      expect(m.hintRight).toBeLessThanOrEqual(vp.width);
      expect(m.rowTops[1]).toBe(m.rowTops[0]); // Run, Stop and 💡 on one row
      expect(m.inside).toBe(true); // level picker, language and speed fit on the 3D view, side by side
      expect(m.apart).toBe(true);
      expect(m.fits).toBe(true); // every control is on screen
      expect(m.disjoint).toBe(true);
      expect(m.docH).toBeLessThanOrEqual(vp.height + 1);
      expect(m.worldH).toBeGreaterThanOrEqual(150);
      expect(m.scrolls).toBe(true);
    });
  }

  test('the bag line on level 10 does not overlap the tools', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pyblock.progress', JSON.stringify({ stars: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 3])) })));
    for (const vp of [{ width: 402, height: 681 }, { width: 390, height: 664 }, { width: 681, height: 402 }]) {
      await page.setViewportSize(vp);
      await page.goto('/?level=10');
      await expect(page.locator('#inv')).toBeVisible();
      const [a, b] = await Promise.all(['#inv', '#tools'].map((q) => page.locator(q).boundingBox()));
      expect(a!.y + a!.height <= b!.y + 0.5 || b!.y + b!.height <= a!.y + 0.5 || a!.x + a!.width <= b!.x + 0.5 || b!.x + b!.width <= a!.x + 0.5).toBe(true);
    }
  });

  test('the success panel fits inside the phone screen', async ({ page }) => {
    await page.goto('/?level=3');
    await runCode(page, 'bot.move("forward", 6)');
    await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
    const b = (await page.locator('#result').boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('on touch devices the avatar is hidden', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => (window as any).__pyblock.view.avatar.visible)).toBe(false);
  });

  test('a long speech bubble wraps inside the 3D view, and the console keeps the whole text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto('/?level=7');
    await runCode(page, LEVELS[6].startCode);
    await expect(page.locator('#console')).not.toBeEmpty({ timeout: 15_000 });
    await page.waitForTimeout(150);
    const [b, s] = await Promise.all(['#bubble', '#stage'].map((q) => page.locator(q).boundingBox()));
    expect(b, 'bubble shown').not.toBeNull();
    expect([b!.x >= s!.x, b!.x + b!.width <= s!.x + s!.width, b!.y >= s!.y, b!.y + b!.height <= s!.y + s!.height]).toEqual([true, true, true, true]);
    const long = '가나다라마바사아자차'.repeat(20);
    await runCode(page, `bot.say("${long}")`);
    await expect(page.locator('#console')).toContainText(long, { timeout: 10_000 });
    const text = (await page.locator('#bubble').textContent())!;
    expect(text.length).toBeLessThanOrEqual(120);
    expect(text.endsWith('…')).toBe(true);
  });

  for (const id of [1, 12])
    test(`level ${id}: on a phone the success panel is one small row that leaves the robot in view and can be closed`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto(`/?level=${id}`);
      await runCode(page, LEVELS[id - 1].reference);
      await expect(page.locator('#result')).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(500); // the camera settles on the robot
      const box = (await page.locator('#result').boundingBox())!;
      expect(box.height).toBeLessThanOrEqual(72);
      const robot = await page.evaluate(() => {
        const v = (window as any).__pyblock.view, r = v.canvas.getBoundingClientRect(), p = v.robot.position;
        return [0, 0.5, 1].map((dy) => { const q = v.worldToScreen(p.clone().setY(p.y + dy)); return { x: r.left + q.x, y: r.top + q.y }; });
      });
      for (const p of robot) expect(p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height, JSON.stringify(p)).toBe(false);
      await page.getByRole('button', { name: S.ui.close }).click();
      await expect(page.locator('#result')).toBeHidden();
    });
