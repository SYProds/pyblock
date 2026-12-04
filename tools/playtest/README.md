# Playtest kit

A kid's hands and eyes for the game, so an LLM subagent can play PyBlock as a beginner and a second one can review the result.

- `server.mjs` opens one Chromium (desktop 1280x720 or phone 390x664) on a URL and keeps it open. It takes commands over local HTTP and answers with the visible text plus a screenshot path.
- `kid` is the command line for it: `look`, `cursor L C`, `chip N`, `type`, `key`, `run`, `hint`, `drag`, `zoom`, `wait`, `quit`, and so on (see `BRIEF-student.md`).
- `BRIEF-student.md` is the role-play brief: a 13-year-old who has never used Python. `BRIEF-reviewer.md` is the brief for an independent teacher/UX reviewer.

Needs `playwright` to be resolvable (`require('playwright')` from any directory). It uses the pre-installed one; nothing is added to `package.json`.

## Run a student

1. Copy `BRIEF-student.md` and fill the placeholders: `{{DEVICE}}` (for example "desktop, 1280x720, mouse and keyboard" or "phone, 390x664, touch"), `{{MODE}}` (`desktop` or `phone`), `{{PORT}}`, `{{DIR}}` (an empty output folder). Replace `<KIT_DIR>` with the absolute path of this folder.
2. Start a subagent with the filled brief as its prompt. One student per device, each with its own port and folder. Run them in parallel.
3. The student writes `DIARY.md`, `REPORT.md` and `shot-*.png` into `{{DIR}}`.

By default the server opens the live site (`https://yansigit.github.io/pyblock/`). To test a local build, serve `dist/` yourself and change the URL in the brief's launch command.

## Run a reviewer

Fill `BRIEF-reviewer.md` (`{{URL}}`, `{{STUDENT_DIRS}}`, `{{CHECKLIST}}` = the fixes you want judged, `{{SRC}}` = a read-only source checkout, `{{PORT}}`, `<RUN_DIR>`, `<KIT_DIR>`, `<PORT2>`) and start it after the students finish. The reviewer reads their diaries and screenshots, replays the hard levels itself with `kid`, and writes a ranked report.

## Why there is no paste command

A paste command lets the student write the whole answer in one go, which no kid does and which hid the chip and cursor problems in round 1. Code can only be made with chips, tapping a cursor spot, and typing or pressing keys.

## Rules that made round 2 more reliable

- No paste: code comes only from chips, the cursor and the keyboard.
- Knowledge block: the student may use only words and symbols it saw on screen, and writes the source of each new one in its diary before running. Counting cells comes from the screenshot, not from arithmetic.
- Hint rule: after two failed runs in a row, press hint once, then once more per two further failures (at most three).
- A `teacher` escape hatch only after three hints and more than ten runs, and the student must log why.
- Diary written after each level, not at the end; the final report ends with an observer's note on where the role-play was unrealistic or Python knowledge may have leaked.
- Caveat: these are LLM role-play students. They show the game does not block a kid, not how fast a real 13-year-old goes.
