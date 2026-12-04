import { en } from './i18n/en';
import { es } from './i18n/es';
import { fr } from './i18n/fr';
import { ja } from './i18n/ja';
import { ko } from './i18n/ko';
import { zh } from './i18n/zh';

/** Every on-screen sentence, in one table per language (spec §5.3). Python code and API names stay English. */
export type Strings = typeof ko;

/** Language names as each language writes itself, in the order the picker shows them. */
export const LANGS = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文', es: 'Español', fr: 'Français' } as const;
export type Lang = keyof typeof LANGS;
export const TABLES: Record<Lang, Strings> = { ko, en, ja, zh, es, fr };

const isLang = (l: string | null | undefined): l is Lang => !!l && l in LANGS;

/** The current table: a live binding, so modules that import S see language changes. */
export let S: Strings = ko;
export let lang: Lang = 'ko';

export function setLang(l: Lang) {
  lang = l;
  S = TABLES[l];
}

/** ?lang=xx, then the saved choice, then the first supported browser language, then English. */
export function pickLang(search: string, saved: string | null, browser: readonly string[]): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (isLang(q)) return q;
  if (isLang(saved)) return saved;
  for (const b of browser) {
    const base = b.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return 'en';
}
