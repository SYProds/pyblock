import { indentWithTab } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { EditorState, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, keymap, type DecorationSet } from '@codemirror/view';
import { basicSetup, EditorView } from 'codemirror';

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
    ],
  });
  const mark = (p: Partial<Marks>) => view.dispatch({ effects: setMarks.of(p) });
  return {
    view,
    getCode: () => view.state.doc.toString(),
    /** The cursor goes to the end, where new code is added. */
    setCode: (s: string) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s }, selection: { anchor: s.length } }),
    /** Puts a snippet at the cursor; a statement after a finished line (ends in ), ] or :) starts a new line, indented to match. */
    insert(s: string) {
      const sel = view.state.selection.main, line = view.state.doc.lineAt(sel.from), before = line.text.slice(0, sel.from - line.from);
      const own = /^\w/.test(s) && /[)\]:]\s*$/.test(before);
      const text = own ? `\n${/^\s*/.exec(line.text)![0]}${before.trimEnd().endsWith(':') ? '    ' : ''}${s}` : s;
      view.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length }, scrollIntoView: true });
    },
    highlightLine: (n: number | null) => mark({ run: n }),
    markError: (n: number | null) => mark({ err: n }),
  };
}
