import { afterEach, expect, test } from 'bun:test';
import { toPyError } from '../src/python/errors';
import { LANGS, pickLang, S, setLang, TABLES, type Lang } from '../src/ui/strings';

afterEach(() => setLang('ko'));

/** Every leaf of a table: strings as they are, functions called with sample arguments. */
function leaves(o: any, path = ''): [string, string][] {
  return Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'string' ? [[path + k, v] as [string, string]]
    : typeof v === 'function' ? [[path + k, (v as Function)('X', 'Y')] as [string, string]]
    : leaves(v, `${path}${k}.`));
}

const ko = leaves(TABLES.ko).map(([k]) => k);

for (const lang of Object.keys(LANGS) as Lang[]) {
  test(`${lang}: has every string the Korean table has, each non-empty`, () => {
    const l = leaves(TABLES[lang]);
    expect(l.map(([k]) => k)).toEqual(ko);
    for (const [k, v] of l) expect(v.trim().length, k).toBeGreaterThan(0);
  });
  if (lang !== 'ko')
    test(`${lang}: contains no Korean left untranslated`, () => {
      for (const [k, v] of leaves(TABLES[lang])) expect(v, k).not.toMatch(/[가-힣]/);
    });
}

test('kid-facing text uses no word that no level teaches (매개변수 only where level 12 explains it)', () => {
  for (const [lang, t] of Object.entries(TABLES)) for (const [k, v] of leaves(t)) expect(v, `${lang} ${k}`).not.toMatch(/f-string|딕셔너리|dictionary|diccionario|dictionnaire|辞書|字典/i);
  for (const [k, v] of leaves(TABLES.ko)) if (!/^(levels\.12\.|chips\.)/.test(k)) expect(v, k).not.toContain('매개변수');
  expect(TABLES.ko.levels[7].npc).not.toContain('계단');
});

test('NPC lines stay short enough for a 390px phone bubble', () => {
  for (const lang of Object.keys(LANGS) as Lang[])
    for (const [id, l] of Object.entries(TABLES[lang].levels))
      expect([...l.npc].length, `${lang} level ${id}`).toBeLessThanOrEqual(['ja', 'zh', 'ko'].includes(lang) ? 70 : 130);
});

test('pickLang: URL first, then the saved choice, then the browser, then English', () => {
  expect(pickLang('?lang=ja', 'fr', ['ko-KR'])).toBe('ja');
  expect(pickLang('?lang=xx', 'fr', ['ko-KR'])).toBe('fr');
  expect(pickLang('', null, ['zh-CN', 'en'])).toBe('zh');
  expect(pickLang('', null, ['pt-BR', 'es-MX'])).toBe('es');
  expect(pickLang('', null, ['pt-BR'])).toBe('en');
  expect(pickLang('', 'bogus', ['ko'])).toBe('ko');
});

test('setLang switches every message, including Python error explanations', () => {
  setLang('en');
  expect(S.ui.run).toBe('▶ Run');
  expect(toPyError('ZeroDivisionError', 'Traceback\n  File "user.py", line 1\nZeroDivisionError: divide by zero').ko).toBe("You can't divide by 0.");
});
