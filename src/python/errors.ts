import type { PyErrorInfo } from '../shared/types';
import { S } from '../ui/strings';

const BOT_METHODS = ['move', 'turn', 'say', 'place', 'dig', 'look', 'count'];
const EXAMPLE: Record<string, string> = { move: 'bot.move("forward")', turn: 'bot.turn("right")', say: 'bot.say("안녕")', place: 'bot.place("plank")', dig: 'bot.dig()', look: 'bot.look()', count: 'bot.count("plank")' };
const TURN_WORDS = ['left', 'right'];

/** Edits between two words; swapping two letters next to each other counts as one (optimal string alignment). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** Closest option within edit distance 2, else null. */
export function suggest(word: string, options: string[]): string | null {
  let best: string | null = null, bestD = 3;
  for (const o of options) {
    const dd = distance(word, o);
    if (dd < bestD) [best, bestD] = [o, dd];
  }
  return best;
}

const unquote = (s: string) => s.replace(/^'(.*)'$/, '$1');
const indent = (s: string) => s.length - s.trimStart().length;
// shortcut: triple-quoted strings across lines are not masked; mask them if kids' code ever uses them.
/** Each line without its strings and comments. */
const bareLines = (code: string) => code.split('\n').map((l) => l.replace(/'[^']*'|"[^"]*"/g, '""').split('#')[0]);

/** The first header line (for, if, else, while, def...) with no indented line under it, 1-based, up to line `upTo`. */
function noBody(code: string, upTo: number) {
  const lines = bareLines(code);
  const i = lines.findIndex((l, i) => {
    if (i >= upTo || !/^\s*(for|if|elif|else|while|def)\b.*:\s*$/.test(l)) return false;
    const next = lines.slice(i + 1).find((x) => x.trim());
    return next === undefined || indent(next) <= indent(l);
  });
  return i < 0 ? null : i + 1;
}

/** The first else: line with no if (or for, while, try) at its indent right above it, 1-based. */
function strayElse(code: string) {
  const lines = bareLines(code);
  const i = lines.findIndex((l, i) => {
    if (!/^\s*else\s*:/.test(l)) return false;
    let j = i - 1;
    while (j >= 0 && (!lines[j].trim() || indent(lines[j]) > indent(l))) j--;
    return j < 0 || indent(lines[j]) < indent(l) || !/^\s*(if|elif|for|while|try|except)\b/.test(lines[j]);
  });
  return i < 0 ? null : i + 1;
}

/** The first line where more ) or ] close than opened before: { line, br }. */
function extraClose(code: string) {
  const open: Record<string, number> = { ')': 0, ']': 0 };
  for (const [i, l] of bareLines(code).entries())
    for (const c of l) {
      if (c === '(' || c === '[') open[c === '(' ? ')' : ']']++;
      else if (c in open && --open[c] < 0) return { line: i + 1, br: c };
    }
  return null;
}

/** A call of a function inside its own def: { name, line } of the first one. */
export function selfCall(code: string) {
  const lines = bareLines(code);
  for (const [d, l] of lines.entries()) {
    const name = /^\s*def (\w+)\s*\(/.exec(l)?.[1];
    if (!name) continue;
    for (let i = d + 1; i < lines.length && (!lines[i].trim() || indent(lines[i]) > indent(l)); i++)
      if (new RegExp(`(?<![.\\w])${name}\\s*\\(`).test(lines[i])) return { name, line: i + 1 }; // bot.move() is not a call of def move
  }
  return null;
}

/**
 * Turns a MicroPython exception (type + traceback text) into a kid-friendly message; code is the program, for the line texts.
 * Inside a function, top is the line at the top level that called it (a recursion message already names both lines).
 */
export function toPyError(type: string, traceback: string, code = ''): PyErrorInfo {
  const e = explainError(type, traceback, code), top = Number(/File "user\.py", line (\d+), in <module>/.exec(traceback)?.[1]);
  return top && e.line && top !== e.line && type !== 'RuntimeError' ? { ...e, top } : e;
}

function explainError(type: string, traceback: string, code: string): PyErrorInfo {
  const frames = [...traceback.matchAll(/File "user\.py", line (\d+)(?:, in (\S+))?/g)];
  const line = frames.length ? Number(frames[frames.length - 1][1]) : null;
  const src = (n: number | null) => (n ? (code.split('\n')[n - 1] ?? '') : '');
  const bare = (n: number | null) => src(n).replace(/'[^']*'|"[^"]*"/g, '""').split('#')[0]; // without strings and comments
  const params = (fn: string) => code.match(new RegExp(`def ${fn}\\s*\\((.*?)\\)`))?.[1];
  const raw = traceback.trim().split('\n').pop() ?? '';
  const msg = raw.slice(raw.indexOf(':') + 1).trim();
  const own = (ko: string): PyErrorInfo => ({ type, line, ko, raw: '' });
  const py = (ko: string): PyErrorInfo => ({ type, line, ko, raw });
  /** An else: with no if to belong to, up to the error line: the line to delete. */
  const stray = () => {
    const n = strayElse(code);
    return n && n <= (line ?? Infinity) ? { ...py(S.err.strayElse(n)), line: n } : null;
  };

  switch (type) {
    case 'BotArgError': {
      // message format from bot_py: kind|given|opt1,opt2
      const [kind, ...rest] = msg.split('|');
      const opts = (rest.pop() ?? '').split(',').filter(Boolean);
      const given = rest.join('|');
      const sug = given.startsWith("'") ? suggest(unquote(given), opts) : null; // numbers, None... get no guess
      // A def's parameter in quotes is only text: show the line without the quotes (no guess at a similar name).
      const defParams = [...code.matchAll(/^\s*def \w+\s*\((.*?)\)/gm)].flatMap((m) => m[1].split(',').map((p) => p.split('=')[0].trim()));
      if (given.startsWith("'") && defParams.includes(unquote(given))) return own(S.err.paramQuoted(src(line).trim().replace(/(["'])(\w+)\1/g, (q, _, w) => (w === unquote(given) ? w : q))));
      if (kind === 'direction' && TURN_WORDS.includes(unquote(given))) return own(S.err.turnWord(unquote(given)));
      if (kind === 'direction') return own(given.startsWith("'") ? S.err.direction(given, sug) : S.err.directionNum(given));
      if (kind === 'side') return own(S.err.side(given, sug));
      if (kind === 'where') return own(S.err.where(given, sug));
      // ["orange" "yellow"] is one string to Python: a missing comma, not missing quotes.
      if (kind === 'block' && !sug && new RegExp(`^(${opts.join('|')}){2,}$`).test(unquote(given))) return own(S.err.missingComma(given));
      // A whole list where one name goes: name the list's variable for the for loop, as written on the line.
      if (kind === 'block' && /^[[(]/.test(given)) return own(S.err.blockList(bare(line).match(/\bbot\.\w+\(\s*(\w+)/)?.[1] ?? 'colors'));
      if (kind === 'block') return own(S.err.block(given, sug));
      if (kind === 'steps' && /^\d+\.\d+$/.test(given)) return own(S.err.stepsFloat(Math.max(1, Math.trunc(Number(given)))));
      if (kind === 'steps') return own(S.err.steps(given));
      if (kind === 'input') return own(S.err.input);
      return own(S.err.locked(given, opts.map((o) => `bot.${o}`).join(', ')));
    }
    case 'LoadError':
      return own(S.err.load);
    case 'TooManyActions':
      return own(S.err.tooMany);
    case 'Timeout':
      return own(S.err.tired);
    case 'NameError': {
      const name = msg.match(/'(.+?)'/)?.[1] ?? '?';
      if (EXAMPLE[name]) return py(S.err.noBotPrefix(EXAMPLE[name]));
      if (name === 'Bot' || name === 'BOT') return py(S.err.botCase);
      return py(S.err.NameError(name));
    }
    case 'AttributeError': {
      const m = msg.match(/'(.+?)' object has no attribute '(.+?)'/);
      if (!m) return py(S.err.other(type));
      if (m[1] !== 'Bot') return py(S.err.attr(m[1], m[2]));
      return py(TURN_WORDS.includes(m[2]) ? S.err.turnWord(m[2]) : S.err.botAttr(m[2], suggest(m[2], BOT_METHODS)));
    }
    case 'TypeError': {
      // MicroPython counts self, so 'move() takes 3 ... 4 were given' would confuse a kid: name the command instead.
      const bot = msg.match(/^(move|turn|say|place|dig|look|count)\(\) takes/);
      if (bot) return own(S.err.botArgs[bot[1]]);
      if (/unsupported types for __add__: '(str', 'int|int', 'str)'/.test(msg)) return py(S.err.strNum);
      const fn = msg.match(/^(\w+)\(\) takes (\d+) positional arguments but (\d+) were given/);
      if (fn) return py(+fn[2] ? S.err.argCount(fn[1], params(fn[1]) ?? '', +fn[2], +fn[3]) : S.err.argNone(fn[1]));
      // `for i in range(n)` with text in n, inside a function: the values of the call are likely swapped, so mark the call.
      const inner = frames[frames.length - 1]?.[2];
      if (/unsupported types for __lt__: '(int', 'str|str', 'int)'/.test(msg) && frames.length > 1 && inner && params(inner) !== undefined)
        return { ...py(S.err.argOrder(inner, params(inner)!)), line: Number(frames[frames.length - 2][1]) };
      return py(S.err.TypeError);
    }
    case 'SyntaxError': {
      // MicroPython points at the line after an unclosed bracket (or past the end): name the line that opened it, unless the
      // error line closes it (a list over two lines with a typo in its second line).
      const unclosed = (s: string) => [['(', ')'], ['[', ']']].find(([o, c]) => s.split(o).length > s.split(c).length)?.[1];
      for (const [n, b] of line ? [[line, bare(line)], [line - 1, bare(line - 1) + bare(line)]] as const : []) {
        const c = unclosed(b) && unclosed(bare(n));
        if (c) return { ...py(S.err.unclosed(n, c)), line: n };
      }
      const extra = extraClose(code);
      if (extra && extra.line <= (line ?? Infinity)) return { ...py(S.err.extraClose(extra.line, extra.br)), line: extra.line };
      if (/^\s*(for|if|elif|else|while|def)\b/.test(bare(line)) && !bare(line).includes(':')) return py(S.err.colon);
      const second = stray(); // before the no-body check: the else: before a second one has no body yet
      if (second) return second;
      const head = noBody(code, line ?? Infinity);
      if (head) return { ...py(S.err.noBody(head)), line: head };
      return py(S.err.SyntaxError);
    }
    case 'IndentationError':
      return stray() ?? py(S.err.IndentationError); // an else: indented under a line that is no if
    case 'ZeroDivisionError':
    case 'IndexError':
    case 'KeyError':
    case 'ImportError':
      return py(S.err[type]);
    case 'ValueError':
      return py(msg.includes('for integer') ? S.err.intConv : S.err.ValueError);
    case 'NotImplementedError':
      return py(msg.includes('slices with step') ? S.err.sliceStep : S.err.NotImplementedError);
    case 'RuntimeError': {
      if (!msg.includes('recursion')) return py(S.err.other(type));
      const self = selfCall(code); // mark the call, not the line the recursion happened to stop on
      return self ? { ...py(S.err.selfCall(self.name, self.line)), line: self.line } : py(S.err.recursion);
    }
    default:
      return py(S.err.other(type));
  }
}
