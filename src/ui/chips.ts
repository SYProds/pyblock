/** How a chip's code goes into the editor: replace from..to with insert and put the cursor at cursor. */
export type ChipEdit = { from: number; to: number; insert: string; cursor: number };

/** Word chips go into a line at the cursor; every other chip is a statement or a header and gets a line of its own. */
const WORD = /^(".*"|while|[!=]=)$/;
const LITERAL = /"[^"\n]*"|'[^'\n]*'/g;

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
 * Where a chip goes, or null when no spot makes sense: a word chip needs a cursor the kid placed
 * (placed: a click, tap or key in the editor since the level loaded), and a value or operator makes no sense on an empty line.
 */
export function chipEdit(doc: string, at: number, placed: boolean, chip: string): ChipEdit | null {
  const start = doc.lastIndexOf('\n', at - 1) + 1, nl = doc.indexOf('\n', at), end = nl < 0 ? doc.length : nl;
  const line = doc.slice(start, end), col = at - start, blank = !line.trim();
  const put = (from: number, to: number, insert: string): ChipEdit => ({ from, to, insert, cursor: from + insert.length });

  if (!WORD.test(chip)) {
    // Its own line: this one if blank, else a new one below, indented like the cursor's line (one step more after a colon);
    // else: lines up with the nearest if above.
    const lines = doc.slice(0, end).split('\n');
    const ifLine = chip === 'else:' ? lines.reverse().find((l) => /^\s*(if|elif)\b/.test(l)) : undefined;
    const indent = ifLine !== undefined ? /^\s*/.exec(ifLine)![0] : blank ? line : /^\s*/.exec(line)![0] + (line.trimEnd().endsWith(':') ? '    ' : '');
    return blank ? put(start, end, indent + chip) : put(end, end, `\n${indent}${chip}`);
  }

  if (chip === 'while' && blank) return put(at, at, 'while ');
  if (!placed || blank) return null;
  const before = line.slice(0, col), prev = before.trimEnd().at(-1) ?? '', next = line.slice(col).trimStart()[0] ?? '';
  const space = /\s$/.test(before) || !before ? '' : ' ';
  const touching = (re: RegExp) => [...line.matchAll(re)].find((m) => m.index! <= col && col <= m.index! + m[0].length);

  if (chip === 'while') return put(at, at, `${/[\w)]$/.test(before) ? ' ' : ''}while${/^\s/.test(line.slice(col)) ? '' : ' '}`);
  if (!chip.startsWith('"')) {
    // == or !=: swaps the operator the cursor is on, else goes in with a space on each side.
    const op = touching(/[!=]=/g);
    if (op) return put(start + op.index!, start + op.index! + 2, chip);
    return put(at, at, `${space}${chip}${/^\s/.test(line.slice(col)) ? '' : ' '}`);
  }
  // A value: swaps the string the cursor is in (or at, except at the end of a list item), or joins a list or brackets.
  const lit = touching(LITERAL), br = openBracket(before);
  if (lit && ((col > lit.index! && col < lit.index! + lit[0].length) || br !== '[')) return put(start + lit.index!, start + lit.index! + lit[0].length, chip);
  if (prev === '[' || prev === '(') return put(at, at, chip + (!next || next === ']' || next === ')' ? '' : ', '));
  if (br && /["'\w)\]]/.test(prev)) return put(at, at, `, ${chip}`);
  if (/[=,]/.test(prev) || /\bin$/.test(before.trimEnd())) return put(at, at, space + chip);
  return null;
}
