// Runs compiled Java against a problem's tests, mirroring content/tools/java/harness/Harness.java + build.py.
import { compile } from "./compiler.js";
import * as R from "./runtime/index.js";
import { compare, show } from "../judge/compare.js";
import * as TY from "./types.js";

const { rt, L } = R;

export function loadProgram(js) {
  // eslint-disable-next-line no-new-func
  const f = new Function("$rt", js);
  return f(rt);
}

// ------------------------------------------------------------------ JSON -> Java values (by declared type)
function buildList(vals) {
  let head = null, tail = null;
  for (const v of vals) {
    const n = new R.ListNode().$init$1(v);
    if (!head) head = tail = n; else { tail.next = n; tail = n; }
  }
  return head;
}
function buildTree(vals) {
  if (!vals.length || vals[0] === null) return null;
  const root = new R.TreeNode().$init$1(vals[0]);
  const q = [root];
  let i = 1, h = 0;
  while (h < q.length && i < vals.length) {
    const n = q[h++];
    if (i < vals.length && vals[i] !== null) { n.left = new R.TreeNode().$init$1(vals[i]); q.push(n.left); }
    i++;
    if (i < vals.length && vals[i] !== null) { n.right = new R.TreeNode().$init$1(vals[i]); q.push(n.right); }
    i++;
  }
  return root;
}
function buildGraph(adj) {
  if (!adj.length) return null;
  const nodes = adj.map((_, i) => new R.GNode().$init$1(i + 1));
  adj.forEach((nb, i) => { const l = new R.ArrayList().$init$0(); for (const j of nb) l.add$1(nodes[j - 1]); nodes[i].neighbors = l; });
  return nodes[0];
}

export function toJava(v, t) {
  if (t.tag === "prim") {
    if (v === null) throw new Error(`null for primitive ${t.name}`);
    switch (t.name) {
      case "int": case "short": case "byte": return Math.trunc(Number(v)) | 0;
      case "long": return BigInt.asIntN(64, BigInt(Math.trunc(Number(v))));
      case "double": return Number(v);
      case "float": return Math.fround(Number(v));
      case "boolean": return !!v;
      case "char": return String(v).charCodeAt(0);
    }
  }
  if (v === null) return null;
  if (t.tag === "array") {
    if (t.elem.tag === "prim" && t.elem.name === "char" && typeof v === "string") { const a = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) a[i] = v.charCodeAt(i); return a; }
    const desc = descOf(t);
    const a = R.newArr(desc, v.length);
    for (let i = 0; i < v.length; i++) a[i] = toJava(v[i], t.elem);
    return a;
  }
  if (t.tag === "class") {
    const q = t.sym.qname;
    switch (q) {
      case "java.lang.Integer": return R.B.I(Math.trunc(Number(v)) | 0);
      case "java.lang.Long": return R.B.J(BigInt(Math.trunc(Number(v))));
      case "java.lang.Double": return R.B.D(Number(v));
      case "java.lang.Float": return R.B.F(Math.fround(Number(v)));
      case "java.lang.Boolean": return R.B.Z(!!v);
      case "java.lang.Character": return R.B.C(String(v).charCodeAt(0));
      case "java.lang.String": case "java.lang.CharSequence": return R.str(String(v));
      case "offleet.ListNode": return buildList(v);
      case "offleet.TreeNode": return buildTree(v);
      case "offleet.Node": return buildGraph(v);
      default: break;
    }
    const elemT = (k) => (t.args[k] ? (t.args[k].tag === "wild" ? t.args[k].bound || TY.OBJECT() : t.args[k]) : TY.OBJECT());
    if (TY.isSubClass(t.sym, TY.lib("java.util.Map"))) {
      const m = new R.HashMap().$init$0();
      const kt = elemT(0), vt = elemT(1);
      for (const [k, x] of Object.entries(v)) m.put$2(TY.isString(kt) ? R.str(k) : toJava(Number(k), kt), toJava(x, vt));
      return m;
    }
    if (TY.isSubClass(t.sym, TY.lib("java.util.Set"))) { const st = new R.HashSet().$init$0(); for (const x of v) st.add$1(toJava(x, elemT(0))); return st; }
    if (TY.isSubClass(t.sym, TY.lib("java.lang.Iterable")) || TY.isSubClass(TY.lib("java.util.ArrayList"), t.sym)) {
      const l = new R.ArrayList().$init$0();
      for (const x of v) l.add$1(toJava(x, elemT(0)));
      return l;
    }
    if (q === "java.lang.Object") return dynToJava(v);
  }
  if (t.tag === "tvar") return dynToJava(v);
  throw new Error(`unsupported parameter type ${TY.typeStr(t)}`);
}
function dynToJava(v) {
  if (v === null) return null;
  if (typeof v === "number") return Number.isInteger(v) ? R.B.I(v) : R.B.D(v);
  if (typeof v === "string") return R.str(v);
  if (typeof v === "boolean") return R.B.Z(v);
  if (Array.isArray(v)) { const l = new R.ArrayList().$init$0(); for (const x of v) l.add$1(dynToJava(x)); return l; }
  const m = new R.HashMap().$init$0();
  for (const [k, x] of Object.entries(v)) m.put$2(R.str(k), dynToJava(x));
  return m;
}
function descOf(t) {
  if (t.tag === "array") return "[" + descOf(t.elem);
  if (t.tag === "prim") return { boolean: "Z", byte: "B", short: "S", char: "C", int: "I", long: "J", float: "F", double: "D" }[t.name];
  if (t.tag === "class") return `L${t.sym.isLib ? t.sym.qname : t.sym.qname.replace(/\./g, "$")};`;
  return "Ljava.lang.Object;";
}

// ------------------------------------------------------------------ Java values -> JSON (Harness.toJson)
const num = (b) => (typeof b === "bigint" ? (b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b) : b);
export function toJson(o, t) {
  if (t && t.tag === "prim") {
    if (t.name === "char") return String.fromCharCode(o);
    if (t.name === "long") return num(o);
    return o;
  }
  return dyn(o);
}
function dyn(o) {
  if (o === null || o === undefined) return null;
  if (typeof o === "bigint") return num(o);
  if (typeof o !== "object") return o;
  if (o instanceof String) return o.valueOf();
  if (o instanceof R.ListNode) { const out = [], seen = new Set(); for (let n = o; n !== null && !seen.has(n) && out.length < 10000; n = n.next) { seen.add(n); out.push(n.val); } return out; }
  if (o instanceof R.TreeNode) {
    const out = [], order = [o];
    for (let i = 0; i < order.length; i++) { const n = order[i]; if (n === null) { out.push(null); continue; } out.push(n.val); order.push(n.left, n.right); }
    while (out.length && out[out.length - 1] === null) out.pop();
    return out;
  }
  if (o instanceof R.GNode) {
    const seen = new Map([[o.val, o]]), q = [o];
    while (q.length) { const n = q.shift(); for (const nb of R.each(n.neighbors)) if (!seen.has(nb.val)) { seen.set(nb.val, nb); q.push(nb); } }
    return [...seen.keys()].sort((a, b) => a - b).map((k) => Array.from(R.each(seen.get(k).neighbors), (x) => x.val));
  }
  if (o instanceof R.JCharacter) return String.fromCharCode(o.v);
  if (o instanceof R.JLong) return num(o.v);
  if (o instanceof R.JInteger || o instanceof R.JShort || o instanceof R.JByte || o instanceof R.JDouble || o instanceof R.JFloat || o instanceof R.JBoolean) return o.v;
  if (R.isJArray(o)) {
    const d = R.arrDescOf(o);
    if (d === "[C") return Array.from(o, (c) => String.fromCharCode(c));
    if (d === "[J") return Array.from(o, num);
    return Array.from(o, (x) => dyn(x));
  }
  if (R.isInst(o, "java.util.Collection")) return Array.from(R.each(o), dyn);
  if (R.isInst(o, "java.util.Map")) { const out = {}; for (const e of R.each(o.entrySet$0())) out[R.s(e.getKey$0())] = dyn(e.getValue$0()); return out; }
  return R.s(o);
}

// ------------------------------------------------------------------ running
function findUserClass(res, name) {
  for (const sym of res.classes.values()) if (sym.name === name && !sym.isLocal) return sym;
  return null;
}
function pickMethod(sym, name, argc) {
  const ms = [];
  for (let s = sym; s; s = s.superclass && s.superclass.tag === "class" && !s.superclass.sym.isLib ? s.superclass.sym : null) ms.push(...(s.methods.get(name) || []));
  const ok = ms.filter((m) => m.params.length === argc && !m.isAbstract);
  return ok.find((m) => m.access !== "private") || ok[0] || null;
}

export function exceptionText(e, prog) {
  if (e instanceof R.TimeLimitExceeded) return { kind: "tle", text: "Time Limit Exceeded" };
  if (e instanceof R.Throwable) {
    const line = prog ? prog.line() : 0;
    return { kind: "exception", text: `Exception in thread "main" ${R.s(e.toString$0())}${line ? ` (line ${line})` : ""}`, line, exClass: e.constructor.$name };
  }
  if (e instanceof R.EngineError) return { kind: "internal", text: "Internal error: " + e.message };
  return { kind: "internal", text: "Internal error: " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : String(e)) };
}

/**
 * problem: { id, design, method, jret, check, out, cycle, tests: [[args, expected?], ...] }
 * returns { ok, compile: diagnostics, results: [{ i, pass, got, expected, error, stdout, ms }] }
 */
export function runJava(src, problem, opts = {}) {
  const res = compile(src);
  if (!res.ok) return { ok: false, compileError: true, diagnostics: res.diagnostics };
  let prog;
  try { prog = loadProgram(res.js); }
  catch (e) { return { ok: false, compileError: true, diagnostics: [{ msg: "Internal compiler error: " + e.message, line: 1, col: 1, severity: "error" }], js: res.js }; }
  const results = [];
  const timeLimit = opts.timeLimitMs ?? 4000;
  rt.outBuf = []; rt.outLen = 0;
  try { rt.deadline = Date.now() + timeLimit; prog.clinit(); }
  catch (e) {
    const ex = exceptionText(safeJex(e), prog);
    return { ok: false, results: problem.tests.map((t, i) => ({ i, pass: false, error: ex.text, kind: ex.kind })) };
  }
  const tests = problem.tests;
  for (let i = 0; i < tests.length; i++) {
    const [args, expected] = tests[i];
    rt.outBuf = []; rt.outLen = 0;
    const t0 = Date.now();
    rt.deadline = t0 + timeLimit;
    prog.resetSteps();
    const r = { i, expected };
    try {
      if (problem.design) {
        const [ops, oargs] = args;
        const sym = findUserClass(res, ops[0]);
        if (!sym) throw new Error(`class ${ops[0]} not found`);
        const ctor = sym.ctors.find((c) => c.params.length === oargs[0].length);
        if (!ctor) throw new Error(`no constructor with ${oargs[0].length} args`);
        const obj = new (prog.classes[sym.qname])()[ctor.jsName](...(sym.isStatic ? [] : [null]), ...oargs[0].map((v, k) => toJava(v, ctor.params[k])));
        const outs = [null];
        for (let k = 1; k < ops.length; k++) {
          const m = pickMethod(sym, ops[k], oargs[k].length);
          if (!m) throw new Error(`method ${ops[k]}/${oargs[k].length} not found in ${sym.name}`);
          const ret = obj[m.jsName](...oargs[k].map((v, j) => toJava(v, m.params[j])));
          outs.push(m.ret.tag === "void" ? null : toJson(ret, m.ret));
        }
        r.got = outs;
        r.pass = expected === undefined ? null : compare(outs, expected, "exact");
      } else {
        const sym = findUserClass(res, "Solution");
        if (!sym) throw new Error("class Solution not found");
        const argc = problem.cycle ? 1 : args.length;
        const m = pickMethod(sym, problem.method, argc);
        if (!m) throw new Error(`method ${problem.method} with ${argc} parameter${argc === 1 ? "" : "s"} not found in class Solution`);
        let conv;
        if (problem.cycle) {
          const head = buildList(args[0]);
          if (args[1] >= 0 && head) { let tail = head, target = null, i2 = 0; for (; tail.next; tail = tail.next, i2++) if (i2 === args[1]) target = tail; if (!target) target = tail; tail.next = target; }
          conv = [head];
        } else conv = args.map((v, k) => toJava(v, m.params[k]));
        const Cls = prog.classes[sym.qname];
        let ret;
        if (m.isStatic) ret = Cls[m.jsName](...conv);
        else {
          const c0 = sym.ctors.find((c) => c.params.length === 0);
          if (!c0) throw new Error("class Solution needs a no-argument constructor");
          const inst = new Cls()[c0.jsName](...(sym.isStatic ? [] : [null]));
          ret = inst[m.jsName](...conv);
        }
        let got;
        const mode = problem.out || "ret";
        if (mode === "arg0") got = toJson(conv[0], m.params[0]);
        else if (mode === "arg0-prefix") got = toJson(conv[0], m.params[0]).slice(0, ret);
        else {
          got = m.ret.tag === "void" ? null : toJson(ret, m.ret);
          if (got === null && ["ListNode", "TreeNode", "Node"].includes(problem.jret)) got = [];
        }
        r.got = got;
        r.pass = expected === undefined ? null : compare(got, expected, problem.check || "exact");
      }
    } catch (e) {
      const ex = exceptionText(e instanceof Error && !(e instanceof TypeError || e instanceof RangeError) ? e : safeJex(e), prog);
      r.pass = false;
      r.error = e instanceof Error && !(e instanceof TypeError || e instanceof RangeError) ? e.message : ex.text;
      r.kind = e instanceof Error && !(e instanceof TypeError || e instanceof RangeError) ? "harness" : ex.kind;
    }
    r.ms = Date.now() - t0;
    r.stdout = rt.outBuf.join("");
    results.push(r);
    if (opts.onResult) opts.onResult(r);
    if (r.kind === "tle" && opts.stopOnTle !== false) {
      // like an online judge: one test over the time limit ends the run
      for (let j = i + 1; j < tests.length; j++) {
        const sk = { i: j, expected: tests[j][1], pass: false, kind: "skipped", error: "Not run: an earlier test exceeded the time limit", ms: 0, stdout: "" };
        results.push(sk);
        if (opts.onResult) opts.onResult(sk);
      }
      break;
    }
  }
  return { ok: results.every((x) => x.pass !== false), results, diagnostics: res.diagnostics };
}

function safeJex(e) {
  try { return R.jex(e); } catch (x) { return x; }
}

/** compile and run `public static void main(String[])`; returns { compileError, diagnostics, stdout, exception } */
export function runMain(src, opts = {}) {
  const res = compile(src);
  if (!res.ok) return { compileError: true, diagnostics: res.diagnostics };
  let prog;
  try { prog = loadProgram(res.js); }
  catch (e) { return { compileError: true, diagnostics: [{ msg: "Internal compiler error: " + e.message, line: 1 }], js: res.js }; }
  rt.outBuf = []; rt.outLen = 0;
  rt.outLimit = opts.outLimit ?? (8 << 20);
  rt.deadline = Date.now() + (opts.timeLimitMs ?? 20000);
  prog.resetSteps();
  let exception = null;
  try {
    prog.clinit();
    let main = null;
    for (const sym of res.classes.values()) {
      const m = (sym.methods.get("main") || []).find((x) => x.isStatic && x.params.length === 1 && x.params[0].tag === "array");
      if (m && !sym.isLocal) { main = { sym, m }; break; }
    }
    if (!main) throw new Error("no main method");
    prog.classes[main.sym.qname][main.m.jsName](R.rt.arr([], "Ljava.lang.String;"));
  } catch (e) {
    const x = e instanceof Error && !(e instanceof TypeError || e instanceof RangeError) ? e : safeJex(e);
    if (x instanceof R.Throwable) exception = `Exception in thread "main" ${R.s(x.toString$0())}`;
    else if (x instanceof R.TimeLimitExceeded) exception = "Time Limit Exceeded";
    else exception = "INTERNAL: " + (x && (x.stack || x.message) || String(x));
  }
  return { compileError: false, stdout: rt.outBuf.join(""), exception, line: prog.line(), js: res.js };
}

export { compile, show };
