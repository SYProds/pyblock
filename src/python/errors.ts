import type { PyErrorInfo } from '../shared/types';
import { S } from '../ui/strings';

const BOT_METHODS = ['move', 'turn', 'say'];

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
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

/** Turns a MicroPython exception (type + traceback text) into a kid-friendly Korean message. */
export function toPyError(type: string, traceback: string): PyErrorInfo {
  const lines = [...traceback.matchAll(/File "user\.py", line (\d+)/g)];
  const line = lines.length ? Number(lines[lines.length - 1][1]) : null;
  const raw = traceback.trim().split('\n').pop() ?? '';
  const msg = raw.slice(raw.indexOf(':') + 1).trim();
  const own = (ko: string): PyErrorInfo => ({ type, line, ko, raw: '' });
  const py = (ko: string): PyErrorInfo => ({ type, line, ko, raw });

  switch (type) {
    case 'BotArgError': {
      // message format from bot_py: kind|given|opt1,opt2
      const [kind, ...rest] = msg.split('|');
      const opts = rest.pop()!.split(',').filter(Boolean);
      const given = rest.join('|');
      const sug = suggest(unquote(given), opts);
      if (kind === 'direction') return own(given.startsWith("'") ? S.err.direction(given, sug) : S.err.directionNum(given));
      if (kind === 'side') return own(S.err.side(given, sug));
      if (kind === 'steps') return own(S.err.steps(given));
      if (kind === 'input') return own(S.err.input);
      return own(S.err.locked(given));
    }
    case 'LoadError':
      return own(S.err.load);
    case 'TooManyActions':
      return own(S.err.tooMany);
    case 'Timeout':
      return own(S.err.tired);
    case 'NameError':
      return py(S.err.NameError(msg.match(/'(.+?)'/)?.[1] ?? '?'));
    case 'AttributeError': {
      const m = msg.match(/'(.+?)' object has no attribute '(.+?)'/);
      if (!m) return py(S.err.other(type));
      return py(m[1] === 'Bot' ? S.err.botAttr(m[2], suggest(m[2], BOT_METHODS)) : S.err.attr(m[1], m[2]));
    }
    case 'TypeError': {
      // MicroPython counts self, so 'move() takes 3 ... 4 were given' would confuse a kid: name the command instead.
      const bot = msg.match(/^(move|turn|say)\(\) takes/);
      if (bot) return own(S.err.botArgs(bot[1]));
      if (/unsupported types for __add__: '(str', 'int|int', 'str)'/.test(msg)) return py(S.err.strNum);
      return py(S.err.TypeError);
    }
    case 'SyntaxError':
    case 'IndentationError':
    case 'ZeroDivisionError':
    case 'IndexError':
    case 'KeyError':
    case 'ValueError':
      return py(S.err[type]);
    default:
      return py(S.err.other(type));
  }
}
