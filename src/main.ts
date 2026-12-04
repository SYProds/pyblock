import { LEVELS } from './levels';
import { PyClient } from './python/client';
import type { Level, RunResult } from './shared/types';
import { createEditor } from './ui/editor';
import { createHud } from './ui/hud';
import { S } from './ui/strings';

const hud = createHud();
const client = new PyClient();
const editor = createEditor(document.getElementById('editor')!, '');
let index = Math.max(0, LEVELS.findIndex((l) => l.id === Number(new URLSearchParams(location.search).get('level'))));
let level: Level;

function load(i: number) {
  index = i;
  level = LEVELS[i];
  hud.setTitle(S.ui.level(level.id, level.title));
  hud.setNpc(level.npcLine);
  hud.hideResult();
  hud.clearLog();
  editor.setCode(level.startCode);
}

function failMessage(r: RunResult): string {
  const last = [...r.events].reverse().find((e) => e.kind === 'move' && !e.ok);
  return last?.kind === 'move' && last.reason ? S.ui[last.reason] : S.ui.notYet;
}

async function run() {
  hud.clearLog();
  hud.hideResult();
  editor.markError(null);
  hud.setRunning(true);
  const r = await client.run(level, editor.getCode());
  hud.setRunning(false);
  for (const e of r.events) if (e.kind === 'print' || e.kind === 'say') hud.log(e.text);
  if (r.error) {
    hud.log(r.error.ko, 'err');
    if (r.error.raw) hud.log(r.error.raw, 'raw');
    editor.markError(r.error.line);
  } else if (r.success) {
    const last = index === LEVELS.length - 1;
    hud.showResult({ success: true, message: last ? `${S.ui.success} ${S.ui.allDone}` : S.ui.success }, last ? undefined : () => load(index + 1));
  } else if (r.events.length || editor.getCode().trim()) {
    hud.log(failMessage(r));
  }
}

hud.onRun(run);
hud.onStop(() => client.stop());
load(index);
