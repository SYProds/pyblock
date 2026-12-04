# 파이블록 2단계 (커리큘럼 완성) 구현 계획

> **For agentic workers:** Execute task-by-task with TDD. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 레벨 4~12(블록 놓기·캐기 → for → 반복 안의 여러 명령 → if/else → while → 변수 → 리스트 → 함수 → 매개변수)를 추가하고, 힌트(3단계)·고스트 시연·별·진행 저장·효과음·배속을 넣는다.

**Architecture:** 1단계 구조를 그대로 넓힌다. 월드 규칙(`src/shared/rules.ts`)에 놓기·캐기·보기를 더하고, 실행기(`src/python/runner.ts`, `bot_py.ts`)가 새 이벤트를 기록하며, 재생기가 이벤트대로 월드를 바꾸고 다시 메싱한다. 레벨은 계속 데이터(`src/levels/index.ts`)이고, 문구는 6개 언어 표(`src/ui/i18n/*.ts`)에 있다.

**Tech Stack:** 1단계와 같음 + jsfxr 1.4.1 (Unlicense, 2026-12-04 최신 확인). 시작할 때 모든 의존성의 최신 버전을 다시 확인하고 바뀐 것이 있으면 올린다(사용자 규칙).

**Spec:** `docs/superpowers/specs/2026-12-03-python-voxel-learning-game-design.md` (§6.2 레벨 흐름, §6.3 커리큘럼, §6.4 API, §8 레벨 데이터, §9 사운드, §14 2단계)

## Global Constraints

- 1단계 계획의 Global Constraints 전부(특수 헤더 없음, CDN 없음, 정확한 버전 고정, MicroPython settrace, 실패에 벌 없음, 긴 설명문 금지).
- 화면 문구는 6개 언어 표에만 둔다. 한국어 표가 형태의 기준이고, 다른 언어에 빠진 문구는 테스트가 잡는다(`tests/i18n.test.ts`). Python 코드·API 이름·블록 이름은 영어다.
- 값 뒤에 조사를 붙이지 않는다(`없는 블록이에요: 'xx'` 형식). 기존 테스트가 이를 검사한다.
- 레벨마다 참고 정답이 모든 변형에서 목표를 이루고 별 3개를 받아야 한다. 시작 코드는 목표를 이루지 않아야 한다.
- 휴대폰(390×664, 681×402)에서도 새 버튼까지 한 화면에 들어간다(1단계 `e2e/phone.spec.ts` 확장).

## 설계 결정 (내 판단 — 설계 문서가 열어 둔 부분)

1. **놓기·캐기·보기의 대상 칸**: 모두 로봇 **앞 칸 기준**이다. `"forward"`=앞 칸(발 높이), `"up"`=앞 칸의 한 칸 위, `"down"`=앞 칸의 한 칸 아래(바닥 높이). 그래서 `place("plank", "down")`은 앞의 구멍이나 물을 메우고(다리), `place(...)`는 앞에 벽을 쌓고, `dig()`는 앞을 막은 블록을 캔다. 기본값은 `"forward"`.
2. **놓기**: 대상 칸이 비었거나 물이면 놓는다(물은 덮어씀). 인벤토리에서 하나 뺀다. 실패: 칸이 차 있음(`full`), 가진 블록 없음(`none`), 맵 밖(`edge`). 로봇 자신의 칸은 대상이 될 수 없다(앞 칸 기준이라 자연히 그렇다).
3. **캐기**: 대상 칸이 고체면 공기로 바꾸고 그 블록을 인벤토리에 넣는다. 실패: 비어 있음(`empty`, 물 포함), 목표 블록·바닥 맨 아래층(y=0의 `goal`)은 못 캠(`hard`), 맵 밖(`edge`).
4. **보기**: `bot.look(where="forward")`는 대상 칸의 블록 이름 문자열(`"air"`, `"water"`, `"ore"` …). 이벤트 하나를 남긴다(로봇이 고개를 숙이거나 드는 짧은 동작).
5. **세기**: `bot.count(name)`은 인벤토리 개수(정수). 이벤트 없음.
6. **인벤토리**: 레벨 데이터 `inventory: Record<블록 이름, number>`. 무한은 `Infinity`(postMessage로 그대로 전달됨). 화면 왼쪽 위에 작은 줄로 보인다(`🎒 plank ∞ · ore 2`).
7. **목표**: `goal: { reach?: Vec3; blocks?: { at: Vec3; block: Block }[]; say?: string }` — 있는 조건을 **모두** 만족해야 성공. `say`는 마지막으로 `bot.say`한 글자가 같으면 된다.
8. **변형(무작위)**: `variants?: { fills: Fill[]; goal?: Partial<Goal> }[]`. 실행할 때마다 메인이 변형 하나를 무작위로 골라 확정된 레벨을 워커와 재생기에 똑같이 넘긴다(`applyVariant(level, i)`). 시연과 레벨 첫 화면은 변형 0.
9. **별**: 빈 줄과 주석 줄을 뺀 줄 수. 레벨 데이터 `stars: [별3_최대, 별2_최대]`. 넘으면 별 1개. 별은 진행을 막지 않는다.
10. **고스트 시연**: 새 개념 레벨(`demo: true`: 4, 5, 7, 8, 9, 10, 11, 12)에 처음 들어가면, 로봇이 반투명으로 **시작 코드**를 한 번 실행해 보여 준 뒤 제자리로 돌아온다. 시작 코드는 편집기에 남아, 아이는 한 부분만 바꾸면 된다(설계 §6.2).
11. **힌트(💡)**: 누를 때마다 1→2→3단계. 1: 방향 제시(문장), 2: 개념 시연(문장 + 시연 레벨이면 시연 다시 재생), 3: 거의 정답인 코드 일부(문장). 힌트는 NPC 말풍선 자리에 보이고, 레벨을 바꾸면 처음부터.
12. **진행 저장**: `localStorage['pyblock.progress'] = { stars: { [레벨 id]: 최고 별 } }`. 깬 레벨의 다음 레벨까지 열린다. 오른쪽 위 레벨 선택 상자에 `4 ★★☆` 형식으로 보인다. 저장이 막힌 환경에서도 그 세션 동안은 진행된다(try/catch).
13. **배속**: 오른쪽 위 `×1`/`×2` 버튼(기본 300ms, ×2는 150ms; 긴 프로그램 자동 가속은 그대로).
14. **효과음**: jsfxr 프리셋을 시작할 때 한 번 만들어 둔다 — 이동 `blipSelect`, 놓기 `click`, 캐기 `hitHurt`, 성공 `powerUp`, 실패 `jump`. 오른쪽 위 🔊/🔇 버튼, 선택은 저장. 첫 사용자 동작 전에는 재생하지 않는다(브라우저 정책).
15. **설계 표와 다른 레벨 과제** (이유):
    - 5 `for`: 설계는 "다리 10칸"이지만 3레벨부터 `move("forward", 10)`이 있어서 이동만으로는 반복이 필요 없다. → 다리를 **놓으면서** 건너는 과제(몸체 2줄).
    - 6 반복 안의 여러 명령: 계단 대신 **지그재그 길**(몸체 4줄: 이동·오른쪽·이동·왼쪽). 계단은 1칸씩 기어오르는 규칙 때문에 몸체가 5보다 2줄과 같아져 새 개념이 안 된다.
    - 12 매개변수 함수: "높이가 다른 기둥" 대신 **길이와 색이 다른 벽**. 앞 칸 기준 놓기로는 기둥을 2칸보다 높게 못 쌓는다.

## Review Focus

1. **놓기·캐기 뒤 재생 화면과 판정의 월드가 같아야 한다.** 재생이 블록을 바꾸는 순서·위치가 워커 판정과 다르면 "깼는데 실패"가 된다. → Task 5 E2E(재생 후 메인 월드 == 워커 최종 월드)
2. **무작위 변형 레벨에서 같은 실행의 워커와 화면이 같은 변형을 써야 한다.** → Task 5 테스트
3. **힌트·시연 중에 실행을 누르거나 레벨을 바꿔도 로봇이 둘이 되거나 반투명이 남지 않아야 한다.** → Task 6 E2E
4. **진행 저장이 막힌 브라우저(Claude 앱 프레임 등)에서도 게임이 진행돼야 한다.** → Task 7 E2E(`localStorage` 던지기)
5. **휴대폰 한 화면에 새 버튼(💡, ×2, 🔊, 레벨 선택)이 다 들어가고 3D 화면이 150px 이상 남아야 한다.** → Task 8 E2E

---

## 파일

```
src/shared/blocks.ts     색 블록 6개 추가(red, orange, yellow, green, blue, purple), PLACEABLE 목록
src/shared/types.ts      Goal, Inventory, Variant, RunEvent(place/dig/look), Level 확장
src/shared/rules.ts      targetCell, place, dig, look, applyVariant, isGoalMet 확장, starsFor
src/python/bot_py.ts     place/dig/look/count + 인자 검사
src/python/runner.ts     인벤토리·월드 변경, say 기록, 새 이벤트
src/python/errors.ts     block/where 인자 오류
src/levels/index.ts      레벨 4~12, 레벨 1~3에 stars/inventory 추가
src/render/atlas.ts      색 블록 타일, 32칸 아틀라스
src/render/mesher.ts     ATLAS_COLS 32
src/play/sound.ts        jsfxr 효과음(새 파일)
src/ui/progress.ts       진행 저장(새 파일)
src/main.ts, src/ui/hud.ts, index.html, src/style.css   힌트·시연·별·레벨 선택·배속·소리·인벤토리
src/ui/i18n/*.ts         새 문구(6개 언어)
tests/*.test.ts, e2e/*.spec.ts
```

---

### Task 1: 블록 놓기·캐기·보기 규칙

**Interfaces (Produces):**
- `enum Block` 끝에 `Red, Orange, Yellow, Green, Blue, Purple` 추가(기존 번호 유지). `BLOCKS`에 이름 `red` … `purple`, 모두 solid.
- `export const PLACEABLE = ['plank', 'stone', 'brick', 'sand', 'glass', 'wood', 'red', 'orange', 'yellow', 'green', 'blue', 'purple']` (blocks.ts)
- `blockByName(name: string): Block | undefined`
- `type Where = 'forward' | 'up' | 'down'`
- `targetCell(bot: BotState, where: Where): Vec3` — 앞 칸의 (y, y+1, y-1).
- `place(w: World, bot: BotState, inv: Inventory, name: string, where: Where): { ok: true; at: Vec3 } | { ok: false; at: Vec3; reason: 'full' | 'none' | 'edge' }` — 성공하면 `w`와 `inv`를 바꾼다.
- `dig(w, bot, inv, where): { ok: true; at: Vec3; block: string } | { ok: false; at: Vec3; reason: 'empty' | 'hard' | 'edge' }`
- `look(w, bot, where): string` — 맵 밖이면 `'air'`.
- `type Inventory = Record<string, number>` (types.ts)

- [ ] **Step 1: 실패하는 테스트** — `tests/rules.test.ts`에 추가: 바닥 5×5, 로봇 (2,1,2) 북쪽.
  - `targetCell` forward (2,1,1), up (2,2,1), down (2,0,1).
  - `place(..., 'plank', 'down')`: (2,0,1)이 물이면 성공하고 plank가 되며 인벤토리가 1 줄어든다. grass면 `full`. 인벤토리 0이면 `none`. `Infinity`는 줄지 않는다.
  - `dig(forward)`: (2,1,1)에 ore면 성공, 칸이 공기가 되고 `inv.ore === 1`. 비었으면 `empty`, 물이면 `empty`, goal이면 `hard`. 북쪽 끝에서 `edge`.
  - `look`: forward 공기면 `'air'`, down이면 `'grass'`.
- [ ] **Step 2:** `bun test tests/rules.test.ts` → FAIL
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** PASS, `bun run typecheck` PASS
- [ ] **Step 5: Commit** — `feat: place, dig and look rules`

### Task 2: Python API — place, dig, look, count

**Interfaces:**
- Consumes: Task 1.
- Produces (bot_py.ts): `bot.place(block, where="forward")`, `bot.dig(where="forward")`, `bot.look(where="forward") -> str`, `bot.count(block) -> int`. `ApiName`에 `'place' | 'dig' | 'look' | 'count'` 추가.
- 인자 검사(Python에서, `BotArgError`): `where`가 forward/up/down 아님 → `where|<repr>|forward,up,down`; 블록 이름이 `PLACEABLE`에 없음(place) 또는 `BLOCKS` 이름에 없음(count) → `block|<repr>|<쉼표로 이은 후보>`; 문자열 아님 → 같은 `block`.
- RunEvent 추가: `{ kind: 'place'; line; at: Vec3; block: string; ok: boolean; reason? }`, `{ kind: 'dig'; line; at; block: string; ok; reason? }`, `{ kind: 'look'; line; at; block: string }`, `{ kind: 'say' … }`는 그대로.
- runner: `run(level, code)`가 레벨 인벤토리를 복사해 쓰고, `RunResult`에 `world: World`(최종 월드)와 `said: string | null`(마지막 say)을 더한다.
- errors.ts: `where`, `block` 종류의 한국어(및 6개 언어) 문구. 비슷한 이름 제안은 기존 `suggest` 사용.
- 실패한 놓기·캐기는 실행을 멈추지 않는다(이동과 같음). 반환값: place는 `True/False`, dig는 캔 블록 이름 또는 `None`.

- [ ] **Step 1: 실패하는 테스트** — `tests/runner.test.ts`(물 앞 픽스처, 인벤토리 `{ plank: 1 }`):
  - `bot.place("plank", "down")\nbot.move()` → place 이벤트 ok, move 이벤트 ok, `result.world.get(4,0,7) === Block.Plank`
  - 두 번째 `place`는 `reason: 'none'`, 반환 `False`
  - `print(bot.look())` → `"air"`; `print(bot.look("down"))` → `"water"`
  - `bot.dig("down")` 을 grass 앞에서 → ok, 이어서 `print(bot.count("grass"))` → `1`
  - 레벨 api에 place가 없으면 `locked`
- [ ] **Step 2: 실패하는 테스트** — `tests/errors.test.ts`: `bot.place("plnk")` → `'plank'` 제안, `bot.place("plank", "left")` → where 문구에 `'down'`, `bot.count(3)` → block 문구. 조사 검사(기존 테스트)를 새 메시지에도 적용.
- [ ] **Step 3:** FAIL 확인 → **Step 4:** 구현(6개 언어 문구 포함, `tests/i18n.test.ts`가 누락을 잡음) → **Step 5:** PASS
- [ ] **Step 6: Commit** — `feat: bot.place, dig, look and count`

### Task 3: 목표·변형·별

**Interfaces:**
- `type Goal = { reach?: Vec3; blocks?: { at: Vec3; block: Block }[]; say?: string }`; `Level.goal: Goal`(기존 `{ type: 'reach', at }`를 `{ reach }`로 바꾸고 레벨 1~3·픽스처·main의 실패 문구·카메라 깃발 위치를 함께 고친다).
- `isGoalMet(level, bot, world, said): boolean` — 있는 조건 전부.
- `type Variant = { fills: Fill[]; goal?: Partial<Goal> }`; `Level.variants?: Variant[]`; `applyVariant(level, i): Level` — fills를 뒤에 덧붙이고 goal을 덮어쓴 새 레벨.
- `Level.stars: [number, number]`; `countLines(code): number`(빈 줄·`#` 주석 줄 제외); `starsFor(level, code): 1 | 2 | 3`.
- 깃발: `reach`가 있으면 그 칸, 없으면 깃발을 숨긴다. `blocks` 목표 칸은 반투명 유령 블록으로 미리 보여 준다(무엇을 지을지 보이게).

- [ ] **Step 1: 실패하는 테스트** — `tests/rules.test.ts`: reach만/blocks만/say만/셋 다; `applyVariant`가 원본을 바꾸지 않음; `countLines("# a\n\nbot.move()\n  # b\nbot.turn('left')")===2`; starsFor 경계값.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 + 레벨 1~3에 `stars`(1: [1,2], 2: [5,7], 3: [1,2]) → **Step 4:** `bun test` 전체 PASS
- [ ] **Step 5: Commit** — `feat: goals with blocks and say, level variants, stars`

### Task 4: 색 블록 그래픽과 재생 중 월드 변경

**Interfaces:**
- atlas.ts: 32칸(512×16)으로 늘리고 색 블록 6개 타일(단색 + 가장자리 어둡게). mesher.ts `ATLAS_COLS = 32`.
- main.ts `apply(ev, t)`: `place` 성공 → t=1에서 `world.set` + `view.setWorld(world)`; 진행 중엔 블록이 로봇 앞에서 살짝 내려오는 작은 상자(별도 Mesh 하나 재사용). `dig` 성공 → t=1에서 공기로 바꾸고 다시 메싱, 진행 중엔 로봇 팔 흔들기. 실패한 place/dig → "쿵"(기존 move 실패 동작 재사용). `look` → 머리를 앞/위/아래로 기울였다 돌아오기.
- 실행 시작마다 월드를 레벨(변형 적용) 시작 상태로 다시 만든다.
- 실패 이유 문구 추가: `full`, `none`, `empty`, `hard`(말풍선·콘솔, 6개 언어).

- [ ] **Step 1: 실패하는 테스트** — `tests/mesher.test.ts`: 색 블록 6개가 서로 다른 타일 번호를 받고 32칸 안에 있다. 재생 중 월드 변경은 레벨이 생기는 Task 5에서 E2E로 검증한다.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5: Commit** — `feat: show placed and dug blocks during replay`

### Task 5: 레벨 4~12

**Interfaces:** `LEVELS`에 9개 추가. 각 레벨: `size, fills, bot, player, goal, api, inventory, startCode, reference, stars, demo?, variants?`. 제목·NPC·힌트 3개는 6개 언어 표의 `levels[id]`(`hints: [string, string, string]`, 레벨 1~3에도 추가).

| id | 개념 | 과제 | api 추가 | 인벤토리 | 참고 정답(요지) | 별 |
|---|---|---|---|---|---|---|
| 4 | 놓기·캐기 | 물 한 칸 끊긴 다리를 메우고, 길을 막은 2칸 높이 돌벽을 한 칸 캐서 지나 깃발로 | place, dig | plank 1 | move 2 → place plank down → move 2 → dig → move 2 | [6, 8] |
| 5 | `for` | 물 6칸을 판자를 놓으며 건너 깃발로 | — | plank ∞ | `for i in range(6):` place down, move → move | [4, 6] |
| 6 | 여러 명령 반복 | 지그재그 길(앞·오른쪽·앞·왼쪽 ×3) | — | — | `for i in range(3):` move, turn right, move, turn left | [5, 9] |
| 7 | `if`/`else` | 8칸 복도: 칸마다 광석 블록이 막거나 바닥이 비어 있음(변형 3개). 광석이면 캐고 아니면 판자를 놓고 전진 | look | plank ∞ | for 8: `if bot.look() == "ore": dig() else: place("plank","down")`, move | [6, 9] |
| 8 | `while` | 벽돌 벽까지 전진, 거리는 5·7·9칸(변형). 목표: 벽 바로 앞 | — | — | `while bot.look() != "brick": bot.move()` | [2, 4] |
| 9 | 변수 | 8칸 복도의 광석을 캐며 끝까지 가서 캔 개수를 말하기(3·4·5개 변형, `count` 잠금) | — | — | `n = 0` … `n = n + 1` … `bot.say(n)` | [8, 11] |
| 10 | 리스트 | 빨·주·노·초·파 무지개 벽 5칸(뒤로 가며 앞에 놓기) | count | 색 ∞ | `colors = [...]`, `for c in colors: place(c); move("back")` | [4, 7] |
| 11 | `def` | 같은 2칸 기둥 3개(2칸 간격) | — | stone ∞ | `def pillar(): place; place up` + for 3: pillar, 옆으로 2칸 | [8, 12] |
| 12 | 매개변수 | 빨강 3칸·파랑 2칸·노랑 1칸으로 이어진 벽 | — | 색 ∞ | `def wall(block, n): for: place(block); move("back")` + 3번 호출 | [7, 10] |

시작 코드(시연되는 코드, 아이가 한 부분만 바꿈):
- 4: `bot.move("forward", 2)\nbot.place("plank", "down")\n` (다리만 메움 → 이어 쓰게)
- 5: `for i in range(2):\n    bot.place("plank", "down")\n    bot.move()\n` (숫자 바꾸고 한 줄 추가)
- 6: `for i in range(1):\n    bot.move()\n    bot.turn("right")\n`
- 7: `if bot.look() == "ore":\n    bot.dig()\nbot.move()\n`
- 8: `while bot.look() == "brick":\n    bot.move()\n` (`==`를 `!=`로)
- 9: `n = 0\nn = n + 1\nbot.say(n)\n`
- 10: `colors = ["red", "orange"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n`
- 11: `def pillar():\n    bot.place("stone")\n\npillar()\n`
- 12: `def wall(block, n):\n    for i in range(n):\n        bot.place(block)\n        bot.move("back")\n\nwall("red", 1)\n`

- [ ] **Step 1: 실패하는 테스트** — `tests/levels.test.ts`를 모든 레벨·모든 변형으로 넓힌다: 참고 정답 성공 + 별 3 + 오류 없음, 시작 코드는 실패 + 오류 없음, 아바타·로봇 시작 칸 규칙(기존), `reach`가 있으면 그 아래가 goal 블록, 각 레벨 api가 참고 정답에 필요한 명령을 모두 포함, 9번 레벨에 `count` 없음, 모든 언어 표에 `levels[id]`와 힌트 3개.
- [ ] **Step 2:** FAIL → **Step 3:** 레벨 데이터와 6개 언어 문구 작성 → **Step 4:** `bun test` PASS
- [ ] **Step 5: E2E** — `e2e/phase2.spec.ts`: 레벨 4와 10의 참고 정답 실행 후 메인 월드가 `lastResult.world`와 칸마다 같다(**Review Focus 1**). 레벨 8을 5번 실행해 매번 `lastResult.final`과 화면 로봇 위치가 같고 성공한다(**Review Focus 2**).
- [ ] **Step 6: Commit** — `feat: levels 4-12`

### Task 6: 힌트와 고스트 시연

**Interfaces:**
- hud: `#hint` 버튼(💡, `#buttons` 안 세 번째, 좁은 화면에서는 아이콘만). `onHint(cb)`.
- main: `hintStep` 0~3; 누르면 `S.levels[id].hints[step]`를 NPC 자리에 보여 주고, 2단계이고 `level.demo`면 `playDemo()`. 레벨 로드·성공 시 0으로.
- `playDemo()`: 로봇을 반투명(재질 `transparent`, `opacity 0.45`)으로 바꾸고 시작 코드를 변형 0으로 실행·재생한 뒤 월드·로봇·불투명을 되돌린다. 시연 중 실행을 누르면 시연을 취소하고 바로 일반 실행(**Review Focus 3**). 레벨에 처음 들어갈 때(세션당 레벨마다 한 번) 자동 재생.

- [ ] **Step 1: 실패하는 E2E** — `e2e/phase2.spec.ts`: 레벨 5 진입 → 로봇이 반투명(`__pyblock.view.robot` 재질 opacity < 1)으로 움직이다가 끝나면 불투명·시작 칸; 💡 세 번 → NPC 문구가 힌트 1·2·3 순서; 시연 중 실행 → 로봇 하나, 불투명, 결과 정상; 레벨을 바꾸면 힌트 단계 초기화.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5: Commit** — `feat: three-step hints and ghost demo`

### Task 7: 별, 진행 저장, 레벨 선택, 인벤토리 표시, 배속

**Interfaces:**
- `src/ui/progress.ts`: `loadProgress(): Progress`, `saveStars(id, stars): Progress`, `isUnlocked(p, index): boolean` — 저장 실패는 조용히 무시하고 메모리 값으로 계속.
- 성공 패널: `★★☆` + `S.ui.lines(n, best)`(예: "3줄로 성공! 별 3개는 2줄 이하") — 별 3이면 칭찬 문구.
- 오른쪽 위 묶음: 레벨 선택 `<select id="levelpick">`(열린 레벨만, `4 ★★☆`), 언어 선택, `#speed`(×1/×2), `#sound`(🔊/🔇). 좁은 화면에서 한 줄에 들어가게.
- 인벤토리 줄 `#inv`(왼쪽 위): 레벨 인벤토리가 있을 때만, 재생에 맞춰 갱신.
- URL `?level=N`은 열린 레벨까지만(잠긴 레벨이면 가장 높은 열린 레벨).

- [ ] **Step 1: 실패하는 테스트** — `tests/progress.test.ts`(가짜 storage, 던지는 storage 포함); `e2e/phase2.spec.ts`: 레벨 1 깨기 → 선택 상자에 2가 생기고 `1 ★★★`; 새로고침 뒤 유지; `localStorage`가 던지게 만든 페이지에서도 1→2 진행(**Review Focus 4**); ×2에서 같은 프로그램 재생 시간이 절반 근처; 레벨 4에서 판자를 놓으면 `#inv`가 `plank 0`.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5: Commit** — `feat: stars, saved progress, level picker, inventory, speed`

### Task 8: 효과음과 휴대폰 배치

**Interfaces:**
- `src/play/sound.ts`: `createSound(): { play(name: 'move' | 'place' | 'dig' | 'success' | 'fail'): void; muted: boolean }` — jsfxr로 미리 생성, `muted`는 저장. 재생 실패(오디오 차단)는 무시.
- 재생기 이벤트 시작 시 소리.
- `e2e/phone.spec.ts`의 "한 화면" 검사를 새 버튼 포함으로 확장(**Review Focus 5**).

- [ ] **Step 1: 실패하는 테스트** — `e2e/phase2.spec.ts`: 🔊 누르면 🔇로 바뀌고 새로고침 뒤 유지; 소리 켠 상태로 레벨 1 실행 시 콘솔 오류 0. `e2e/phone.spec.ts`: 390×664·402×681·681×402에서 `#run`, `#hint`, `#levelpick`, `#lang`, `#speed`, `#sound`가 모두 화면 안, 서로 겹치지 않음, 3D 150px 이상.
- [ ] **Step 2:** FAIL → **Step 3:** 구현(`bun add --exact jsfxr@1.4.1`) → **Step 4:** PASS
- [ ] **Step 5: Commit** — `feat: sound effects; phone layout for new controls`

### Task 9: 끝까지 플레이와 배포

- [ ] **Step 1: E2E** — `e2e/play.spec.ts`를 레벨 1→12 전체 참고 정답 플레이로 넓힌다(각 레벨 성공 패널, 마지막에 모두 깼다는 문구, 콘솔 오류 0). 6개 언어 각각 레벨 7 화면 스크린샷을 저장해 눈으로 확인(글자 넘침).
- [ ] **Step 2:** `bun test`, `bun run e2e` 전체 PASS, `dist` gzip 크기 기록(3MB 이하).
- [ ] **Step 3:** Sonnet 5.5 플레이 테스터 1명에게 휴대폰·데스크톱으로 4~12를 초보처럼 플레이시키고, 보고된 버그를 재현·수정.
- [ ] **Step 4:** `docs/HANDOFF.md` 갱신, `main`에 합쳐 푸시(GitHub Pages 자동 배포), 실제 사이트에서 레벨 12 정답 실행 확인.
- [ ] **Step 5: Commit** — `docs: phase 2 handoff`
