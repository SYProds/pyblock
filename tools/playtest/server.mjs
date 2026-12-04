// A kid's hands and eyes on the game: one browser kept open, commands over local HTTP.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const [url, mode = 'desktop', port = '4299', dir = '.'] = process.argv.slice(2);
const b = await chromium.launch();
const { defaultBrowserType, ...ip } = devices['iPhone 17 Pro'];
const ctx = await b.newContext(mode === 'phone' ? { ...ip, viewport: { width: 390, height: 664 }, locale: 'ko-KR' } : { viewport: { width: 1280, height: 720 }, locale: 'ko-KR' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
await page.goto(url);
let n = 0;
const settle = async (ms = 25000) => {
  const t0 = Date.now();
  await page.waitForTimeout(400);
  while (Date.now() - t0 < ms && (await page.evaluate(() => window.__pyblock?.replayer?.playing))) await page.waitForTimeout(200);
  await page.waitForTimeout(700);
};
const txt = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden || e.offsetParent === null && getComputedStyle(e).position !== 'fixed') return ''; return e.innerText.trim(); }, sel);
async function look(label) {
  const f = `${dir}/shot-${String(++n).padStart(3, '0')}-${label}.png`;
  await page.screenshot({ path: f });
  const code = await page.evaluate(() => [...document.querySelectorAll('.cm-line')].map((l, i) => `${String(i + 1).padStart(2)}| ${l.innerText}`).join('\n'));
  const chips = await page.evaluate(() => [...document.querySelectorAll('#chips button')].map((c, i) => `[${i + 1}] ${c.innerText}`).join('  '));
  const lvl = await page.evaluate(() => { const s = document.getElementById('levelpick'); return s ? [...s.options].map((o) => (o.selected ? '>' : ' ') + o.text + (o.disabled ? ' (잠김)' : '')).join(' | ') : ''; });
  const out = [
    `screenshot: ${f}`,
    `레벨 선택: ${lvl}`,
    `제목: ${await txt('#title')}`,
    `알림(3D 화면 위): ${await txt('#note')}`,
    `가방: ${await txt('#inv')}`,
    `안내(NPC): ${await txt('#npc')}`,
    `칩(누르면 코드가 들어가요): ${chips}`,
    `편집기 코드:\n${code}`,
    `콘솔: ${await txt('#console')}`,
    `로봇 말풍선: ${await txt('#bubble')}`,
    `결과 창: ${await txt('#result')}`,
    `버튼: ${await txt('#buttons')}`,
  ];
  if (errors.length) out.push(`(page errors: ${errors.splice(0).join(' / ')})`);
  return out.join('\n');
}
const phone = mode === 'phone';
const focused = () => page.evaluate(() => !!document.activeElement?.closest('#editor'));
const NOFOCUS = '(키보드로 친 글자가 아무 데도 안 들어갔어요. 코드 칸이 선택되어 있지 않아요. cursor로 자리를 먼저 눌러요.)';
const tap = (loc) => (phone ? loc.tap() : loc.click());
const tapAt = (x, y) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
const cmds = {
  async look() { return look('look'); },
  async wait(q) { await page.waitForTimeout(Number(q.ms || 3000)); await settle(); return look('wait'); },
  // Typing goes where the cursor is, like a real keyboard: no click first. Nothing happens when the code is not selected.
  async type(q) { if (!(await focused())) return NOFOCUS; await page.keyboard.type(q.text, { delay: 25 }); await page.waitForTimeout(200); return look('type'); },
  async key(q) { if (!(await focused())) return NOFOCUS; await page.keyboard.press(q.k); await page.waitForTimeout(200); return look('key'); },
  async peek(q) { await page.waitForTimeout(Number(q.ms || 1000)); return look('peek'); },
  async run() { await tap(page.locator('#run')); await settle(); return look('run'); },
  async stop() { await tap(page.locator('#stop')); await page.waitForTimeout(500); return look('stop'); },
  async hint() { await tap(page.locator('#hint')); await page.waitForTimeout(400); await settle(); return look('hint'); },
  async chip(q) { await tap(page.locator('#chips button').nth(Number(q.n) - 1)); await page.waitForTimeout(400); return look('chip'); },
  async reset() { await tap(page.locator('#reset')); await page.waitForTimeout(300); const r = await look('reset1'); return r; },
  async next() { await tap(page.locator('#next')); await page.waitForTimeout(500); await settle(); return look('next'); },
  async close() { await tap(page.locator('#close')); await page.waitForTimeout(300); return look('close'); },
  async pick(q) { await page.selectOption('#levelpick', { index: Number(q.n) - 1 }); await page.waitForTimeout(500); await settle(); return look('pick'); },
  async drag(q) {
    const c = await page.locator('#world').boundingBox();
    const x = c.x + c.width / 2, y = c.y + c.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + Number(q.dx || 100), y + Number(q.dy || 0), { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(400); return look('drag');
  },
  async zoom(q) {
    const c = await page.locator('#world').boundingBox();
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.wheel(0, Number(q.dy || -300)); await page.waitForTimeout(500); return look('zoom');
  },
  async walk(q) { await page.locator('#world').click(); await page.keyboard.down(q.k || 'w'); await page.waitForTimeout(Number(q.ms || 600)); await page.keyboard.up(q.k || 'w'); await page.waitForTimeout(300); return look('walk'); },
  async cursor(q) {
    // Tap in the code at line L, column C (1-based; C past the end = end of line), like a kid placing the cursor.
    const pt = await page.evaluate(({ L, C }) => {
      const line = document.querySelectorAll('.cm-line')[L - 1];
      if (!line) return null;
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      let left = C - 1, node, r = document.createRange();
      while ((node = walker.nextNode())) {
        if (left <= node.length) { r.setStart(node, Math.min(left, node.length)); r.collapse(true); const b = r.getBoundingClientRect(); return { x: b.left + 1, y: b.top + b.height / 2 }; }
        left -= node.length;
      }
      const b = line.getBoundingClientRect(); return { x: b.right - 2, y: b.top + b.height / 2 };
    }, { L: Number(q.l), C: Number(q.c || 999) });
    if (!pt) return 'no such line';
    await tapAt(pt.x, pt.y); await page.waitForTimeout(200); return look('cursor');
  },
  async teacher() {
    // The teacher unlocks the next level for a kid who is stuck (1 star on the current one).
    await page.evaluate(() => { const i = window.__pyblock.levelIndex + 1; const p = JSON.parse(localStorage.getItem('pyblock.progress') || '{"stars":{}}'); p.stars[i] = Math.max(p.stars[i] || 0, 1); localStorage.setItem('pyblock.progress', JSON.stringify(p)); localStorage.setItem('pyblock.level', String(i + 1)); });
    await page.reload(); await settle(15000); return look('teacher');
  },
  async quit() { setTimeout(() => process.exit(0), 100); await b.close(); return 'bye'; },
};
await settle(15000);
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const q = Object.fromEntries(u.searchParams);
  const f = cmds[u.pathname.slice(1)];
  try { res.end(f ? await f(q) : 'commands: ' + Object.keys(cmds).join(', ')); } catch (e) { res.end('ERROR: ' + e.message); }
}).listen(Number(port), '127.0.0.1', () => console.log('ready on ' + port));
