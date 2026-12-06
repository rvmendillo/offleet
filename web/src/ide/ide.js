// ComputerCyantist IDE: the code editor screen shared by the iOS and Android apps.
// Native code drives it through window.CCIDE and listens to the messages posted by `bridge.post`.
import { createEditor } from "./editor.js";
import { EngineClient } from "./engine-client.js";
import { Assistant, MODELS, ROLES, ACTIONS, extractCode, localRuntime, nativeReply } from "./ai.js";

// ------------------------------------------------------------------ native bridge
const bridge = {
  post(msg) {
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cc) window.webkit.messageHandlers.cc.postMessage(msg);
      else if (window.CCAndroid && window.CCAndroid.postMessage) window.CCAndroid.postMessage(JSON.stringify(msg));
      else (window.__ccMessages || (window.__ccMessages = [])).push(msg);
    } catch { /* the page must keep working without a host */ }
  },
};

// ------------------------------------------------------------------ helpers
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const show = (v) => {
  if (v === undefined) return "";
  try { return JSON.stringify(v, (k, x) => (typeof x === "bigint" ? Number(x) : x)); } catch { return String(v); }
};
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const DEFAULT_SETTINGS = { theme: "dark", fontSize: 14, autocomplete: true, autoCloseBrackets: true, wrap: false, symbolBar: true };
const PLAYGROUND = {
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, ComputerCyantist!");\n    }\n}\n',
  python: 'print("Hello, ComputerCyantist!")\n',
};
const LABEL = { java: "Java", python: "Python" };

// ------------------------------------------------------------------ state
const S = {
  mode: "practice", // practice | interview | playground
  problem: null, spec: null, lang: "java", langs: ["java", "python"],
  codes: {}, settings: { ...DEFAULT_SETTINGS },
  cases: [], activeCase: 0,
  result: null, activeResult: 0, running: false, runKind: null, progress: 0,
  panel: "testcase", panelOpen: false, python: "unloaded", pythonVersion: "",
  stdin: "", console: null, chrome: { submit: true, reset: true, languages: true },
};

const engine = new EngineClient({
  workerUrl: "engine-worker.js",
  pyodideBase: new URL("pyodide/", location.href).href,
  onStatus(st) {
    if (st.python) { S.python = st.python; if (st.version) S.pythonVersion = st.version; renderToolbar(); }
    bridge.post({ type: "status", ...st });
  },
});

let editor = null;

// ------------------------------------------------------------------ layout
function buildShell() {
  const app = $("#app");
  app.innerHTML = "";
  app.append(
    h("header", { class: "toolbar", id: "toolbar" }),
    h("nav", { class: "files", id: "files" }),
    h("div", { class: "editor-wrap" }, h("div", { id: "editor", class: "editor" })),
    h("div", { class: "symbols", id: "symbols" }),
    h("section", { class: "panel", id: "panel" }, h("div", { class: "panel-head", id: "panel-head" }), h("div", { class: "panel-body", id: "panel-body" })),
    h("div", { class: "menu", id: "menu", hidden: true }),
    h("div", { class: "toast", id: "toast", hidden: true }),
    h("aside", { class: "ai-panel", id: "ai-panel", hidden: true }),
  );
  buildSymbols();
}

function toast(text, ms = 2200) {
  const t = $("#toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme === "light" ? "light" : "dark";
  document.documentElement.style.setProperty("--code-size", (S.settings.fontSize || 14) + "px");
  $("#symbols").hidden = S.settings.symbolBar === false;
}

// keep the layout above the on-screen keyboard
// iOS shrinks the visual viewport; Android resizes the whole page and reports the keyboard via setKeyboard()
let nativeKeyboard = null;
let applyViewport = () => {};
function trackViewport() {
  const vv = window.visualViewport;
  const apply = () => {
    const height = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-h", height + "px");
    document.documentElement.style.setProperty("--app-top", (vv ? vv.offsetTop : 0) + "px");
    const keyboard = nativeKeyboard !== null ? nativeKeyboard : vv ? window.innerHeight - vv.height > 120 : false;
    document.documentElement.classList.toggle("kb", keyboard);
  };
  applyViewport = apply;
  apply();
  if (vv) { vv.addEventListener("resize", apply); vv.addEventListener("scroll", apply); }
  window.addEventListener("resize", apply);
}

// ------------------------------------------------------------------ toolbar
function icon(name) {
  const paths = {
    run: "M7 4.5v15l12-7.5z",
    undo: "M9 7H4V2M4.5 7A8 8 0 1 1 6 16",
    redo: "M15 7h5V2M19.5 7A8 8 0 1 0 18 16",
    more: "M5 12h.01M12 12h.01M19 12h.01",
    ai: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    chev: "M6 9l6 6 6-6",
    kb: "M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8M3 6h18v12H3z",
  };
  const fill = name === "run";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "ic ic-" + name);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", paths[name]);
  if (fill) p.setAttribute("fill", "currentColor");
  else { p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", name === "more" ? "3.2" : "2"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); }
  svg.append(p);
  return svg;
}

function renderToolbar() {
  const tb = $("#toolbar");
  if (!tb) return;
  tb.innerHTML = "";
  const langs = S.chrome.languages ? S.langs : [S.lang];
  const seg = h("div", { class: "seg", role: "tablist" }, langs.map((l) => {
    const loading = l === "python" && S.lang === "python" && (S.python === "loading" || S.python === "unloaded");
    const failed = l === "python" && S.lang === "python" && S.python === "failed";
    return h("button", { class: "seg-btn" + (S.lang === l ? " on" : ""), role: "tab", "aria-selected": S.lang === l ? "true" : "false",
      title: failed ? "Python could not start" : loading ? "Starting Python…" : LABEL[l], onclick: () => switchLanguage(l) },
    LABEL[l], loading ? h("span", { class: "spinner small", "aria-label": "Starting Python" }) : null, failed ? h("span", { class: "warn-dot", text: "!" }) : null);
  }));
  const runBtn = h("button", { class: "btn run", id: "run-btn", disabled: S.running, onclick: () => (S.mode === "playground" ? runMain() : run("run")), title: "Run (⌘↩)" },
    icon("run"), h("span", { text: S.running && S.runKind !== "submit" ? "Running" : "Run" }));
  const submitBtn = S.mode !== "playground" && S.chrome.submit
    ? h("button", { class: "btn submit", id: "submit-btn", disabled: S.running, onclick: () => run("submit"), title: "Submit (⇧⌘↩)" }, h("span", { text: S.running && S.runKind === "submit" ? "Judging" : "Submit" }))
    : null;
  // no assistant during a mock interview
  const aiBtn = S.mode === "interview" ? null : h("button", { class: "btn icon ai-btn" + (AI.open ? " on" : ""), "aria-label": "AI assistant", id: "ai-btn", onclick: () => toggleAI() }, icon("ai"));
  const more = h("button", { class: "btn icon", "aria-label": "More", id: "more-btn", onclick: toggleMenu }, icon("more"));
  for (const k of [seg, h("div", { class: "spacer" }), runBtn, submitBtn, aiBtn, more]) if (k) tb.append(k);
}

function toggleMenu(ev) {
  const m = $("#menu");
  if (!m.hidden) { m.hidden = true; return; }
  ev && ev.stopPropagation();
  m.innerHTML = "";
  const item = (text, fn, sub) => h("button", { class: "menu-item", onclick: () => { fn(); if (!sub) m.hidden = true; } }, h("span", { text }), sub ? h("span", { class: "menu-sub", text: sub }) : null);
  const s = S.settings;
  const add = (...xs) => { for (const x of xs) if (x) m.append(x); };
  add(
    S.chrome.reset ? item("Reset to starter code", resetCode) : null,
    item("Reformat code", () => editor.reindent(), "⌥⌘L"),
    item("Rename symbol", () => { if (!editor.renameSymbol()) toast("Put the cursor on a name first"); }, "⇧F6"),
    item("Find / Replace", () => editor.find(), "⌘F / ⌘R"),
    item("Go to line", () => editor.gotoLine(), "⌘L"),
    item("File structure", () => showStructure(), "⌘F12"),
    h("div", { class: "menu-row" },
      h("span", { text: "Font size" }),
      h("div", { class: "stepper" },
        h("button", { "aria-label": "Smaller", onclick: () => setSetting("fontSize", Math.max(10, s.fontSize - 1)), text: "A−" }),
        h("span", { class: "menu-val", text: String(s.fontSize) }),
        h("button", { "aria-label": "Larger", onclick: () => setSetting("fontSize", Math.min(26, s.fontSize + 1)), text: "A+" }))),
    item("Theme", () => setSetting("theme", s.theme === "light" ? "dark" : "light"), s.theme === "light" ? "IntelliJ Light" : "Darcula"),
    item("Autocomplete", () => setSetting("autocomplete", !s.autocomplete), s.autocomplete ? "On" : "Off"),
    item("Auto-close brackets", () => setSetting("autoCloseBrackets", !s.autoCloseBrackets), s.autoCloseBrackets ? "On" : "Off"),
    item("Word wrap", () => setSetting("wrap", !s.wrap), s.wrap ? "On" : "Off"),
    item("Symbol bar", () => setSetting("symbolBar", !s.symbolBar), s.symbolBar ? "On" : "Off"),
    h("div", { class: "menu-hint", text: "Shortcuts: ⌘↩ run · ⇧⌘↩ submit · Ctrl-Space complete · ⌘/ comment · ⌘D duplicate line · Tab expands templates (sout, fori, slw…)" }),
  );
  m.hidden = false;
}
document.addEventListener("click", (e) => { const m = $("#menu"); if (m && !m.hidden && !m.contains(e.target) && e.target.id !== "more-btn") m.hidden = true; });

function setSetting(k, v) {
  S.settings[k] = v;
  applyTheme();
  editor.applySettings(S.settings);
  bridge.post({ type: "settings", settings: { ...S.settings } });
  if ($("#menu") && !$("#menu").hidden) { $("#menu").hidden = true; toggleMenu(); }
}

// ------------------------------------------------------------------ symbol bar
const SYMBOLS = ["↶", "↷", "⇥", "{", "}", "(", ")", "[", "]", ";", ".", ",", "=", "<", ">", "+", "-", "*", "/", "%", "!", "&", "|", '"', "'", ":", "_", "←", "→", "↑", "↓"];
function buildSymbols() {
  const bar = $("#symbols");
  bar.innerHTML = "";
  for (const s of SYMBOLS) {
    const label = { "⇥": "Tab", "↶": "Undo", "↷": "Redo", "←": "Left", "→": "Right", "↑": "Up", "↓": "Down" }[s] || s;
    const b = h("button", { class: "sym" + ("↶↷⇥←→↑↓".includes(s) ? " nav" : ""), text: s, "aria-label": label });
    b.addEventListener("pointerdown", (e) => e.preventDefault()); // keep the keyboard up
    b.addEventListener("click", () => {
      if (!editor) return;
      if (s === "↶") editor.undo();
      else if (s === "↷") editor.redo();
      else if (s === "⇥") editor.indent();
      else if (s === "←") editor.moveCursor("left");
      else if (s === "→") editor.moveCursor("right");
      else if (s === "↑") editor.moveCursor("up");
      else if (s === "↓") editor.moveCursor("down");
      else editor.typeChar(s);
    });
    bar.append(b);
  }
  const hide = h("button", { class: "sym nav kb-hide", "aria-label": "Hide keyboard" }, icon("kb"));
  hide.addEventListener("pointerdown", (e) => e.preventDefault());
  hide.addEventListener("click", () => editor && editor.blur());
  bar.append(hide);
}

// ------------------------------------------------------------------ panel
function setPanel(tab, open = true) {
  S.panel = tab;
  S.panelOpen = open;
  renderPanel();
}

function renderPanel() {
  const panel = $("#panel");
  panel.classList.toggle("open", S.panelOpen);
  const head = $("#panel-head");
  head.innerHTML = "";
  const tabs = (S.mode === "playground" ? [["console", "Console"]] : [["testcase", "Testcase"], ["result", "Result"]]).concat([["problems", "Problems"]]);
  for (const [id, label] of tabs) {
    const dot = id === "result" && S.result ? h("span", { class: "dot " + statusClass(S.result.status) })
      : id === "problems" && S.problemCount ? h("span", { class: "count", text: String(S.problemCount) }) : null;
    head.append(h("button", { class: "tab" + (S.panel === id && S.panelOpen ? " on" : ""), onclick: () => setPanel(id, !(S.panel === id && S.panelOpen)) }, dot, label));
  }
  head.append(h("div", { class: "spacer" }), h("button", { class: "btn icon toggle", "aria-label": S.panelOpen ? "Collapse" : "Expand", onclick: () => setPanel(S.panel, !S.panelOpen) }, icon("chev")));
  const body = $("#panel-body");
  body.innerHTML = "";
  if (!S.panelOpen) return;
  if (S.panel === "testcase") body.append(renderCases());
  else if (S.panel === "result") body.append(renderResult());
  else if (S.panel === "problems") body.append(renderProblems());
  else body.append(renderConsole());
}

function statusClass(st) {
  return st === "Accepted" || st === "Finished" ? "ok" : st === "Running" ? "busy" : "bad";
}

// ------------------------------------------------------------------ test cases
function fieldNames() {
  const sp = S.spec;
  if (!sp) return [];
  if (sp.design) return ["operations", "arguments"];
  if (sp.cycle) return ["head", "pos"];
  const names = S.lang === "java" ? sp.jnames : sp.pnames;
  const n = (sp.tests[0] && sp.tests[0][0].length) || 0;
  return Array.from({ length: n }, (_, i) => (names && names[i]) || `arg${i + 1}`);
}

function initialCases() {
  const sp = S.spec;
  if (!sp) return [];
  const n = Math.max(1, Math.min(sp.examples || 3, sp.tests.length));
  return sp.tests.slice(0, n).map((t, i) => ({ args: clone(t[0]), texts: t[0].map(show), orig: show(t[0]), expected: clone(t[1]), example: i }));
}

function caseArgs(c) {
  // parse the edited JSON fields; throws with a readable message
  const names = fieldNames();
  return c.texts.map((txt, i) => {
    try { return JSON.parse(txt); } catch { throw new Error(`${names[i] || "argument " + (i + 1)} is not valid JSON: ${txt.slice(0, 60)}`); }
  });
}

function renderCases() {
  const wrap = h("div", { class: "cases" });
  const chips = h("div", { class: "chips" });
  S.cases.forEach((c, i) => {
    const chip = h("button", { class: "chip-btn" + (i === S.activeCase ? " on" : ""), onclick: () => { S.activeCase = i; renderPanel(); } }, `Case ${i + 1}`);
    if (S.cases.length > 1) {
      const x = h("span", { class: "x", "aria-label": `Remove case ${i + 1}`, text: "×" });
      x.addEventListener("click", (e) => { e.stopPropagation(); S.cases.splice(i, 1); S.activeCase = Math.max(0, Math.min(S.activeCase, S.cases.length - 1)); renderPanel(); });
      chip.append(x);
    }
    chips.append(chip);
  });
  if (S.cases.length < 8) chips.append(h("button", { class: "chip-btn add", "aria-label": "Add a test case", onclick: () => {
    const base = S.cases[S.activeCase] || S.cases[0];
    S.cases.push({ args: clone(base.args), texts: base.texts.slice(), orig: null, expected: undefined, example: null });
    S.activeCase = S.cases.length - 1;
    renderPanel();
  } }, "+"));
  wrap.append(chips);
  const c = S.cases[S.activeCase];
  if (c) {
    fieldNames().forEach((name, i) => {
      const ta = h("textarea", { class: "field", rows: 1, spellcheck: "false", autocapitalize: "off", autocorrect: "off", "aria-label": name });
      ta.value = c.texts[i] ?? "";
      const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(160, ta.scrollHeight + 2) + "px"; };
      ta.addEventListener("input", () => { c.texts[i] = ta.value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); fit(); });
      wrap.append(h("label", { class: "field-label", text: `${name} =` }), ta);
      requestAnimationFrame(fit);
    });
    if (c.example === null) wrap.append(h("div", { class: "note", text: "Expected output for your own cases comes from the reference solution." }));
  }
  return wrap;
}

// ------------------------------------------------------------------ running
function reference(lang) {
  const p = S.problem;
  if (!p) return null;
  for (const a of p.approaches || []) for (const f of a.code || []) if (f.lang === lang) return f.src;
  return null;
}

function engineOp(lang) { return lang === "java" ? "java.run" : "py.run"; }

async function runOn(lang, src, tests, onProgress) {
  const spec = { ...S.spec, tests };
  const perTest = 4000;
  return engine.call(engineOp(lang), { src, spec, opts: { timeLimitMs: perTest } }, { onProgress, timeoutMs: perTest + 8000, progressTimeoutMs: perTest + 4000 });
}

function crashResults(e, tests, done) {
  // the engine was restarted mid-run: blame the test that was running
  const msg = e.timeout
    ? "Time Limit Exceeded (the program stopped responding)"
    : e.fatal || e.restarted
      ? "RecursionError: maximum recursion depth exceeded\nThe Python stack overflowed. Deep recursion through @cache, sorted(key=…), map() or generator expressions uses the device's native stack; try an iterative version."
      : "Internal error: " + e.message;
  const kind = e.timeout ? "tle" : e.fatal || e.restarted ? "recursion" : "internal";
  const results = done.slice();
  for (let i = done.length; i < tests.length; i++) {
    results.push(i === done.length ? { i, pass: false, error: msg, kind, expected: tests[i][1], ms: 0 } : { i, pass: false, error: "Not run", kind: "skipped", expected: tests[i][1], ms: 0 });
  }
  return { ok: false, compileError: false, results };
}

function summarize(res, kind) {
  if (res.compileError) return { status: "Compile Error", passed: 0, total: 0 };
  const rs = res.results || [];
  const total = rs.length;
  const passed = rs.filter((r) => r.pass === true).length;
  let status;
  if (rs.some((r) => r.kind === "tle")) status = "Time Limit Exceeded";
  else if (rs.some((r) => r.error && r.kind !== "skipped")) status = "Runtime Error";
  else if (rs.some((r) => r.pass === false)) status = "Wrong Answer";
  else if (rs.every((r) => r.pass === true)) status = "Accepted";
  else status = "Finished";
  const ms = rs.reduce((a, r) => a + (r.ms || 0), 0);
  return { status, passed, total, ms };
}

async function run(kind) {
  if (S.file === "scratch") switchFile("solution");
  if (S.running || !S.spec) return;
  const lang = S.lang;
  const src = editor.getDoc();
  let tests, display;
  try {
    if (kind === "submit") {
      tests = S.spec.tests.map((t) => [clone(t[0]), clone(t[1])]);
      display = tests.map((t) => t[0]);
    } else {
      const parsed = S.cases.map((c) => ({ c, args: caseArgs(c) }));
      tests = parsed.map(({ c, args }) => (c.example !== null && show(args) === c.orig ? [args, clone(c.expected)] : [args]));
      display = parsed.map((x) => x.args);
    }
  } catch (e) {
    setPanel("testcase");
    toast(e.message, 3500);
    return;
  }
  S.running = true;
  S.runKind = kind;
  S.progress = 0;
  S.result = { status: "Running", kind, lang, results: [], inputs: display };
  S.activeResult = 0;
  renderToolbar();
  setPanel("result");
  bridge.post({ type: "run-start", kind, language: lang });
  editor.showDiagnostics([]);
  try {
    // expected values for edited / custom cases come from the reference solution
    const unknown = tests.map((t, i) => (t.length < 2 ? i : -1)).filter((i) => i >= 0);
    const refErrors = {};
    if (unknown.length) {
      const ref = reference(lang);
      if (ref) {
        let rr;
        try { rr = await runOn(lang, ref, unknown.map((i) => [tests[i][0]])); } catch (e) { rr = null; }
        unknown.forEach((ti, k) => {
          const r = rr && rr.results && rr.results[k];
          if (r && !r.error) tests[ti] = [tests[ti][0], r.got];
          else refErrors[ti] = r ? r.error : "the reference solution could not run on this input";
        });
      }
    }
    const done = [];
    let res;
    try {
      res = await runOn(lang, src, tests, (r) => { done.push(r); S.progress = done.length; S.result.results = done.slice(); renderPanel(); });
    } catch (e) {
      if (lang === "python" && e.message && /python/i.test(e.message) && S.python === "failed") throw e;
      res = crashResults(e, tests, done);
    }
    for (const [ti, err] of Object.entries(refErrors)) {
      const r = res.results && res.results[ti];
      if (r && r.pass === null) r.refError = err;
    }
    const sum = summarize(res, kind);
    S.result = { ...sum, kind, lang, results: res.results || [], diagnostics: res.diagnostics || [], compileError: !!res.compileError, inputs: display };
    if (res.compileError) editor.showDiagnostics(res.diagnostics || []);
    const firstBad = (res.results || []).findIndex((r) => r.pass === false);
    S.activeResult = firstBad >= 0 ? firstBad : 0;
    bridge.post({ type: "result", kind, language: lang, status: sum.status, passed: sum.passed, total: sum.total, ms: sum.ms || 0, problemId: S.problem && S.problem.id });
  } catch (e) {
    S.result = { status: "Error", kind, lang, results: [], error: e.message, inputs: display };
  } finally {
    S.running = false;
    S.runKind = null;
    renderToolbar();
    renderPanel();
  }
}

function renderResult() {
  const r = S.result;
  const wrap = h("div", { class: "result" });
  if (!r) { wrap.append(h("div", { class: "empty", text: "Run your code to see results here." })); return wrap; }
  if (r.status === "Running") {
    const total = r.inputs ? r.inputs.length : 0;
    wrap.append(h("div", { class: "status busy" }, h("span", { class: "spinner" }), r.kind === "submit" ? `Judging… ${S.progress}/${total}` : `Running… ${S.progress}/${total}`));
    if (S.lang === "python" && S.python !== "ready") wrap.append(h("div", { class: "note", text: "Starting Python (first run only)…" }));
    return wrap;
  }
  if (r.status === "Error") { wrap.append(h("div", { class: "status bad", text: "Could not run" }), h("pre", { class: "err", text: r.error || "" })); return wrap; }
  const head = h("div", { class: "status " + statusClass(r.status) }, h("span", { class: "st", text: r.status }));
  if (!r.compileError) {
    head.append(h("span", { class: "meta", text: `${r.passed}/${r.total} passed` }));
    if (r.ms !== undefined) head.append(h("span", { class: "meta", text: `${r.ms} ms` }));
  }
  wrap.append(head);
  if (r.compileError) {
    const list = h("div", { class: "diags" });
    for (const d of r.diagnostics.filter((x) => x.severity !== "warning").slice(0, 12)) {
      list.append(h("button", { class: "diag", onclick: () => editor.goto(d.line, d.col) }, h("span", { class: "ln", text: `Line ${d.line}` }), h("span", { class: "msg", text: d.msg })));
    }
    wrap.append(list);
    return wrap;
  }
  const chips = h("div", { class: "chips" });
  r.results.forEach((x, i) => {
    const cls = x.pass === true ? "ok" : x.pass === false ? "bad" : "neutral";
    chips.append(h("button", { class: `chip-btn ${cls}` + (i === S.activeResult ? " on" : ""), onclick: () => { S.activeResult = i; renderPanel(); } }, `${r.kind === "submit" ? "Test" : "Case"} ${i + 1}`));
  });
  wrap.append(chips);
  const x = r.results[S.activeResult];
  if (x) {
    const names = fieldNames();
    const input = r.inputs && r.inputs[S.activeResult];
    if (input) wrap.append(h("div", { class: "kv-title", text: "Input" }), h("div", { class: "kv" }, input.map((v, i) => h("div", { class: "kv-row" }, h("span", { class: "k", text: `${names[i] || "arg" + (i + 1)} =` }), h("code", { text: show(v) })))));
    if (x.error) wrap.append(h("div", { class: "kv-title", text: x.kind === "tle" ? "Time Limit Exceeded" : x.kind === "skipped" ? "Skipped" : "Error" }), h("pre", { class: "err", text: x.error }));
    else {
      wrap.append(h("div", { class: "kv-title", text: "Output" }), h("pre", { class: "out" + (x.pass === false ? " bad" : ""), text: show(x.got) }));
      if (x.expected !== undefined && x.expected !== null || x.pass !== null) wrap.append(h("div", { class: "kv-title", text: "Expected" }), h("pre", { class: "out", text: show(x.expected) }));
      if (x.refError) wrap.append(h("div", { class: "note", text: "No expected output: " + x.refError }));
    }
    if (x.stdout) wrap.append(h("div", { class: "kv-title", text: "Stdout" }), h("pre", { class: "stdout", text: x.stdout }));
    if (x.line && x.error) wrap.append(h("button", { class: "link", onclick: () => editor.goto(x.line), text: `Go to line ${x.line}` }));
  }
  return wrap;
}

// ------------------------------------------------------------------ playground (main / script)
async function runMain() {
  if (S.file === "scratch") switchFile("solution");
  if (S.running) return;
  const lang = S.lang;
  S.running = true;
  S.console = { running: true };
  renderToolbar();
  setPanel("console");
  try {
    const op = lang === "java" ? "java.main" : "py.main";
    const r = await engine.call(op, { src: editor.getDoc(), opts: { timeLimitMs: 10000, stdin: S.stdin } }, { timeoutMs: 20000 });
    S.console = r;
    if (r.compileError) editor.showDiagnostics(r.diagnostics || []);
  } catch (e) {
    S.console = { exception: e.timeout ? "Time Limit Exceeded (the program stopped responding)" : e.message };
  } finally {
    S.running = false;
    renderToolbar();
    renderPanel();
  }
}

function renderConsole() {
  const wrap = h("div", { class: "console" });
  const stdin = h("textarea", { class: "field", rows: 2, placeholder: "stdin (optional)", spellcheck: "false", autocapitalize: "off" });
  stdin.value = S.stdin;
  stdin.addEventListener("input", () => { S.stdin = stdin.value; });
  wrap.append(h("div", { class: "kv-title", text: "Input" }), stdin);
  const c = S.console;
  if (!c) wrap.append(h("div", { class: "empty", text: "Press Run to execute your program." }));
  else if (c.running) wrap.append(h("div", { class: "status busy" }, h("span", { class: "spinner" }), "Running…"));
  else if (c.compileError) {
    wrap.append(h("div", { class: "status bad", text: "Compile Error" }));
    for (const d of (c.diagnostics || []).filter((x) => x.severity !== "warning")) wrap.append(h("button", { class: "diag", onclick: () => editor.goto(d.line, d.col) }, h("span", { class: "ln", text: `Line ${d.line}` }), h("span", { class: "msg", text: d.msg })));
  } else {
    wrap.append(h("div", { class: "kv-title", text: "Output" }), h("pre", { class: "stdout", text: c.stdout || "" }));
    if (c.exception) wrap.append(h("pre", { class: "err", text: c.exception }));
  }
  return wrap;
}

// ------------------------------------------------------------------ language, code, persistence
const saveCode = debounce((lang, code) => {
  const pid = S.problem ? S.problem.id : "playground";
  bridge.post({ type: "code", problemId: pid, language: lang, code });
  try { localStorage.setItem(`cc.code.${pid}.${lang}`, code); } catch { /* private mode */ }
}, 400);

function starter(lang) {
  if (S.mode === "playground" || !S.spec) return PLAYGROUND[lang];
  return (S.spec.starter && S.spec.starter[lang]) || "";
}

// ------------------------------------------------------------------ file tabs: the judged solution and a free scratch file
const scratchKey = () => `cc.scratch.${S.problem ? S.problem.id : "playground"}`;
function loadScratch() { try { S.scratch = localStorage.getItem(scratchKey()) || ""; } catch { S.scratch = ""; } }
const saveScratch = debounce(() => { try { localStorage.setItem(scratchKey(), S.scratch); } catch { /* private mode */ } }, 400);
const SCRATCH_HINT = { java: "// Scratch: notes, experiments, brute force. Never judged.\n", python: "# Scratch: notes, experiments, brute force. Never judged.\n" };

function fileName(lang) {
  if (S.mode === "playground") return lang === "python" ? "main.py" : "Main.java";
  return lang === "python" ? "solution.py" : "Solution.java";
}

function renderFiles() {
  const nav = $("#files");
  if (!nav) return;
  nav.innerHTML = "";
  for (const [id, label] of [["solution", fileName(S.lang)], ["scratch", S.lang === "python" ? "scratch.py" : "Scratch.java"]]) {
    nav.append(h("button", { class: "file" + (S.file === id ? " on" : ""), onclick: () => switchFile(id) }, label));
  }
}

function switchFile(id) {
  if (id === S.file) return;
  const doc = editor.getDoc();
  if (S.file === "scratch") { S.scratch = doc; saveScratch(); } else { S.codes[S.lang] = doc; }
  S.file = id;
  editor.setDoc(id === "scratch" ? (S.scratch || SCRATCH_HINT[S.lang]) : S.codes[S.lang]);
  renderFiles();
}

function switchLanguage(lang) {
  if (lang === S.lang || S.running) return;
  if (S.file === "scratch") switchFile("solution");
  S.codes[S.lang] = editor.getDoc();
  S.lang = lang;
  const code = S.codes[lang] ?? starter(lang);
  editor.setLanguage(lang, code);
  S.cases.forEach((c) => {}); // field names follow the language; values are shared
  if (lang === "python") engine.loadPython().catch(() => {});
  renderToolbar();
  renderPanel();
  bridge.post({ type: "language", language: lang });
  renderFiles();
}

function resetCode() {
  const code = starter(S.lang);
  editor.setDoc(code);
  S.codes[S.lang] = code;
  saveCode(S.lang, code);
  toast("Reset to the starter code");
}

// IntelliJ "Problems" tool window: every error and warning, tap to jump
function renderProblems() {
  const list = editor.diagnostics();
  const wrap = h("div", { class: "problems" });
  if (!list.length) wrap.append(h("div", { class: "muted", text: "No problems found." }));
  for (const d of list) wrap.append(h("button", { class: "problem " + d.severity, onclick: () => editor.goto(d.line, d.col) },
    h("span", { class: "sev", text: d.severity === "error" ? "●" : "▲" }), h("span", { class: "msg", text: d.message }), h("span", { class: "loc", text: `${d.line}:${d.col}` })));
  return wrap;
}

// IntelliJ "File Structure" popup: jump to a class or method
document.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "F12") { e.preventDefault(); showStructure(); } });
function showStructure() {
  const m = $("#menu");
  m.innerHTML = "";
  const items = editor.structure();
  m.append(h("div", { class: "menu-title", text: "File structure" }));
  if (!items.length) m.append(h("div", { class: "menu-item", text: "No classes or methods yet" }));
  for (const it of items) m.append(h("button", { class: "menu-item", onclick: () => { editor.goto(it.line); m.hidden = true; } },
    h("span", { text: (it.kind === "class" || it.kind === "interface" || it.kind === "enum" || it.kind === "record" ? "Ⓒ " : "ⓜ ") + it.name }), h("span", { class: "menu-sub", text: "line " + it.line })));
  m.hidden = false;
}

// ------------------------------------------------------------------ AI assistant
const assistant = new Assistant();
const AI = { open: false, mode: "ask", role: "dev", busy: false, log: [] };

function toggleAI(force) {
  AI.open = force === undefined ? !AI.open : !!force;
  $("#ai-panel").hidden = !AI.open;
  document.documentElement.classList.toggle("ai-open", AI.open);
  renderToolbar();
  if (AI.open) renderAI();
}

function renderAI() {
  const p = $("#ai-panel");
  p.innerHTML = "";
  const modes = h("div", { class: "seg ai-modes" }, ["ask", "plan", "code"].map((m) =>
    h("button", { class: "seg-btn" + (AI.mode === m ? " on" : ""), onclick: () => { AI.mode = m; renderAI(); }, text: m === "code" ? "Code" : m === "plan" ? "Plan" : "Ask" })));
  const role = h("select", { class: "ai-select", "aria-label": "BMAD role", onchange: (e) => { AI.role = e.target.value; } },
    Object.entries(ROLES).map(([id, r]) => { const o = h("option", { value: id, text: r.label }); if (id === AI.role) o.selected = true; return o; }));
  const model = h("select", { class: "ai-select", "aria-label": "Model", onchange: (e) => { assistant.configure({ model: e.target.value }); bridge.post({ type: "ai-model", model: e.target.value }); renderAI(); } },
    MODELS.map((m) => { const o = h("option", { value: m.id, text: m.label }); if (m.id === assistant.model) o.selected = true; return o; }));
  const head = h("div", { class: "ai-head" }, h("strong", { text: "AI Assistant" }), modes,
    h("button", { class: "btn icon", "aria-label": "Close assistant", onclick: () => toggleAI(false), text: "✕" }));
  const local = assistant.isLocal ? h("div", { class: "ai-local", id: "ai-local" }) : null;
  if (local) renderLocal(local);
  const chips = h("div", { class: "ai-chips" }, Object.entries(ACTIONS).map(([id, a]) =>
    h("button", { class: "chip", disabled: AI.busy, onclick: () => askAI(a.prompt, a.mode), text: a.label })));
  const log = h("div", { class: "ai-log", id: "ai-log" }, AI.log.map(renderAIMessage));
  if (!assistant.ready && !assistant.isLocal) log.append(h("div", { class: "ai-msg note", text: "Add your Claude API key in Settings → AI assistant to use it. Everything else works offline." }));
  const input = h("textarea", { class: "ai-input", id: "ai-input", rows: 2, placeholder: AI.mode === "plan" ? "Describe what to build…" : AI.mode === "code" ? "Tell me what to write or change…" : "Ask about your code…",
    onkeydown: (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendAI(); } } });
  const send = h("button", { class: "btn submit", disabled: false, onclick: () => (AI.busy ? assistant.stop() : sendAI()), text: AI.busy ? "Stop" : "Send" });
  const foot = h("div", { class: "ai-foot" }, input, send);
  p.append(head, h("div", { class: "ai-row" }, role, model, h("button", { class: "chip", onclick: () => { assistant.reset(); AI.log = []; renderAI(); }, text: "New chat" })), local, chips, log, foot);
  log.scrollTop = log.scrollHeight;
}

// on-device model status: download with progress, delete, or why it can't run here
async function renderLocal(box) {
  const id = assistant.localId;
  box.textContent = "Checking on-device model…";
  let rt;
  try { rt = await localRuntime(); } catch (e) { box.textContent = e.message; return; }
  const why = rt.supported();
  if (why) { box.textContent = why + " Use a Claude model instead."; return; }
  const have = await rt.isDownloaded(id);
  box.innerHTML = "";
  if (AI.downloading) { box.append(h("span", { text: AI.downloading })); return; }
  if (have) {
    box.append(h("span", { text: "Downloaded · runs offline" }),
      h("button", { class: "chip", onclick: async () => { await rt.remove(id); renderAI(); }, text: "Delete model" }));
  } else {
    box.append(h("span", { text: "Not downloaded yet" }),
      h("button", { class: "chip apply", onclick: async () => {
        AI.downloading = "Starting download…";
        renderAI();
        try {
          await rt.load(id, (p) => { AI.downloading = `Downloading ${Math.round((p.progress || 0) * 100)}%`; const el = $("#ai-local"); if (el) el.firstChild && (el.firstChild.textContent = AI.downloading); });
          AI.downloading = null;
          toast("Model ready: it now works offline");
        } catch (e) { AI.downloading = null; toast("Download failed: " + e.message, 4000); }
        renderAI();
      }, text: "Download (Wi-Fi recommended)" }));
  }
}

function renderAIMessage(m) {
  const box = h("div", { class: "ai-msg " + m.who });
  box.append(h("div", { class: "ai-text", text: m.text || (m.who === "bot" ? "…" : "") }));
  if (m.who === "bot" && !m.streaming && m.code) {
    box.append(h("button", { class: "chip apply", onclick: () => applyAI(m), text: m.range ? "Replace selection" : "Apply to editor" }));
  }
  if (m.who === "bot" && !m.streaming && m.mode === "plan" && m.text) {
    box.append(h("button", { class: "chip apply", onclick: () => { AI.mode = "code"; askAI("Implement this plan:\n" + m.text, "code"); }, text: "Implement this plan" }));
  }
  if (m.error) box.classList.add("err");
  return box;
}

function applyAI(m) {
  if (m.range) editor.replaceRange(m.range.from, m.range.to, m.code.replace(/\n$/, ""));
  else editor.setDoc(m.code);
  S.codes[S.lang] = editor.getDoc();
  saveCode(S.lang, S.codes[S.lang]);
  toast("Applied. Undo with ↶ if needed.");
}

function sendAI() {
  const el = $("#ai-input");
  const text = el ? el.value.trim() : "";
  if (!text) return;
  el.value = "";
  askAI(text, AI.mode);
}

async function askAI(prompt, mode) {
  if (AI.busy) return;
  if (!assistant.ready) { bridge.post({ type: "ai-needs-key" }); toast("Add your Claude API key in Settings first"); return; }
  const sel = editor.getSelection();
  const range = sel.text && mode === "code" ? { from: sel.from, to: sel.to } : null;
  AI.log.push({ who: "me", text: prompt });
  const bot = { who: "bot", text: "", streaming: true, mode, range };
  AI.log.push(bot);
  AI.busy = true;
  renderAI();
  const redraw = () => { const log = $("#ai-log"); if (log) { log.lastChild.replaceWith(renderAIMessage(bot)); log.scrollTop = log.scrollHeight; } };
  try {
    await assistant.send({ mode, role: AI.role, language: S.lang, code: editor.getDoc(), selection: sel.text, problem: S.problem, prompt }, (t) => { bot.text = t; redraw(); });
    if (mode === "code") bot.code = extractCode(bot.text);
  } catch (e) {
    bot.error = true;
    bot.text = (bot.text ? bot.text + "\n\n" : "") + (e && e.name === "AbortError" ? "Stopped." : "Error: " + ((e && e.message) || e));
  }
  bot.streaming = false;
  AI.busy = false;
  renderAI();
}

// ------------------------------------------------------------------ public API for the native apps
const api = {
  /**
   * open({ problem, language, code: {java, python}, settings, mode, chrome })
   * problem: a problems.json entry (with `judge`), or null for the playground.
   */
  open(cfg = {}) {
    S.mode = cfg.mode || (cfg.problem ? "practice" : "playground");
    S.problem = cfg.problem || null;
    S.spec = S.problem ? S.problem.judge || null : null;
    S.chrome = { submit: true, reset: true, languages: true, ...(cfg.chrome || {}) };
    S.settings = { ...DEFAULT_SETTINGS, ...(cfg.settings || {}) };
    if (cfg.ai) assistant.configure(cfg.ai);
    S.lang = cfg.language === "python" ? "python" : "java";
    S.codes = {};
    for (const l of ["java", "python"]) {
      let saved = cfg.code && cfg.code[l];
      if (saved === undefined || saved === null) {
        try { saved = localStorage.getItem(`cc.code.${S.problem ? S.problem.id : "playground"}.${l}`); } catch { saved = null; }
      }
      S.codes[l] = saved || starter(l);
    }
    S.file = "solution";
    loadScratch();
    S.cases = initialCases();
    S.activeCase = 0;
    S.result = null;
    S.console = null;
    applyTheme();
    editor.applySettings(S.settings);
    editor.setLanguage(S.lang, S.codes[S.lang]);
    setPanel(S.mode === "playground" ? "console" : "testcase", cfg.panelOpen ?? false);
    renderFiles();
    renderToolbar();
    if (S.lang === "python") engine.loadPython().catch(() => {});
    else engine.start().catch(() => {});
    return true;
  },
  getState() { const sol = S.file === "scratch" ? S.codes[S.lang] : editor.getDoc(); return { language: S.lang, code: sol, codes: { ...S.codes, [S.lang]: sol }, result: S.result && { status: S.result.status, passed: S.result.passed, total: S.result.total } }; },
  run(kind = "run") { return S.mode === "playground" ? runMain() : run(kind); },
  setLanguage(l) { switchLanguage(l); },
  setSettings(s) { Object.assign(S.settings, s || {}); applyTheme(); editor.applySettings(S.settings); },
  setChrome(c) { Object.assign(S.chrome, c || {}); renderToolbar(); },
  setReadOnly(ro) { editor.setReadOnly(ro); },
  /** AI assistant: { key, model }; the key comes from the app's Keychain. */
  setAI(cfg) { assistant.configure(cfg || {}); if (AI.open) renderAI(); },
  openAI(open = true) { toggleAI(open); },
  _native(m) { nativeReply(m); },
  /** Hosts that resize the page for the on-screen keyboard (Android) say whether it is showing. */
  setKeyboard(on) { nativeKeyboard = !!on; applyViewport(); },
  setCode(code) { editor.setDoc(code); },
  reset: resetCode,
  focus() { editor.focus(); },
  blur() { editor.blur(); },
  preloadPython() { return engine.loadPython().then(() => true, () => false); },
  /** Run every reference solution through the in-app engines; used by CI on a simulator / emulator. */
  async selfTest(problems, opts = {}) {
    const langs = opts.languages || ["java", "python"];
    const out = { pass: 0, fail: 0, failures: [], ms: 0 };
    const t0 = Date.now();
    for (const lang of langs) {
      if (lang === "python") { try { await engine.loadPython(); } catch (e) { out.fail++; out.failures.push(`python: ${e.message}`); continue; } }
      for (const p of problems) {
        if (!p.judge) continue;
        for (const a of p.approaches || []) {
          const f = (a.code || []).find((x) => x.lang === lang);
          if (!f) continue;
          let ok = false, why = "";
          try {
            const r = await engine.call(engineOp(lang), { src: f.src, spec: p.judge, opts: { timeLimitMs: 8000 } }, { timeoutMs: 60000, progressTimeoutMs: 15000 });
            const bad = (r.results || []).filter((x) => x.pass !== true);
            ok = !r.compileError && bad.length === 0;
            if (!ok) why = r.compileError ? "compile: " + (r.diagnostics[0] || {}).msg : `test ${bad[0].i}: ${bad[0].error || "expected " + show(bad[0].expected) + " got " + show(bad[0].got)}`;
          } catch (e) { why = e.message; }
          if (ok) out.pass++; else { out.fail++; out.failures.push(`${lang} ${p.id} ${a.id}: ${why}`.slice(0, 300)); }
          if ((out.pass + out.fail) % 25 === 0) bridge.post({ type: "selftest", progress: out.pass + out.fail, pass: out.pass, fail: out.fail });
        }
      }
    }
    out.ms = Date.now() - t0;
    out.mode = engine.mode;
    bridge.post({ type: "selftest", done: true, ...out });
    return out;
  },
  _debug: { S, engine, get editor() { return editor; } },
};

// ------------------------------------------------------------------ boot
function boot() {
  buildShell();
  trackViewport();
  editor = createEditor({
    parent: $("#editor"), doc: "", language: S.lang, settings: S.settings, engine,
    getSpec: () => (S.spec && { pnames: S.spec.pnames, jtypes: S.spec.jtypes }) || null,
    onChange: (code) => {
      if (S.file === "scratch") { S.scratch = code; saveScratch(); return; }
      S.codes[S.lang] = code; saveCode(S.lang, code);
    },
    onRun: () => api.run("run"),
    onSubmit: () => (S.mode === "playground" ? runMain() : run("submit")),
    onLint: () => { const n = editor ? editor.diagnostics().length : 0; if (n !== S.problemCount || S.panel === "problems") { S.problemCount = n; renderPanel(); } },
  });
  applyTheme();
  renderToolbar();
  renderPanel();
  window.CCIDE = api;
  engine.start().catch(() => {});
  bridge.post({ type: "ready" });
  // opened directly in a browser (tests, development): ?demo=<problem-id> loads from problems.json
  const q = new URLSearchParams(location.search);
  if (q.get("demo") !== null) {
    fetch(q.get("content") || "problems.json").then((r) => r.json()).then((data) => {
      const list = Array.isArray(data) ? data : data.problems;
      const p = list.find((x) => x.id === q.get("demo")) || list.find((x) => x.judge);
      api.open({ problem: q.get("demo") === "playground" ? null : p, language: q.get("lang") || "java", panelOpen: true });
    }).catch(() => api.open({ problem: null, language: q.get("lang") || "java" }));
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
