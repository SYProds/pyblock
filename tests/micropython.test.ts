import { expect, test, beforeAll } from 'bun:test';
import { loadMicroPython, type MicroPython } from '@micropython/micropython-webassembly-pyscript';

export const WASM_PATH = 'node_modules/@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm';

let mp: MicroPython;
let out: string[] = [];
beforeAll(async () => {
  mp = await loadMicroPython({ url: WASM_PATH, stdout: (l) => out.push(l) });
  mp.runPython('def _run(src):\n    exec(compile(src, "user.py", "exec"), {})\n');
});

function py(src: string): string {
  out = [];
  mp.globals.get('_run')(src);
  return out.join('\n');
}

// Every construct the 12-level curriculum relies on (spec §6.3).
const cases: [string, string, string][] = [
  ['for/range', 'for i in range(3):\n    print(i)', '0\n1\n2'],
  ['range step', 'print(list(range(1, 10, 2)))', '[1, 3, 5, 7, 9]'],
  ['if/elif/else', 'x = 5\nif x < 3:\n    print("a")\nelif x < 7:\n    print("b")\nelse:\n    print("c")', 'b'],
  ['while/break', 'n = 0\nwhile True:\n    n += 1\n    if n == 4:\n        break\nprint(n)', '4'],
  ['def default arg', 'def f(a, b=2):\n    return a * b\nprint(f(3), f(3, 4))', '6 12'],
  ['list ops', 'xs = ["red"]\nxs.append("blue")\nprint(xs[1], len(xs))\nfor x in xs:\n    print(x)', 'blue 2\nred\nblue'],
  ['f-string korean', 'n = 3\nprint(f"{n}개")', '3개'],
  ['str methods', 'print("ore".upper(), "a" in "abc")', 'ORE True'],
  ['int div/mod', 'print(7 // 2, 7 % 2)', '3 1'],
  ['nested function call', 'def sq(x):\n    return x * x\ndef sum_sq(n):\n    t = 0\n    for i in range(n):\n        t += sq(i)\n    return t\nprint(sum_sq(4))', '14'],
];

for (const [name, src, want] of cases) {
  test(`micropython runs curriculum syntax: ${name}`, () => {
    expect(py(src)).toBe(want);
  });
}

test('settrace build exposes sys.settrace', () => {
  expect(py('import sys\nprint(hasattr(sys, "settrace"))')).toBe('True');
});
