import { expect, test } from 'bun:test';
import { chipEdit, chipWhere } from '../src/ui/chips';
import { LEVELS } from '../src/levels';
import { S } from '../src/ui/strings';

/** Taps a chip with the cursor at the | in code; returns the new code with | at the new cursor, or null if nothing goes in. */
function tap(code: string, chip: string, placed = true) {
  const at = code.indexOf('|'), doc = code.replace('|', '');
  const e = chipEdit(doc, at, placed, chip);
  if (!e) return null;
  const out = doc.slice(0, e.from) + e.insert + doc.slice(e.to);
  return out.slice(0, e.cursor) + '|' + out.slice(e.cursor);
}

test('a string chip swaps the string the cursor is in or on (level 1)', () => {
  expect(tap('bot.move("ba|ck")\n', '"forward"')).toBe('bot.move("forward"|)\n');
  expect(tap('bot.move(|"back")\n', '"forward"')).toBe('bot.move("forward"|)\n');
  expect(tap('bot.move("back"|)\n', '"forward"')).toBe('bot.move("forward"|)\n');
  expect(tap('bot.move("back")|\n', '"forward"')).toBe('bot.move("forward"|)\n'); // the end of a line with one string
  expect(tap('bot.move("back", "x")|\n', '"forward"')).toBeNull(); // two strings: which one?
});

test('a string chip joins a list after a value, or starts it (level 10)', () => {
  const l = (s: string) => `colors = [${s}]\nfor c in colors:\n`;
  expect(tap(l('"red", "orange"|'), '"yellow"')).toBe(l('"red", "orange", "yellow"|'));
  expect(tap(l('|"red"'), '"yellow"')).toBe(l('"yellow", |"red"'));
  expect(tap(l('|'), '"yellow"')).toBe(l('"yellow"|'));
  expect(tap(l('"red", |'), '"yellow"')).toBe(l('"red", "yellow"|'));
  expect(tap(l('"red", |"orange"'), '"yellow"')).toBe(l('"red", "yellow", |"orange"')); // the start of the next item
  expect(tap(l('"r|ed"'), '"yellow"')).toBe(l('"yellow"|')); // inside a string: swap it
  expect(tap('colors = ["red", "orange"]|\nfor c in colors:\n', '"yellow"')).toBe(l('"red", "orange", "yellow"|')); // after the ]
  expect(tap('colors = []|\n', '"yellow"')).toBe('colors = ["yellow"|]\n');
  // A ] in a string or a comment is no list: the line's one string is swapped, or nothing goes in.
  expect(tap('bot.say("a]")|\n', '"yellow"')).toBe('bot.say("yellow"|)\n');
  expect(tap('x = 1  # [a]|\n', '"yellow"')).toBeNull();
});

test('a value or operator chip puts nothing in without a placed cursor, on an empty line, or where it makes no sense', () => {
  expect(tap('bot.move("back")\n|', '"forward"', false)).toBeNull();
  expect(tap('bot.move("ba|ck")\n', '"forward"', false)).toBeNull();
  expect(tap('bot.move("back")\n|', '"forward"')).toBeNull();
  expect(tap('for c in colors:\n    bot.place(c)\n|', '"yellow"')).toBeNull();
  expect(tap('x = 1\n    |', '!=')).toBeNull();
});

test('while: on an empty line the kid placed the cursor on, with a space after (level 8)', () => {
  expect(tap('|', 'while', false)).toBeNull();
  // On a while line it starts a new header there, like for and def, indent kept.
  expect(tap('while bot.look() == "brick":|\n    bot.move()\n', 'while')).toBe('while |\n    bot.move()\n');
  expect(tap('for i in range(2):\n    wh|ile x:\n', 'while')).toBe('for i in range(2):\n    while |\n');
  expect(tap('x = 1\n|', 'while')).toBe('x = 1\nwhile |');
  // On a blank indented line it keeps the line's indent, wherever the cursor is.
  expect(tap('for i in range(3):\n    |\n', 'while')).toBe('for i in range(3):\n    while |\n');
  expect(tap('for i in range(3):\n   | \n', 'while')).toBe('for i in range(3):\n    while |\n');
  expect(tap('x = 1|', 'while', false)).toBeNull();
  // Anywhere else on a line with code: nothing goes in (D7), and the NPC box says to tap an empty line.
  expect(tap('while bot.look() == "brick":\n    bot.move()|\n', 'while')).toBeNull();
  expect(tap('x = 1|', 'while')).toBeNull();
  expect(tap('bot.mo|ve()', 'while')).toBeNull();
  expect(chipWhere(LEVELS[7].startCode, 'while')).toBe(S.ui.chipWhereWhile);
  expect(S.ui.chipWhereWhile).toBe('while 칩은 빈 줄에 넣어요. 빈 줄을 먼저 눌러요.');
});

test('== and != swap the operator on the cursor\'s line, wherever the cursor is, else go in with spaces (level 8)', () => {
  expect(tap('while bot.look() =|= "brick":\n', '!=')).toBe('while bot.look() !=| "brick":\n');
  expect(tap('while bot.look() |== "brick":\n', '!=')).toBe('while bot.look() !=| "brick":\n');
  expect(tap('while bot.look() == "brick":|\n    bot.move()\n', '!=')).toBe('while bot.look() !=| "brick":\n    bot.move()\n');
  expect(tap('wh|ile bot.look() == "a==b":\n', '!=')).toBe('while bot.look() !=| "a==b":\n'); // not the one inside a string
  // Two operators on the line: the one the cursor touches, else the first.
  expect(tap('if a == 1 and b =|= 2:\n', '!=')).toBe('if a == 1 and b !=| 2:\n');
  expect(tap('if a == 1 and b == 2:|\n', '!=')).toBe('if a !=| 1 and b == 2:\n');
  expect(tap('while bot.look()|', '!=')).toBe('while bot.look() != |');
  expect(tap('while bot.look() | "brick"', '==')).toBe('while bot.look() ==| "brick"');
});

test('a line chip waits for the kid to place the cursor (levels 2, 5)', () => {
  expect(tap('bot.move("forward", 2)|', 'bot.dig()', false)).toBeNull();
  expect(tap('for i in range(2):\n    bot.place("plank", "down")\n    bot.move()\n|', 'for i in range(3):', false)).toBeNull();
  expect(tap('x = 1\n|', 'bot.dig()', false)).toBeNull();
});

test('a header chip on a line with the same keyword takes that line\'s place, indent kept (level 5)', () => {
  expect(tap('for i in ra|nge(2):\n    bot.move()\n', 'for i in range(3):')).toBe('for i in range(3):|\n    bot.move()\n');
  expect(tap('x = 1\n    for j in range(9):|\n', 'for i in range(3):')).toBe('x = 1\n    for i in range(3):|\n');
  expect(tap('def pillar():|\n    bot.dig()\n', 'def pillar():')).toBe('def pillar():|\n    bot.dig()\n');
  expect(tap('format = 1|', 'for i in range(3):')).toBe('format = 1\nfor i in range(3):|'); // for only as a whole word
});

test('a statement chip gets its own line, indented like the cursor line (one step more after a colon)', () => {
  expect(tap('bot.move("forward", 2)|', 'bot.dig()')).toBe('bot.move("forward", 2)\nbot.dig()|');
  expect(tap('bot.mo|ve("forward", 2)\nx = 1', 'bot.dig()')).toBe('bot.move("forward", 2)\nbot.dig()|\nx = 1');
  expect(tap('for i in range(2):|', 'bot.dig()')).toBe('for i in range(2):\n    bot.dig()|');
  expect(tap('x = 1\n|', 'bot.dig()')).toBe('x = 1\nbot.dig()|');
  expect(tap('for i in range(2):\n    |', 'bot.dig()')).toBe('for i in range(2):\n    bot.dig()|');
});

test('else: goes right after the body of the if that has none, at its indent, cursor placed or not (level 7)', () => {
  const start = 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    bot.move()\nbot.move()\n';
  const withElse = 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    else:|\n    bot.move()\nbot.move()\n';
  expect(tap(start + '|', 'else:', false)).toBe(withElse);
  expect(tap(start.replace('dig()', 'dig()|'), 'else:')).toBe(withElse);
  expect(tap(start.replace('range(8)', 'ran|ge(8)'), 'else:')).toBe(withElse);
  // Then the next line chip goes under it, one step in: the start code becomes the answer.
  expect(tap(withElse, 'bot.place("plank", "down")')!.replace('|', '')).toBe(LEVELS[6].reference);
  expect(tap('if a:\n    x = 1\n|', 'else:', false)).toBe('if a:\n    x = 1\nelse:|\n');
  expect(tap('if a:|', 'else:', false)).toBe('if a:\nelse:|'); // no body yet: right under it
  // A placed cursor picks the innermost open if that is not deeper than its own line.
  const nested = 'if a:\n    if b:\n        x()\n    y()\nz()';
  expect(tap(nested + '|', 'else:')).toBe('if a:\n    if b:\n        x()\n    y()\nelse:|\nz()');
  expect(tap(nested.replace('x()', 'x()|'), 'else:')).toBe('if a:\n    if b:\n        x()\n    else:|\n    y()\nz()');
  expect(tap(nested + '|', 'else:', false)).toBe('if a:\n    if b:\n        x()\n    else:|\n    y()\nz()'); // no cursor: as before
  expect(tap('if a:\n    x = 1\nelif b:\n    x = 2\n|', 'else:', false)).toBe('if a:\n    x = 1\nelif b:\n    x = 2\nelse:|\n');
  expect(tap('    else:|', 'bot.place("plank", "down")')).toBe('    else:\n        bot.place("plank", "down")|');
});

test('else: on an if that has its else already puts nothing in: the cursor goes to the end of that else: line (D4)', () => {
  const ref = LEVELS[6].reference, elseEnd = ref.indexOf('else:') + 'else:'.length, at = (c: string) => c.slice(0, elseEnd) + '|' + c.slice(elseEnd);
  expect(tap(ref.replace('dig()', 'dig()|'), 'else:')).toBe(at(ref)); // the cursor in the if body (review shot-053)
  expect(tap(ref + '|', 'else:')).toBe(at(ref)); // at the end of the code (run2p shot-068)
  expect(tap(ref + '|', 'else:', false)).toBe(at(ref)); // no cursor placed
  expect(tap('if a:\n    x = 1\nelse:\n    x = 2\n|', 'else:', false)).toBe('if a:\n    x = 1\nelse:|\n    x = 2\n');
  // The if the cursor is in picks: an inner if with its else, an outer one without.
  const nested = 'if a:\n    if b:\n        x()\n    else:\n        y()\nz()';
  expect(tap(nested.replace('x()', 'x()|'), 'else:')).toBe(nested.replace('    else:', '    else:|'));
  expect(tap(nested + '|', 'else:')).toBe('if a:\n    if b:\n        x()\n    else:\n        y()\nelse:|\nz()');
  expect(chipWhere(ref, 'else:')).toBe(S.ui.elseExists);
  expect(S.ui.elseExists).toBe('이 if 줄에는 이미 else: 줄이 있어요. 그 아래에 넣을 칩을 눌러요.');
});

test('a chip with no spot says where to tap first, for its kind of chip (levels 1, 5, 8, 10)', () => {
  expect(chipWhere('bot.move("back")\n', '"forward"')).toBe(S.ui.chipWhereWord('"forward"', '"back"'));
  expect(chipWhere(LEVELS[9].startCode, '"yellow"')).toBe(S.ui.chipWhereList('"orange"'));
  expect(chipWhere('colors = []\n', '"yellow"')).toBe(S.ui.chipWhereList('['));
  expect(chipWhere(LEVELS[4].startCode, 'for i in range(3):')).toBe(S.ui.chipWhereLine);
  expect(chipWhere(LEVELS[7].startCode, '!=')).toBe(S.ui.chipWhere);
  expect(chipWhere('x = 1\n', '"forward"')).toBe(S.ui.chipWhere);
});
