// CodeMirror setup for the IDE: IntelliJ-like keymap, completion, lint, signature help, settings compartments.
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection,
  dropCursor, rectangularSelection, crosshairCursor, highlightSpecialChars, tooltips } from "@codemirror/view";
import { EditorState, Compartment, EditorSelection } from "@codemirror/state";
import { indentOnInput, bracketMatching, foldGutter, foldKeymap, indentUnit, syntaxTree } from "@codemirror/language";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment, copyLineDown, deleteLine,
  moveLineUp, moveLineDown, undo, redo, selectAll, indentSelection, selectParentSyntax, simplifySelection, cursorMatchingBracket } from "@codemirror/commands";
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap, snippetCompletion, startCompletion,
  acceptCompletion, completionStatus } from "@codemirror/autocomplete";
import { linter, lintGutter, setDiagnostics, forEachDiagnostic } from "@codemirror/lint";
import { searchKeymap, highlightSelectionMatches, openSearchPanel, gotoLine } from "@codemirror/search";
import { java } from "@codemirror/lang-java";
import { python } from "@codemirror/lang-python";
import { darcula, intellijLight } from "./theme.js";
import { JAVA_TEMPLATES, PYTHON_TEMPLATES } from "./templates.js";
import { pythonComplete } from "./python-complete.js";

const themeC = new Compartment(), langC = new Compartment(), fontC = new Compartment(), completeC = new Compartment();
const lintC = new Compartment(), wrapC = new Compartment(), bracketsC = new Compartment(), readOnlyC = new Compartment();

const CM_TYPES = { method: "method", function: "function", property: "property", variable: "variable", parameter: "variable",
  class: "class", interface: "interface", enum: "enum", constant: "constant", keyword: "keyword", namespace: "namespace",
  type: "type", text: "text" };

/** Turn an engine completion item into a CodeMirror option. */
function toOption(it, kind) {
  const o = { label: it.label, type: CM_TYPES[it.type] || "text", boost: Math.max(-99, Math.min(99, it.boost || 0)) };
  if (it.detail) o.detail = it.detail;
  if (it.typeText) o.typeText = it.typeText;
  if (it.info) o.info = it.info;
  if (it.apply === "call" || it.apply === "call0") {
    const withArgs = it.apply === "call";
    o.apply = (view, completion, from, to) => {
      const after = view.state.sliceDoc(to, to + 1);
      if (after === "(") { // already followed by a call: just replace the name
        view.dispatch({ changes: { from, to, insert: it.label }, selection: { anchor: from + it.label.length + 1 } });
        return;
      }
      const text = it.label + "()";
      view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + it.label.length + (withArgs ? 1 : 2) }, userEvent: "input.complete" });
      if (withArgs) setTimeout(() => view.dom.dispatchEvent(new CustomEvent("cc-signature")), 0);
    };
  } else if (it.apply === "new") {
    o.apply = (view, completion, from, to) => {
      const text = it.label + (it.generic ? "<>()" : "()");
      const cursor = from + text.length - 1;
      view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: cursor }, userEvent: "input.complete" });
    };
  }
  return o;
}

function templateOptions(lang) {
  return (lang === "java" ? JAVA_TEMPLATES : PYTHON_TEMPLATES).map((t) =>
    snippetCompletion(t.body, { label: t.label, detail: t.detail, type: "template", boost: -1, section: undefined }));
}

/** Keep a diagnostic on one line and on at least one visible character (javac points just past a token for "';' expected"). */
function fixRange(state, from, to) {
  const len = state.doc.length;
  from = Math.max(0, Math.min(from, len));
  to = Math.max(from, Math.min(to, len));
  const line = state.doc.lineAt(from);
  if (to > line.to) to = line.to;
  if (to <= from) {
    if (from > line.from) { from -= 1; to = from + 1; }
    else to = Math.min(len, from + 1);
  }
  if (/^\s+$/.test(state.sliceDoc(from, to)) && from > line.from) {
    // whitespace only: move back to the token before it
    let p = from;
    while (p > line.from && /\s/.test(state.sliceDoc(p - 1, p))) p--;
    if (p > line.from) { from = p - 1; to = p; }
  }
  return [from, to];
}

export function createEditor({ parent, doc, language, settings, engine, getSpec, onChange, onRun, onSubmit, onLint }) {
  let lang = language;
  let lastLint = 0;

  async function completionSource(context) {
    const before = context.state.sliceDoc(Math.max(0, context.pos - 1), context.pos);
    const word = context.matchBefore(/[\w$]+/);
    const afterDot = before === "." || (lang === "java" && context.state.sliceDoc(context.pos - 2, context.pos) === "::");
    if (!context.explicit && !word && !afterDot) return null;
    // inside a number like 3.1
    if (afterDot && /\d\.$/.test(context.state.sliceDoc(Math.max(0, context.pos - 2), context.pos))) return null;
    const src = context.state.doc.toString();
    let r = null;
    try {
      if (lang === "java") r = await engine.call("java.complete", { src, pos: context.pos, explicit: context.explicit }, { timeoutMs: 4000 });
      else r = pythonComplete(src, context.pos, getSpec(), { explicit: context.explicit });
    } catch { return null; }
    if (!r || context.aborted) return null;
    const options = r.items.map((it) => toOption(it, r.kind));
    if ((r.kind === "name" || r.kind === "words") && !afterDot) options.push(...templateOptions(lang));
    if (!options.length) return null;
    return { from: r.from, to: r.to > context.pos ? context.pos : undefined, options, validFor: /^[\w$]*$/ };
  }

  async function lintSource(view) {
    const src = view.state.doc.toString();
    const stamp = ++lastLint;
    try {
      let ds;
      if (lang === "java") ds = await engine.call("java.check", { src }, { timeoutMs: 6000 });
      else {
        if (!engine.pythonReady) return [];
        ds = await engine.call("py.check", { src }, { timeoutMs: 6000 });
      }
      if (stamp !== lastLint) return [];
      return ds.map((d) => {
        const [from, to] = fixRange(view.state, d.from, d.to);
        return { from, to, severity: d.severity === "warning" ? "warning" : "error", message: d.msg };
      });
    } catch { return []; }
  }

  const fontTheme = (px) => EditorView.theme({ "&": { fontSize: px + "px" }, ".cm-content, .cm-gutters": { lineHeight: "1.5" } });

  // IntelliJ "Rename" feel: select every whole-word occurrence of the symbol under the cursor, type once to rename all
  const renameSymbol = (v) => {
    const st = v.state, r = st.selection.main;
    const w = st.wordAt(r.head);
    if (!w) return false;
    const name = st.sliceDoc(w.from, w.to);
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) return false;
    const re = new RegExp("(?<![\\w$])" + name.replace(/\$/g, "\\$") + "(?![\\w$])", "g");
    const doc = st.doc.toString();
    const ranges = [];
    let m, main = 0;
    while ((m = re.exec(doc))) { if (m.index === w.from) main = ranges.length; ranges.push(EditorSelection.range(m.index, m.index + name.length)); }
    v.dispatch({ selection: EditorSelection.create(ranges, main), scrollIntoView: true, userEvent: "select" });
    return true;
  };
  // File structure (IntelliJ Cmd-F12): classes, methods and functions with their lines
  const structure = (st) => {
    const out = [];
    const text = st.doc.toString();
    const re = /^[ \t]*(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)*(?:(class|interface|enum|record)\s+(\w+)|def\s+(\w+)\s*\(|[\w<>\[\], ?]+\s+(\w+)\s*\([^)]*\)\s*(?:throws\s+[\w.,\s]+)?\{)/gm;
    let m;
    while ((m = re.exec(text))) {
      const name = m[2] || m[3] || m[4];
      if (!name || ["if", "for", "while", "switch", "catch", "return", "new"].includes(name)) continue;
      const line = st.doc.lineAt(m.index).number;
      out.push({ name, kind: m[1] || (m[3] ? "def" : "method"), line });
    }
    return out;
  };

  const ideKeymap = [
    { key: "Shift-F6", run: renameSymbol, preventDefault: true },
    { key: "Alt-ArrowUp", run: selectParentSyntax },   // Extend Selection
    { key: "Alt-ArrowDown", run: simplifySelection },  // Shrink Selection
    { key: "Mod-l", run: gotoLine, preventDefault: true },
    { key: "Mod-g", run: gotoLine, preventDefault: true },
    { key: "Mod-r", run: openSearchPanel, preventDefault: true },
    { key: "Mod-Shift-m", run: cursorMatchingBracket },
    { key: "Mod-Enter", run: () => { onRun(); return true; } },
    { key: "Shift-Mod-Enter", run: () => { onSubmit(); return true; } },
    { key: "Mod-/", run: toggleComment },
    { key: "Mod-d", run: copyLineDown, preventDefault: true },
    { key: "Mod-y", run: deleteLine },
    { key: "Alt-Shift-ArrowUp", run: moveLineUp },
    { key: "Alt-Shift-ArrowDown", run: moveLineDown },
    { key: "Mod-Alt-l", run: (v) => { selectAll(v); indentSelection(v); v.dispatch({ selection: EditorSelection.cursor(v.state.selection.main.head) }); return true; } },
    // Tab accepts the visible completion (IntelliJ), even while a refined list is still being computed
    { key: "Tab", run: acceptCompletion },
  ];

  // iOS "smart punctuation" would turn quotes into curly quotes: code wants the plain ones
  const plainPunctuation = EditorView.inputHandler.of((view, from, to, text) => {
    const fixed = text.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/—/g, "--").replace(/…/g, "...");
    if (fixed === text) return false;
    view.dispatch({ changes: { from, to, insert: fixed }, selection: { anchor: from + fixed.length }, userEvent: "input.type" });
    return true;
  });

  const state = EditorState.create({
    doc,
    extensions: [
      lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter(), drawSelection(), dropCursor(),
      EditorState.allowMultipleSelections.of(true), indentOnInput(), bracketMatching(), rectangularSelection(), crosshairCursor(),
      highlightActiveLine(), highlightSelectionMatches(), indentUnit.of("    "), EditorState.tabSize.of(4),
      tooltips({ position: "fixed" }),
      bracketsC.of(settings.autoCloseBrackets === false ? [] : closeBrackets()),
      langC.of(lang === "java" ? java() : python()),
      themeC.of(settings.theme === "light" ? intellijLight : darcula),
      fontC.of(fontTheme(settings.fontSize || 14)),
      completeC.of(autocompletion({ override: [completionSource], activateOnTyping: settings.autocomplete !== false, maxRenderedOptions: 80,
        icons: true, closeOnBlur: false, addToOptions: [{ render: (c) => { const s = document.createElement("span"); s.className = "cc-type"; s.textContent = c.typeText || ""; return s; }, position: 85 }] })),
      lintC.of([linter(lintSource, { delay: 600 }), lintGutter()]),
      wrapC.of(settings.wrap ? EditorView.lineWrapping : []),
      readOnlyC.of(EditorState.readOnly.of(false)),
      plainPunctuation,
      keymap.of([...ideKeymap, ...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
      EditorView.contentAttributes.of({ autocorrect: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Code editor" }),
      EditorView.updateListener.of((u) => { if (u.transactions.some((t) => t.effects.some((e) => e.is(setDiagnostics)))) onLint && onLint(); if (u.docChanged) onChange(u.state.doc.toString()); if (u.docChanged || u.selectionSet) signature.update(u.view, u); }),
    ],
  });
  const view = new EditorView({ state, parent });
  const signature = signatureHelper(view, engine, () => lang);

  return {
    view,
    get language() { return lang; },
    setLanguage(l, newDoc) {
      lang = l;
      view.dispatch({ effects: langC.reconfigure(l === "java" ? java() : python()) });
      if (newDoc !== undefined) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: newDoc }, selection: { anchor: 0 } });
      view.dispatch(setDiagnostics(view.state, []));
      signature.hide();
    },
    setDoc(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: 0 } }); },
    getDoc() { return view.state.doc.toString(); },
    /** Current errors and warnings (IntelliJ Problems tool window). */
    diagnostics() {
      const out = [];
      forEachDiagnostic(view.state, (d, from) => { const line = view.state.doc.lineAt(from); out.push({ line: line.number, col: from - line.from + 1, message: d.message, severity: d.severity }); });
      return out;
    },
    renameSymbol() { const ok = renameSymbol(view); view.focus(); return ok; },
    gotoLine() { gotoLine(view); },
    find() { openSearchPanel(view); },
    structure() { return structure(view.state); },
    /** The selected text (empty when nothing is selected) and its range. */
    getSelection() { const r = view.state.selection.main; return { from: r.from, to: r.to, text: view.state.sliceDoc(r.from, r.to) }; },
    replaceRange(from, to, text) { view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } }); view.focus(); },
    applySettings(s) {
      view.dispatch({ effects: [
        themeC.reconfigure(s.theme === "light" ? intellijLight : darcula),
        fontC.reconfigure(fontTheme(s.fontSize || 14)),
        completeC.reconfigure(autocompletion({ override: [completionSource], activateOnTyping: s.autocomplete !== false, maxRenderedOptions: 80, icons: true, closeOnBlur: false,
          addToOptions: [{ render: (c) => { const sp = document.createElement("span"); sp.className = "cc-type"; sp.textContent = c.typeText || ""; return sp; }, position: 85 }] })),
        wrapC.reconfigure(s.wrap ? EditorView.lineWrapping : []),
        bracketsC.reconfigure(s.autoCloseBrackets === false ? [] : closeBrackets()),
      ] });
    },
    setReadOnly(ro) { view.dispatch({ effects: readOnlyC.reconfigure(EditorState.readOnly.of(!!ro)) }); },
    showDiagnostics(ds) {
      view.dispatch(setDiagnostics(view.state, ds.map((d) => {
        const [from, to] = fixRange(view.state, d.from, d.to);
        return { from, to, severity: d.severity === "warning" ? "warning" : "error", message: d.msg };
      })));
    },
    goto(line, col = 1) {
      const l = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
      const pos = Math.min(l.from + Math.max(0, col - 1), l.to);
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      view.focus();
    },
    insert(text, cursorOffset = text.length) {
      const sel = view.state.selection.main;
      view.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + cursorOffset }, userEvent: "input.type" });
      view.focus();
    },
    moveCursor(dir) {
      const sel = view.state.selection.main;
      const doc = view.state.doc;
      let pos = sel.head;
      if (dir === "left") pos = Math.max(0, pos - 1);
      else if (dir === "right") pos = Math.min(doc.length, pos + 1);
      else {
        const line = doc.lineAt(pos);
        const col = pos - line.from;
        const target = dir === "up" ? line.number - 1 : line.number + 1;
        if (target >= 1 && target <= doc.lines) { const t = doc.line(target); pos = t.from + Math.min(col, t.length); }
      }
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      view.focus();
    },
    /** type a character as if from the keyboard (auto-close brackets and completion still apply) */
    typeChar(ch) {
      const sel = view.state.selection.main;
      const insert = () => view.state.update({ changes: { from: sel.from, to: sel.to, insert: ch }, selection: { anchor: sel.from + ch.length }, userEvent: "input.type" });
      for (const handler of view.state.facet(EditorView.inputHandler)) {
        if (handler(view, sel.from, sel.to, ch, insert)) { view.focus(); return; }
      }
      view.dispatch(insert());
      view.focus();
    },
    indent() { indentWithTab.run(view); view.focus(); },
    undo() { undo(view); view.focus(); },
    redo() { redo(view); view.focus(); },
    complete() { startCompletion(view); },
    reindent() { const head = view.state.selection.main.head; selectAll(view); indentSelection(view); view.dispatch({ selection: { anchor: Math.min(head, view.state.doc.length) } }); },
    focus() { view.focus(); },
    blur() { view.contentDOM.blur(); },
  };
}

// ------------------------------------------------------------------ parameter info (IntelliJ's Ctrl+P)
function signatureHelper(view, engine, getLang) {
  const box = document.createElement("div");
  box.className = "cc-signature";
  box.hidden = true;
  document.body.appendChild(box);
  let seq = 0, timer = null, openAt = -1;

  function hide() { box.hidden = true; openAt = -1; }
  async function query() {
    if (getLang() !== "java") return hide();
    const state = view.state;
    const pos = state.selection.main.head;
    const id = ++seq;
    let h = null;
    try { h = await engine.call("java.signature", { src: state.doc.toString(), pos }, { timeoutMs: 3000 }); } catch { h = null; }
    if (id !== seq) return;
    if (!h || !h.overloads.length) return hide();
    box.textContent = "";
    for (const o of h.overloads.slice(0, 6)) {
      const row = document.createElement("div");
      row.className = "cc-sig-row";
      const name = o.label.slice(0, o.label.indexOf("("));
      row.append(document.createTextNode(name + "("));
      o.params.forEach((p, i) => {
        const s = document.createElement("span");
        s.textContent = p;
        if (i === h.active) s.className = "cc-sig-active";
        row.append(s);
        if (i < o.params.length - 1) row.append(document.createTextNode(", "));
      });
      const tail = o.label.slice(o.label.lastIndexOf(")"));
      row.append(document.createTextNode(tail));
      box.appendChild(row);
    }
    const c = view.coordsAtPos(pos);
    if (!c) return hide();
    box.hidden = false;
    const bw = box.offsetWidth, bh = box.offsetHeight;
    const left = Math.max(6, Math.min(c.left - 20, window.innerWidth - bw - 6));
    const top = c.top - bh - 6 > 4 ? c.top - bh - 6 : c.bottom + 6;
    box.style.left = left + "px";
    box.style.top = top + window.scrollY + "px";
    openAt = pos;
  }
  view.dom.addEventListener("cc-signature", () => query());
  return {
    hide,
    update(v, u) {
      if (getLang() !== "java") return hide();
      let typed = "";
      if (u.docChanged) u.changes.iterChanges((fa, ta, fb, tb, ins) => { typed += ins.toString(); });
      const pos = v.state.selection.main.head;
      if (/[(,]$/.test(typed)) { clearTimeout(timer); timer = setTimeout(query, 60); return; }
      if (/\)$/.test(typed)) { clearTimeout(timer); timer = setTimeout(query, 60); return; }
      if (openAt >= 0 && (u.selectionSet || u.docChanged)) { clearTimeout(timer); timer = setTimeout(query, 120); }
      if (openAt >= 0 && Math.abs(pos - openAt) > 200) hide();
    },
  };
}

export { syntaxTree };
