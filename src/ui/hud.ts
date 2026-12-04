import { LANGS, S, type Lang } from './strings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function createHud() {
  const con = $('console'), result = $('result'), next = $<HTMLButtonElement>('next'), picker = $<HTMLSelectElement>('lang');
  const pick = $<HTMLSelectElement>('levelpick'), speed = $<HTMLButtonElement>('speed'), sound = $<HTMLButtonElement>('sound'), inv = $('inv');
  for (const [code, name] of Object.entries(LANGS)) picker.add(new Option(name, code));
  const relabel = (l: Lang) => {
    $('run').textContent = S.ui.run;
    $('stop').textContent = S.ui.stop;
    // The word hides on narrow screens (CSS), so the button is also named for screen readers.
    $('hint').ariaLabel = $('hint').lastElementChild!.textContent = S.ui.hint;
    next.textContent = S.ui.next;
    $('close').ariaLabel = S.ui.close;
    picker.value = l;
    picker.ariaLabel = S.ui.language;
    pick.ariaLabel = S.ui.pickLevel;
    speed.ariaLabel = S.ui.speed;
    sound.ariaLabel = S.ui.sound;
  };
  // A mouse or touch press lets go of the button, so a later Space jumps instead of pressing it again; keys keep focus (detail 0).
  const press = (id: string, cb: () => void) => ($(id).onclick = (e) => (e.detail > 0 && $(id).blur(), cb()));
  let onNext: (() => void) | undefined;
  next.onclick = () => onNext?.();
  $('close').onclick = () => (result.hidden = true);
  return {
    relabel,
    onLang: (cb: (l: Lang) => void) => (picker.onchange = () => cb(picker.value as Lang)),
    /** Only open levels, labelled like `4 ★★☆`. */
    setLevels(items: { id: number; label: string }[], current: number) {
      pick.replaceChildren(...items.map((i) => new Option(i.label, String(i.id))));
      pick.value = String(current);
    },
    onPick: (cb: (id: number) => void) => (pick.onchange = () => cb(Number(pick.value))),
    setSpeed: (text: string) => (speed.textContent = text),
    onSpeed: (cb: () => void) => (speed.onclick = cb),
    setSound: (on: boolean) => (sound.textContent = on ? '🔊' : '🔇'),
    onSound: (cb: () => void) => (sound.onclick = cb),
    setInv: (text: string | null) => ((inv.hidden = text === null), (inv.textContent = text)),
    /** The short line over the 3D view (the demo banner), or nothing. */
    setNote: (text: string | null) => (($('note').hidden = text === null), ($('note').textContent = text)),
    /** The goal line, and under it what the kid just asked for (a chip's meaning); '' hides that line. */
    setNpc(goal: string, tip = '') {
      $('goal').textContent = goal;
      $('tip').textContent = tip;
      $('tip').hidden = !tip;
    },
    /** One button per code snippet; a mouse press keeps the editor's focus and cursor. */
    setChips(codes: string[], onTap: (code: string) => void) {
      $('chips').replaceChildren(...codes.map((c) => {
        const b = document.createElement('button');
        b.textContent = c;
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = () => onTap(c);
        return b;
      }));
    },
    setTitle: (t: string) => ($('title').textContent = t),
    log(text: string, kind: 'out' | 'err' | 'raw' = 'out') {
      const line = document.createElement('div');
      line.className = kind;
      line.textContent = text;
      con.append(line);
      con.scrollTop = con.scrollHeight;
    },
    clearLog: () => con.replaceChildren(),
    /** lead and tail are left out on narrow screens (CSS), where the panel must stay one small row. */
    showResult(r: { stars: string; lead: string; lines: string; tail: string }, next?: () => void) {
      $('result-stars').textContent = r.stars;
      $('result-lead').textContent = r.lead;
      $('result-lines').textContent = r.lines;
      $('result-tail').textContent = r.tail;
      onNext = next;
      $('next').hidden = !next;
      result.hidden = false;
    },
    hideResult: () => (result.hidden = true),
    setRunning: (on: boolean) => ($<HTMLButtonElement>('run').disabled = on),
    onRun: (cb: () => void) => press('run', cb),
    onStop: (cb: () => void) => press('stop', cb),
    onHint: (cb: () => void) => press('hint', cb),
  };
}
