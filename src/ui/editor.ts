import { python } from '@codemirror/lang-python';
import { StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet } from '@codemirror/view';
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
    // MicroPython reports an unclosed bracket one line past the end: mark the last line then.
    const add = (n: number | null, d: Decoration) => n && n >= 1 && ranges.push(d.range(doc.line(Math.min(n, doc.lines)).from));
    add(m.run, runDeco);
    add(m.err, errDeco);
    return { m, deco: Decoration.set(ranges, true) };
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
});

export function createEditor(parent: HTMLElement, doc: string) {
  const view = new EditorView({ doc, parent, extensions: [basicSetup, python(), marks] });
  const mark = (p: Partial<Marks>) => view.dispatch({ effects: setMarks.of(p) });
  return {
    view,
    getCode: () => view.state.doc.toString(),
    setCode: (s: string) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }),
    highlightLine: (n: number | null) => mark({ run: n }),
    markError: (n: number | null) => mark({ err: n }),
  };
}
