import { S } from './strings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function createHud() {
  const con = $('console'), result = $('result'), next = $<HTMLButtonElement>('next');
  $('run').textContent = S.ui.run;
  $('stop').textContent = S.ui.stop;
  next.textContent = S.ui.next;
  let onNext: (() => void) | undefined;
  next.onclick = () => onNext?.();
  return {
    setNpc: (t: string) => ($('npc').textContent = t),
    setTitle: (t: string) => ($('title').textContent = t),
    log(text: string, kind: 'out' | 'err' | 'raw' = 'out') {
      const line = document.createElement('div');
      line.className = kind;
      line.textContent = text;
      con.append(line);
      con.scrollTop = con.scrollHeight;
    },
    clearLog: () => con.replaceChildren(),
    showResult(r: { success: boolean; message: string }, next?: () => void) {
      $('result-msg').textContent = r.message;
      onNext = next;
      $('next').hidden = !next;
      result.hidden = false;
    },
    hideResult: () => (result.hidden = true),
    setRunning: (on: boolean) => ($<HTMLButtonElement>('run').disabled = on),
    onRun: (cb: () => void) => ($('run').onclick = cb),
    onStop: (cb: () => void) => ($('stop').onclick = cb),
  };
}
