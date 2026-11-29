// The engine worker: the Java engine and the Python runtime (Pyodide) run here, off the editor's thread.
// The same bundle also works as a plain script on the page (fallback when Workers are unavailable): it then
// registers self.OffleetEngine.handle instead of listening for messages.
import { runJava, runMain as runJavaMain } from "../java/judge.js";
import { compile } from "../java/compiler.js";
import { complete, signatureHelp } from "../java/complete.js";
import { startPython } from "../python/pyhost.js";
import judgeSource from "../python/offleet_judge.py";

const inWorker = typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope;
let pyodideBase = "pyodide/";
let py = null;
let pyPromise = null;

function loadScript(url) {
  if (inWorker) { importScripts(url); return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = url;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("could not load " + url));
    document.head.appendChild(s);
  });
}

function python() {
  if (py) return Promise.resolve(py);
  if (!pyPromise) {
    pyPromise = (async () => {
      if (typeof self.loadPyodide === "undefined") await loadScript(pyodideBase + "pyodide.js");
      py = await startPython(self.loadPyodide, judgeSource, { indexURL: pyodideBase });
      return py;
    })().catch((e) => { pyPromise = null; throw e; });
  }
  return pyPromise;
}

function javaDiagnostics(src) {
  const res = compile(src);
  return res.diagnostics.map((d) => ({ from: d.p, to: d.e, line: d.line, col: d.col, msg: d.msg, severity: d.severity }));
}

function pyDiagnostics(src, list) {
  // Python reports line/column (1-based, columns in characters): convert to offsets
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === "\n") starts.push(i + 1);
  const off = (line, col) => Math.min(src.length, (starts[Math.max(0, Math.min(starts.length - 1, line - 1))] || 0) + Math.max(0, col - 1));
  return list.map((d) => {
    const from = off(d.line, d.col || 1);
    let to = d.endLine ? off(d.endLine, d.endCol || (d.col || 1) + 1) : from + 1;
    if (to <= from) to = Math.min(src.length, from + 1);
    return { from, to, line: d.line, col: d.col, msg: d.msg, severity: d.severity || "error" };
  });
}

const FATAL = /fatally failed|Maximum call stack|stack overflow|memory access out of bounds|out of memory|RuntimeError: unreachable/i;

export async function handle(msg, post) {
  const { id, op, args = {} } = msg;
  const progress = (p) => post({ id, progress: p });
  try {
    let result;
    switch (op) {
      case "init": if (args.pyodideBase) pyodideBase = args.pyodideBase; result = { worker: inWorker }; break;
      case "ping": result = "pong"; break;
      case "java.check": result = javaDiagnostics(args.src); break;
      case "java.complete": result = complete(args.src, args.pos, { explicit: !!args.explicit }); break;
      case "java.signature": result = signatureHelp(args.src, args.pos); break;
      case "java.run": {
        const r = runJava(args.src, args.spec, { ...(args.opts || {}), onResult: progress });
        result = { ok: r.ok, compileError: !!r.compileError, results: r.results || [],
          diagnostics: (r.diagnostics || []).map((d) => ({ from: d.p, to: d.e, line: d.line, col: d.col, msg: d.msg, severity: d.severity })) };
        break;
      }
      case "java.main": {
        const r = runJavaMain(args.src, args.opts || {});
        delete r.js;
        if (r.diagnostics) r.diagnostics = r.diagnostics.map((d) => ({ from: d.p, to: d.e, line: d.line, col: d.col, msg: d.msg, severity: d.severity }));
        result = r;
        break;
      }
      case "py.load": result = { version: (await python()).version }; break;
      case "py.check": result = pyDiagnostics(args.src, (await python()).check(args.src)); break;
      case "py.run": {
        const r = (await python()).runTests(args.src, args.spec, args.opts || {}, progress);
        if (r.diagnostics) r.diagnostics = pyDiagnostics(args.src, r.diagnostics);
        result = r;
        break;
      }
      case "py.main": {
        const r = (await python()).runMain(args.src, args.opts || {});
        if (r.diagnostics) r.diagnostics = pyDiagnostics(args.src, r.diagnostics);
        result = r;
        break;
      }
      default: throw new Error("unknown op " + op);
    }
    post({ id, ok: true, result });
  } catch (e) {
    const text = String((e && (e.message || e)) || "error");
    const fatal = op.startsWith("py.") && (FATAL.test(text) || (e && e.pyodide_fatal_error));
    if (fatal) { py = null; pyPromise = null; }
    post({ id, ok: false, error: text.slice(0, 4000), fatal });
  }
}

if (inWorker) {
  self.onmessage = (ev) => { handle(ev.data, (m) => self.postMessage(m)); };
} else {
  self.OffleetEngine = { handle };
}
