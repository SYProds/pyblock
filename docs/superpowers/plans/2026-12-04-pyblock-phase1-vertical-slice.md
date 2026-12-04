# 파이블록 1단계 (수직 슬라이스) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 링크 하나로 열리는 블록 세계에서, 아이가 진짜 Python으로 로봇을 움직여 레벨 1~3을 깰 수 있게 한다.

**Architecture:** 메인 스레드(three.js 렌더러, CodeMirror, 재생기)와 Web Worker(MicroPython settrace 빌드 + 로봇 API)로 나눈다. 워커가 사용자 코드를 끝까지 실행해 `RunEvent[]`를 기록하고, 메인이 이벤트를 애니메이션으로 재생한 뒤 결과를 보여 준다. 월드 규칙(`src/shared/`)은 워커와 메인, 테스트가 함께 쓴다.

**Tech Stack (모두 2026-12-04 기준 최신, 정확한 버전으로 고정):** three 0.187.0, @types/three 0.187.0, codemirror 6.0.2, @codemirror/lang-python 6.2.1, @micropython/micropython-webassembly-pyscript 1.29.0-6, typescript 7.0.2, vite 8.4.1, @playwright/test 1.65.2, @types/bun 1.4.5, Bun 런타임(1.4.5로 업그레이드 시도).

**Spec:** `docs/superpowers/specs/2026-12-03-python-voxel-learning-game-design.md`

**범위:** 설계 §14의 1단계만. 블록 놓기·캐기·look·count, 힌트, 별, 진행 저장, 고스트 시연, 효과음, 배속 버튼은 2단계 계획에서 한다. 자유 섬과 DDA 레이캐스트는 3단계에서 한다.

## Global Constraints

- 브라우저만으로 동작하고, COOP/COEP 같은 특수 헤더를 요구하지 않는다.
- 런타임에 CDN을 쓰지 않는다. three.js, CodeMirror, MicroPython `.wasm`을 모두 빌드 결과(`dist/`)에 자기 파일로 넣는다. 경로는 상대 경로로 한다(Vite `base: './'`).
- 의존성은 위 버전으로 정확히 고정한다(`bun add --exact`, `^` 금지). 라이선스는 MIT/Apache/BSD/CC0/Unlicense만 쓴다.
- MicroPython은 `micropython-settrace.wasm` 변형을 쓴다. 사용자 코드는 `sys.settrace` 설정 후 `exec(compile(src, "user.py", "exec"), g)`로 실행한다(설정 뒤에 새로 들어간 프레임만 추적되기 때문).
- 화면 문구는 한국어 해요체 한 줄로 쓰고, 모두 `src/ui/strings.ts` 한 파일에 둔다. 코드와 API 이름은 영어로 쓴다.
- 반목표: 긴 설명문, 연속 팝업, 자체 문법, 실패 처벌, 마인크래프트·로블록스를 닮은 캐릭터나 이름은 만들지 않는다.
- 안전장치: 이벤트 상한 2,000개, 실행 시간 상한 2,000ms. 시간을 넘기면 `terminate()`하고 워커를 새로 띄운다.
- 성능: 중급 노트북에서 60fps(최소 30fps), 레벨 로딩은 1초 이내, 첫 방문 총 다운로드는 3MB 이하.
- Playwright는 미리 설치된 브라우저를 쓴다: `launchOptions.executablePath: '/opt/pw-browsers/chromium'`. `playwright install`은 하지 않는다. 테스트는 `--trace off`로 돌린다.

## Review Focus

1. **코드 안의 한글**(`bot.say("안녕")`, `# 주석`, `print("개수", 3)`)은 그대로 이벤트에 전달되어야 하고, 줄 번호도 밀리면 안 된다. → Task 3 테스트
2. **API를 잘못 부르는 경우**(`bot.move(3)`, `bot.move("forward", -1)`, `bot.move("forward", "3")`, `bot.turn()`, `bot.mvoe()`)에는 프로그램이 죽지 않고 해당 줄과 함께 친절한 한국어 오류가 나와야 한다. → Task 3 테스트
3. **편집기에 글자를 입력할 때**는 W/A/S/D/Space가 아바타를 움직이면 안 된다. → Task 8 E2E
4. **재생 중에 [▶ 실행]을 다시 누르면** 이전 재생을 취소하고 월드를 시작 상태로 되돌린 뒤 새로 실행해야 한다. 로봇이 두 개 생기거나 이전 애니메이션이 섞이면 안 된다. → Task 7 단위 테스트, Task 8 E2E
5. **무한루프로 시간 초과가 난 뒤** 다음 실행은 정상으로 돌아가야 한다(워커 재시작과 MicroPython 재로딩). → Task 8 E2E

---

## 파일 구조

```
package.json, tsconfig.json, vite.config.ts, playwright.config.ts, index.html
src/
  shared/types.ts      Vec3, Facing, BotState, Block, Level, RunEvent, PyErrorInfo, RunResult
  shared/blocks.ts     블록 표(id, 이름, solid 여부)
  shared/world.ts      World: Uint8Array 복셀 격자
  shared/rules.ts      buildWorld, stepForward, turn, isGoalMet
  levels/index.ts      LEVELS: Level[] (1~3)
  python/bot_py.ts     Python 래퍼 소스(문자열 상수 — Vite·Bun 모두 동작)
  python/micropython.d.ts  패키지 타입 선언
  python/runner.ts     createRunner → run(level, code) : RunResult
  python/errors.ts     트레이스백 → PyErrorInfo(한국어)
  python/worker.ts     워커 진입점(Vite 전용)
  python/client.ts     워커 생성, 2초 감시, 재시작
  render/atlas.ts      16×16 절차적 텍스처 아틀라스(캔버스)
  render/mesher.ts     buildMesh(World) → MeshData (면 제거 + 꼭짓점 AO)
  render/collide.ts    moveAABB (아바타 충돌)
  render/models.ts     로봇·아바타 박스 모델
  render/scene.ts      렌더러, 하늘, 조명, 월드 메시, 카메라
  render/avatar.ts     WASD + 마우스 드래그 3인칭 조작
  play/replayer.ts     이벤트 → 애니메이션, 줄 강조 콜백, 취소
  ui/strings.ts        한국어 문구 전부
  ui/editor.ts         CodeMirror + 줄 강조
  ui/hud.ts            말풍선, 버튼, 콘솔, 성공/실패 패널
  main.ts              연결: 레벨 로드, 실행 흐름, 다음 레벨
tests/*.test.ts        bun test
e2e/*.spec.ts          Playwright
```

---

### Task 1: 프로젝트 뼈대 + MicroPython 커리큘럼 문법 검증

설계 §13의 위험 "MicroPython 기능 차이"를 가장 먼저 확인한다.

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`(node_modules, dist, test-results), `src/python/micropython.d.ts`
- Test: `tests/micropython.test.ts`

**Interfaces:**
- Produces: `declare module '@micropython/micropython-webassembly-pyscript' { export function loadMicroPython(o: { url?: string; stdout?: (s: string) => void; stderr?: (s: string) => void; heapsize?: number }): Promise<MicroPython> }`. `MicroPython`은 `runPython(code: string): any`, `registerJsModule(name: string, obj: object): void`, `globals: { get(name: string): any }`를 가진다.
- 상수 `WASM_PATH = 'node_modules/@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm'`(테스트용)

- [ ] **Step 1:** `bun upgrade`를 실행한다. 실패해도(네트워크) 1.4.4로 계속 진행하고 결과를 기록한다. `bun init` 없이 `package.json`을 만들고(`"type": "module"`, scripts: `test`=`bun test tests`, `typecheck`=`tsc --noEmit`, `dev`=`vite`, `build`=`vite build`, `preview`=`vite preview --port 4173`, `e2e`=`playwright test --trace off`), Tech Stack의 패키지를 `bun add --exact`로 설치한다(빌드·테스트용은 `-d`). `package.json`에 `^`가 없는지 확인한다.
- [ ] **Step 2:** `tsconfig.json`: `strict`, `target`/`module` `ES2022`, `moduleResolution: "bundler"`, `types: ["bun"]`, `noEmit`. `bun run typecheck`가 TS 7.0.2로 통과하는지 확인한다(`bunx tsc -v` → `7.0.2`).
- [ ] **Step 3: 실패하는 테스트 작성** — `tests/micropython.test.ts`: settrace wasm을 로드하고, 아래 각 스니펫을 `exec(compile(src,"user.py","exec"),{})`로 실행해 stdout을 비교한다.
  - `for i in range(3): print(i)` → `0 1 2`
  - `if/elif/else`, `while` + `break`, `def f(a, b=2): return a*b`, 리스트 `append`/인덱스/`len`/`for x in list`, f-string `f"{n}개"`, `str.upper()`, `range(1, 10, 2)`, `"a" in "abc"`, 정수 나눗셈 `//`·`%`
  - `sys.settrace`가 있는지 확인: `import sys; print(hasattr(sys, "settrace"))` → `True`
- [ ] **Step 4:** `bun test tests/micropython.test.ts`를 돌려 통과를 확인한다. 실패하는 문법이 있으면 설계 문서 §13에 기록하고 사용자에게 알린다(커리큘럼에 영향).
- [ ] **Step 5: Commit** — `chore: 프로젝트 뼈대, 최신 의존성 고정, MicroPython 문법 검증`

### Task 2: 월드와 로봇 이동 규칙

**Files:**
- Create: `src/shared/types.ts`, `src/shared/blocks.ts`, `src/shared/world.ts`, `src/shared/rules.ts`
- Test: `tests/rules.test.ts`

**Interfaces:**
- `type Vec3 = { x: number; y: number; z: number }`
- `type Facing = 0 | 1 | 2 | 3` — 0=북(-z), 1=동(+x), 2=남(+z), 3=서(-x). 오른쪽으로 돌면 +1 mod 4.
- `type BotState = { pos: Vec3; facing: Facing }` — `pos`는 로봇이 있는 칸이고, 로봇 키는 1칸이다.
- `const enum Block { Air=0, Grass, Dirt, Stone, Wood, Plank, Glass, Sand, Water, Ore, Brick, Goal }` — `BLOCKS[id] = { name: 'grass' | ..., solid: boolean }`. Air와 Water만 `solid: false`다. 이름은 Python에 보이는 영어 소문자다.
- `class World { readonly size: Vec3; constructor(size: Vec3); get(x,y,z): Block /* 범위 밖은 Air */; set(x,y,z,b): void; fill(a: Vec3, b: Vec3, block: Block): void /* 양 끝 포함 */; clone(): World }`
- `buildWorld(level: Level): World` — `level.fills`를 순서대로 적용한다.
- `stepForward(w: World, bot: BotState, dir: 'forward'|'back'): { ok: true; to: Vec3 } | { ok: false; reason: 'wall'|'edge' }` — 방향은 그대로 둔다.
- `turn(f: Facing, side: 'left'|'right'): Facing`
- `isGoalMet(level: Level, bot: BotState): boolean` — 1단계 목표는 `{ type: 'reach', at: Vec3 }`만 있다.
- `Level`(types.ts): `{ id: number; title: string; npcLine: string; size: Vec3; fills: { from: Vec3; to: Vec3; block: Block }[]; bot: BotState; player: Vec3; goal: { type: 'reach'; at: Vec3 }; api: ('move'|'turn'|'say')[] /* print는 항상 허용 */; startCode: string; reference: string }`

이동 규칙(설계 §6.4): 앞 칸 = 현재 칸 + 방향 벡터(back이면 반대 방향). 계산은 아래 순서로 한다.
1. 앞 칸이 solid인 경우: 그 위 칸이 비어 있고 범위 안이면 한 단 올라간다(`to.y = y+1`). 아니면 `wall`이다.
2. 앞 칸이 비어 있는 경우: 앞 칸 바로 아래가 solid면 평지 이동이다. 바로 아래가 비어 있고 그 아래가 solid면 한 단 내려간다. 그 밖(두 단 이상 낭떠러지, 물, 범위 밖)은 `edge`다.
3. 앞 칸이 x/z 범위 밖이면 `edge`다.

- [ ] **Step 1: 실패하는 테스트 작성** — 바닥 5×1×5 grass, 로봇 (2,1,2) 북쪽에서:
  - 평지 전진 → `to (2,1,1)`. `back` → `(2,1,3)`. facing은 그대로다.
  - (2,1,1)에 stone 1개 → 한 단 올라 `(2,2,1)`. (2,1,1)과 (2,2,1) 둘 다 stone이면 `wall`.
  - 바닥의 (2,0,1)을 Air로 바꾸고 (2,-1,…)이 없으면 `edge`. (2,0,1)이 Water여도 `edge`.
  - 로봇이 (2,2,2)에 있고(아래 (2,1,2) stone) 앞의 (2,1,1)이 비어 있고 (2,0,1)이 grass면 한 단 내려가 `(2,1,1)`.
  - x=0에서 서쪽으로 가면 `edge`. `turn(0,'right')===1`, `turn(0,'left')===3`.
  - `World.get` 범위 밖은 `Block.Air`. `fill`은 양 끝을 포함한다.
- [ ] **Step 2:** `bun test tests/rules.test.ts` → 모듈이 없어 FAIL.
- [ ] **Step 3:** 위 Interfaces대로 구현한다.
- [ ] **Step 4:** `bun test tests/rules.test.ts` → PASS
- [ ] **Step 5: Commit** — `feat: 복셀 월드와 로봇 이동 규칙`

### Task 3: Python 실행기와 한국어 오류

**Files:**
- Create: `src/python/bot_py.ts`, `src/python/runner.ts`, `src/python/errors.ts`, `src/ui/strings.ts`(오류 문구부터 시작)
- Test: `tests/runner.test.ts`, `tests/errors.test.ts`

**Interfaces:**
- Consumes: Task 2의 `buildWorld`, `stepForward`, `turn`, `isGoalMet`, 타입들
- Produces:
  - `type RunEvent = { kind: 'move'; line: number; from: Vec3; to: Vec3; ok: boolean; reason?: 'wall'|'edge' } | { kind: 'turn'; line: number; facing: Facing } | { kind: 'say'; line: number; text: string } | { kind: 'print'; line: number; text: string }` (types.ts)
  - `type PyErrorInfo = { type: string; line: number | null; ko: string; raw: string }` — `raw`는 트레이스백의 마지막 줄(영어 원문)이다.
  - `type RunResult = { events: RunEvent[]; error: PyErrorInfo | null; success: boolean; final: BotState }`
  - `createRunner(o: { wasmUrl: string; onBeat?: (line: number) => void }): Promise<{ run(level: Level, code: string): RunResult }>` — MicroPython 인스턴스는 하나를 재사용하고, 실행마다 새 globals dict로 `exec`한다.
  - `toPyError(type: string, traceback: string): PyErrorInfo`
  - `MAX_EVENTS = 2000`

동작:
- `bot_py.ts`의 Python 소스는 `bot` 객체를 정의한다. 메서드는 `move(direction="forward", steps=1)`, `turn(side)`, `say(text)`이고, 사용자 `print`를 대신하는 `_print(*args, sep=" ", end="\n")`도 둔다. 인자 검사는 Python에서 한다. 잘못된 값이면 `BotArgError("kind|given|opt1,opt2")`를 던진다. kind는 `direction` / `side` / `steps` / `locked`(이 레벨에서 허용되지 않은 명령) 중 하나다. steps는 1 이상의 `int`만 받는다(`bool` 제외).
- JS 모듈 `_bot`의 `move(dir, n, line)`은 `stepForward`를 한 칸씩 반복해 칸마다 `move` 이벤트를 남긴다. 처음 실패하면 그 이벤트를 `ok:false`로 남기고 멈춘다. 반환값은 실제로 이동한 칸 수다. `turn`/`say`/`print`도 각각 이벤트 하나를 남긴다.
- 이벤트가 `MAX_EVENTS`를 넘으면 JS가 `-1`을 돌려주고, Python 래퍼가 `TooManyActions`를 던진다.
- 현재 줄: 추적 함수가 `frame.f_code.co_filename == "user.py"`일 때 `cur[0] = frame.f_lineno`로 기억한다. 약 100ms마다(`time.ticks_ms`) `_bot.beat(line)`을 불러 `onBeat`에 전달한다.
- `toPyError`: 트레이스백에서 마지막 `File "user.py", line N`의 N을 줄 번호로 쓴다(없으면 null). 한국어 문구는 `strings.ts`에서 고르고, 형식은 한 줄 해요체로 한다. 대상은 SyntaxError, IndentationError, NameError(이름 포함), TypeError, AttributeError(`bot.mvoe` → "bot에는 'mvoe' 명령이 없어요. 'move'를 말한 건가요?"), ZeroDivisionError, BotArgError, TooManyActions, Timeout이다. 그 밖의 오류는 공통 문구를 쓴다. 비슷한 단어 제안은 편집 거리 ≤2인 후보 중 가장 가까운 것으로 한다.
- 설계가 정한 문구: `bot.move("foward")` → `'foward'는 없는 방향이에요. 'forward'를 말한 건가요?`

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/runner.test.ts`(레벨 픽스처: 바닥 9×1×9 grass, 로봇 (4,1,8) 북쪽, 목표 (4,1,5), api 전부):
  - `a = bot.move("forward", 3)\nprint(a)` → move 이벤트 3개(줄 1, ok), print 이벤트 `"3"`(줄 2), `success === true`, `final.pos` = (4,1,5)
  - `for i in range(2):\n    bot.move()` → move 이벤트 줄 `[2,2]`
  - `n = 0\nwhile n < 2:\n    n += 1\n    bot.turn("right")` → turn 줄 `[4,4]`, facing `[1,2]`
  - `def go():\n    bot.move()\n\ngo()` → move 줄 `[2]`
  - **한글:** `# 주석\nbot.say("안녕")\nprint("개수", 3)` → say `"안녕"` 줄 2, print `"개수 3"` 줄 3
  - 앞이 물인 픽스처에서 `bot.move("forward", 3)` → `ok:false, reason:'edge'`인 이벤트 하나, 반환값 0, 오류 없음
  - 빈 코드 `""`와 주석뿐인 코드 → 이벤트 0개, `error === null`, `success === false`
  - `while True:\n    bot.turn("left")` → `error.type === 'TooManyActions'`, 이벤트 2000개, `error.line === 2`
  - 한 runner로 두 번 연속 실행해도 두 번째 결과가 첫 번째 상태에 영향받지 않는다.
- [ ] **Step 2: 실패하는 테스트 작성** — `tests/errors.test.ts`(runner로 실행해 `error`를 검사):
  - `bot.move("foward")` → `ko`가 위의 정한 문구와 같고, `line === 1`
  - `bot.move(3)` → type `BotArgError`, ko에 `3`이 들어 있다. `bot.move("forward", -1)`과 `bot.move("forward", "3")` → steps 문구. `bot.turn()` → TypeError 한국어 문구, 줄 1.
  - `bot.mvoe()` → AttributeError, ko에 `'move'`가 들어 있다.
  - `x = 1\ny = z + 1` → NameError, line 2, ko에 `z`가 들어 있다, `raw`는 `NameError: name 'z' isn't defined`
  - `if True:\nbot.move()` → IndentationError, line 2. `bot.move(` → SyntaxError
  - api에 `say`가 없는 레벨에서 `bot.say("hi")` → `BotArgError`(locked) 한국어 문구
- [ ] **Step 3:** `bun test tests/runner.test.ts tests/errors.test.ts` → FAIL
- [ ] **Step 4:** 구현한다.
- [ ] **Step 5:** 같은 명령 → PASS. `bun run typecheck` → PASS
- [ ] **Step 6: Commit** — `feat: MicroPython 실행기, 이벤트 기록, 한국어 오류`

### Task 4: 레벨 1~3 데이터와 레벨 검증

**Files:**
- Create: `src/levels/index.ts`
- Test: `tests/levels.test.ts`

**Interfaces:**
- Consumes: `Level`, `Block`, `createRunner`
- Produces: `export const LEVELS: Level[]` (id 1, 2, 3 순서)

레벨(좌표는 고정, 문구는 strings.ts의 키 대신 레벨 데이터 안의 한국어 한 줄로 둔다):
| id | 제목 | 크기 | 지형 | 로봇 | 목표 | startCode | reference |
|---|---|---|---|---|---|---|---|
| 1 | 첫 걸음 | 7×4×7 | y=0 전부 grass, (3,0,3)=Goal | (3,1,4) 북 | (3,1,3) | `bot.move("back")\n` | `bot.move("forward")\n` |
| 2 | 꺾인 길 | 9×4×9 | y=0 전부 Water, grass x=2 z=4..6, grass x=2..4 z=4, (4,0,4)=Goal, 아바타용 stone 받침 x=5..7 z=6..8 | (2,1,6) 북 | (4,1,4) | `bot.move("forward")\nbot.move("forward")\n` | 앞 2칸, `bot.turn("right")`, 앞 2칸 |
| 3 | 긴 다리 | 5×4×11 | y=0 전부 Water, grass x=2 z=1..9, (2,0,3)=Goal, stone 받침 x=3..4 z=8..10 | (2,1,9) 북 | (2,1,3) | `bot.move("forward", 2)\n` | `bot.move("forward", 6)\n` |

api는 레벨 1이 `['move']`, 레벨 2가 `['move','turn']`, 레벨 3이 `['move','turn','say']`다. `print`는 모든 레벨에서 쓸 수 있다. `player`는 grass나 stone 받침 위의 칸으로 정한다. NPC 대사 예: 레벨 1 "깃발은 로봇 앞에 있어! 'back'을 바꿔 볼래?"

- [ ] **Step 1: 실패하는 테스트 작성** — 모든 레벨에 대해:
  - `reference` 실행 → `success === true`, `error === null`
  - `startCode` 실행 → `success === false`(아이가 뭔가를 바꿔야 함), `error === null`
  - `player` 칸은 비어 있고 바로 아래는 solid다. 로봇 시작 칸도 마찬가지다.
  - `goal.at` 바로 아래 블록은 `Block.Goal`이다.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 데이터 작성 → **Step 4:** `bun test` 전체 PASS
- [ ] **Step 5: Commit** — `feat: 레벨 1~3과 정답 검증`

### Task 5: 메셔와 텍스처 아틀라스

**Files:**
- Create: `src/render/mesher.ts`, `src/render/atlas.ts`
- Test: `tests/mesher.test.ts`

**Interfaces:**
- `type MeshData = { positions: Float32Array; normals: Float32Array; uvs: Float32Array; colors: Float32Array; indices: Uint32Array }` — `colors`는 AO 밝기(r=g=b)다.
- `buildMesh(w: World, tile: (b: Block, face: 0|1|2|3|4|5) => number): MeshData` — face 순서는 +x, -x, +y, -y, +z, -z. 아틀라스는 가로 16타일, `tile`은 타일 번호다.
- `aoLevel(side1: boolean, side2: boolean, corner: boolean): 0|1|2|3` — `side1 && side2 ? 0 : 3 - (side1+side2+corner)`. 밝기는 `[0.45, 0.65, 0.82, 1][ao]`.
- `createAtlas(): { texture: THREE.CanvasTexture; tile: (b: Block, face) => number }` — 블록마다 16×16 픽셀 무늬를 시드 고정 난수로 그린다. `NearestFilter`, mipmap 없음. grass는 윗면·옆면·아랫면을 다르게 그린다. 브라우저 전용이라 단위 테스트는 하지 않는다.
- 청크 분할은 하지 않는다: `// shortcut: 레벨 전체를 메시 하나로 만든다(최대 64×32×64), 자유 섬에서 느리면 청크로 나눈다`. Water와 Glass도 불투명으로 그린다: `// shortcut: 투명 블록 별도 패스 없음, 2단계에서 물·유리가 레벨에 나오면 추가`.
- 사각형을 삼각형 둘로 나눌 때는 AO가 대칭이 되도록 대각선을 뒤집는다(`a00+a11 > a01+a10`이면 뒤집기).

- [ ] **Step 1: 실패하는 테스트 작성**
  - 블록 1개 → 면 6개: `positions.length === 6*4*3`, `indices.length === 36`
  - 나란히 붙은 블록 2개 → 면 10개
  - 바닥 3×1×3 + (1,1,1)에 블록 하나: 바닥 블록 (0,0,1) 윗면의 꼭짓점 중 x=1 쪽 두 개는 밝기 < 1, x=0 쪽 두 개는 밝기 1
  - `aoLevel(true,true,false) === 0`, `aoLevel(false,false,false) === 3`
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5: Commit** — `feat: 면 제거와 꼭짓점 AO 메셔, 절차적 텍스처`

### Task 6: 화면 뼈대 — Vite, 워커, 편집기, 실행 흐름(3D 제외)

**Files:**
- Create: `index.html`, `vite.config.ts`, `src/python/worker.ts`, `src/python/client.ts`, `src/ui/editor.ts`, `src/ui/hud.ts`, `src/main.ts`, `playwright.config.ts`
- Test: `e2e/run.spec.ts`

**Interfaces:**
- Consumes: `createRunner`, `LEVELS`, strings
- Produces:
  - `worker.ts`: `wasmUrl`을 `import wasmUrl from '@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm?url'`로 얻는다. 메시지 `{ level, code }`를 받으면 `{ type: 'result', result: RunResult }`를 보내고, 실행 중에는 `{ type: 'beat', line }`을 보낸다.
  - `client.ts`: `class PyClient { run(level: Level, code: string): Promise<RunResult> }` — 2,000ms가 지나면 워커를 `terminate()`하고 새로 만든다. 이때 마지막 beat 줄로 `error: { type: 'Timeout', line, ko, raw: '' }`를 담아 resolve하고, `events`는 비운다. 워커 생성은 `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`로 한다.
  - `editor.ts`: `createEditor(parent: HTMLElement, doc: string): { getCode(): string; setCode(s: string): void; highlightLine(n: number | null): void; markError(n: number | null): void; view: EditorView }` — `basicSetup` + `python()` + 줄 장식(StateField). 폰트 크기는 16px 이상이다.
  - `hud.ts`: `createHud(root: HTMLElement): { setNpc(text: string): void; setTitle(t: string): void; log(text: string, kind?: 'out'|'err'): void; clearLog(): void; showResult(r: { success: boolean; message: string }, onNext?: () => void): void; hideResult(): void; onRun(cb): void; onStop(cb): void }`
  - `index.html` 레이아웃은 설계 §6.1의 그림을 따른다. 왼쪽은 `<canvas id="world">`, 오른쪽은 NPC 말풍선 / 편집기 / 콘솔 / [▶ 실행][■ 멈춤] 버튼이다. 스크립트 하나만 넣고 외부 URL은 쓰지 않는다. `vite.config.ts`: `base: './'`, `worker: { format: 'es' }`.
  - `main.ts`(이 작업에서는 3D 없이): 레벨 로드 → 실행 → 결과를 콘솔과 성공/실패 패널에 보여 준다. 오류 표시는 `ko`를 크게, `raw`를 작게 하고, `markError(line)`을 부른다.
- `playwright.config.ts`: `webServer: { command: 'bun run build && bun run preview', port: 4173 }`, `use.launchOptions.executablePath: '/opt/pw-browsers/chromium'`.

- [ ] **Step 1: 실패하는 E2E 작성** — `e2e/run.spec.ts`:
  - 레벨 1 로드 → 편집기 내용을 `bot.move("forward")`로 바꿈 → 실행 → 성공 패널이 보인다. 콘솔 에러 0개.
  - `while True:\n    x = 1` 실행 → 3초 안에 Timeout 한국어 문구가 보이고, 이어서 `bot.move("forward")` 실행 → 성공(**Review Focus 5**)
  - `bot.move("foward")` → 정한 한국어 문구가 보이고 1번 줄에 오류 표시가 있다.
  - 네트워크 요청이 모두 같은 출처(`127.0.0.1:4173`)에서 나온다.
- [ ] **Step 2:** `bun run e2e` → FAIL
- [ ] **Step 3:** 구현한다. 빌드 후 `dist/`에 `micropython.wasm`(settrace 아닌 것)도 들어갔는지 확인하고, 들어갔으면 없애는 방법(예: `loadMicroPython`에 항상 `url`을 넘겨 기본 경로가 쓰이지 않게 하고, Vite가 복사하면 `build.rollupOptions`나 플러그인 없이 해결되는지)을 시도한 뒤 결과를 기록한다.
- [ ] **Step 4:** `bun run e2e` → PASS, `bun test` → PASS
- [ ] **Step 5: Commit** — `feat: 편집기, 워커 실행, 시간 초과 처리, 한국어 오류 화면`

### Task 7: 3D 세계 — 씬, 모델, 아바타, 재생기

**Files:**
- Create: `src/render/scene.ts`, `src/render/models.ts`, `src/render/collide.ts`, `src/render/avatar.ts`, `src/play/replayer.ts`
- Modify: `src/main.ts`
- Test: `tests/collide.test.ts`, `tests/replayer.test.ts`

**Interfaces:**
- Consumes: `buildMesh`, `createAtlas`, `World`, `RunEvent`, `BotState`
- Produces:
  - `moveAABB(w: World, pos: Vec3, half: { x: number; y: number }, delta: Vec3): { pos: Vec3; onGround: boolean }` — `pos`는 발 중심, 박스 폭 `2*half.x`, 높이 `2*half.y`. 축별로 x→y→z 순서로 움직이고 solid 블록에 막힌다. 아바타 크기는 폭 0.6, 높이 1.5다.
  - `createScene(canvas: HTMLCanvasElement): { setWorld(w: World): void; robot: THREE.Group; avatar: THREE.Group; camera; render(dt: number): void; follow(target: THREE.Object3D | null): void; worldToScreen(v: THREE.Vector3): { x: number; y: number } }` — 하늘 그라데이션(셰이더 없이 `scene.background`에 CanvasTexture), 해 방향 DirectionalLight + HemisphereLight, `MeshLambertMaterial({ map, vertexColors: true })`, `setPixelRatio(min(devicePixelRatio, 2))`
  - `createRobot(): THREE.Group` — 박스 조합의 독자 디자인(둥근 느낌의 몸통, 안테나, 화면 얼굴). `createAvatar(): THREE.Group` — 머리·몸·팔다리 비율을 스티브/로블록스 기본 아바타와 다르게 한다(예: 큰 머리, 짧은 다리, 후드).
  - `createAvatarControls(avatar, camera, world, dom): { update(dt): void; enabled: boolean }` — WASD 이동(카메라 기준), Space 점프, 마우스 드래그로 시점 회전, 휠로 거리 조절. **`document.activeElement`가 편집기 안이면 키 입력을 무시한다.** y < -10이면 `level.player`로 돌려보낸다.
  - `class Replayer { constructor(o: { apply(ev: RunEvent, t: number): void; onLine(n: number | null): void; onSay(text: string): void; onPrint(text: string): void; stepMs?: number /* 300 */ }); play(events: RunEvent[]): Promise<'done' | 'cancelled'>; cancel(): void; update(dtMs: number): void }` — 시간은 `update`로만 흐른다(테스트 가능). `apply(ev, t)`의 t는 0→1 진행도다. 실패한 move는 반 칸 갔다 돌아오는 "쿵" 동작으로 보여 준다.
- `main.ts` 흐름: 실행을 누르면 `replayer.cancel()` → 월드와 로봇을 레벨 시작 상태로 되돌림 → `client.run` → `replayer.play(result.events)` → 끝나면 오류나 성공/실패 패널을 보여 준다. 재생 중에는 `follow(robot)`, 끝나면 `follow(avatar)`. 실패 시 로봇 말풍선 문구: 마지막 실패 이벤트가 `edge`면 "어? 더 가면 떨어져요!", `wall`이면 "앞이 막혔어요!", 실패가 없으면 "아직 깃발에 못 갔어요." (strings.ts)
- `say` 말풍선은 HTML div를 `worldToScreen(로봇 머리 위)`에 매 프레임 배치한다.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `collide`: 바닥 위 y=3에서 아래로 `delta.y=-5` → `pos.y === 1`, `onGround`. 벽 쪽으로 `delta.x=+2` → 벽 앞에서 멈춘다(블록 면 - half.x).
  - `replayer`: 이벤트 3개, stepMs 300 → `update(300)` 3번 뒤 `'done'`, onLine 호출 순서 = 이벤트 줄 순서, 마지막에 `onLine(null)`. 재생 중 `cancel()` → `'cancelled'`, 그 뒤 `update`해도 `apply`가 더 불리지 않는다(**Review Focus 4**).
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** `bun test` PASS, `bun run typecheck` PASS
- [ ] **Step 5: Commit** — `feat: 3D 블록 세계, 로봇·아바타, 이벤트 재생`

### Task 8: 끝까지 플레이 E2E + 레벨 진행

**Files:**
- Modify: `src/main.ts`, `src/ui/hud.ts`
- Test: `e2e/play.spec.ts`

**Interfaces:**
- `main.ts`는 테스트용으로 `window.__pyblock = { scene, robot, avatar, levelIndex }`를 노출한다.
- 성공 패널의 [다음 레벨] → `LEVELS[i+1]`을 로드한다(월드, 로봇, 아바타, NPC, startCode). 마지막 레벨이면 "1단계 끝! 다음 레벨은 곧 나와요" 문구를 보여 준다. URL `?level=N`으로 시작 레벨을 고를 수 있다(테스트·공유용).

- [ ] **Step 1: 실패하는 E2E 작성**
  - 레벨 1 → 3을 각 레벨의 reference로 차례로 깬다. 매번 성공 패널이 뜨고, 다음 레벨 제목이 바뀐다. 콘솔 에러 0개. 레벨 1 화면과 성공 화면 스크린샷을 저장한다(`deviceScaleFactor: 2`, `test-results/`).
  - 재생 도중 실행을 다시 누르면 로봇이 시작 칸에서 다시 출발하고, `scene.children` 안의 로봇 그룹은 하나다(**Review Focus 4**, `window.__pyblock` 디버그 핸들로 확인).
  - 편집기를 클릭하고 `wasd ` 입력 → 아바타 위치는 그대로고, 편집기에는 `wasd `가 들어간다. 캔버스를 클릭한 뒤 `w`를 누르고 있으면 아바타가 움직인다(**Review Focus 3**).
  - `requestAnimationFrame` 60프레임의 평균 프레임 시간이 33ms 미만이다(헤드리스라 참고용, 실패 시 경고만).
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** `bun run e2e` PASS, `bun test` PASS
- [ ] **Step 5:** `dist/` 전체 크기를 gzip 기준으로 재서 3MB 이하인지 확인하고 결과를 기록한다: `find dist -type f -exec gzip -9c {} \; | wc -c`
- [ ] **Step 6: Commit** — `feat: 레벨 1~3 끝까지 플레이`

### Task 9: 아티팩트로 게시하고 실제 뷰어에서 확인

설계 §13의 위험 "아티팩트에서 wasm fetch·컴파일 허용 여부"를 확인한다.

**Files:** 없음(빌드 결과 게시). 결과는 `docs/HANDOFF.md`에 기록한다.

- [ ] **Step 1:** `guide`(topic: pages)를 읽고 규칙을 확인한다. 아티팩트가 허용하는 파일 형식에 `.wasm`이 있는지, Worker가 자기 파일로 뜨는지 확인한다.
- [ ] **Step 2:** `bun run build` 후 `publish_files`로 `dist/` 전체를 게시한다(`as`는 `dist/` 기준 상대 경로, title "파이블록", icon "game").
- [ ] **Step 3:** `anthropic-skills:artifact-emulator`로 게시본을 열고, 레벨 1을 reference로 깬 뒤 스크린샷과 콘솔 에러를 확인한다.
- [ ] **Step 4:** wasm 로드가 막히면 설계 §13의 대안을 적용한다. wasm을 base64로 JS에 넣고 `loadMicroPython`에 `url` 대신 `data:` URL이나 Blob URL을 넘긴다. 다시 게시하고 확인한 뒤 커밋한다(`fix: 아티팩트에서 wasm 로드`).
- [ ] **Step 5:** 사용자에게 링크를 전하고, 직접 확인해 달라고 할 것 두 가지를 알린다: ① 편집기에서 한글 입력(IME) — `bot.say("안녕")`이 깨지지 않는지 ② 크롬북·노트북에서 체감 속도.
- [ ] **Step 6:** `docs/HANDOFF.md`의 현재 단계를 갱신한다(게시 링크, 측정 크기, 확인 결과). Commit — `docs: 1단계 게시 결과 기록`
