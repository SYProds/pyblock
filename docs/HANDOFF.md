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
