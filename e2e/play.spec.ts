import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { S } from '../src/ui/strings';
import { runCode, setCode, watch } from './helpers';

type Pos = { x: number; y: number; z: number };
const avatarPos = (page: Page) => page.evaluate<Pos>(() => { const p = (window as any).__pyblock.view.avatar.position; return { x: p.x, y: p.y, z: p.z }; });
const shownPos = (page: Page) => page.evaluate<Pos>(() => ({ ...(window as any).__pyblock.shown.pos }));

test.use({ deviceScaleFactor: 2 });

test('levels 1 to 3 can be played through with their reference solutions', async ({ page }) => {
  test.setTimeout(60_000); // three replays at 2x pixel density took 28-30 s
  const w = watch(page);
  await page.goto('/');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/level1.png' });
  for (const [i, level] of LEVELS.slice(0, 3).entries()) {
    await expect(page.locator('#title')).toContainText(S.ui.level(level.id, S.levels[level.id].title));
    await runCode(page, level.reference);
    await expect(page.locator('#result')).toBeVisible({ timeout: 15_000 });
    if (i === 0) await page.screenshot({ path: 'test-results/level1-success.png' });
    await page.locator('#next').click();
  }
  // Levels 4 to 12 and the last-level message: e2e/phase2.spec.ts
  await expect(page.locator('#title')).toContainText(S.ui.level(4, S.levels[4].title));
  expect(w.errors).toEqual([]);
});

test('pressing run during a replay restarts the robot from the start', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'bot.move("forward", 6)');
  await expect.poll(() => shownPos(page).then((p) => p.z), { timeout: 5_000 }).toBeLessThan(8);
  await page.locator('#run').click();
  const start = LEVELS[2].bot.pos;
  expect(await shownPos(page)).toEqual(start);
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  const robots = await page.evaluate(() => (window as any).__pyblock.view.scene.children.filter((c: any) => c.userData.body).length);
  expect(robots).toBe(1);
});

test('typing in the editor never moves the avatar, but keys on the world do', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(300);
  const before = await avatarPos(page);
  await setCode(page, '');
  await page.keyboard.type('wasd ');
  await page.waitForTimeout(300);
  expect(await avatarPos(page)).toEqual(before);
  await expect(page.locator('.cm-content')).toContainText('wasd');
  await page.locator('#world').click({ position: { x: 100, y: 100 } });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  const after = await avatarPos(page);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.5);
});

test('frame time stays reasonable (headless, informational)', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(500);
  const ms = await page.evaluate(() => new Promise<number>((done) => {
    let n = 0; const t0 = performance.now();
    const f = () => (++n === 60 ? done((performance.now() - t0) / 60) : requestAnimationFrame(f));
    requestAnimationFrame(f);
  }));
  console.log(`average frame time: ${ms.toFixed(1)} ms`);
  if (ms >= 33) console.warn('frame time above 33 ms in headless chromium');
});
