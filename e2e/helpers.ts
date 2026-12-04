import { expect, type Page } from '@playwright/test';

/** Collects console errors, page errors and every requested URL. */
export function watch(page: Page) {
  const errors: string[] = [], urls: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => urls.push(r.url()));
  return { errors, urls };
}

/** Replaces the editor text the way a paste would (no auto-indent). */
export async function setCode(page: Page, code: string) {
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
  await expect(page.locator('.cm-content')).toContainText(code.split('\n')[0]);
}

export async function runCode(page: Page, code: string) {
  await setCode(page, code);
  await page.locator('#run').click();
}
