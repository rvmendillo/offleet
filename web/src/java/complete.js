// Type-aware code completion for the offline Java engine.
//
// The identifier being typed is replaced by a marker, and the real compiler attributes the file. When it reaches
// the marker it throws a Hit carrying the exact context javac would have there: the receiver's static type for
// `expr.|`, or the scope chain (locals, fields, enclosing classes) for a bare name. Incomplete code is handled by
// trying a few repaired versions of the file (close the open brackets of the current statement, then of the whole
// file). When nothing parses we fall back to words from the document.
import { Compiler } from "./compiler.js";
import * as TY from "./types.js";

const { T, LIB, LIB_SIMPLE } = TY;
export const MARK = "__cmpl__";

class Hit {
  constructor(info) { this.info = info; }
}

let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const P = Compiler.prototype;
  const expr0 = P.expr0;
  P.expr0 = function (node, ctx, target, asStmt) {
    if (this.opts.complete && node) {
      if (node.k === "Name" && node.name === MARK) return this.cmplHit({ kind: "name", ctx, target }, ctx);
      if (node.k === "Call" && node.args) {
        // a method reference argument is resolved inside overload resolution, before expr0 ever sees it
        for (const a of node.args) if (a && a.k === "MethodRef" && a.name === MARK) return this.cmplHit(this.mrefInfo(a, ctx, null), ctx);
      }
      if ((node.k === "FieldAccess" || node.k === "Call") && node.name === MARK) {
        if (!node.obj) return this.cmplHit({ kind: "name", ctx, target }, ctx);
        let recv;
        if (node.obj.k === "Super" && !node.obj.qual) recv = { t: ctx.cls.superclass || TY.OBJECT(), isSuper: true };
        else recv = this.expr(node.obj, ctx);
        return this.cmplHit({ kind: "member", recv, ctx, target }, ctx);
      }
      if (node.k === "MethodRef" && node.name === MARK) return this.cmplHit(this.mrefInfo(node, ctx, target), ctx);
      if (node.k === "New" && node.type && (node.type.name === MARK || String(node.type.name).endsWith("." + MARK))) {
        return this.cmplHit({ kind: "new", ctx, target, qual: qualOf(node.type.name) }, ctx);
      }
    }
    return expr0.call(this, node, ctx, target, asStmt);
  };
  const resolveType = P.resolveType;
  P.resolveType = function (node, ctx, allowDiamond) {
    if (this.opts.complete && node && typeof node.name === "string" && (node.name === MARK || node.name.endsWith("." + MARK))) {
      return this.cmplHit({ kind: "type", ctx, qual: qualOf(node.name) }, ctx, true);
    }
    return resolveType.call(this, node, ctx, allowDiamond);
  };
  P.mrefInfo = function (node, ctx, target) {
    const tg = node.target;
    let recv;
    if (tg.k === "TypeExpr") recv = { t: this.resolveType(tg.type, ctx), kind: "type", sym: null };
    else if (tg.k === "Super") recv = { t: ctx.cls.superclass || TY.OBJECT(), isSuper: true };
    else recv = this.expr(tg, ctx);
    return { kind: "mref", recv, ctx, target };
  };
  P.cmplHit = function (info, ctx, isType) {
    if (ctx && ctx.light) {
      // speculative attribution (overload resolution): remember it, but let the targeted pass report the real context
      this.lightHit = info;
      return isType ? T.error : { c: "undefined", t: T.error };
    }
    throw new Hit(info);
  };
}
const qualOf = (name) => (name === MARK ? null : name.slice(0, -(MARK.length + 1)));

// ------------------------------------------------------------------ lexical scan
const isIdStart = (c) => /[A-Za-z_$]/.test(c);
const isId = (c) => /[A-Za-z0-9_$]/.test(c);

/** Where `pos` sits: inside a comment/string, plus the stack of unclosed brackets before it. */
export function scan(src, pos) {
  const stack = [];
  let i = 0;
  while (i < pos) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const e = src.indexOf("\n", i);
      if (e === -1 || e >= pos) return { where: "comment", stack };
      i = e + 1; continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const e = src.indexOf("*/", i + 2);
      if (e === -1 || e + 2 > pos) return { where: "comment", stack };
      i = e + 2; continue;
    }
    if (c === '"' && src.startsWith('"""', i)) {
      const e = src.indexOf('"""', i + 3);
      if (e === -1 || e + 3 > pos) return { where: "string", stack };
      i = e + 3; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      if (j >= pos) return { where: "string", stack };
      i = j + 1; continue;
    }
    if (c === "(" || c === "[" || c === "{") stack.push({ ch: c, p: i });
    else if (c === ")" || c === "]" || c === "}") {
      const want = c === ")" ? "(" : c === "]" ? "[" : "{";
      // pop to the matching opener (tolerates stray brackets while typing)
      for (let k = stack.length - 1; k >= 0; k--) if (stack[k].ch === want) { stack.length = k; break; }
    }
    i++;
  }
  return { where: "code", stack };
}

function headerKind(src, openPos) {
  const before = src.slice(Math.max(0, openPos - 12), openPos);
  const m = /\b(for|if|while|switch|catch|synchronized)\s*$/.exec(before);
  return m ? m[1] : null;
}

/** text that closes `openers` (innermost last) so the statement holding the marker parses */
function closeAll(src, openers, upTo) {
  let s = "";
  for (let k = openers.length - 1; k >= 0; k--) {
    const o = openers[k];
    if (o.ch === "(") {
      const kind = headerKind(src, o.p);
      if (kind === "for") {
        // a for header needs two semicolons at its top level
        const inner = src.slice(o.p + 1, upTo);
        let depth = 0, semis = 0;
        for (const ch of inner) { if ("([{".includes(ch)) depth++; else if (")]}".includes(ch)) depth--; else if (ch === ";" && depth === 0) semis++; }
        const isEach = depth === 0 && /^[^;]*:/.test(inner) && semis === 0;
        if (!isEach) s += ";".repeat(Math.max(0, 2 - semis));
      }
      s += ")";
      if (kind && kind !== "catch") s += " ;";
      else if (kind === "catch") s += " {}";
    } else if (o.ch === "[") s += "]";
    else s += ";}";
  }
  return s;
}

function variants(src, ws, we, isRef) {
  const before = src.slice(0, ws), after = src.slice(we);
  const nl = after.indexOf("\n");
  const afterLine = nl === -1 ? "" : after.slice(nl);
  const isNew = /\bnew\s+$/.test(before);
  const { stack } = scan(src, ws);
  // openers of the current statement: everything after the innermost `{`
  let lastBrace = -1;
  for (let k = stack.length - 1; k >= 0; k--) if (stack[k].ch === "{") { lastBrace = k; break; }
  const exprOpen = stack.slice(lastBrace + 1);
  const close = closeAll(src, exprOpen, ws);
  const closeFile = closeAll(src, stack, ws);
  const semi = close.endsWith(";") ? "" : ";";
  const out = [];
  // A call `__cmpl__()` is both void- and value-compatible, so it type-checks as a lambda body whatever the
  // functional interface; plain `__cmpl__` is needed where a type or a method reference is expected.
  const marks = isNew || isRef ? [MARK + (isNew ? "()" : "")] : [MARK + "()", MARK];
  for (const mark of marks) {
    out.push(before + mark + after);
    out.push(before + mark + close + semi + afterLine);
    out.push(before + mark + close + semi + "\n" + after.slice(nl === -1 ? after.length : nl + 1));
    out.push(before + mark + closeFile);
  }
  if (!isNew && !isRef && !exprOpen.length) {
    out.push(before + MARK + " __v;" + afterLine);
    out.push(before + MARK + " __v;" + closeFile.replace(/^\)/, ""));
  }
  // the true branch of an unfinished conditional: `x > 0 ? list.ge|`
  const stmtAll = before.slice(Math.max(before.lastIndexOf(";"), before.lastIndexOf("{"), before.lastIndexOf("}")) + 1);
  const qs = (stmtAll.match(/\?(?!\s*(extends|super|>|,))/g) || []).length - (stmtAll.match(/(?<!:):(?!:)/g) || []).length;
  if (qs > 0) {
    for (const mark of marks) {
      out.push(before + mark + " : null".repeat(qs) + close + semi + afterLine);
      out.push(before + mark + " : null".repeat(qs) + closeFile);
    }
  }
  // inside type arguments: `Map<String, Li|`
  const stmt = before.slice(Math.max(before.lastIndexOf(";"), before.lastIndexOf("{"), before.lastIndexOf("}"), before.lastIndexOf("(")) + 1);
  const angles = (stmt.match(/</g) || []).length - (stmt.match(/>/g) || []).length;
  if (angles > 0 && !isRef) {
    const gt = ">".repeat(angles);
    out.push(before + MARK + gt + " __v;" + afterLine);
    out.push(before + MARK + gt + " __v;" + closeFile.replace(/^\)/, ""));
    out.push(before + MARK + gt + " __v) {}" + closeFile.replace(/^\)/, ""));
  }
  return [...new Set(out)];
}

// ------------------------------------------------------------------ completion items
const KEYWORDS = ["abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "continue",
  "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "if", "implements",
  "import", "instanceof", "int", "interface", "long", "new", "null", "private", "protected", "public", "record",
  "return", "short", "static", "super", "switch", "this", "throw", "true", "false", "try", "var", "void", "while",
  "yield"];
const TYPE_KEYWORDS = ["boolean", "byte", "char", "double", "float", "int", "long", "short", "void", "var"];

export function tstr(t) {
  if (!t) return "?";
  switch (t.tag) {
    case "prim": case "void": case "null": return t.name;
    case "error": return "?";
    case "array": return tstr(t.elem) + "[]";
    case "tvar": return t.name;
    case "wild": return t.bound ? `? ${t.sup ? "super" : "extends"} ${tstr(t.bound)}` : "?";
    case "class": {
      const n = t.sym.isLib ? t.sym.name : t.sym.qname.split(".").slice(-1)[0];
      const outer = t.sym.isLib && t.sym.outer ? t.sym.outer.name + "." : "";
      return outer + n + (t.args.length ? `<${t.args.map(tstr).join(", ")}>` : "");
    }
    default: return t.tag;
  }
}

function sigOf(m, map) {
  const ps = m.params.map((p, i) => {
    let s = tstr(TY.subst(p, map));
    if (m.varargs && i === m.params.length - 1) s = s.replace(/\[\]$/, "...");
    return `${s} ${m.pnames?.[i] || "arg" + i}`;
  });
  return `(${ps.join(", ")})`;
}

function topOf(sym) { let s = sym; while (s && s.outer) s = s.outer; return s; }

function accessible(member, ownerSym, ctx) {
  const acc = member.access || (member.mods && member.mods.has && member.mods.has("private") ? "private" : "public");
  if (acc !== "private" && !member.isPrivate) return true;
  if (ownerSym.isLib) return false;
  return ctx && topOf(ownerSym) === topOf(ctx.cls);
}

function fieldPrivate(f) { return f.access === "private" || f.isPrivate || (f.decl && f.decl.mods && f.decl.mods.has("private")); }

/** members of type t: {fields:[{name,type,isStatic,owner}], methods:[{m, map, owner}]} with overrides removed */
function membersOf(t, ctx, { statics, instance }) {
  const fields = [], methods = [], seenF = new Set(), seenM = [];
  if (t.tag === "array") {
    if (instance) {
      fields.push({ name: "length", type: T.int, isStatic: false, owner: null, depth: 0 });
      methods.push({ m: { name: "clone", params: [], pnames: [], ret: t, tparams: [] }, map: new Map(), owner: null, depth: 0 });
      seenM.push({ name: "clone", sig: [] });
    }
    t = TY.OBJECT();
  }
  if (t.tag === "tvar" || t.tag === "wild") {
    const b = t.tag === "tvar" ? (t.bounds[0] || TY.OBJECT()) : (t.bound && !t.sup ? t.bound : TY.OBJECT());
    t = b;
  }
  if (t.tag !== "class") return { fields, methods };
  const supers = TY.allSupers(t);
  supers.forEach((st, depth) => {
    const sym = st.sym;
    const raw = !st.args.length && sym.tparams.length;
    const map = raw ? new Map(sym.tparams.map((p) => [p, TY.erasure(p)])) : TY.bindings(st);
    for (const f of sym.fields.values()) {
      if (seenF.has(f.name)) continue;
      if (f.isStatic ? !statics : !instance) continue;
      if (f.synthetic || f.name.startsWith("$")) continue;
      if (fieldPrivate(f) && !accessible({ access: "private" }, sym, ctx)) continue;
      seenF.add(f.name);
      fields.push({ name: f.name, type: f.isStatic ? f.type : TY.subst(f.type, map), isStatic: f.isStatic, owner: sym, isEnumConst: f.isEnumConst, depth });
    }
    for (const [name, ms] of sym.methods) {
      if (name.startsWith("$") || name === "<init>") continue;
      for (const m of ms) {
        if (m.isStatic ? !statics : !instance) continue;
        if (m.isStatic && depth > 0 && sym.isInterface) continue; // static interface methods are not inherited
        if (!accessible(m, sym, ctx)) continue;
        if (m.synthetic === "lambda" || m.bridge) continue;
        const sig = m.params.map((p) => TY.erasure(TY.subst(p, map)));
        if (seenM.some((x) => x.name === name && x.sig.length === sig.length && x.sig.every((y, i) => TY.sameType(y, sig[i])))) continue;
        seenM.push({ name, sig });
        methods.push({ m, map, owner: sym, depth });
      }
    }
  });
  return { fields, methods };
}

function typeMatches(t, target) {
  if (!target || !t || target.tag === "error" || t.tag === "error" || t.tag === "void") return false;
  try { return TY.convertible(t, target, 3); } catch { return false; }
}

const ObjectNames = new Set(["equals", "hashCode", "toString", "getClass", "wait", "notify", "notifyAll", "clone", "finalize"]);

// members used most in interview code rank first among equals (IntelliJ learns this; we hard-code it)
const POPULAR = new Set(["add", "get", "put", "size", "isEmpty", "contains", "containsKey", "getOrDefault", "remove",
  "poll", "offer", "peek", "push", "pop", "length", "charAt", "append", "toString", "substring", "equals",
  "keySet", "values", "entrySet", "getKey", "getValue", "merge", "computeIfAbsent", "addLast", "addFirst",
  "pollFirst", "pollLast", "peekFirst", "peekLast", "removeLast", "removeFirst", "sort", "max", "min", "abs",
  "stream", "toCharArray", "indexOf", "set", "clear", "addAll", "valueOf", "parseInt", "asList", "fill",
  "reverse", "first", "last", "floorKey", "ceilingKey", "firstKey", "lastKey", "insert", "deleteCharAt",
  "isDigit", "isLetter", "isLetterOrDigit", "toLowerCase", "toUpperCase", "split", "trim", "join", "collect",
  "map", "filter", "sum", "count", "toList", "next", "val", "left", "right", "hasNext", "iterator", "sqrt", "pow"]);

function methodItem(x, target, boost = 0) {
  const { m, map } = x;
  const ret = TY.subst(m.ret, map);
  const tps = "";
  let b = boost - Math.min(x.depth || 0, 3) + (POPULAR.has(m.name) ? 1 : 0);
  if (ObjectNames.has(m.name)) {
    // Object's methods sink to the bottom, except the ones people actually call on these types
    const own = x.owner ? x.owner.name : "";
    const keep = !x.owner || (m.name === "toString" && /^String(Builder|Buffer|Joiner)$/.test(own)) || (m.name === "equals" && own === "String");
    if (!keep) b -= 10;
  }
  if (typeMatches(ret, target)) b += 4;
  return {
    label: m.name, type: "method", detail: `${tps}${sigOf(m, map)}`, typeText: tstr(ret),
    params: m.params.length, apply: m.params.length ? "call" : "call0", boost: b, isStatic: !!m.isStatic,
    owner: x.owner ? x.owner.name : undefined,
  };
}

function fieldItem(f, target, boost = 0) {
  let b = boost - Math.min(f.depth || 0, 3) + (POPULAR.has(f.name) ? 1 : 0);
  if (typeMatches(f.type, target)) b += 4;
  const constant = f.isStatic && /^[A-Z][A-Z0-9_]*$/.test(f.name);
  return { label: f.name, type: f.isEnumConst ? "enum" : constant ? "constant" : "property", typeText: tstr(f.type), boost: b, isStatic: !!f.isStatic };
}

function classItem(sym, boost = 0) {
  const kind = sym.kind === "interface" ? "interface" : sym.kind === "enum" ? "enum" : "class";
  const pkg = sym.isLib ? sym.qname.slice(0, sym.qname.length - sym.name.length - 1) : "";
  return { label: sym.name, type: kind === "interface" ? "interface" : kind === "enum" ? "enum" : "class", detail: sym.tparams.length ? `<${sym.tparams.map((p) => p.name).join(", ")}>` : "", typeText: pkg, boost, generic: sym.tparams.length > 0 };
}

function libClasses() {
  const out = [];
  for (const sym of LIB_SIMPLE.values()) {
    if (sym.outer || sym.qname.startsWith("offleet.") && !["ListNode", "TreeNode", "Node"].includes(sym.name)) continue;
    out.push(sym);
  }
  return out;
}

const COMMON = new Set(["String", "Integer", "Math", "List", "ArrayList", "Map", "HashMap", "Set", "HashSet", "Arrays",
  "Collections", "Deque", "ArrayDeque", "PriorityQueue", "StringBuilder", "Character", "Long", "Queue", "LinkedList",
  "TreeMap", "TreeSet", "Stack", "Double", "Boolean", "Comparator", "Objects", "LinkedHashMap", "Iterator", "System",
  "ListNode", "TreeNode", "Stream", "Collectors", "IntStream", "Optional", "Map.Entry", "Entry"]);

function nameItems(info, compiler) {
  const { ctx, target } = info;
  const items = [], seen = new Set();
  const add = (it) => { const k = it.label + "|" + (it.detail || ""); if (seen.has(k)) return; seen.add(k); items.push(it); };
  // locals, innermost first
  let depth = 0;
  for (let s = ctx.scope; s; s = s.parent, depth++) {
    for (const [name, v] of s.vars) {
      if (name === MARK || name.startsWith("$") || name === "__v") continue;
      let b = 20 - Math.min(depth, 8);
      if (typeMatches(v.type, target)) b += 6;
      add({ label: name, type: v.param ? "parameter" : "variable", typeText: tstr(v.type), boost: b });
    }
    for (const [name, cs] of s.classes) add(classItem(cs, 8));
  }
  // members of the enclosing classes
  let staticOnly = !!ctx.isStatic;
  for (let s = ctx.cls, hop = 0; s; s = s.outer, hop++) {
    const { fields, methods } = membersOf(s.thisType(), ctx, { statics: true, instance: !staticOnly });
    for (const f of fields) add(fieldItem(f, target, 12 - hop));
    for (const m of methods) if (!ObjectNames.has(m.m.name) || hop === 0) add(methodItem(m, target, 10 - hop));
    for (const n of s.nested.values()) add(classItem(n, 7));
    if (s.isStatic) staticOnly = true;
  }
  // classes
  for (const sym of compiler.top.values()) add(classItem(sym, 7));
  for (const sym of compiler.imports.values()) add(classItem(sym, 5));
  for (const sym of libClasses()) add(classItem(sym, COMMON.has(sym.name) ? 3 : 0));
  for (const k of KEYWORDS) add({ label: k, type: "keyword", boost: TYPE_KEYWORDS.includes(k) ? 1 : -1 });
  return items;
}

function typeItems(info, compiler) {
  const { ctx, qual } = info;
  const items = [], seen = new Set();
  const add = (it) => { if (seen.has(it.label)) return; seen.add(it.label); items.push(it); };
  if (qual) {
    const cs = compiler.lookupClassName(qual, ctx);
    if (cs) for (const n of cs.nested.values()) add(classItem(n, 5));
    return items;
  }
  for (let s = ctx.scope; s; s = s.parent) for (const cs of s.classes.values()) add(classItem(cs, 8));
  for (let s = ctx.cls; s; s = s.outer) { add(classItem(s, 6)); for (const n of s.nested.values()) add(classItem(n, 7)); }
  for (const sym of compiler.top.values()) add(classItem(sym, 7));
  for (const sym of compiler.imports.values()) add(classItem(sym, 5));
  for (const sym of libClasses()) add(classItem(sym, COMMON.has(sym.name) ? 3 : 0));
  for (const tv of ctx.mtparams || []) add({ label: tv.name, type: "type", boost: 9 });
  for (let s = ctx.cls; s; s = s.outer) for (const tv of s.tparams) add({ label: tv.name, type: "type", boost: 9 });
  for (const k of TYPE_KEYWORDS) add({ label: k, type: "keyword", boost: 2 });
  for (const k of ["final"]) add({ label: k, type: "keyword", boost: -1 });
  return items;
}

function newItems(info, compiler) {
  const { ctx, target, qual } = info;
  const items = [];
  const want = target && target.tag === "class" ? target.sym : null;
  const consider = [];
  if (qual) { const cs = compiler.lookupClassName(qual, ctx); if (cs) consider.push(...cs.nested.values()); }
  else {
    for (let s = ctx.scope; s; s = s.parent) consider.push(...s.classes.values());
    for (let s = ctx.cls; s; s = s.outer) { consider.push(s, ...s.nested.values()); }
    consider.push(...compiler.top.values(), ...compiler.imports.values(), ...libClasses());
  }
  const seen = new Set();
  for (const sym of consider) {
    if (seen.has(sym)) continue;
    seen.add(sym);
    if (sym.kind === "enum") continue;
    const it = classItem(sym, COMMON.has(sym.name) ? 3 : 0);
    if (want && TY.isSubClass(sym, want) && !sym.isInterface && !sym.isAbstract) {
      it.boost += 10;
      // `new ArrayList<>()` when the target is generic
      if (sym.tparams.length) it.diamond = true;
    }
    if (sym.isInterface || sym.isAbstract) it.boost -= 2;
    it.apply = "new";
    items.push(it);
  }
  return items;
}

function memberItems(info) {
  const { recv, ctx, target, kind } = info;
  if (!recv || !recv.t) return [];
  let t = recv.t;
  const items = [];
  if (recv.kind === "pkg") {
    const pre = recv.pkg + ".";
    const subs = new Set();
    for (const q of LIB.keys()) if (q.startsWith(pre)) { const rest = q.slice(pre.length); subs.add(rest.split(".")[0]); }
    for (const s of subs) {
      const cs = LIB.get(pre + s);
      items.push(cs ? classItem(cs, 1) : { label: s, type: "namespace", boost: 2 });
    }
    return items;
  }
  if (TY.isErr(t)) return [];
  const isType = recv.kind === "type";
  if (t.tag === "prim" || t.tag === "null" || t.tag === "void") return [];
  const { fields, methods } = membersOf(t, ctx, { statics: isType, instance: !isType });
  if (kind !== "mref") for (const f of fields) items.push(fieldItem(f, target, 2));
  for (const m of methods) {
    const it = methodItem(m, target, 2);
    if (kind === "mref") { it.apply = "plain"; it.detail = it.detail + ""; }
    items.push(it);
  }
  if (isType && kind !== "mref" && t.tag === "class") for (const n of t.sym.nested.values()) items.push(classItem(n, 1));
  if (isType && kind === "mref") items.push({ label: "new", type: "keyword", boost: 3 });
  if (isType && kind !== "mref") items.push({ label: "class", type: "keyword", boost: -5 });
  if (kind === "mref" && !isType) for (const it of items) it.apply = "plain";
  // instance methods are valid in `Type::method` too (unbound receiver)
  if (kind === "mref" && isType && t.tag === "class") {
    const inst = membersOf(t, ctx, { statics: false, instance: true });
    for (const m of inst.methods) { const it = methodItem(m, target, 1); it.apply = "plain"; items.push(it); }
  }
  return items;
}

// ------------------------------------------------------------------ driver
/**
 * complete(src, pos) -> { from, to, prefix, kind, items: [{label, type, detail, typeText, boost, apply}] } | null
 */
export function complete(src, pos, opts = {}) {
  install();
  TY.loadLibrary();
  const sc = scan(src, pos);
  if (sc.where !== "code") return null;
  let ws = pos;
  while (ws > 0 && isId(src[ws - 1])) ws--;
  let we = pos;
  while (we < src.length && isId(src[we])) we++;
  const prefix = src.slice(ws, pos);
  if (prefix && /^[0-9]/.test(prefix)) return null;
  // what precedes the word
  let j = ws - 1;
  while (j >= 0 && /\s/.test(src[j])) j--;
  const prevChar = j >= 0 ? src[j] : "";
  if (prevChar === "@") return { from: ws, to: we, prefix, kind: "annotation", items: [{ label: "Override", type: "class", boost: 5 }, { label: "FunctionalInterface", type: "class" }, { label: "SuppressWarnings", type: "class" }, { label: "SafeVarargs", type: "class" }] };
  const lineStart = src.lastIndexOf("\n", ws - 1) + 1;
  const linePre = src.slice(lineStart, ws);
  if (/^\s*import\s+(static\s+)?[\w.]*$/.test(linePre)) return importItems(linePre, ws, we, prefix);
  if (/^\s*package\s/.test(linePre)) return null;
  // declaring a new name (e.g. `int cou|`): no completion, like IntelliJ
  if (!opts.explicit && /(?:^|[\s(,])(?:int|long|double|boolean|char|byte|short|float|var|String)(?:\[\])*\s+$/.test(linePre) && prevChar !== ".") return null;
  const dotted = prevChar === "." || (prevChar === ":" && src[j - 1] === ":");
  const t0 = Date.now();
  let hit = null, compiler = null, usedVariant = -1;
  const vs = variants(src, ws, we, prevChar === ":");
  for (let k = 0; k < vs.length && !hit; k++) {
    const c = new Compiler(vs[k], { complete: true });
    try {
      c.run();
      if (c.lightHit) { hit = c.lightHit; compiler = c; usedVariant = k; }
    } catch (e) {
      if (e instanceof Hit) { hit = e.info; compiler = c; usedVariant = k; }
      else if (opts.debug) console.log("variant", k, "crashed:", e && e.stack);
    }
    if (!hit && opts.debug) console.log("variant", k, "no hit");
  }
  let items = [], kind = "words";
  if (hit) {
    kind = hit.kind;
    if (hit.kind === "member" || hit.kind === "mref") items = memberItems(hit);
    else if (hit.kind === "name") items = nameItems(hit, compiler);
    else if (hit.kind === "type") items = typeItems(hit, compiler);
    else if (hit.kind === "new") items = newItems(hit, compiler);
  }
  if (!hit && !dotted) { items = wordItems(src, ws, we); kind = "words"; }
  if (!hit && dotted) { items = []; kind = "member?"; }
  const ms = Date.now() - t0;
  const res = { from: ws, to: we, prefix, kind, items, ms, variant: usedVariant };
  if (hit && hit.target && hit.target.tag !== "error") res.expected = tstr(hit.target);
  if (hit && hit.recv && hit.recv.t) res.receiver = tstr(hit.recv.t);
  return res;
}

function importItems(linePre, ws, we, prefix) {
  const m = /import\s+(?:static\s+)?([\w.]*)$/.exec(linePre);
  const path = m ? m[1] : "";
  const base = path.slice(0, path.length - prefix.length);
  const subs = new Map();
  for (const [q, cs] of LIB) {
    if (!q.startsWith(base)) continue;
    const rest = q.slice(base.length);
    const part = rest.split(".")[0];
    if (!part) continue;
    const full = base + part;
    if (!subs.has(part)) subs.set(part, LIB.has(full) ? classItem(LIB.get(full), 1) : { label: part, type: "namespace", boost: 2 });
  }
  if (base && /\.$/.test(base) && [...LIB.keys()].some((q) => q.startsWith(base) && !q.slice(base.length).includes("."))) subs.set("*", { label: "*", type: "keyword", boost: -1 });
  return { from: ws, to: we, prefix, kind: "import", items: [...subs.values()] };
}

function wordItems(src, ws, we) {
  const words = new Map();
  const re = /[A-Za-z_$][A-Za-z0-9_$]*/g;
  let m;
  while ((m = re.exec(src))) {
    if (m.index === ws) continue;
    const w = m[0];
    if (w.length < 2) continue;
    words.set(w, (words.get(w) || 0) + 1);
  }
  const items = [...words.keys()].map((w) => ({ label: w, type: KEYWORDS.includes(w) ? "keyword" : "text", boost: -2 }));
  for (const k of KEYWORDS) if (!words.has(k)) items.push({ label: k, type: "keyword", boost: -3 });
  return items;
}

// ------------------------------------------------------------------ signature help
/** The call around `pos` and the overloads of its method: { name, active, overloads: [{label, params:[...]}] } */
export function signatureHelp(src, pos) {
  const sc = scan(src, pos);
  if (sc.where !== "code") return null;
  const open = [...sc.stack].reverse().find((o) => o.ch === "(");
  if (!open) return null;
  // identifier right before the paren
  let e = open.p;
  while (e > 0 && /\s/.test(src[e - 1])) e--;
  let s = e;
  while (s > 0 && isId(src[s - 1])) s--;
  const name = src.slice(s, e);
  if (!name || !isIdStart(name[0]) || ["if", "for", "while", "switch", "catch", "synchronized", "return"].includes(name)) return null;
  // active parameter: commas at depth 0 between the paren and pos
  let depth = 0, active = 0;
  for (let i = open.p + 1; i < pos; i++) {
    const ch = src[i];
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth--;
    else if (ch === "," && depth === 0) active++;
    else if (ch === '"' || ch === "'") { const q = ch; i++; while (i < pos && src[i] !== q) i += src[i] === "\\" ? 2 : 1; }
  }
  // complete the callee name itself to find its overloads
  let before = s - 1;
  while (before >= 0 && /\s/.test(src[before])) before--;
  const isNew = /\bnew\s+$/.test(src.slice(0, s));
  const r = complete(src.slice(0, s) + name + src.slice(e), s + name.length, { explicit: true });
  if (!r) return null;
  let overloads;
  if (isNew) {
    const cs = findClassFor(r, name);
    overloads = cs ? cs.ctors.filter((c) => !c.implicitLib || cs.ctors.length === 1).map((c) => ({ label: `${name}${sigOf(c, new Map())}`, params: c.params.map((p, i) => `${tstr(p)} ${c.pnames?.[i] || "arg" + i}`) })) : [];
  } else {
    overloads = r.items.filter((it) => it.type === "method" && it.label === name).map((it) => ({ label: `${it.label}${it.detail.replace(/^<[^>]*> /, "")} : ${it.typeText}`, params: splitParams(it.detail) }));
  }
  if (!overloads.length) return null;
  return { name, active, overloads };
}

function findClassFor(r, name) {
  for (const it of r.items) if (it.label === name && (it.type === "class")) return LIB_SIMPLE.get(name) || null;
  return LIB_SIMPLE.get(name) || null;
}

function splitParams(detail) {
  const inner = detail.replace(/^<[^>]*> /, "").slice(1, -1);
  if (!inner.trim()) return [];
  const out = [];
  let depth = 0, cur = "";
  for (const ch of inner) {
    if (ch === "<") depth++;
    if (ch === ">") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}
