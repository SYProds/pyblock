import { blockByName } from '../shared/blocks';
import { S } from './strings';

/** How a chip's code goes into the editor: replace from..to with insert and put the cursor at cursor. */
export type ChipEdit = { from: number; to: number; insert: string; cursor: number };

/** Word chips go into a line at the cursor; every other chip is a statement or a header and gets a line of its own. */
const WORD = /^(".*"|while|[!=]=)$/;
const LITERAL = /"[^"\n]*"|'[^'\n]*'/g;
const indentOf = (l: string) => /^\s*/.exec(l)![0];

/** The line with its strings and comment blanked out, same length: brackets and operators in it are code. */
const bare = (line: string) => line.replace(LITERAL, (s) => ' '.repeat(s.length)).replace(/#.*/, (s) => ' '.repeat(s.length));

/** The last bracket before col that is still open, outside strings. */
function openBracket(before: string) {
  const stack: string[] = [];
  for (const c of before.replace(LITERAL, '""')) {
    if (c === '[' || c === '(') stack.push(c);
    else if (c === ']' || c === ')') stack.pop();
  }
  return stack.at(-1) ?? null;
}

/**
 * Where else: belongs: the end of the body of an if (or elif) that has no else yet: at a placed cursor the innermost one above
 * that is not indented deeper than the cursor's line; else the last one above the cursor, else the first.
 */
function elseSpot(doc: string, at: number, placed: boolean) {
  const lines = doc.split('\n'), row = doc.slice(0, at).split('\n').length - 1, ind = (l: string) => indentOf(l).length;
  const open = lines.flatMap((l, i) => {
    if (!/^\s*(if|elif)\b/.test(l)) return [];
    let last = i;
    for (let j = i + 1; j < lines.length; j++) {
      if (!lines[j].trim()) continue;
      if (ind(lines[j]) <= ind(l)) return ind(lines[j]) === ind(l) && /^\s*(else|elif)\b/.test(lines[j]) ? [] : [{ i, last }];
      last = j;
    }
    return [{ i, last }];
  });
  const above = open.filter((s) => s.i <= row);
  const s = (placed && above.filter((s) => ind(lines[s.i]) <= ind(lines[row])).at(-1)) || above.at(-1) || open[0];
  return s && { pos: lines.slice(0, s.last + 1).join('\n').length, indent: indentOf(lines[s.i]) };
}

/**
 * Where a chip goes, or null when no spot makes sense: a chip needs a cursor the kid placed (placed: a click, tap or key
 * in the editor since the level loaded), except else:, which has one right place; a value or operator makes no sense on an empty line.
 */
export function chipEdit(doc: string, at: number, placed: boolean, chip: string): ChipEdit | null {
  const start = doc.lastIndexOf('\n', at - 1) + 1, nl = doc.indexOf('\n', at), end = nl < 0 ? doc.length : nl;
  const line = doc.slice(start, end), col = at - start, blank = !line.trim();
  const put = (from: number, to: number, insert: string): ChipEdit => ({ from, to, insert, cursor: from + insert.length });

  const otherwise = chip === 'else:' && elseSpot(doc, at, placed);
  if (otherwise) return put(otherwise.pos, otherwise.pos, `\n${otherwise.indent}else:`);
  if (!placed) return null;

  if (!WORD.test(chip)) {
    // A header on a line with the same keyword (for, while, def...) takes that line's place.
    const kw = chip.endsWith(':') && /^\w+/.exec(chip)?.[0];
    if (kw && new RegExp(`^\\s*${kw}\\b`).test(line)) return put(start + indentOf(line).length, end, chip);
    // Its own line: this one if blank, else a new one below, indented like the cursor's line (one step more after a colon);
    // else: lines up with the nearest if above.
    const lines = doc.slice(0, end).split('\n');
    const ifLine = chip === 'else:' ? lines.reverse().find((l) => /^\s*(if|elif)\b/.test(l)) : undefined;
    const indent = ifLine !== undefined ? indentOf(ifLine) : blank ? line : indentOf(line) + (line.trimEnd().endsWith(':') ? '    ' : '');
    return blank ? put(start, end, indent + chip) : put(end, end, `\n${indent}${chip}`);
  }

  if (chip === 'while' && blank) return put(at, at, 'while ');
  if (chip === 'while' && /^\s*while\b/.test(line)) return put(start + indentOf(line).length, end, 'while '); // a new header, like for or def
  if (blank) return null;
  const before = line.slice(0, col), prev = before.trimEnd().at(-1) ?? '', next = line.slice(col).trimStart()[0] ?? '';
  const space = /\s$/.test(before) || !before ? '' : ' ';
  const touching = (re: RegExp) => [...line.matchAll(re)].find((m) => m.index! <= col && col <= m.index! + m[0].length);

  if (chip === 'while') return put(at, at, `${/[\w)]$/.test(before) ? ' ' : ''}while${/^\s/.test(line.slice(col)) ? '' : ' '}`);
  if (!chip.startsWith('"')) {
    // == or !=: swaps the operator the cursor touches, else the line's first one, else goes in with a space on each side.
    const ops = [...bare(line).matchAll(/[!=]=/g)], op = ops.find((m) => m.index! <= col && col <= m.index! + 2) ?? ops[0];
    if (op) return put(start + op.index!, start + op.index! + 2, chip);
    return put(at, at, `${space}${chip}${/^\s/.test(line.slice(col)) ? '' : ' '}`);
  }
  // A value: swaps the string the cursor is in (or at, except at the end of a list item), or joins a list or brackets.
  const lit = touching(LITERAL), br = openBracket(before);
  if (lit && ((col > lit.index! && col < lit.index! + lit[0].length) || br !== '[')) return put(start + lit.index!, start + lit.index! + lit[0].length, chip);
  if (prev === '[' || prev === '(') return put(at, at, chip + (!next || next === ']' || next === ')' ? '' : ', '));
  if (br && /["'\w)\]]/.test(prev)) return put(at, at, `, ${chip}`);
  if (/[=,]/.test(prev) || /\bin$/.test(before.trimEnd())) return put(at, at, space + chip + (br && next && !/[\])]/.test(next) ? ', ' : ''));
  // After a list's ] (or at the end of its line): the value joins the end of the list. A ] in a string or a comment is no list.
  const code = bare(line), close = code.lastIndexOf(']');
  if (close >= 0 && col > close) return put(start + close, start + close, line.slice(code.lastIndexOf('[', close) + 1, close).trim() ? `, ${chip}` : chip);
  // At the end of a line with one string: swaps it.
  const lits = [...line.matchAll(LITERAL)];
  if (lits.length === 1 && !line.slice(col).trim()) return put(start + lits[0].index!, start + lits[0].index! + lits[0][0].length, chip);
  return null;
}

/** What to tap first when a chip found no spot, for that kind of chip. */
export function chipWhere(doc: string, chip: string): string {
  if (!WORD.test(chip)) return S.ui.chipWhereLine;
  if (!chip.startsWith('"')) return S.ui.chipWhere;
  // A colour goes into the list, after its last name; another value takes the place of a string in the code.
  if (blockByName(chip.slice(1, -1)) !== undefined) return S.ui.chipWhereList(/\[[^\]\n]*\]/.exec(doc)?.[0].match(LITERAL)?.at(-1) ?? '[');
  const word = doc.match(LITERAL)?.find((w) => w !== chip);
  return word ? S.ui.chipWhereWord(chip, word) : S.ui.chipWhere;
}
