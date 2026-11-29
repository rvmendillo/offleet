// Type model for the offline Java compiler: primitive/class/array/type-variable types, class symbols,
// subtyping, conversions, member lookup and the JDK stub loader.
import { parse } from "./parser.js";
import { STUBS } from "./stubs.js";
import { CompileError } from "./lexer.js";

// ------------------------------------------------------------------ primitive & special types
const mkPrim = (name, rank) => ({ tag: "prim", name, rank });
export const T = {
  boolean: mkPrim("boolean", -1), byte: mkPrim("byte", 1), short: mkPrim("short", 2), char: mkPrim("char", 2),
  int: mkPrim("int", 3), long: mkPrim("long", 4), float: mkPrim("float", 5), double: mkPrim("double", 6),
  void: { tag: "void", name: "void" }, null: { tag: "null", name: "null" }, error: { tag: "error", name: "<error>" },
};
export const PRIM_NAMES = ["boolean", "byte", "short", "char", "int", "long", "float", "double"];

export const isPrim = (t) => t.tag === "prim";
export const isNumericPrim = (t) => t.tag === "prim" && t.name !== "boolean";
export const isIntegralPrim = (t) => t.tag === "prim" && ["byte", "short", "char", "int", "long"].includes(t.name);
export const isRef = (t) => t.tag === "class" || t.tag === "array" || t.tag === "tvar" || t.tag === "null";
export const isErr = (t) => t.tag === "error";

export function classType(sym, args = []) { return { tag: "class", sym, args }; }
export function arrayOf(elem, dims = 1) { let t = elem; for (let i = 0; i < dims; i++) t = { tag: "array", elem: t }; return t; }
export function wild(bound, sup = false) { return { tag: "wild", bound, sup }; }

let tvarSeq = 0;
export function newTVar(name, owner) { return { tag: "tvar", name, bounds: [], owner, uid: ++tvarSeq }; }

// ------------------------------------------------------------------ class symbols
export class ClassSym {
  constructor(qname, name, kind, isLib) {
    this.qname = qname;          // java.util.ArrayList | Solution.Node
    this.name = name;            // simple name
    this.kind = kind;            // class | interface | enum | record
    this.isLib = isLib;
    this.tparams = [];
    this.superclass = null;      // Type
    this.interfaces = [];        // [Type]
    this.fields = new Map();     // name -> FieldSym
    this.methods = new Map();    // name -> [MethodSym]
    this.ctors = [];
    this.nested = new Map();     // simple name -> ClassSym
    this.outer = null;
    this.isStatic = true;        // static nested (or top-level)
    this.mods = new Set();
    this.jsName = null;
    this.decl = null;
  }
  get isInterface() { return this.kind === "interface"; }
  get isAbstract() { return this.kind === "interface" || this.mods.has("abstract"); }
  thisType() { return classType(this, this.tparams.slice()); }
  addMethod(m) { if (!this.methods.has(m.name)) this.methods.set(m.name, []); this.methods.get(m.name).push(m); }
}

// ------------------------------------------------------------------ printing
export function typeStr(t) {
  if (!t) return "?";
  switch (t.tag) {
    case "prim": case "void": case "null": return t.name;
    case "error": return "<any>";
    case "array": return typeStr(t.elem) + "[]";
    case "tvar": return t.name;
    case "wild": return t.bound ? `? ${t.sup ? "super" : "extends"} ${typeStr(t.bound)}` : "?";
    case "class": {
      const n = t.sym.isLib ? t.sym.qname.replace(/^(java\.lang|java\.util\.function|java\.util\.stream|java\.util|java\.io|offleet)\./, "") : t.sym.qname;
      return t.args.length ? `${n}<${t.args.map(typeStr).join(",")}>` : n;
    }
    case "lambda": return "<lambda>";
    default: return t.tag;
  }
}

// ------------------------------------------------------------------ equality & substitution
export function sameType(a, b) {
  if (a === b) return true;
  if (!a || !b || a.tag !== b.tag) return false;
  switch (a.tag) {
    case "prim": case "void": case "null": return a.name === b.name;
    case "array": return sameType(a.elem, b.elem);
    case "tvar": return a === b;
    case "wild": return a.sup === b.sup && (a.bound === b.bound || (a.bound && b.bound && sameType(a.bound, b.bound)));
    case "class":
      if (a.sym !== b.sym) return false;
      if (!a.args.length || !b.args.length) return true; // raw types match
      return a.args.length === b.args.length && a.args.every((x, i) => sameType(x, b.args[i]));
    case "error": return true;
    default: return false;
  }
}

export function subst(t, map) {
  if (!map || !map.size || !t) return t;
  switch (t.tag) {
    case "tvar": return map.has(t) ? map.get(t) : t;
    case "array": { const e = subst(t.elem, map); return e === t.elem ? t : { tag: "array", elem: e }; }
    case "wild": return t.bound ? { tag: "wild", bound: subst(t.bound, map), sup: t.sup } : t;
    case "class": return t.args.length ? { tag: "class", sym: t.sym, args: t.args.map((a) => subst(a, map)) } : t;
    default: return t;
  }
}

export function bindings(ct) {
  // map class type params -> actual args for a class type (raw -> erasure of bounds)
  const m = new Map();
  if (ct.tag !== "class") return m;
  const ps = ct.sym.tparams;
  ps.forEach((p, i) => {
    let a = ct.args[i];
    if (!a) a = erasure(p);
    if (a.tag === "wild") a = a.sup || !a.bound ? (a.bound && a.sup ? a.bound : upperOf(p)) : a.bound;
    m.set(p, a);
  });
  return m;
}
const upperOf = (tv) => (tv.bounds.length ? tv.bounds[0] : OBJECT());

export function erasure(t) {
  switch (t.tag) {
    case "tvar": return t.bounds.length ? erasure(t.bounds[0]) : OBJECT();
    case "class": return t.args.length ? classType(t.sym) : t;
    case "array": return arrayOf(erasure(t.elem));
    case "wild": return t.bound && !t.sup ? erasure(t.bound) : OBJECT();
    default: return t;
  }
}

// ------------------------------------------------------------------ class table
export const LIB = new Map(); // qname -> ClassSym
export const LIB_SIMPLE = new Map(); // simple name -> ClassSym (implicitly imported packages)
export const lib = (qname) => LIB.get(qname);
export const OBJECT = () => classType(LIB.get("java.lang.Object"));
export const STRING = () => classType(LIB.get("java.lang.String"));

const BOX = { boolean: "Boolean", byte: "Byte", short: "Short", char: "Character", int: "Integer", long: "Long", float: "Float", double: "Double" };
const UNBOX = Object.fromEntries(Object.entries(BOX).map(([k, v]) => ["java.lang." + v, k]));
export function boxType(p) { return classType(LIB.get("java.lang." + BOX[p.name])); }
export function unboxedPrim(t) {
  if (t.tag !== "class") return null;
  const n = UNBOX[t.sym.qname];
  return n ? T[n] : null;
}
export function isString(t) { return t.tag === "class" && t.sym.qname === "java.lang.String"; }

// ------------------------------------------------------------------ supertypes / subtyping
export function directSupers(t) {
  if (t.tag === "class") {
    const m = bindings(t);
    const raw = t.args.length === 0 && t.sym.tparams.length > 0;
    const out = [];
    const s = t.sym;
    if (s.superclass) out.push(raw ? erasure(s.superclass) : subst(s.superclass, m));
    for (const i of s.interfaces) out.push(raw ? erasure(i) : subst(i, m));
    if (!s.superclass && s.qname !== "java.lang.Object") out.push(OBJECT());
    return out;
  }
  if (t.tag === "tvar") return t.bounds.length ? t.bounds : [OBJECT()];
  if (t.tag === "array") return [OBJECT()];
  return [];
}

/** Find the parameterization of class `sym` among the supertypes of t (or null). */
export function asSuper(t, sym) {
  if (t.tag === "class" && t.sym === sym) return t;
  if (t.tag === "tvar") { for (const b of (t.bounds.length ? t.bounds : [OBJECT()])) { const r = asSuper(b, sym); if (r) return r; } return null; }
  if (t.tag !== "class" && t.tag !== "array") return null;
  const seen = new Set();
  const stack = [t];
  while (stack.length) {
    const x = stack.pop();
    if (x.tag === "class") {
      if (x.sym === sym) return x;
      if (seen.has(x.sym)) continue;
      seen.add(x.sym);
    }
    for (const s of directSupers(x)) stack.push(s);
  }
  return null;
}

export function isSubClass(a, b) { return !!asSuper(classType(a), b); }

function contains(formal, actual) {
  // does type-argument `formal` contain `actual`?
  if (formal.tag === "wild") {
    if (!formal.bound) return true;
    if (formal.sup) {
      const lower = actual.tag === "wild" ? (actual.sup ? actual.bound : null) : actual;
      return !!lower && isSubtype(formal.bound, lower);
    }
    const upper = actual.tag === "wild" ? (actual.sup || !actual.bound ? OBJECT() : actual.bound) : actual;
    return isSubtype(upper, formal.bound);
  }
  if (actual.tag === "wild") return false;
  return sameType(formal, actual);
}

export function isSubtype(a, b) {
  if (isErr(a) || isErr(b)) return true;
  if (a.tag === "null") return isRef(b) || b.tag === "error";
  if (sameType(a, b) && !(a.tag === "class" && b.tag === "class" && a.args.length !== b.args.length)) return true;
  if (b.tag === "class" && b.sym.qname === "java.lang.Object") return isRef(a);
  if (a.tag === "prim" || b.tag === "prim") return false;
  if (a.tag === "array") {
    if (b.tag === "array") {
      if (isPrim(a.elem) || isPrim(b.elem)) return sameType(a.elem, b.elem);
      return isSubtype(a.elem, b.elem);
    }
    return false; // Cloneable / Serializable not modelled
  }
  if (b.tag === "tvar") return a.tag === "tvar" && a === b;
  if (a.tag === "tvar") return (a.bounds.length ? a.bounds : [OBJECT()]).some((x) => isSubtype(x, b));
  if (a.tag === "class" && b.tag === "class") {
    const sup = asSuper(a, b.sym);
    if (!sup) return false;
    if (!b.args.length || !sup.args.length) return true; // raw
    return b.args.every((fa, i) => contains(fa, sup.args[i]));
  }
  return false;
}

// widening primitive conversion
export function primWidens(from, to) {
  if (from === to || from.name === to.name) return true;
  if (from.name === "boolean" || to.name === "boolean") return false;
  if (to.name === "char") return false;
  if (from.name === "char") return ["int", "long", "float", "double"].includes(to.name);
  if (from.name === "byte" && to.name === "short") return true;
  if (from.name === "short" && to.name === "char") return false;
  return from.rank < to.rank && !(from.name === "byte" && to.name === "char");
}

/** assignment / method-invocation conversion. phase: 1 strict, 2 loose (boxing) */
export function convertible(from, to, phase = 2, constVal) {
  if (isErr(from) || isErr(to)) return true;
  if (from.tag === "prim" && to.tag === "prim") {
    if (primWidens(from, to)) return true;
    // constant narrowing for assignment contexts: byte/short/char from int constants
    if (constVal !== undefined && from.name === "int" && typeof constVal === "number") {
      if (to.name === "byte") return constVal >= -128 && constVal <= 127;
      if (to.name === "short") return constVal >= -32768 && constVal <= 32767;
      if (to.name === "char") return constVal >= 0 && constVal <= 65535;
    }
    if (constVal !== undefined && (from.name === "short" || from.name === "char" || from.name === "byte") && ["byte", "short", "char"].includes(to.name) && typeof constVal === "number") {
      if (to.name === "byte") return constVal >= -128 && constVal <= 127;
      if (to.name === "short") return constVal >= -32768 && constVal <= 32767;
      if (to.name === "char") return constVal >= 0 && constVal <= 65535;
    }
    return false;
  }
  if (from.tag === "prim") {
    if (phase < 2 || to.tag === "void") return false;
    // boxing then widening reference: int -> Integer -> Object/Number/Comparable
    const boxed = boxType(from);
    if (isSubtype(boxed, to)) return true;
    // constant narrowing + boxing: Character c = 65; Byte b = 1;
    if (constVal !== undefined && to.tag === "class") {
      const u = unboxedPrim(to);
      if (u && ["byte", "short", "char"].includes(u.name) && from.name === "int") return convertible(from, u, 1, constVal);
    }
    return false;
  }
  if (to.tag === "prim") {
    if (phase < 2) return false;
    const u = unboxedPrim(from);
    if (u) return primWidens(u, to);
    if (from.tag === "tvar") { // T extends Integer...
      const b = from.bounds[0];
      const ub = b && unboxedPrim(b);
      return !!ub && primWidens(ub, to);
    }
    return false;
  }
  return isSubtype(from, to);
}

export function isCastable(from, to) {
  if (isErr(from) || isErr(to)) return true;
  if (from.tag === "prim" && to.tag === "prim") return (from.name === "boolean") === (to.name === "boolean");
  if (from.tag === "prim") return convertible(from, to, 2);
  if (to.tag === "prim") {
    const u = unboxedPrim(from);
    if (u) return primWidens(u, to);
    return from.tag === "class" && ["java.lang.Object", "java.lang.Number", "java.lang.Comparable"].includes(from.sym.qname);
  }
  if (from.tag === "null") return true;
  if (isSubtype(from, to) || isSubtype(to, from)) return true;
  if (erasedSubtype(to, from) || erasedSubtype(from, to)) return true;
  // interfaces: castable unless final class doesn't implement
  if (from.tag === "class" && to.tag === "class") {
    if (from.sym.isInterface && !to.sym.mods.has("final")) return true;
    if (to.sym.isInterface && !from.sym.mods.has("final")) return true;
  }
  if (from.tag === "tvar" || to.tag === "tvar") return true;
  return false;
}
function erasedSubtype(a, b) { return isSubtype(erasure(a), erasure(b)); }

// ------------------------------------------------------------------ member lookup
/** all supertypes of a class type (including itself), each substituted */
export function allSupers(t) {
  const out = [];
  const seen = new Set();
  const visit = (x) => {
    if (x.tag !== "class") { for (const s of directSupers(x)) visit(s); return; }
    if (seen.has(x.sym)) return;
    seen.add(x.sym);
    out.push(x);
    for (const s of directSupers(x)) visit(s);
  };
  visit(t);
  if (!seen.has(LIB.get("java.lang.Object"))) out.push(OBJECT());
  return out;
}

export function findField(t, name) {
  for (const st of allSupers(t.tag === "array" ? OBJECT() : t)) {
    const f = st.sym.fields.get(name);
    if (f) return { field: f, type: f.isStatic ? f.type : subst(f.type, bindings(st)), owner: st };
  }
  return null;
}

/** methods named `name` visible on t: [{m, map (class bindings), owner}] ; overridden ones removed */
export function findMethods(t, name) {
  const res = [];
  const base = t.tag === "array" ? OBJECT() : t.tag === "tvar" ? null : t;
  const supers = base ? allSupers(base) : [];
  if (t.tag === "tvar") for (const b of (t.bounds.length ? t.bounds : [OBJECT()])) supers.push(...allSupers(b));
  for (const st of supers) {
    const ms = st.sym.methods.get(name);
    if (!ms) continue;
    const map = st.args.length || !st.sym.tparams.length ? bindings(st) : rawMap(st.sym);
    for (const m of ms) {
      const sig = m.params.map((p) => erasure(subst(p, map)));
      // skip if an already-collected method has the same erased signature (overridden)
      if (res.some((r) => r.sig.length === sig.length && r.sig.every((x, i) => sameType(x, sig[i])))) continue;
      res.push({ m, map, owner: st, sig });
    }
  }
  return res;
}
function rawMap(sym) { const m = new Map(); for (const p of sym.tparams) m.set(p, erasure(p)); return m; }

/** functional interface descriptor: { m, params, ret, map } or null */
export function functionalSig(t) {
  if (!t || t.tag !== "class" || !t.sym.isInterface) return null;
  const abstract = [];
  for (const st of allSupers(t)) {
    if (!st.sym.isInterface) continue;
    const map = bindings(st);
    for (const ms of st.sym.methods.values()) {
      for (const m of ms) {
        if (m.isStatic || m.isDefault || !m.isAbstract) continue;
        if (isObjectMethod(m)) continue;
        const params = m.params.map((p) => subst(p, map));
        if (abstract.some((a) => a.m.name === m.name && a.params.length === params.length && a.params.every((x, i) => sameType(erasure(x), erasure(params[i]))))) continue;
        abstract.push({ m, params, ret: subst(m.ret, map), map });
      }
    }
  }
  return abstract.length === 1 ? abstract[0] : null;
}
function isObjectMethod(m) {
  return (m.name === "equals" && m.params.length === 1) || (m.name === "hashCode" && !m.params.length) || (m.name === "toString" && !m.params.length);
}

// ------------------------------------------------------------------ constant evaluation (stubs and compiler)
export function constOf(type, v) { return { type, v }; }

// ------------------------------------------------------------------ JDK loader
const DEFAULT_PKGS = ["java.lang", "java.util", "java.util.function", "java.util.stream", "java.io", "offleet"];

export function loadLibrary() {
  if (LIB.size) return;
  const chunks = STUBS.split(/^package\s+([\w.]+);\s*$/m);
  // chunks: [pre, pkg1, body1, pkg2, body2, ...]
  const units = [];
  for (let i = 1; i < chunks.length; i += 2) {
    const pkg = chunks[i];
    let unit;
    try { unit = parse(chunks[i + 1], { stub: true }); }
    catch (e) {
      const line = chunks[i + 1].slice(0, e.pos).split("\n").length;
      throw new Error(`stub parse error in ${pkg} line ${line}: ${e.message}`);
    }
    units.push({ pkg, unit });
  }
  const pending = [];
  const enter = (decl, pkg, outer) => {
    const qname = outer ? `${outer.qname}.${decl.name}` : `${pkg}.${decl.name}`;
    const sym = new ClassSym(qname, decl.name, decl.kind, true);
    sym.mods = decl.mods;
    sym.pkg = pkg;
    sym.decl = decl;
    sym.outer = outer;
    sym.isStatic = !outer || decl.mods.has("static") || decl.kind !== "class" || outer.kind === "interface";
    sym.jsName = qname;
    sym.tparams = decl.tparams.map((tp) => Object.assign(newTVar(tp.name, sym), { decl: tp }));
    LIB.set(qname, sym);
    if (!outer && DEFAULT_PKGS.includes(pkg)) LIB_SIMPLE.set(decl.name, sym);
    if (outer) outer.nested.set(decl.name, sym);
    pending.push(sym);
    for (const m of decl.members) if (m.k === "Class") enter(m, pkg, sym);
  };
  for (const { pkg, unit } of units) for (const d of unit.types) enter(d, pkg, null);
  const resolve = (node, sym, mtparams) => resolveLibType(node, sym, mtparams);
  for (const sym of pending) {
    const d = sym.decl;
    sym.tparams.forEach((tv) => { tv.bounds = tv.decl.bounds.map((b) => resolve(b, sym, [])); });
    if (d.ext) sym.superclass = resolve(d.ext, sym, []);
    else if (d.kind === "class" && sym.qname !== "java.lang.Object") sym.superclass = OBJECT();
    sym.interfaces = d.impls.map((x) => resolve(x, sym, []));
  }
  for (const sym of pending) {
    const d = sym.decl;
    for (const m of d.members) {
      if (m.k === "Field") {
        for (const v of m.vars) {
          const f = { name: v.name, type: arrayOf(resolve(m.type, sym, []), v.dims), isStatic: m.mods.has("static"), isFinal: m.mods.has("final"), owner: sym, jsName: v.name };
          if (v.init && f.isStatic && f.isFinal) f.constValue = evalStubConst(v.init, f.type);
          sym.fields.set(v.name, f);
        }
      } else if (m.k === "Method" || m.k === "Ctor") {
        const tps = (m.tparams || []).map((tp) => Object.assign(newTVar(tp.name, null), { decl: tp }));
        tps.forEach((tv) => { tv.bounds = tv.decl.bounds.map((b) => resolve(b, sym, tps)); });
        const params = m.params.map((p) => resolve(p.type, sym, tps));
        const isCtor = m.k === "Ctor";
        const ms = {
          name: isCtor ? "<init>" : m.name, owner: sym, tparams: tps, params,
          varargs: m.params.length > 0 && m.params[m.params.length - 1].varargs,
          ret: isCtor ? T.void : resolve(m.ret, sym, tps),
          isStatic: m.mods.has("static"), isDefault: m.mods.has("default"),
          isAbstract: (sym.isInterface && !m.mods.has("default") && !m.mods.has("static")) || m.mods.has("abstract"),
          isCtor, jsName: m.js || (isCtor ? `$init$${params.length}` : `${m.name}$${params.length}`),
          pnames: m.params.map((p) => p.name), access: m.mods.has("protected") ? "protected" : "public",
        };
        if (isCtor) sym.ctors.push(ms); else sym.addMethod(ms);
      }
    }
    // implicit default constructor for library classes declared without one
    if (!sym.ctors.length && sym.kind === "class" && !sym.isInterface) {
      sym.ctors.push({ name: "<init>", owner: sym, tparams: [], params: [], varargs: false, ret: T.void, isCtor: true, jsName: "$init$0", implicitLib: true });
    }
  }
}

function evalStubConst(e, type) {
  const ev = (x) => {
    switch (x.k) {
      case "Literal": return x.value;
      case "Unary": { const v = ev(x.expr); return x.op === "-" ? (typeof v === "bigint" ? -v : -v) : v; }
      case "Binary": { const a = ev(x.l), b = ev(x.r); if (x.op === "/") return a / b; throw new Error("stub const"); }
      default: throw new Error("stub const " + x.k);
    }
  };
  let v = ev(e);
  if (type.name === "float") v = Math.fround(v);
  if (type.name === "char" && typeof v === "number") v = v & 0xffff;
  return v;
}

export function resolveLibType(node, sym, mtparams) {
  if (node.k === "Wild") return wild(node.bound ? resolveLibType(node.bound, sym, mtparams) : null, node.sup);
  let base;
  const name = node.name;
  if (T[name] && (PRIM_NAMES.includes(name) || name === "void")) base = T[name];
  else {
    let tv = mtparams.find((t) => t.name === name);
    for (let s = sym; !tv && s; s = s.isStatic ? null : s.outer) tv = s.tparams.find((t) => t.name === name);
    if (!tv && sym) for (let s = sym; !tv && s; s = s.outer) tv = s.tparams.find((t) => t.name === name);
    if (tv) base = tv;
    else {
      const cs = lookupLibClass(name, sym);
      if (!cs) throw new Error(`stub: unknown type ${name} in ${sym && sym.qname}`);
      base = classType(cs, node.args.filter((a) => a.k !== "Diamond").map((a) => resolveLibType(a, sym, mtparams)));
    }
  }
  return arrayOf(base, node.dims);
}

function lookupLibClass(name, sym) {
  if (LIB.has(name)) return LIB.get(name);
  const parts = name.split(".");
  // nested lookup from the current class outwards
  for (let s = sym; s; s = s.outer) {
    let c = s.nested.get(parts[0]) || (s.name === parts[0] ? s : null);
    if (c) { for (const p of parts.slice(1)) c = c && c.nested.get(p); if (c) return c; }
  }
  if (sym && LIB.has(`${sym.pkg}.${parts[0]}`)) {
    let c = LIB.get(`${sym.pkg}.${parts[0]}`);
    for (const p of parts.slice(1)) c = c && c.nested.get(p);
    if (c) return c;
  }
  let c = LIB_SIMPLE.get(parts[0]);
  for (const p of parts.slice(1)) c = c && c.nested.get(p);
  if (c) return c;
  // qualified: java.util.Map.Entry
  for (let k = parts.length - 1; k > 0; k--) {
    let cs = LIB.get(parts.slice(0, k).join("."));
    if (cs) { for (const p of parts.slice(k)) cs = cs && cs.nested.get(p); if (cs) return cs; }
  }
  return null;
}

export { lookupLibClass, CompileError };
