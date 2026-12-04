import { BLOCKS, blockByName } from '../shared/blocks';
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
    $('reset').ariaLabel = $('reset').title = S.ui.reset;
  };
  // A mouse or touch press lets go of the button, so a later Space jumps instead of pressing it again; keys keep focus (detail 0).
  const press = (id: string, cb: () => void) => ($(id).onclick = (e) => (e.detail > 0 && $(id).blur(), cb()));
  let onNext: (() => void) | undefined;
  next.onclick = () => onNext?.();
  $('close').onclick = () => (result.hidden = true);
  // On a phone the NPC box shows two lines; a tap shows all of it.
  $('npc').onclick = () => $('npc').classList.toggle('open');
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
    /** One short line: a colour dot, the block's name and how many (∞: unlimited) for each block in the bag. */
    setInv(items: [string, number][] | null) {
      inv.hidden = !items;
      inv.replaceChildren('🎒', ...(items ?? []).flatMap(([name, n]) => {
        const item = document.createElement('span'), dot = document.createElement('i'), count = document.createElement('small');
        dot.style.background = BLOCKS[blockByName(name) ?? 0].color;
        count.textContent = n === Infinity ? '∞' : String(n);
        item.append(dot, `${name} `, count);
        return [' ', item];
      }));
    },
    /** The short line over the 3D view (the demo banner), or nothing. */
    setNote: (text: string | null) => (($('note').hidden = text === null), ($('note').textContent = text)),
    /** The goal line, and under it what the kid just asked for (a chip's meaning); '' hides that line. */
    setNpc(goal: string, tip = '') {
      $('goal').textContent = goal;
      $('tip').textContent = tip;
      $('tip').hidden = !tip;
      const npc = $('npc');
      npc.classList.toggle('more', npc.scrollHeight > npc.clientHeight + 1); // a ▾ says there is more to tap open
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
      con.scrollTop = line.offsetTop - 4; // the newest message from its first line; a short one scrolls to the bottom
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
    /** Two taps put the start code back (phones have no Ctrl+Z): the first asks, the second does it. */
    onReset(cb: () => void) {
      const b = $('reset');
      let t = 0;
      b.onclick = () => {
        clearTimeout(t);
        if (b.textContent !== '↺') return (b.textContent = '↺'), cb();
        b.textContent = `↺ ${S.ui.resetAsk}`;
        t = window.setTimeout(() => (b.textContent = '↺'), 3000);
      };
    },
  };
}
