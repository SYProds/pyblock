import { selfCall, toPyError } from '../src/python/errors';
import { S } from '../src/ui/strings';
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

// Level 11 with pillar() indented into its own def: never run for real (see above), the message comes from the code.
const SELF = 'def pillar():\n    bot.turn("right")\n    bot.place("stone")\n    bot.turn("left")\n    bot.move("forward", 3)\n    pillar()\n\npillar()\n';
test('a function that calls itself names the call and marks its line, not where the recursion stopped', () => {
  expect(selfCall(SELF)).toEqual({ name: 'pillar', line: 6 });
  expect(selfCall('def f():\n    bot.move()\n\nf()\nf()\n')).toBeNull(); // calls outside the def
  expect(selfCall('def f(n):\n    for i in range(n):\n        f(1)\n')).toEqual({ name: 'f', line: 3 });
  expect(selfCall('def move():\n    bot.move()\n\nmove()\n')).toBeNull(); // bot.move() is the robot's command
  const e = toPyError('RuntimeError', 'Traceback (most recent call last):\n  File "user.py", line 8, in <module>\n  File "user.py", line 2, in pillar\nRuntimeError: maximum recursion depth exceeded', SELF);
  expect(e.ko).toBe(S.err.selfCall('pillar', 6));
  expect(e.ko).toBe('pillar() 안에서 자기 자신을 또 부르고 있어요. 6번째 줄 앞 빈칸을 지워서 함수 밖으로 빼요.');
  expect(e.line).toBe(6);
  for (const t of Object.values(S.err)) if (typeof t === 'string') expect(t).not.toContain('멈추는 조건'); // never taught
});

test('a header with nothing indented under it names that line, at the end of the code too (C2)', () => {
  for (const [code, line] of [['bot.move()\nfor i in range(3):', 2], ['for i in range(3):\n', 1], ['while True:\nbot.move()', 1], ['def f():\n\nbot.move()\n', 1], ['if True:\n    bot.move()\nelse:', 3]] as const) {
    const e = err(code);
    expect(e.ko, code).toBe(S.err.noBody(line));
    expect(e.line, code).toBe(line);
  }
  expect(S.err.noBody(4)).toBe('4번째 줄 아래에 반복하거나 실행할 줄이 없어요. 다음 줄을 빈칸 4개로 들여쓰고 명령을 써요.');
});

test('a missing closing bracket names the line that opened it (F6)', () => {
  for (const [code, line, br] of [['bot.move("forward", 6\nbot.move()', 1, ')'], ['bot.move("forward"\n', 1, ')'], ['x = [1, 2\nbot.move()\n', 1, ']'], ['bot.move()\nbot.say("(")\nbot.move(\n', 3, ')']] as const) {
    const e = err(code);
    expect(e.ko, code).toBe(S.err.unclosed(line, br));
    expect(e.line, code).toBe(line);
  }
  expect(S.err.unclosed(2, ')')).toBe('2번째 줄에 닫는 괄호가 빠졌어요: )');
  // A list over two lines that the error line closes: its first line is not blamed.
  const two = err('x = [\n"a" 1]\n');
  expect(two.line).toBe(2);
  expect(two.ko).not.toBe(S.err.unclosed(1, ']'));
});

test('an else: with no if to belong to says to delete it and marks it, before the no-body message (D4)', () => {
  const L7 = 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n';
  for (const [code, line] of [
    ['if True:\n    bot.move()\nelse:\n    bot.dig()\nelse:\n    bot.dig()\n', 5], // a second else: after an if/else
    [L7 + '    else:\n    else:\n        bot.place("plank", "down")\n    bot.move()\n', 5], // review shot-054: not "4: nothing under it"
    ['bot.move()\nelse:\n    bot.dig()\n', 2], // under no if
    [L7 + '    else:\n        bot.place("plank", "down")\n    bot.move()\nbot.move()\n    else:\n', 8], // an IndentationError
  ] as const) {
    const e = err(code);
    expect(e.ko, code).toBe(S.err.strayElse(line));
    expect(e.line, code).toBe(line);
  }
  expect(S.err.strayElse(5)).toBe('5번째 줄 else: 앞에 짝이 되는 if 줄이 없어요. if 하나에는 else: 줄이 하나만 있어요. 이 줄을 지워요.');
  expect(err('for i in range(2):\n    bot.move()\nelse:\n    bot.move(3)\n').ko).not.toBe(S.err.strayElse(3)); // for/else is Python
});

test('too many closing brackets names the line and the bracket (D8)', () => {
  for (const [code, line, br] of [['bot.move("forward", 6))', 1, ')'], ['x = [1,\n2]]\n', 2, ']'], ['bot.move()\nbot.say(")")\nbot.turn("left"))\n', 3, ')']] as const) {
    const e = err(code);
    expect(e.ko, code).toBe(S.err.extraClose(line, br));
    expect(e.line, code).toBe(line);
  }
  expect(S.err.extraClose(1, ')')).toBe('1번째 줄에 닫는 괄호가 너무 많아요: )');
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
  // MicroPython calls a missing indent after ':' a SyntaxError on the next line: the message names the header and indenting.
  const m = err('if True:\nbot.move()');
  expect(m.type).toBe('SyntaxError');
  expect(m.line).toBe(1);
  expect(m.ko).toContain('들여쓰');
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
