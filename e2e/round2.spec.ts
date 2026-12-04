import { expect, test, type Page } from '@playwright/test';
import { S } from '../src/ui/strings';
import { runCode, setCode } from './helpers';

const orbit = (page: Page) => page.evaluate(() => ({ ...(window as any).__pyblock.view.orbit }));
const centerOf = async (page: Page, sel: string) => { const b = (await page.locator(sel).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };


test('Tab indents by 4 spaces inside the editor and Enter after a colon indents 4', async ({ page }) => {
  await page.goto('/');
  await setCode(page, '');
  await page.keyboard.type('for i in range(2):');
  await page.keyboard.press('Enter');
  await page.keyboard.type('x = 1');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('y = 2');
  const text = (await page.locator('.cm-line').allInnerTexts()).join('\n');
  expect(text).toBe('for i in range(2):\n    x = 1\n    y = 2');
});

test('curly quotes from phone keyboards become straight quotes', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText('bot.move(“forward”)');
  await expect(page.locator('.cm-content')).toHaveText('bot.move("forward")');
});

test('an unclosed bracket marks the line it is on, not the blank line after it', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'bot.move("forward"\n');
  await expect(page.locator('.cm-line').nth(0)).toHaveClass(/cm-error-line/);
});

test('failure messages say why: passed the flag, or water ahead', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'bot.move("forward", 7)');
  await expect(page.locator('#console')).toContainText(S.ui.passedBy(1), { timeout: 10_000 });
  await page.goto('/?level=2');
  await runCode(page, 'bot.move("forward", 3)');
  await expect(page.locator('#console')).toContainText(S.ui.waterTurn(S.ui.dirs.right, 'right'), { timeout: 10_000 });
});

test('say text is kept in the console and the NPC reacts to success', async ({ page }) => {
  await page.goto('/?level=3');
  await runCode(page, 'bot.say("안녕")\nbot.move("forward", 6)');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#console')).toContainText('안녕');
  await expect(page.locator('#npc')).toHaveText(S.ui.npcSuccess);
});

test('a horizontal trackpad swipe does not zoom, and a released drag does not keep orbiting', async ({ page }) => {
  await page.goto('/');
  const m = await centerOf(page, '#world');
  await page.mouse.move(m.x, m.y);
  const d0 = (await orbit(page)).dist;
  await page.mouse.wheel(150, 0);
  expect((await orbit(page)).dist).toBe(d0);
  await page.mouse.down();
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 10, buttons: 0, pointerType: 'mouse' })));
  const y0 = (await orbit(page)).yaw;
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 10, buttons: 0, pointerType: 'mouse' })));
  expect((await orbit(page)).yaw).toBe(y0);
  await page.mouse.up();
});

test('Space activates a focused Run button', async ({ page }) => {
  await page.goto('/');
  await setCode(page, 'bot.move("forward")');
  await page.locator('#run').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
});

test('after a click on Run, Stop or 💡, Space goes to the world; a key press keeps the focus', async ({ page }) => {
  await page.goto('/');
  await setCode(page, 'bot.move("forward")');
  await page.locator('#run').click();
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => { (window as any).__last = (window as any).__pyblock.lastResult; });
  await page.keyboard.press('Space');
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as any).__pyblock.lastResult === (window as any).__last)).toBe(true);
  await expect(page.locator('#result')).toBeVisible();
  for (const id of ['#run', '#stop', '#hint']) { // #stop: ⏪ after the run, the stage goes back to its start
    if (id !== '#run') await page.locator(id).click();
    await expect(page.locator(id)).not.toBeFocused();
  }
  await page.keyboard.press('Space'); // the world, not 💡 again
  await expect(page.locator('#npc')).toContainText('1/3');
  await page.locator('#hint').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#npc')).toContainText('2/3');
  await expect(page.locator('#hint')).toBeFocused();
});
