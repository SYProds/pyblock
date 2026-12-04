import wasmUrl from '@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm?url';
import type { Level } from '../shared/types';
import { createRunner } from './runner';

const runner = createRunner({ wasmUrl, onBeat: (line) => postMessage({ type: 'beat', line }) });

onmessage = async (e: MessageEvent<{ level: Level; code: string }>) => {
  const r = await runner;
  postMessage({ type: 'start' });
  postMessage({ type: 'result', result: r.run(e.data.level, e.data.code) });
};
