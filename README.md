# PyBlock

A block-world browser game where kids (13+) learn Python by typing real code to drive a robot.

**Play:** https://yansigit.github.io/pyblock/ — no install, no sign-up.

Available in English, 한국어, 日本語, 中文 (简体), Español and Français. Python code and the robot's API stay in English; everything the game says is translated.

```python
bot.move("forward", 3)
bot.turn("right")
bot.say("Hello!")
bot.place("plank", "down")   # fill the hole in front
if bot.look() == "ore":
    bot.dig()
```

## How it works

- You write real Python in the editor and press **Run**.
- The code runs to the end in a Web Worker on [MicroPython](https://micropython.org/) (WebAssembly, `sys.settrace` build), which records every robot action with its line number.
- The page then replays those actions as animation in a [three.js](https://threejs.org/) voxel world, highlighting the line being played.
- Mistakes never punish: errors come with a friendly explanation, the original Python message and the line marked.
- Everything ships as static files (no server, no special headers), so it runs on GitHub Pages or any static host.

12 levels take a beginner from one command to functions with parameters: commands, order, arguments, placing and digging blocks, `for`, several commands in a loop, `if`/`else`, `while`, variables, lists, `def`, and parameters. Each level forces its concept (shortcut programs are tested to fail or earn fewer stars), some levels change their map on every run, and three stars need short code with no failed robot actions.

Teaching features: "new on this level" code chips that need a tap on the spot in the code first, run feedback that names the line and the distance ("the flag is 4 more steps ahead"), three-step hints with a see-through ghost robot demo, a **⏪ Back to start** button that resets the stage when nothing is playing, a star target on every level, and a drag-down top-down view.

Also: a see-through "ghost" robot that demonstrates new ideas, saved progress and stars, a level picker, ×2 replay speed, sound effects, and touch controls on phones and tablets. The design document (Korean) is [here](docs/superpowers/specs/2026-12-03-python-voxel-learning-game-design.md); a free-build island is planned next.

## Development

Requires [Bun](https://bun.sh/) 1.4.5.

```sh
bun install
bun run dev        # local dev server
bun test tests     # unit tests (326: world rules, Python runner, errors, feedback, mesher, replay)
bun run e2e        # browser tests (127, Playwright)
bun run build      # static site in dist/
```

Every push to `main` runs the tests and deploys `dist/` to GitHub Pages.

## Playtests

Two rounds of LLM role-play students (desktop and phone, chips, cursor and keyboard only) cleared all 12 levels at 3 stars, and an independent reviewer found no critical problem. They are not real children. The kit to repeat them is in [tools/playtest](tools/playtest/README.md); notes are in `docs/HANDOFF.md` (Korean).

## Layout

```
src/shared/   world, blocks, robot movement rules (used by the worker and the page)
src/python/   MicroPython runner, robot API, error messages, worker and client
src/render/   three.js scene, chunk mesher with ambient occlusion, models, avatar controls
src/play/     event replay, sound effects
src/levels/   level data
src/ui/       editor, HUD, saved progress; src/ui/i18n/ holds every on-screen sentence per language
tests/, e2e/  unit and browser tests
tools/playtest/ student and reviewer playtest kit
```
