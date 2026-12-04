import { expect, test } from 'bun:test';
import { chipEdit } from '../src/ui/chips';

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
});

test('a string chip joins a list after a value, or starts it (level 10)', () => {
  const l = (s: string) => `colors = [${s}]\nfor c in colors:\n`;
  expect(tap(l('"red", "orange"|'), '"yellow"')).toBe(l('"red", "orange", "yellow"|'));
  expect(tap(l('|"red"'), '"yellow"')).toBe(l('"yellow", |"red"'));
  expect(tap(l('|'), '"yellow"')).toBe(l('"yellow"|'));
  expect(tap(l('"red", |'), '"yellow"')).toBe(l('"red", "yellow"|'));
  expect(tap(l('"r|ed"'), '"yellow"')).toBe(l('"yellow"|')); // inside a string: swap it
});

test('a value or operator chip puts nothing in without a placed cursor, on an empty line, or where it makes no sense', () => {
  expect(tap('bot.move("back")\n|', '"forward"', false)).toBeNull();
  expect(tap('bot.move("ba|ck")\n', '"forward"', false)).toBeNull();
  expect(tap('bot.move("back")\n|', '"forward"')).toBeNull();
  expect(tap('for c in colors:\n    bot.place(c)\n|', '"yellow"')).toBeNull();
  expect(tap('colors = ["red"]|\n', '"yellow"')).toBeNull();
  expect(tap('x = 1\n    |', '!=')).toBeNull();
});

test('while: on an empty line even before the kid placed the cursor, with a space after (level 8)', () => {
  expect(tap('|', 'while', false)).toBe('while |');
  expect(tap('x = 1\n|', 'while')).toBe('x = 1\nwhile |');
  expect(tap('x = 1|', 'while', false)).toBeNull();
});

test('== and != swap the operator the cursor is on, else go in with spaces (level 8)', () => {
  expect(tap('while bot.look() =|= "brick":\n', '!=')).toBe('while bot.look() !=| "brick":\n');
  expect(tap('while bot.look() |== "brick":\n', '!=')).toBe('while bot.look() !=| "brick":\n');
  expect(tap('while bot.look()|', '!=')).toBe('while bot.look() != |');
  expect(tap('while bot.look() | "brick"', '==')).toBe('while bot.look() ==| "brick"');
});

test('a statement chip gets its own line, indented like the cursor line (one step more after a colon)', () => {
  expect(tap('bot.move("forward", 2)|', 'bot.dig()', false)).toBe('bot.move("forward", 2)\nbot.dig()|');
  expect(tap('bot.mo|ve("forward", 2)\nx = 1', 'bot.dig()')).toBe('bot.move("forward", 2)\nbot.dig()|\nx = 1');
  expect(tap('for i in range(2):|', 'bot.dig()')).toBe('for i in range(2):\n    bot.dig()|');
  expect(tap('x = 1\n|', 'bot.dig()', false)).toBe('x = 1\nbot.dig()|');
  expect(tap('for i in range(2):\n    |', 'bot.dig()')).toBe('for i in range(2):\n    bot.dig()|');
});

test('else: lines up with the nearest if above (level 7)', () => {
  const code = 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()|\n    bot.move()\n';
  expect(tap(code, 'else:')).toBe('for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    else:|\n    bot.move()\n');
  expect(tap('for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n|', 'else:', false)).toBe('for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    else:|');
  expect(tap('    else:|', 'bot.place("plank", "down")')).toBe('    else:\n        bot.place("plank", "down")|');
});
