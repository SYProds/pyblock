import { indentWithTab } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { EditorState, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, keymap, type DecorationSet } from '@codemirror/view';
import { basicSetup, EditorView } from 'codemirror';
import { chipEdit } from './chips';

type Marks = { run: number | null; err: number | null };
const setMarks = StateEffect.define<Partial<Marks>>();
const runDeco = Decoration.line({ class: 'cm-run-line' });
const errDeco = Decoration.line({ class: 'cm-error-line' });

const marks = StateField.define<{ m: Marks; deco: DecorationSet }>({
  create: () => ({ m: { run: null, err: null }, deco: Decoration.none }),
  update(v, tr) {
    let m = tr.docChanged ? { run: null, err: null } : v.m; // editing clears stale marks
    for (const e of tr.effects) if (e.is(setMarks)) m = { ...m, ...e.value };
    if (m === v.m) return v;
    const doc = tr.state.doc, ranges: Range<Decoration>[] = [];
    // MicroPython reports an unclosed bracket on the line after it (or past the end): step back to the last line with code.
    const add = (n: number | null, d: Decoration) => {
      if (!n || n < 1) return;
      n = Math.min(n, doc.lines);
      while (n > 1 && !doc.line(n).text.trim()) n--;
      ranges.push(d.range(doc.line(n).from));
    };
    add(m.run, runDeco);
    add(m.err, errDeco);
    return { m, deco: Decoration.set(ranges, true) };
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
});

/** Phone keyboards type curly quotes (“ ”), which Python cannot read: swap them for straight ones as they arrive. */
const straightQuotes = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged) return tr;
  let swapped = false;
  const changes: { from: number; to: number; insert: string }[] = [];
  tr.changes.iterChanges((from, to, _f, _t, text) => {
    const s = text.toString(), fixed = s.replace(/[“”„″]/g, '"').replace(/[‘’′]/g, "'");
    swapped ||= fixed !== s;
    changes.push({ from, to, insert: fixed });
  });
  return swapped ? { changes, selection: tr.selection, scrollIntoView: tr.scrollIntoView } : tr;
});

export function createEditor(parent: HTMLElement, doc: string) {
  let placed = false; // the kid clicked, tapped or typed in the code since it was last set
  let onType = () => {};
  const view = new EditorView({
    doc,
    parent,
    extensions: [
      basicSetup,
      python(),
      marks,
      indentUnit.of('    '),
      keymap.of([indentWithTab]),
      straightQuotes,
      EditorView.lineWrapping, // a long line (level 10's colour list) stays in view on a phone
      // Phone keyboards would capitalise 'bot' and auto-correct code.
      EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
      EditorView.updateListener.of((u) => {
        if (u.transactions.some((t) => t.isUserEvent('select') || t.isUserEvent('input') || t.isUserEvent('delete'))) placed = true;
        if (u.transactions.some((t) => t.isUserEvent('input') || t.isUserEvent('delete'))) onType();
      }),
    ],
  });
  // A marked line scrolls into view: a phone's editor shows only a few lines, and the console takes some at the first run.
  const mark = (p: Partial<Marks>) => {
    const n = p.run ?? p.err, doc = view.state.doc;
    view.dispatch({ effects: [setMarks.of(p), ...(n ? [EditorView.scrollIntoView(doc.line(Math.min(n, doc.lines)).from)] : [])] });
  };
  return {
    view,
    getCode: () => view.state.doc.toString(),
    /** The cursor goes to the end, where new code is added, and into view; the kid has not placed it yet. */
    setCode(s: string) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s }, selection: { anchor: s.length }, scrollIntoView: true });
      placed = false;
    },
    /** Puts a chip's code where it fits the cursor (see chipEdit); false when nothing went in (the cursor may have moved). */
    insert(chip: string) {
      const sel = view.state.selection.main, e = chipEdit(view.state.doc.toString(), sel.head, placed, chip);
      if (!e) return false;
      view.dispatch({ changes: { from: e.from, to: e.to, insert: e.insert }, selection: { anchor: e.cursor }, scrollIntoView: true });
      placed = true;
      return !!e.insert;
    },
    /** Called when the kid types or deletes in the code. */
    onType: (cb: () => void) => (onType = cb),
    highlightLine: (n: number | null) => mark({ run: n }),
    markError: (n: number | null) => mark({ err: n }),
  };
}
