import { defineConfig, type Plugin } from 'vite';

// We always pass the settrace wasm url, so the loader's default wasm (449 KB) would ship unused.
const dropDefaultWasm: Plugin = {
  name: 'drop-default-micropython-wasm',
  transform(code, id) {
    if (!id.includes('micropython-webassembly-pyscript/micropython.mjs')) return;
    const out = code.replace('new URL("micropython.wasm",import.meta.url)', '""');
    if (out === code) this.error('micropython.mjs changed: default wasm reference not found');
    return out;
  },
};

// Relative paths so the same dist/ works as Claude artifact files or on any static host.
export default defineConfig({ base: './', plugins: [dropDefaultWasm], worker: { format: 'es', plugins: () => [dropDefaultWasm] } });
