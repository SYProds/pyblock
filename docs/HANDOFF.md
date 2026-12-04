# Handoff — 파이블록 (Python 학습용 블록 세계 웹게임)

이 문서는 일반 채팅 세션(2026-12-03)에서 나눈 대화를 Claude Code 세션으로 넘기기 위한 요약이다. 설계 문서: `docs/superpowers/specs/2026-12-03-python-voxel-learning-game-design.md`

## 사용자와 작업 방식
- 사용자는 한국어로 대화한다. 답변도 한국어로.
- 서브에이전트는 기본 Haiku 5.5, 복잡한 작업만 Opus 5.5.
- 조사 결과의 핵심 수치는 서브에이전트 보고를 그대로 믿지 말고 1차 자료로 직접 검증한다.
- superpowers 워크플로를 따른다: brainstorming → (설계 문서 승인) → writing-plans → 구현.

## 현재 단계
- brainstorming 거의 완료. 설계 문서 초안 작성 + 빌더 검토(Opus) 반영 완료.
- 2026-12-04 Claude Code 세션: ① npm·jsdelivr 접속 확인 ✔ ② 설계 문서 승인 ✔ ③ 1단계(수직 슬라이스) 구현 계획 작성 → `docs/superpowers/plans/`.
- 이전 환경은 npm 레지스트리와 CDN이 막혀 있었다. 새 환경에서 `npm view three version` 이 되는지 먼저 확인하고, 안 되면 사용자에게 Claude Code 클라우드 환경의 Network access를 Limited + "Allow package managers"로 바꿔 달라고 요청한다.

## 사용자가 정한 것
- 목표: 아이들이 스스로 Python 기초를 익힘. 설정·설명문 없이 게임을 하면서 자연스럽게.
- 대상: 13세 이상. 블록 코딩 없이 진짜 Python 타이핑.
- 마인크래프트/로블록스풍 블록 세계, TypeScript 웹게임. 모델·맵·오브젝트는 Claude가 만든다.
- Python 런타임: **MicroPython WebAssembly** (`@micropython/micropython-webassembly-pyscript`, 확인 시점 1.29.0-6).
- 실행 방식: **"먼저 실행 → 결과 재생"** (워커에서 끝까지 실행해 이벤트 기록 → 메인에서 애니메이션 재생). 실시간 실행(Pyodide + SharedArrayBuffer)은 기각.

## 조사 결과 요약 (2026-12-03 기준, 직접 검증한 것은 ✔)
- three.js r187 (2026-10-30) ✔ — 채택, WebGL 기본, 자체 청크 메셔.
- noa-engine: master 마지막 커밋 2023-05-19 ✔ — 기각. Voxelize: Rust 서버 필요 — 기각.
- Pyodide 314.0.8 (2026-11-13) ✔ — 무거워서 MVP에선 미사용, 나중 교체 가능하게 어댑터 뒤에.
- MicroPython WASM: 기본 약 303KB, 캐시 후 수 ms 시작 (PyScript 문서). `sys.settrace` 기본 빌드에 없음 → 줄 번호는 다른 방법으로.
- 편집기: CodeMirror 6 (Monaco는 공식적으로 모바일 미지원). 한글 IME는 실제 확인 필요.
- 에셋: 전부 코드로 절차적 생성. 예비용 CC0: Kenney, Quaternius. 효과음 jsfxr(Unlicense). Blender는 쓰지 않음(블록 모양엔 이득 없음, Blender MCP는 GUI 필요·보안 문제).
- 복셀 npm 라이브러리들은 2015–2016년에 멈춤 → 메셔·DDA 레이캐스트·AABB 충돌은 직접 작성.
- Claude 아티팩트 규칙: 자기 파일 상대경로 로드 가능, Worker는 자기 파일/blob URL로 가능, 스크립트는 jsdelivr/npm 허용, **다른 호스트 fetch 차단** → wasm 포함 모든 의존성을 아티팩트 자기 파일로 게시.

## 참고할 스킬 (내용만 참고, 통째 설치 금지)
- 사용: CloudAI-X/threejs-skills (별 4.8k, MIT, r186 기준 검증, 2026-10-19 업데이트) ✔
- 일부 사용: majidmanzarpour/threejs-game-skills (별 3.4k, MIT, 2026-11-27) ✔ — `gameplay-systems`, `qa-release`만. 에셋 생성 스킬은 유료 API 키 요구 + `.bashrc/.zshrc` 읽음 → 제외.
- 아이디어만: QAI level-design (못 푸는 레벨 검사), Xyloforge/claude-game-skills (모바일 성능 규칙), yanacuti voxel-engine-from-scratch (개념).
- 제외: magros voxel 스킬(코드에 문법 오류), Blender MCP, Claude-Code-Game-Studios(과함, 훅 스크립트).

## 1단계 결과 (2026-12-04)
- 브랜치 `phase1-vertical-slice` (로컬 git만, 원격 없음). 계획: `docs/superpowers/plans/2026-12-04-pyblock-phase1-vertical-slice.md`
- 게시: 아티팩트 "파이블록" https://claude.ai/artifact/N2488bWWKcc5rBtchKgRvb (비공개, 소유자만). `bun run build` 후 `dist/` 전체를 publish_files(mode replace)로 다시 올린다.
- 확인됨: 아티팩트 뷰어 안에서 Worker + `micropython-settrace.wasm` 로드·실행 정상(레벨 1 정답 77ms) → wasm base64 대안 불필요.
- 크기: dist 원본 1.6MB, gzip 531KB (목표 3MB 이하).
- 알게 된 것: MicroPython 로더가 프록시 표를 `globalThis`에 둬서 한 실행 환경(페이지/워커)에 인스턴스는 하나만. 들여쓰기 누락은 MicroPython에서 SyntaxError로 나온다. `bun upgrade`는 이 이미지에서 고장 → `npm i -g bun@<ver>`.
- 미확인(사용자 확인 필요): CodeMirror 한글 IME, 실제 기기 fps(헤드리스는 GPU 없이 프레임당 약 100ms), 아티팩트 안 3D 화면(검사 도구에 WebGL 없음).
- 다음: 2단계 계획(블록 놓기·캐기·look·count, 레벨 4~12, 힌트, 별, 진행 저장, 효과음, 고스트 시연, 배속).
- 최종 검토(Opus)에서 미룬 사소한 것 — 2단계에서 처리:
  - 사용자가 `BotArgError`라는 이름의 예외를 직접 만들면 오류 변환기가 죽고 "끝나지 않는 반복" 문구가 뜬다 (`src/python/errors.ts`의 `rest.pop()!`).
  - 한 줄짜리 무한루프의 의심 줄이 바로 앞 줄로 표시될 수 있다 (beat 100ms 제한 때문에 줄 변화를 놓침, `bot_py.ts`).
  - print/say 문자열 길이 제한 없음 (아주 큰 문자열이 postMessage와 DOM으로 그대로 감).
  - `import _bot`으로 직접 부르면 줄 번호·인자 검사 없이 이벤트가 기록된다.
  - [■ 멈춤]은 로봇을 재생 중간 위치에 남기고, 실행 중이 아닐 때도 "멈췄어요"를 찍는다.
  - `type(bot).move = ...`처럼 클래스를 바꾸면 다음 실행에도 남는다(새로고침 필요).
- 플레이 테스트(Sonnet 3명, 2026-12-04)에서 고친 것: input() 즉시 안내, 2,000개 제한 문구와 출력 유지, 긴 프로그램 재생 자동 가속(약 15초), 문서 끝 너머 오류 줄 표시, 글자+숫자·IndexError·KeyError·ValueError·bot 인자 개수 문구, bot.move(3) 안내, 빈 코드 안내, 좁은 창 세로 배치, 물속 카메라, 성공 패널 위치, 레벨 3 시작 받침 확대.
- 플레이 테스트에서 미룬 것: print의 end 인자 무시, 탭/빈칸 섞임 전용 문구, 아바타가 로봇·깃발을 통과함(설계 결정 필요), +x/-z 면 텍스처 좌우 반전(지금은 대칭 무늬라 안 보임), 해가 화면에 안 보임, CodeMirror 괄호 자동 닫기가 Enter에서 `)`를 다음 줄로 밀어냄.
- 설계 결정 필요: 깃발을 지나쳐 물 앞에서 막혀도 마지막 위치가 깃발이면 성공으로 친다(설계 §6.4 "끝난 뒤 목표 판정"대로). 깃발 도착 즉시 멈출지 정해야 함.

## 2차 조사와 다국어 (2026-12-04)
- 분야별 조사 6건(Haiku 5.5 ×5: 터치, 데스크톱 입력, 안내 문구, Python 동작, 화면 배치 / Sonnet 5.5 ×1: UX) 결과를 반영해 고쳤다: 터치 끌기·확대, 휴대폰 한 화면 배치, Tab 들여쓰기·4칸, 둥근 따옴표, 함수 호출 뒤 줄 번호, bot.turn 안내 불일치, 실패 이유 구분(깃발 지나침/물/맵 끝), NPC 반응 등.
- 터치 기기에서는 아바타를 숨기고 카메라가 로봇을 따라간다(사용자 결정). 힌트 버튼·고스트 시연·별·진행 저장은 2단계(사용자 결정).
- 다국어: ko, en, ja, zh(간체), es, fr. 문구는 `src/ui/i18n/*.ts`, 형태는 ko가 기준(타입). 언어 선택: ?lang → 저장된 선택 → 브라우저 언어 → 영어. 워커에는 실행마다 언어를 보낸다. E2E는 `locale: 'ko-KR'` 고정, 다른 언어는 `e2e/i18n.spec.ts`.
- 번역은 Claude가 함. 원어민 검토 권장(특히 ja, fr의 아이 대상 말투).
- 남은 것(2차 조사에서 미룸): print의 end 무시, iPad를 돌렸다 되돌릴 때 카메라가 아바타 기준이라 로봇이 화면 밖일 수 있음, 해가 안 보임, +x/-z 면 텍스처 좌우 반전(지금은 대칭 무늬), exit()/quit() 미지원 문구, 아바타가 로봇·깃발 통과.

## 2단계 완료 (2026-12-04, 오케스트레이터 + 서브에이전트)
- 계획: `docs/superpowers/plans/2026-12-04-pyblock-phase2-curriculum.md`. 작업 9개를 Haiku/Sonnet/Opus 구현 에이전트가 맡고, 작업마다 오케스트레이터가 단위·타입·E2E를 다시 돌리고 Sonnet 검토자가 검토했다.
- 레벨 1~12, place/dig/look/count, 목표(도착·블록·말하기), 무작위 변형(7·8·9), 별(짧은 코드 + 실패 없는 실행), 3단계 힌트, 고스트 시연, 진행 저장(`pyblock.progress`, `pyblock.level`), 레벨 선택, ×2, 효과음(jsfxr 1.4.1), 6개 언어.
- 레벨마다 "우회 풀이" 목록이 `tests/levels.test.ts`에 있다: 개념을 안 쓴 풀이는 한 변형 이상에서 실패하거나 별 2개 이하여야 한다. 새 레벨도 이 규칙을 따른다.
- 테스트: 단위 234, E2E 74. E2E는 `E2E_PORT`로 포트를 바꿀 수 있다(여러 작업 폴더 동시 실행). Playwright는 모든 레벨을 연 진행 상태로 시작한다(`playwright.config.ts`의 storageState), `e2e/progress.spec.ts`만 빈 상태.
- 남은 것: 3단계(자유 섬), 원어민 번역 검토(특히 ja/fr; fr NPC는 길이 한도 130자에 가까움), 실제 기기 확인(소리, GPU, iOS 키보드·선택 휠), 휴대폰 성공 후 편집기 스크롤 위치, 레벨 7에서 캔 광석 위 칸이 떠 있음, 배우지 않은 문법(튜플 풀기·딕셔너리)으로 레벨 11·12를 짧게 푸는 것은 막지 않음, print의 end 무시, 해가 안 보임.
