import wasmUrl from '@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm?url';
import type { Level } from '../shared/types';
import { toPyError } from './errors';
import { createRunner } from './runner';

const runner = createRunner({ wasmUrl, onBeat: (line) => postMessage({ type: 'beat', line }) });

onmessage = async (e: MessageEvent<{ level: Level; code: string }>) => {
  let r;
  try {
    r = await runner;
  } catch (err) {
    // wasm failed to load (offline, blocked): answer instead of leaving the run hanging
    postMessage({ type: 'result', result: { events: [], error: { ...toPyError('LoadError', ''), raw: String(err) }, success: false, final: e.data.level.bot } });
    return;
  }
  postMessage({ type: 'start' });
  postMessage({ type: 'result', result: r.run(e.data.level, e.data.code) });
};
