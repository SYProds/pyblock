import { expect, test } from '@playwright/test';
import { TABLES } from '../src/ui/strings';
import { runCode } from './helpers';

test('?lang=en shows English, including Python error explanations from the worker', async ({ page }) => {
  await page.goto('/?lang=en&level=2');
  await expect(page.locator('#run')).toHaveText(TABLES.en.ui.run);
  await expect(page.locator('#npc')).toHaveText(TABLES.en.levels[2].npc);
  await expect(page.locator('#title')).toContainText(TABLES.en.ui.level(2, TABLES.en.levels[2].title));
  await runCode(page, 'bot.move("right")');
  await expect(page.locator('#console .err')).toHaveText(TABLES.en.err.turnWord('right'));
});

test('a browser set to Japanese starts in Japanese', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'ja-JP' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('#run')).toHaveText(TABLES.ja.ui.run);
  await ctx.close();
});

test('the language picker switches right away and is remembered after reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#lang').selectOption('fr');
  await expect(page.locator('#run')).toHaveText(TABLES.fr.ui.run);
  await expect(page.locator('#npc')).toHaveText(TABLES.fr.levels[1].npc);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.reload();
  await expect(page.locator('#run')).toHaveText(TABLES.fr.ui.run);
  await page.locator('#lang').selectOption('zh');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toContainText(TABLES.zh.ui.success, { timeout: 10_000 });
});

test('switching language after a success keeps the success line in the NPC box', async ({ page }) => {
  await page.goto('/');
  await runCode(page, 'bot.move("forward")');
  await expect(page.locator('#result')).toBeVisible({ timeout: 10_000 });
  await page.locator('#lang').selectOption('en');
  await expect(page.locator('#npc')).toHaveText(TABLES.en.ui.npcSuccess);
});
