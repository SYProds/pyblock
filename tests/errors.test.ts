import { beforeAll, expect, test } from 'bun:test';

import type { PyErrorInfo } from '../src/shared/types';
import { fixtureLevel, getRunner } from './fixtures';

let err: (code: string, api?: ('move' | 'turn' | 'say')[]) => PyErrorInfo;
beforeAll(async () => {
  const r = await getRunner();
  err = (code, api) => {
    const e = r.run(fixtureLevel({ api }), code).error;
    if (!e) throw new Error('expected an error for: ' + code);
    return e;
  };
});

test('direction typo gets the spec message', () => {
  const e = err('bot.move("foward")');
  expect(e.ko).toBe("'foward'는 없는 방향이에요. 'forward'를 말한 건가요?");
  expect(e.line).toBe(1);
});

test('wrong argument kinds give friendly korean messages', () => {
  const a = err('bot.move(3)');
  expect(a.type).toBe('BotArgError');
  expect(a.ko).toContain('3');
  for (const code of ['bot.move("forward", -1)', 'bot.move("forward", "3")', 'bot.move("forward", 1.5)', 'bot.move("forward", True)']) {
    const e = err(code);
    expect(e.type).toBe('BotArgError');
    expect(e.ko).toContain('칸 수');
  }
  const t = err('\nbot.turn()');
  expect(t.type).toBe('TypeError');
  expect(t.line).toBe(2);
  expect(t.ko).toMatch(/[가-힣]/);
});

test('unknown bot command suggests the closest one', () => {
  const e = err('bot.mvoe()');
  expect(e.type).toBe('AttributeError');
  expect(e.ko).toContain("'move'");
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
  expect(err('{}["k"]').ko).toContain('키');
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
});
