declare module '@micropython/micropython-webassembly-pyscript' {
  export interface MicroPython {
    runPython(code: string): any;
    registerJsModule(name: string, obj: object): void;
    globals: { get(name: string): any };
  }
  export function loadMicroPython(o: {
    url?: string;
    stdout?: (s: string) => void;
    stderr?: (s: string) => void;
    heapsize?: number;
  }): Promise<MicroPython>;
}
