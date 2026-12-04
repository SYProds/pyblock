# PyBlock

A block-world browser game where kids (13+) learn Python by typing real code to drive a robot.

**Play:** https://yansigit.github.io/pyblock/ — no install, no sign-up.

Available in English, 한국어, 日本語, 中文 (简体), Español and Français. Python code and the robot's API stay in English; everything the game says is translated.

```python
bot.move("forward", 3)
bot.turn("right")
bot.say("Hello!")
```

## How it works

- You write real Python in the editor and press **Run**.
- The code runs to the end in a Web Worker on [MicroPython](https://micropython.org/) (WebAssembly, `sys.settrace` build), which records every robot action with its line number.
- The page then replays those actions as animation in a [three.js](https://threejs.org/) voxel world, highlighting the line being played.
- Mistakes never punish: errors come with a friendly explanation, the original Python message and the line marked.
- Everything ships as static files (no server, no special headers), so it runs on GitHub Pages or any static host.

Phase 1 has levels 1–3 (commands, order, arguments). The full plan — 12 levels up to functions, hints, stars, and a free-build island — is in the [design document](docs/superpowers/specs/2026-12-03-python-voxel-learning-game-design.md) (Korean).

## Development

Requires [Bun](https://bun.sh/) 1.4.5.

```sh
bun install
bun run dev        # local dev server
bun test tests     # unit tests (world rules, Python runner, errors, mesher, replay)
bun run e2e        # browser tests (Playwright)
bun run build      # static site in dist/
```

Every push to `main` runs the tests and deploys `dist/` to GitHub Pages.

## Layout

```
src/shared/   world, blocks, robot movement rules (used by the worker and the page)
src/python/   MicroPython runner, robot API, error messages, worker and client
src/render/   three.js scene, chunk mesher with ambient occlusion, models, avatar controls
src/play/     event replay
src/levels/   level data
src/ui/       editor, HUD; src/ui/i18n/ holds every on-screen sentence per language
tests/, e2e/  unit and browser tests
```
