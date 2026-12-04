import { expect, test } from '@playwright/test';
import { S } from '../src/ui/strings';
import { runCode } from './helpers';

test('an error reported past the last line marks the last line', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'bot.move(\nbot.turn("left")');
  await expect(page.locator('.cm-line').nth(1)).toHaveClass(/cm-error-line/);
});

test('a long finite program still shows its output and names the limit', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'for i in range(3000):\n    print(i)');
  await expect(page.locator('#console .err')).toContainText('2,000', { timeout: 5_000 });
  await expect(page.locator('#console')).toContainText('1999');
});

test('running empty code tells the kid what to do', async ({ page }) => {
  await page.goto('/');
  await runCode(page, '');
  await expect(page.locator('#console')).toContainText(S.ui.empty);
});

test('a narrow window stacks the panel under a usable 3D view', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 800 });
  await page.goto('/');
  const box = await page.locator('#world').boundingBox();
  expect(box!.width).toBeGreaterThan(400);
  expect(box!.height).toBeGreaterThan(200);
});

test('the camera never sinks into the water when the avatar falls', async ({ page }) => {
  await page.goto('/?level=3');
  await page.waitForTimeout(500);
  await page.evaluate(() => (window as any).__pyblock.view.avatar.position.set(0.5, -6, 0.5));
  await page.waitForTimeout(150);
  const y = await page.evaluate(() => (window as any).__pyblock.view.camera.position.y);
  expect(y).toBeGreaterThanOrEqual(1.2);
});

test('the success panel does not cover the robot on a small laptop screen', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto('/');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(400);
  const robot = await page.evaluate(() => { const v = (window as any).__pyblock.view; const r = v.canvas.getBoundingClientRect(); const p = v.worldToScreen(v.robot.position.clone().setY(v.robot.position.y + 0.5)); return { x: r.left + p.x, y: r.top + p.y }; });
  const box = (await page.locator('#result').boundingBox())!;
  const inside = robot.x > box.x && robot.x < box.x + box.width && robot.y > box.y && robot.y < box.y + box.height;
  expect(inside).toBe(false);
});
