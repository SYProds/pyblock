declare module 'jsfxr' {
  export const sfxr: {
    generate(preset: string): object;
    toWebAudio(def: object, ctx: AudioContext): AudioBufferSourceNode;
  };
}
