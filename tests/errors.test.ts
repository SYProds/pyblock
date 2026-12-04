import { toPyError } from '../src/python/errors';
import { beforeAll, expect, test } from 'bun:test';

import type { ApiName, PyErrorInfo } from '../src/shared/types';
import { fixtureLevel, getRunner } from './fixtures';

let err: (code: string, api?: ApiName[]) => PyErrorInfo;
beforeAll(async () => {
  const r = await getRunner();
  err = (code, api) => {
    const e = r.run(fixtureLevel({ api }), code).error;
    if (!e) throw new Error('expected an error for: ' + code);
    return e;
  };
});

test('direction typo suggests the closest direction', () => {
  const e = err('bot.move("foward")');
  expect(e.ko).toContain("'forward'");
  expect(e.line).toBe(1);
});

test('a turn word given to move points to bot.turn', () => {
  for (const code of ['bot.move("right")', 'bot.move("left")', 'bot.right()']) expect(err(code).ko).toContain('bot.turn');
});

test('a bot command written without bot. says to add it', () => {
  expect(err('turn("right")').ko).toContain('bot.turn');
  expect(err('move("forward")').ko).toContain('bot.move');
  expect(err('Bot.move("forward")').ko).toContain('bot');
});

test('no message asks a kid to define something, and none glues a particle to a value', () => {
  const msgs = ['z + 1', 'bot.move("앞")', 'bot.move("back", "x")', 'bot.turn("오른쪽")', 'bot.trun("left")', 'bot.mvoe()', 'bot.place("plnk")', 'bot.place("plank", "left")', 'bot.dig("sideways")', 'bot.count(3)', 'bot.place("zzzzzz")', 'bot.place("redblue")'].map((c) => err(c).ko);
  for (const m of msgs) {
    expect(m).not.toContain('먼저 만들어');
    expect(m).not.toMatch(/'[^']*'(는|은|를|을|라는|이라는)/);
  }
});

test('each bot command explains what goes inside its brackets', () => {
  expect(err('bot.turn()').ko).toContain('bot.turn("right")');
  expect(err('bot.say()').ko).toContain('bot.say(');
  expect(err('bot.move("forward", 1, 2)').ko).toContain('bot.move("forward", 6)');
});

test('ValueError, ImportError and unsupported features get fitting messages', () => {
  expect(err('raise ValueError("x")').ko).not.toContain('숫자로 바꾸');
  expect(err('int("a")').ko).toContain('숫자');
  expect(err('import turtle').ko).toContain('random');
  expect(err('print("abc"[::-1])').ko).toContain('[::-1]');
  // Real runaway recursion breaks MicroPython's line tracing for the rest of the realm (the page replaces its worker;
  // e2e/recover.spec.ts covers that), so unit tests only check the message for the recursion error.
  expect(toPyError('RuntimeError', 'Traceback (most recent call last):\n  File "user.py", line 2, in f\nRuntimeError: maximum recursion depth exceeded').ko).toContain('자기');
});

test('wrong argument kinds give friendly korean messages', () => {
  const a = err('bot.move(3)');
  expect(a.type).toBe('BotArgError');
  expect(a.ko).toContain('3');
  // A decimal like 1.5 has its own message (tests/feedback.test.ts).
  for (const code of ['bot.move("forward", -1)', 'bot.move("forward", "3")', 'bot.move("forward", True)']) {
    const e = err(code);
    expect(e.type).toBe('BotArgError');
    expect(e.ko).toContain('칸 수');
    expect(e.ko).toContain('따옴표 없이');
  }
  const t = err('\nbot.turn()');
  expect(t.type).toBe('TypeError');
  expect(t.line).toBe(2);
  expect(t.ko).toMatch(/[가-힣]/);
});

test('unknown bot command suggests the closest one', () => {
  const e = err('bot.mvoe()');
  expect(e.type).toBe('AttributeError');
  expect(e.ko).toContain('bot.move');
});

test('NameError names the missing variable and keeps the english original', () => {
  const e = err('x = 1\ny = z + 1');
  expect(e.type).toBe('NameError');
  expect(e.line).toBe(2);
  expect(e.ko).toContain('z');
  expect(e.raw).toBe("NameError: name 'z' isn't defined");
});

test('indentation and syntax errors report their line', () => {
  const i = err('x = 1\n  y = 2');
  expect(i.type).toBe('IndentationError');
  expect(i.line).toBe(2);
  // MicroPython calls a missing indent after ':' a SyntaxError, so that message must mention indentation too.
  const m = err('if True:\nbot.move()');
  expect(m.type).toBe('SyntaxError');
  expect(m.line).toBe(2);
  expect(m.ko).toContain('들여쓰기');
  const s = err('bot.move(');
  expect(s.type).toBe('SyntaxError');
  expect(s.ko).toMatch(/[가-힣]/);
});

test('a command the level has not unlocked is refused kindly', () => {
  const e = err('bot.say("hi")', ['move']);
  expect(e.type).toBe('BotArgError');
  expect(e.ko).toContain('say');
  expect(e.raw).toBe('');
});

test('input() answers at once with a korean explanation instead of hanging', () => {
  const e = err('x = input("이름?")');
  expect(e.ko).toContain('input');
  expect(e.line).toBe(1);
});

test('adding text and a number explains the real cause', () => {
  expect(err('x = "a" + 1').ko).toContain('글자');
});

test('too many values for a bot command names the command and hides the self-counting original', () => {
  const e = err('bot.move("forward", 1, 2)');
  expect(e.ko).toContain('bot.move');
  expect(e.raw).toBe('');
});

test('index, key and value errors get their own messages', () => {
  expect(err('[1][5]').ko).toContain('번호');
  expect(err('{}["k"]').ko).toContain('찾는 이름'); // no dictionaries in this game: a generic word
  expect(err('int("a")').ko).toContain('숫자');
});

test('a number where the direction goes shows how to write the steps', () => {
  expect(err('bot.move(3)').ko).toContain('bot.move("forward", 3)');
});

test('the steps message reads naturally for any value', () => {
  expect(err('bot.move("forward", 0)').ko).not.toMatch(/0는/);
});

test('a long but finite program names the 2,000 limit', () => {
  const e = err('for i in range(3000):\n    print(i)');
  expect(e.type).toBe('TooManyActions');
  expect(e.ko).toContain('2,000');
  expect(e.ko).toContain('print');
});

test('a block name typo suggests the closest placeable block', () => {
  const e = err('bot.place("plnk")');
  expect(e.type).toBe('BotArgError');
  expect(e.ko).toContain("'plank'");
  expect(e.ko).toContain("'plnk'");
});

test('a wrong place for place, dig and look lists the choices', () => {
  expect(err('bot.place("plank", "left")').ko).toContain("'down'");
  expect(err('bot.dig("dwon")').ko).toContain("'down'");
  expect(err('bot.look(1)').ko).toContain('1');
});

test('block arguments must be known names in quotes', () => {
  expect(err('bot.count(3)').type).toBe('BotArgError');
  expect(err('bot.place(plank)').type).toBe('NameError');
  expect(err('bot.place("air")').type).toBe('BotArgError');
  expect(err('bot.count("grsas")').ko).toContain("'grass'");
});

test('wrong argument counts for the new commands name the command', () => {
  for (const [code, name] of [['bot.place()', 'bot.place'], ['bot.dig(1, 2)', 'bot.dig'], ['bot.look(1, 2)', 'bot.look'], ['bot.count()', 'bot.count']]) {
    const e = err(code);
    expect(e.type).toBe('TypeError');
    expect(e.ko).toContain(name);
    expect(e.raw).toBe('');
  }
});

test('place without bot. says to add it', () => {
  expect(err('place("plank")').ko).toContain('bot.place');
});

test('a non-string argument never gets a name suggestion', () => {
  for (const c of ['bot.look(1)', 'bot.place("plank", 1)', 'bot.place(None)', 'bot.dig(2)']) expect(err(c).ko).not.toContain('혹시');
  expect(err('bot.place("plnk")').ko).toContain('혹시');
});

test('two block names run together (a missing comma in a list) asks for the comma, not for quotes', () => {
  const e = err('colors = ["red", "orange" "yellow"]\nfor c in colors:\n    bot.place(c)');
  expect(e.type).toBe('BotArgError');
  expect(e.ko).toContain("'orangeyellow'");
  expect(e.ko).toContain('쉼표');
  expect(e.ko).not.toContain('따옴표');
  expect(err('bot.count("plankplankstone")').ko).toContain('쉼표');
  expect(err('bot.place("plnk")').ko).not.toContain('쉼표');
});
