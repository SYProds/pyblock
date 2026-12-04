import { BLOCKS, blockByName } from '../shared/blocks';
import { LANGS, S, type Lang } from './strings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function createHud() {
  const con = $('console'), result = $('result'), next = $<HTMLButtonElement>('next'), picker = $<HTMLSelectElement>('lang');
  const pick = $<HTMLSelectElement>('levelpick'), speed = $<HTMLButtonElement>('speed'), sound = $<HTMLButtonElement>('sound'), inv = $('inv');
  // One button: ■ stops a run or a demo; otherwise ⏪ puts the stage back to its start, and waits while it is there (fresh).
  const stop = $<HTMLButtonElement>('stop');
  let playing = false, fresh = true;
  const showStop = () => ((stop.textContent = playing ? S.ui.stop : S.ui.restart), (stop.disabled = !playing && fresh));
  for (const [code, name] of Object.entries(LANGS)) picker.add(new Option(name, code));
  const relabel = (l: Lang) => {
    $('run').textContent = S.ui.run;
    showStop();
    // The word hides on narrow screens (CSS), so the button is also named for screen readers.
    $('hint').ariaLabel = $('hint').lastElementChild!.textContent = S.ui.hint;
    next.textContent = S.ui.next;
    $('close').ariaLabel = S.ui.close;
    picker.value = l;
    picker.ariaLabel = S.ui.language;
    pick.ariaLabel = S.ui.pickLevel;
    speed.ariaLabel = S.ui.speed;
    sound.ariaLabel = S.ui.sound;
    $('reset').ariaLabel = $('reset').title = $('reset').textContent === '↶' ? S.ui.undo : S.ui.reset;
  };
  // A mouse or touch press lets go of the button, so a later Space jumps instead of pressing it again; keys keep focus (detail 0).
  const press = (id: string, cb: () => void) => ($(id).onclick = (e) => (e.detail > 0 && $(id).blur(), cb()));
  let onNext: (() => void) | undefined;
  next.onclick = () => onNext?.();
  $('close').onclick = () => (result.hidden = true);
  // On a phone the NPC box shows two lines; a tap shows all of it, and a ▾ says when there is more (also after a resize).
  const npc = $('npc'), more = () => npc.classList.toggle('more', npc.scrollHeight > npc.clientHeight + 1);
  npc.onclick = () => npc.classList.toggle('open');
  new ResizeObserver(more).observe(npc);
  // ↺ asks on the first tap and puts the start code back on the second; then, for a while, ↶ puts the kid's code back.
  const reset = $('reset');
  let resetTimer = 0, undoCode: string | null = null;
  const resetIdle = () => {
    clearTimeout(resetTimer);
    undoCode = null;
    reset.textContent = '↺';
    reset.ariaLabel = reset.title = S.ui.reset;
  };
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
      more();
    },
    /** On a phone: the NPC box shows all of its text (open) or its first two lines. */
    openNpc: (on: boolean) => npc.classList.toggle('open', on),
    /** A new level: the NPC box closes and ↺ forgets any question or undo. */
    newLevel() {
      npc.classList.remove('open');
      resetIdle();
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
    /** The level's name, and after it, smaller, how many lines earn three stars. */
    setTitle(t: string, goal: string) {
      const small = document.createElement('small');
      small.textContent = goal;
      $('title').replaceChildren(t, ' ', small);
    },
    log(text: string, kind: 'out' | 'err' | 'raw' = 'out') {
      const line = document.createElement('div');
      line.className = kind;
      line.textContent = text;
      con.classList.remove('idle');
      con.append(line);
      con.scrollTop = line.offsetTop; // the newest message from its first line; a short one scrolls to the bottom
    },
    /** Empties the console; idle: nothing ran on this level yet, so a phone hides it until the first run or message. */
    clearLog: (idle = false) => (con.replaceChildren(), con.classList.toggle('idle', idle)),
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
    /** playing: a run or a demo plays; fresh: the stage is as it starts. */
    setStop(p: boolean, f: boolean) {
      if (p === playing && f === fresh) return;
      [playing, fresh] = [p, f];
      showStop();
    },
    onRun: (cb: () => void) => press('run', cb),
    onStop: (cb: () => void) => press('stop', cb),
    onHint: (cb: () => void) => press('hint', cb),
    /** Phones have no Ctrl+Z: reset returns the code it replaced, which undo gets back within 5 s. */
    onReset(doReset: () => string, undo: (code: string) => void) {
      reset.onclick = () => {
        clearTimeout(resetTimer);
        if (undoCode !== null) {
          const code = undoCode;
          resetIdle();
          return undo(code);
        }
        if (reset.textContent === '↺') {
          reset.textContent = `↺ ${S.ui.resetAsk}`;
          resetTimer = window.setTimeout(resetIdle, 3000);
          return;
        }
        undoCode = doReset();
        reset.textContent = '↶';
        reset.ariaLabel = reset.title = S.ui.undo;
        resetTimer = window.setTimeout(resetIdle, 5000);
      };
    },
    /** Typing in the code ends the undo window. */
    endUndo: () => undoCode !== null && resetIdle(),
    resultShown: () => !result.hidden,
  };
}
