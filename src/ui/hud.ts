import { LANGS, S, type Lang } from './strings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function createHud() {
  const con = $('console'), result = $('result'), next = $<HTMLButtonElement>('next'), picker = $<HTMLSelectElement>('lang');
  for (const [code, name] of Object.entries(LANGS)) picker.add(new Option(name, code));
  const relabel = (l: Lang) => {
    $('run').textContent = S.ui.run;
    $('stop').textContent = S.ui.stop;
    // The word hides on narrow screens (CSS), so the button is also named for screen readers.
    $('hint').ariaLabel = $('hint').lastElementChild!.textContent = S.ui.hint;
    next.textContent = S.ui.next;
    picker.value = l;
    picker.ariaLabel = S.ui.language;
  };
  let onNext: (() => void) | undefined;
  next.onclick = () => onNext?.();
  return {
    relabel,
    onLang: (cb: (l: Lang) => void) => (picker.onchange = () => cb(picker.value as Lang)),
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
    onHint: (cb: () => void) => ($('hint').onclick = cb),
  };
}
