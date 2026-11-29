// Offline Java compiler: attributes the AST with static types (like javac) and emits JavaScript that runs on
// runtime.js. Statements, classes and flow analysis live here; expressions are in exprs.js.
import { parse } from "./parser.js";
import { CompileError } from "./lexer.js";
import * as TY from "./types.js";
import { installExprs } from "./exprs.js";

const { T, classType, arrayOf, typeStr, OBJECT, STRING, LIB, LIB_SIMPLE } = TY;

export class Diag {
  constructor(msg, p, e, severity = "error") { this.msg = msg; this.p = p; this.e = Math.max(e ?? p + 1, p + 1); this.severity = severity; }
}

class Scope {
  constructor(parent, kind = "block") { this.parent = parent; this.vars = new Map(); this.classes = new Map(); this.kind = kind; }
  lookup(name) { for (let s = this; s; s = s.parent) { const v = s.vars.get(name); if (v) return v; } return null; }
  lookupClass(name) { for (let s = this; s; s = s.parent) { const c = s.classes.get(name); if (c) return c; } return null; }
}

let jsVarSeq = 0;

export function compile(src, opts = {}) {
  TY.loadLibrary();
  const c = new Compiler(src, opts);
  return c.run();
}

export class Compiler {
  constructor(src, opts) {
    this.src = src;
    this.opts = opts;
    this.diags = [];
    this.user = new Map();      // qname -> ClassSym
    this.top = new Map();       // simple top-level name -> ClassSym
    this.imports = new Map();   // simple name -> ClassSym (single-type imports)
    this.order = [];            // class syms in declaration order
    this.anonCount = new Map();
    this.lineStarts = [0];
    for (let i = 0; i < src.length; i++) if (src[i] === "\n") this.lineStarts.push(i + 1);
    this.info = { scopes: [], members: [] }; // for IDE completion
    this.libUsed = new Set();
    this.lambdaSeq = 0;
    this.fnSeq = 0;
  }

  // ------------------------------------------------------------------ diagnostics
  err(msg, node, end) {
    const p = typeof node === "number" ? node : node ? node.np ?? node.p : 0;
    const e = typeof node === "number" ? end ?? p + 1 : end ?? (node && (node.np !== undefined ? p + (node.name ? node.name.length : 1) : node.e)) ?? p + 1;
    if (!this.diags.some((d) => d.p === p && d.msg === msg)) this.diags.push(new Diag(msg, p, e));
    return { c: "undefined", t: T.error };
  }
  warn(msg, node) { this.diags.push(new Diag(msg, node.p, node.e, "warning")); }
  lineOf(pos) {
    let lo = 0, hi = this.lineStarts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.lineStarts[mid] <= pos) lo = mid; else hi = mid - 1; }
    return lo + 1;
  }

  run() {
    let unit;
    try { unit = parse(this.src, { anyExprStmt: !!this.opts.complete }); }
    catch (e) {
      if (!(e instanceof CompileError)) throw e;
      return this.result(null, [new Diag(e.message, e.pos, e.end)]);
    }
    this.unit = unit;
    try {
      for (const imp of unit.imports) this.addImport(imp);
      for (const d of unit.types) this.enterClass(d, null, null);
      for (const s of this.order) this.resolveSupers(s);
      for (const s of this.order) this.resolveMembers(s);
      for (const s of this.sortedByInheritance(this.order)) this.assignJsNames(s);
      const parts = [];
      for (const s of this.sortedByInheritance(this.order)) parts.push(this.genClass(s));
      const statics = this.order.map((s) => s.clinit || "").filter(Boolean).join("\n");
      const errors = this.diags.filter((d) => d.severity === "error");
      if (errors.length) return this.result(null, this.diags);
      const js = this.assemble(parts, statics);
      return this.result(js, this.diags);
    } catch (e) {
      if (e instanceof CompileError) return this.result(null, [...this.diags, new Diag(e.message, e.pos, e.end)]);
      throw e;
    }
  }

  result(js, diags) {
    const ds = diags.map((d) => ({ ...d, line: this.lineOf(d.p), col: d.p - this.lineStarts[this.lineOf(d.p) - 1] + 1 }));
    ds.sort((a, b) => a.p - b.p);
    return { ok: !!js && !ds.some((d) => d.severity === "error"), js, diagnostics: ds, classes: this.user, info: this.info, compiler: this };
  }

  addImport(imp) {
    if (imp.isStatic) return; // static imports: ignored (rare in interview code)
    if (imp.star) return; // java.util.* etc. are imported by default
    const cs = LIB.get(imp.name) || TY.lookupLibClass(imp.name, null);
    if (!cs) {
      // java.util.Map.Entry
      const parts = imp.name.split(".");
      let found = null;
      for (let k = parts.length - 1; k > 0 && !found; k--) {
        let s = LIB.get(parts.slice(0, k).join("."));
        for (const p of parts.slice(k)) s = s && s.nested.get(p);
        found = s;
      }
      if (!found) { if (/^java\./.test(imp.name)) this.err(`cannot find symbol\n  symbol: class ${imp.name.split(".").pop()}\n  location: package ${imp.name.split(".").slice(0, -1).join(".")}`, imp.p, imp.p + 6 + imp.name.length); return; }
      this.imports.set(parts[parts.length - 1], found);
      return;
    }
    this.imports.set(cs.name, cs);
  }

  // ------------------------------------------------------------------ enter
  enterClass(decl, outer, localScope, ctx) {
    let qname, name = decl.name;
    if (decl.anon) qname = decl.anonName;
    else if (localScope) {
      const owner = ctx.cls;
      const n = (this.anonCount.get(owner.qname + "#local") || 0) + 1;
      this.anonCount.set(owner.qname + "#local", n);
      qname = `${owner.qname}$${n}${name}`;
    } else qname = outer ? `${outer.qname}.${name}` : name;
    if (!decl.anon && !localScope) {
      const clash = outer ? outer.nested.get(name) : this.top.get(name);
      if (clash) this.err(`duplicate class: ${name}`, decl.np ?? decl.p, (decl.np ?? decl.p) + name.length);
      if (outer) for (let o = outer; o; o = o.outer) if (o.name === name) this.err(`class ${name} is already defined in this scope`, decl.np ?? decl.p, (decl.np ?? decl.p) + name.length);
    }
    const sym = new TY.ClassSym(qname, name, decl.kind, false);
    sym.decl = decl;
    sym.mods = decl.mods || new Set();
    sym.outer = outer;
    sym.isLocal = !!localScope || !!decl.anon;
    sym.isStatic = !outer || sym.mods.has("static") || decl.kind !== "class" || outer.isInterface;
    if (sym.isLocal) sym.isStatic = ctx ? ctx.isStatic : true;
    if (decl.kind === "enum" || decl.kind === "record") sym.mods.add("final");
    if (decl.kind === "interface") sym.mods.add("abstract");
    sym.jsName = "J$" + qname.replace(/[.$]/g, "$");
    sym.tparams = (decl.tparams || []).map((tp) => Object.assign(TY.newTVar(tp.name, sym), { decl: tp }));
    this.user.set(qname, sym);
    if (!outer && !localScope && !decl.anon) this.top.set(name, sym);
    if (outer && !localScope && !decl.anon) outer.nested.set(name, sym);
    if (localScope) localScope.classes.set(name, sym);
    sym.localScope = localScope;
    sym.localCtx = ctx;
    this.order.push(sym);
    for (const m of decl.members) if (m.k === "Class") this.enterClass(m, sym, null);
    return sym;
  }

  sortedByInheritance(list) {
    const out = [], seen = new Set();
    const visit = (s) => {
      if (seen.has(s)) return;
      seen.add(s);
      const sup = s.superclass && s.superclass.tag === "class" ? s.superclass.sym : null;
      if (sup && !sup.isLib && list.includes(sup)) visit(sup);
      for (const i of s.interfaces) if (i.tag === "class" && !i.sym.isLib && list.includes(i.sym)) visit(i.sym);
      out.push(s);
    };
    list.forEach(visit);
    return out;
  }

  // ------------------------------------------------------------------ type resolution
  classCtxFor(sym) {
    return { cls: sym, isStatic: true, scope: sym.localScope || new Scope(null), mtparams: [] };
  }

  resolveType(node, ctx, allowDiamond = false) {
    if (!node) return T.error;
    if (node.k === "TypeResolved") return node.t;
    if (node.k === "Wild") return TY.wild(node.bound ? this.resolveType(node.bound, ctx) : null, node.sup);
    const name = node.name;
    if (name === "var") return this.err("'var' is not allowed here", node);
    let base;
    if (TY.PRIM_NAMES.includes(name) || name === "void") base = T[name];
    else {
      const tv = this.lookupTVar(name, ctx);
      if (tv) base = tv;
      else {
        const cs = this.lookupClassName(name, ctx);
        if (!cs) return this.err(`cannot find symbol\n  symbol:   class ${name}`, node.p, node.p + name.length);
        if (cs.isLib) this.libUsed.add(cs);
        let args = [];
        if (node.args.length === 1 && node.args[0].k === "Diamond") {
          if (!allowDiamond) this.err("illegal start of type", node);
          args = "diamond";
        } else args = node.args.map((a) => this.resolveTypeArg(a, ctx));
        if (args !== "diamond" && args.length && args.length !== cs.tparams.length) {
          this.err(`wrong number of type arguments; required ${cs.tparams.length}`, node);
          args = [];
        }
        if (args !== "diamond") for (const a of args) if (a.tag === "prim") this.err("unexpected type\n  required: reference\n  found:    " + a.name, node);
        base = args === "diamond" ? Object.assign(classType(cs, []), { diamond: true }) : classType(cs, args);
      }
    }
    return arrayOf(base, node.dims || 0);
  }
  resolveTypeArg(a, ctx) {
    if (a.k === "Wild") return TY.wild(a.bound ? this.resolveType(a.bound, ctx) : null, a.sup);
    return this.resolveType(a, ctx);
  }

  lookupTVar(name, ctx) {
    if (ctx.mtparams) { const t = ctx.mtparams.find((x) => x.name === name); if (t) return t; }
    if (ctx.outerMtparams) { const t = ctx.outerMtparams.find((x) => x.name === name); if (t) return t; }
    for (let s = ctx.cls; s; s = s.outer) {
      const t = s.tparams.find((x) => x.name === name);
      if (t) return t;
      if (s.localCtx) { const lt = this.lookupTVar(name, s.localCtx); if (lt) return lt; }
    }
    return null;
  }

  lookupClassName(name, ctx) {
    const parts = name.split(".");
    let cs = this.lookupSimpleClass(parts[0], ctx);
    if (cs) {
      for (const p of parts.slice(1)) cs = cs && this.memberClass(cs, p);
      return cs || null;
    }
    // fully qualified library name
    for (let k = parts.length - 1; k > 0; k--) {
      let s = LIB.get(parts.slice(0, k).join("."));
      if (s) { for (const p of parts.slice(k)) s = s && s.nested.get(p); if (s) return s; }
    }
    return null;
  }
  memberClass(cs, name) {
    for (let s = cs; s; s = s.superclass && s.superclass.tag === "class" ? s.superclass.sym : null) {
      const n = s.nested.get(name);
      if (n) return n;
      for (const i of s.interfaces) { const m = i.tag === "class" && i.sym.nested.get(name); if (m) return m; }
    }
    return null;
  }
  lookupSimpleClass(name, ctx) {
    if (ctx && ctx.scope) { const lc = ctx.scope.lookupClass(name); if (lc) return lc; }
    for (let s = ctx && ctx.cls; s; s = s.outer) {
      if (s.name === name && !s.decl?.anon) return s;
      const n = this.memberClass(s, name);
      if (n) return n;
      if (s.localScope) { const lc = s.localScope.lookupClass(name); if (lc) return lc; }
    }
    if (this.top.has(name)) return this.top.get(name);
    if (this.imports.has(name)) return this.imports.get(name);
    const lc = LIB_SIMPLE.get(name);
    if (lc) { this.libUsed.add(lc); return lc; }
    return null;
  }

  // ------------------------------------------------------------------ headers
  resolveSupers(sym) {
    if (sym.supersDone) return;
    sym.supersDone = true;
    const d = sym.decl;
    const ctx = this.classCtxFor(sym);
    sym.tparams.forEach((tv) => { tv.bounds = tv.decl.bounds.map((b) => this.resolveType(b, ctx)); });
    if (d.anon) {
      const base = d.anonBase;
      if (base.tag === "class" && base.sym.isInterface) { sym.superclass = OBJECT(); sym.interfaces = [base]; }
      else sym.superclass = base;
      return;
    }
    if (d.kind === "enum") sym.superclass = OBJECT();
    else if (d.kind === "record") sym.superclass = OBJECT();
    else if (d.ext) {
      const st = this.resolveType(d.ext, ctx);
      if (st.tag === "class") {
        if (st.sym.isInterface) this.err("no interface expected here", d.ext);
        else if (st.sym.mods.has("final")) this.err(`cannot inherit from final ${st.sym.name}`, d.ext);
        if (!st.sym.isLib) this.resolveSupers(st.sym);
        for (let s = st.sym; s; s = s.superclass && s.superclass.sym) if (s === sym) { this.err("cyclic inheritance involving " + sym.name, d.ext); sym.superclass = OBJECT(); return; }
      }
      sym.superclass = st.tag === "class" ? st : OBJECT();
    } else if (d.kind !== "interface") sym.superclass = OBJECT();
    sym.interfaces = [];
    for (const i of d.impls) {
      const it = this.resolveType(i, ctx);
      if (it.tag === "class") {
        if (!it.sym.isInterface) this.err(d.kind === "interface" ? "interface expected here" : "interface expected here", i);
        else sym.interfaces.push(it);
      }
    }
  }

  resolveMembers(sym) {
    const d = sym.decl;
    const ctx = this.classCtxFor(sym);
    const mk = (m, isCtor) => {
      const tps = (m.tparams || []).map((tp) => Object.assign(TY.newTVar(tp.name, null), { decl: tp }));
      const mctx = { ...ctx, mtparams: tps };
      tps.forEach((tv) => { tv.bounds = tv.decl.bounds.map((b) => this.resolveType(b, mctx)); });
      const params = (m.params || []).map((p) => this.resolveType(p.type, mctx));
      const isStatic = m.mods.has("static");
      const ms = {
        name: isCtor ? "<init>" : m.name, owner: sym, tparams: tps, params,
        varargs: (m.params || []).length > 0 && m.params[m.params.length - 1].varargs,
        ret: isCtor ? T.void : this.resolveType(m.ret, mctx),
        isStatic, isDefault: m.mods.has("default"),
        isAbstract: m.mods.has("abstract") || (sym.isInterface && !m.body && !isStatic && !m.mods.has("default")),
        isCtor, decl: m, pnames: (m.params || []).map((p) => p.name), access: m.mods.has("private") ? "private" : "public",
      };
      if (!isCtor && m.body && ms.isAbstract) this.err("abstract methods cannot have a body", m.np, m.np + m.name.length);
      if (!isCtor && !m.body && !ms.isAbstract && !m.mods.has("native")) this.err("missing method body, or declare abstract", m.np, m.np + m.name.length);
      if (ms.isAbstract && !sym.isAbstract && !sym.decl.anon && sym.kind !== "enum") this.err(`${sym.name} is not abstract and does not override abstract method ${m.name}(${params.map(typeStr).join(",")}) in ${sym.name}`, sym.decl.np ?? sym.decl.p);
      return ms;
    };
    if (d.kind === "record") {
      for (const c of d.comps) {
        const t = this.resolveType(c.type, ctx);
        sym.fields.set(c.name, { name: c.name, type: t, isStatic: false, isFinal: true, owner: sym, jsName: "f$" + c.name, decl: c });
      }
    }
    if (d.kind === "enum") {
      for (const c of d.consts) sym.fields.set(c.name, { name: c.name, type: classType(sym), isStatic: true, isFinal: true, owner: sym, jsName: "s$" + c.name, enumConst: c, decl: c });
      const vt = { name: "values", owner: sym, tparams: [], params: [], varargs: false, ret: arrayOf(classType(sym)), isStatic: true, isCtor: false, synthetic: "values", pnames: [] };
      const vo = { name: "valueOf", owner: sym, tparams: [], params: [STRING()], varargs: false, ret: classType(sym), isStatic: true, isCtor: false, synthetic: "valueOf", pnames: ["s"] };
      const on = { name: "ordinal", owner: sym, tparams: [], params: [], varargs: false, ret: T.int, isStatic: false, isCtor: false, synthetic: "ordinal", pnames: [] };
      const nm = { name: "name", owner: sym, tparams: [], params: [], varargs: false, ret: STRING(), isStatic: false, isCtor: false, synthetic: "name", pnames: [] };
      const ct = { name: "compareTo", owner: sym, tparams: [], params: [classType(sym)], varargs: false, ret: T.int, isStatic: false, isCtor: false, synthetic: "compareTo", pnames: ["o"] };
      [vt, vo, on, nm, ct].forEach((m) => sym.addMethod(m));
      sym.interfaces.push(classType(LIB.get("java.lang.Comparable"), [classType(sym)]));
    }
    for (const m of d.members) {
      if (m.k === "Field") {
        for (const v of m.vars) {
          if (sym.fields.has(v.name)) { this.err(`variable ${v.name} is already defined in class ${sym.name}`, v.p, v.p + v.name.length); continue; }
          const t = arrayOf(this.resolveType(m.type, ctx), v.dims);
          const isStatic = m.mods.has("static") || sym.isInterface;
          const f = { name: v.name, type: t, isStatic, isFinal: m.mods.has("final") || sym.isInterface, owner: sym, jsName: (isStatic ? "s$" : "f$") + v.name, decl: v, mods: m.mods };
          sym.fields.set(v.name, f);
        }
      } else if (m.k === "Method") {
        const ms = mk(m, false);
        const dup = (sym.methods.get(m.name) || []).find((o) => o.params.length === ms.params.length && o.params.every((p, i) => TY.sameType(TY.erasure(p), TY.erasure(ms.params[i]))));
        if (dup) this.err(`method ${m.name}(${ms.params.map(typeStr).join(",")}) is already defined in class ${sym.name}`, m.np, m.np + m.name.length);
        sym.addMethod(ms);
      } else if (m.k === "Ctor") {
        if (m.compact) continue;
        if (sym.isInterface) { this.err("interface cannot have constructors", m.np); continue; }
        sym.ctors.push(mk(m, true));
      }
    }
    if (d.kind === "record") {
      // canonical constructor + accessors
      const comps = d.comps;
      const ptypes = comps.map((c) => sym.fields.get(c.name).type);
      if (!sym.ctors.some((c) => c.params.length === ptypes.length && c.params.every((p, i) => TY.sameType(p, ptypes[i])))) {
        const compact = d.members.find((m) => m.k === "Ctor" && m.compact);
        sym.ctors.push({ name: "<init>", owner: sym, tparams: [], params: ptypes, varargs: false, ret: T.void, isCtor: true, canonical: true, compactBody: compact ? compact.body : null, pnames: comps.map((c) => c.name) });
      }
      for (const c of comps) {
        if (!(sym.methods.get(c.name) || []).some((m) => !m.params.length)) {
          sym.addMethod({ name: c.name, owner: sym, tparams: [], params: [], varargs: false, ret: sym.fields.get(c.name).type, isStatic: false, isCtor: false, synthetic: "accessor", field: c.name, pnames: [] });
        }
      }
    }
    if (!sym.ctors.length && !sym.isInterface) {
      sym.ctors.push({ name: "<init>", owner: sym, tparams: [], params: [], varargs: false, ret: T.void, isCtor: true, implicit: true, pnames: [], access: "public" });
    }
  }

  assignJsNames(sym) {
    const all = [];
    for (const ms of sym.methods.values()) all.push(...ms);
    for (const m of all) {
      // overriding a supertype method? reuse its JS name
      let inherited = null;
      for (const st of TY.allSupers(sym.thisType()).slice(1)) {
        const cands = st.sym.methods.get(m.name);
        if (!cands) continue;
        const map = TY.bindings(st);
        for (const c of cands) {
          if (c.isStatic !== m.isStatic || c.params.length !== m.params.length) continue;
          if (c.params.every((p, i) => TY.sameType(TY.erasure(TY.subst(p, map)), TY.erasure(m.params[i])) || TY.sameType(TY.subst(p, map), m.params[i]))) { inherited = c; break; }
        }
        if (inherited) break;
      }
      if (inherited && !m.isStatic) {
        m.jsName = inherited.jsName;
        m.overrides = inherited;
        if (inherited.ret && m.ret && !m.synthetic && !TY.isErr(m.ret) && !TY.isErr(inherited.ret)) {
          const st = TY.allSupers(sym.thisType()).find((s) => s.sym === inherited.owner);
          const sret = st ? TY.subst(inherited.ret, TY.bindings(st)) : inherited.ret;
          const ok = TY.sameType(sret, m.ret) || (TY.isRef(m.ret) && (TY.isSubtype(m.ret, sret) || TY.isSubtype(TY.erasure(m.ret), TY.erasure(sret))));
          if (!ok) this.err(`${m.name}(${m.params.map(typeStr).join(",")}) in ${sym.name} cannot implement ${m.name}(${inherited.params.map(typeStr).join(",")}) in ${inherited.owner.name}\n  return type ${typeStr(m.ret)} is not compatible with ${typeStr(sret)}`, m.decl ? m.decl.np : sym.decl.p);
        }
        if (inherited.access === "public" && m.access === "private" && m.decl) this.err(`${m.name}(${m.params.map(typeStr).join(",")}) in ${sym.name} cannot implement ${m.name} in ${inherited.owner.name}\n  attempting to assign weaker access privileges; was public`, m.decl.np, m.decl.np + m.name.length);
        continue;
      }
      const sameArity = TY.findMethods(sym.thisType(), m.name).filter((r) => r.m !== m && r.m.params.length === m.params.length);
      const own = all.filter((o) => o !== m && o.name === m.name && o.params.length === m.params.length);
      if (own.length || sameArity.length) {
        const desc = m.params.map((p) => typeDesc(TY.erasure(p))).join("_");
        m.jsName = `${m.name}$${m.params.length}$${desc}`;
      } else m.jsName = `${m.name}$${m.params.length}`;
    }
    // constructors
    for (const c of sym.ctors) {
      const same = sym.ctors.filter((o) => o !== c && o.params.length === c.params.length);
      c.jsName = same.length ? `$init$${c.params.length}$${c.params.map((p) => typeDesc(TY.erasure(p))).join("_")}` : `$init$${c.params.length}`;
    }
    // concrete classes must implement all abstract methods (enum constants with bodies implement them per constant)
    const enumBodies = sym.decl.kind === "enum" && sym.decl.consts.length > 0 && sym.decl.consts.every((c) => c.body);
    if (!sym.isAbstract && !enumBodies) this.checkAbstracts(sym);
  }

  checkAbstracts(sym) {
    const st = sym.thisType();
    // concrete library superclasses (HashMap, ArrayList...) implement their interfaces at runtime
    const libConcrete = TY.allSupers(st).filter((x) => x.sym.isLib && !x.sym.isAbstract && x.sym.qname !== "java.lang.Object");
    for (const s of TY.allSupers(st)) {
      if (s.sym.isLib && libConcrete.some((c) => TY.isSubClass(c.sym, s.sym))) continue;
      for (const ms of s.sym.methods.values()) {
        for (const m of ms) {
          if (!m.isAbstract || m.isStatic) continue;
          if (m.name === "equals" || m.name === "hashCode" || m.name === "toString") continue;
          const impls = TY.findMethods(st, m.name).filter((r) => !r.m.isAbstract && r.m.params.length === m.params.length);
          const map = TY.bindings(s);
          const want = m.params.map((p) => TY.erasure(TY.subst(p, map)));
          const ok = impls.some((r) => r.m.params.every((p, i) => TY.sameType(TY.erasure(TY.subst(p, r.map)), want[i]) || TY.sameType(TY.erasure(p), TY.erasure(m.params[i]))));
          if (!ok) {
            const where = sym.decl.anon ? "<anonymous " + sym.qname.replace(/^.*?\$/, "") + ">" : sym.name;
            this.err(`${where} is not abstract and does not override abstract method ${m.name}(${want.map(typeStr).join(",")}) in ${s.sym.name}`, sym.decl.np ?? sym.decl.p, (sym.decl.np ?? sym.decl.p) + (sym.decl.anon ? 3 : sym.name.length));
            return;
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------ class generation
  genClass(sym) {
    const d = sym.decl;
    const sup = sym.superclass && sym.superclass.tag === "class" ? sym.superclass.sym : null;
    const supJs = sym.isInterface ? "$rt.JObject" : sup ? this.classRef(sup) : "$rt.JObject";
    const out = [];
    const fieldsDefault = [];
    const staticInits = [];
    const instInits = [];
    for (const f of sym.fields.values()) {
      if (f.enumConst) continue;
      if (!f.isStatic) fieldsDefault.push(`this.${f.jsName} = ${defaultValue(f.type)};`);
    }
    const ictx = (isStatic) => this.newFnCtx(sym, null, isStatic, null);
    // field initializers & initializer blocks in textual order
    const sctx = ictx(true);
    const fctx = ictx(false);
    fctx.kind = "init";
    sctx.kind = "init";
    for (const m of d.members) {
      if (m.k === "Field") {
        for (const v of m.vars) {
          const f = sym.fields.get(v.name);
          if (!f || f.decl !== v) continue;
          if (f.isStatic) {
            if (v.init) {
              const r = this.initializer(v.init, f.type, sctx, v);
              if (r.cv !== undefined && f.isFinal && (TY.isPrim(f.type) || TY.isString(f.type))) f.constValue = r.cv;
              staticInits.push(`${this.lineMark(v.p)}${sym.jsName}.${f.jsName} = ${r.c};`);
            } else staticInits.push(`${sym.jsName}.${f.jsName} = ${defaultValue(f.type)};`);
          } else if (v.init) {
            const r = this.initializer(v.init, f.type, fctx, v);
            if (r.cv !== undefined && f.isFinal && (TY.isPrim(f.type) || TY.isString(f.type))) f.constValue = r.cv;
            instInits.push(`${this.lineMark(v.p)}this.${f.jsName} = ${r.c};`);
          }
        }
      } else if (m.k === "Init") {
        const c = m.isStatic ? sctx : fctx;
        const body = this.genBlock(m.body, c, false);
        (m.isStatic ? staticInits : instInits).push(body);
      }
    }
    const tempsF = this.tempDecl(fctx);
    const tempsS = this.tempDecl(sctx);
    out.push(`class ${sym.jsName} extends ${supJs} {`);
    out.push(`constructor() { super(); ${fieldsDefault.join(" ")} }`);
    out.push(`$fi_${sym.jsName}() { ${tempsF}${instInits.join("\n")} }`);
    // constructors
    for (const c of sym.ctors) out.push(this.genCtor(sym, c));
    // methods
    for (const ms of sym.methods.values()) {
      for (const m of ms) {
        if (m.synthetic) { out.push(this.genSynthetic(sym, m)); continue; }
        if (!m.decl.body) continue;
        out.push(this.genMethod(sym, m));
      }
    }
    if (d.kind === "record") out.push(this.genRecordMembers(sym));
    if (d.kind === "enum" && !(sym.methods.get("toString") || []).some((m) => !m.params.length && !m.synthetic)) out.push(`toString$0() { return $rt.str(this.$nm); }`);
    out.push(`}`);
    // runtime type info
    const supers = TY.allSupers(sym.thisType()).map((s) => s.sym.qname);
    out.push(`${sym.jsName}.$q = ${JSON.stringify(sym.qname)}; ${sym.jsName}.$name = ${JSON.stringify(javaName(sym))}; ${sym.jsName}.$supers = new Set(${JSON.stringify(supers)});`);
    if (sym.interfaces.some((i) => i.sym.qname === "java.lang.Comparable" && i.args.length === 1 && i.args[0].tag === "class" && i.args[0].sym === sym)) out.push(`${sym.jsName}.$comparableSelf = true;`);
    const ifaces = TY.allSupers(sym.thisType()).filter((s) => s.sym.isInterface).map((s) => s.sym);
    for (const i of ifaces) out.push(`$rt.mixin(${sym.jsName}, ${this.classRef(i)});`);
    if (d.kind === "enum") {
      const lines = [];
      d.consts.forEach((c, i) => {
        const f = sym.fields.get(c.name);
        let cls = sym.jsName;
        let ctor;
        if (c.body) {
          const b = this.genEnumBodyClass(sym, c, i, sctx);
          lines.push(b.code);
          cls = b.jsName;
          ctor = b.ctor;
        } else ctor = this.pickCtorForArgs(sym, c.args, sctx, c);
        lines.push(`${sym.jsName}.${f.jsName} = new ${cls}().$enum(${JSON.stringify(c.name)}, ${i})${ctor}; `);
      });
      lines.push(`${sym.jsName}.$values = [${d.consts.map((c) => `${sym.jsName}.s$${c.name}`).join(", ")}];`);
      staticInits.unshift(...lines);
    }
    sym.clinit = staticInits.length ? `(function() { ${tempsS}${staticInits.join("\n")} })();` : "";
    return out.join("\n");
  }

  genEnumBodyClass(sym, c, i, sctx) {
    // enum constant with a body: a subclass whose constructor forwards the constant's arguments
    const anonDecl = { k: "Class", kind: "class", name: "", mods: new Set(["final"]), tparams: [], ext: null, impls: [], members: c.body, comps: [], consts: [], p: c.p, np: c.p, anon: true, anonName: `${sym.qname}$${i + 1}`, anonBase: classType(sym) };
    const asym = this.enterClass(anonDecl, sym, null, null);
    asym.isStatic = true;
    this.resolveSupers(asym);
    this.resolveMembers(asym);
    const sel = this.resolveCtor(classType(sym), c.args, sctx, c);
    const c0 = asym.ctors[0];
    c0.anonArgs = sel ? { ctor: sel.m, code: sel.argCode.map((_, k) => `$a${k}`) } : null;
    this.assignJsNames(asym);
    const code = this.genClass(asym) + `\n${asym.clinit || ""}`;
    this.order.splice(this.order.indexOf(asym), 1);
    return { code, jsName: asym.jsName, ctor: `.${c0.jsName}(${sel ? sel.argCode.join(", ") : ""})` };
  }

  pickCtorForArgs(sym, args, ctx, node) {
    const r = this.resolveCtor(classType(sym), args, ctx, node);
    if (!r) return ".$init$0()";
    return `.${r.m.jsName}(${r.argCode.join(", ")})`;
  }

  genSynthetic(sym, m) {
    switch (m.synthetic) {
      case "values": return `static values$0() { return $rt.arr(${sym.jsName}.$values.slice(), ${JSON.stringify("L" + sym.qname + ";")}); }`;
      case "valueOf": return `static valueOf$1(s) { return $rt.enumValueOf(${sym.jsName}, s); }`;
      case "accessor": return `${m.jsName}() { return this.f$${m.field}; }`;
      case "ordinal": return `${m.jsName}() { return this.$ord; }`;
      case "name": return `${m.jsName}() { return $rt.str(this.$nm); }`;
      case "compareTo": return `${m.jsName}(o) { return this.$ord - $rt.nn(o).$ord; }`;
      default: return "";
    }
  }

  genRecordMembers(sym) {
    // java.lang.runtime.ObjectMethods semantics per component type
    const comps = sym.decl.comps.map((c) => ({ name: c.name, t: sym.fields.get(c.name).type }));
    const hasM = (n, k) => (sym.methods.get(n) || []).some((m) => !m.synthetic && m.params.length === k);
    const prim = (t) => (t.tag === "prim" ? t.name : null);
    const eqOf = (c) => {
      const a = `this.f$${c.name}`, b = `o.f$${c.name}`;
      switch (prim(c.t)) {
        case "double": return `$rt.dblEq(${a}, ${b})`;
        case "float": return `$rt.fltEq(${a}, ${b})`;
        case null: return `$rt.eq(${a}, ${b})`;
        default: return `${a} === ${b}`;
      }
    };
    const hashOf = (c) => {
      const a = `this.f$${c.name}`;
      switch (prim(c.t)) {
        case "long": return `$rt.longHash(${a})`;
        case "double": return `$rt.dblHash(${a})`;
        case "float": return `$rt.fltHash(${a})`;
        case "boolean": return `(${a} ? 1231 : 1237)`;
        case null: return `$rt.hash(${a})`;
        default: return a;
      }
    };
    const strOf = (c) => this.strPart({ c: `this.f$${c.name}`, t: c.t });
    const out = [];
    if (!hasM("equals", 1)) out.push(`equals$1(o) { return o !== null && o !== undefined && o.constructor === this.constructor && ${comps.length ? comps.map(eqOf).join(" && ") : "true"}; }`);
    if (!hasM("hashCode", 0)) out.push(`hashCode$0() { let h = 0; ${comps.map((c) => `h = (Math.imul(h, 31) + ${hashOf(c)}) | 0;`).join(" ")} return h; }`);
    if (!hasM("toString", 0)) out.push(`toString$0() { return $rt.str(${JSON.stringify(sym.name + "[")} + ${comps.length ? comps.map((c, i) => `${JSON.stringify((i ? ", " : "") + c.name + "=")} + ${strOf(c)}`).join(" + ") : '""'} + "]"); }`);
    return out.join("\n");
  }


  classRef(sym) {
    if (sym.isLib) { this.libUsed.add(sym); return `$L[${JSON.stringify(sym.qname)}]`; }
    return sym.jsName;
  }

  newFnCtx(sym, method, isStatic, retType) {
    return {
      cls: sym, method, isStatic, retType, scope: new Scope(sym.localScope || null, "method"), temps: { n: 0 }, fnId: ++this.fnSeq,
      labels: [], loops: 0, switches: 0, mtparams: method ? method.tparams : [], kind: "method",
      da: new Set(sym.localDA || []), outerMtparams: sym.localCtx ? (sym.localCtx.mtparams || []).concat(sym.localCtx.outerMtparams || []) : [],
      lambda: null, ctorKind: null,
    };
  }
  tempDecl(ctx) {
    if (!ctx.temps.n) return "";
    const names = [];
    for (let i = 1; i <= ctx.temps.n; i++) names.push(`$t${i}`);
    return `let ${names.join(", ")};\n`;
  }
  newTemp(ctx) { ctx.temps.n++; return `$t${ctx.temps.n}`; }
  lineMark(pos) { return `$ln = ${this.lineOf(pos)}; `; }

  declareParam(ctx, name, type, pos, isFinal = false) {
    if (ctx.scope.lookup(name) && this.isLocalInMethod(ctx, name)) this.err(`variable ${name} is already defined in method ${ctx.method ? ctx.method.name : ""}`, pos, pos + name.length);
    const v = { name, type, js: `v$${name}$${++jsVarSeq}`, isFinal, assigns: 0, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, ctxId: ctx.id, pos, param: true };
    ctx.scope.vars.set(name, v);
    ctx.da.add(v);
    return v;
  }
  isLocalInMethod(ctx, name) {
    for (let s = ctx.scope; s; s = s.parent) {
      if (s.vars.has(name)) return true;
      if (s.kind === "method" || s.kind === "class") return false;
    }
    return false;
  }

  genCtor(sym, c) {
    const ctx = this.newFnCtx(sym, c, false, T.void);
    ctx.isCtor = true;
    const params = [];
    const isInner = !sym.isStatic;
    const outerParam = isInner ? `$outer` : null;
    c.params.forEach((t, i) => {
      const name = c.pnames[i];
      const v = this.declareParam(ctx, name, t, c.decl ? c.decl.params[i].p : sym.decl.p);
      params.push(v.js);
    });
    const jsParams = (outerParam ? [outerParam] : []).concat(params, c.anonArgs ? c.anonArgs.code : []);
    const lines = [];
    if (isInner) lines.push(`this.$o_${sym.jsName} = $outer;`);
    let delegates = false;
    const body = c.decl ? c.decl.body : c.compactBody;
    let stmts = body ? body.stmts : [];
    const first = stmts[0];
    const supSym = sym.superclass && sym.superclass.tag === "class" ? sym.superclass.sym : null;
    if (first && first.k === "ExprStmt" && first.expr.k === "CtorCall") {
      const cc = first.expr;
      stmts = stmts.slice(1);
      ctx.ctorKind = "explicit";
      if (cc.kind === "this") {
        delegates = true;
        const r = this.resolveCtor(sym.thisType(), cc.args, ctx, cc, true);
        if (r) {
          if (r.m === c) this.err("recursive constructor invocation", cc);
          lines.push(`${this.lineMark(cc.p)}this.${r.m.jsName}(${(isInner ? ["$outer"] : []).concat(r.argCode).join(", ")});`);
        }
      } else {
        lines.push(this.superCtorCall(sym, supSym, cc.args, ctx, cc));
      }
    } else if (sym.decl.anon) {
      lines.push(this.superCtorCall(sym, supSym, null, ctx, sym.decl, c.anonArgs));
    } else if (sym.decl.kind !== "enum" && sym.decl.kind !== "record") {
      lines.push(this.superCtorCall(sym, supSym, [], ctx, c.decl || sym.decl));
    }
    for (const s of stmts) if (s.k === "ExprStmt" && s.expr.k === "CtorCall") this.err(`call to ${s.expr.kind} must be first statement in constructor`, s.expr);
    if (!delegates) lines.push(`this.$fi_${sym.jsName}();`);
    if (c.canonical) {
      // record canonical ctor: run compact body then assign fields
      if (c.compactBody) lines.push(this.genStmts(c.compactBody.stmts, ctx));
      c.pnames.forEach((n, i) => lines.push(`this.f$${n} = ${params[i]};`));
    } else lines.push(this.genStmts(stmts, ctx));
    if (sym.decl.kind === "record" && !c.canonical && !delegates) this.err("constructor is not canonical, so its first statement must invoke another constructor", c.decl.np, c.decl.np + sym.name.length);
    const temps = this.tempDecl(ctx);
    return `${c.jsName}(${jsParams.join(", ")}) { ${temps}${lines.join("\n")}\nreturn this; }`;
  }

  superCtorCall(sym, supSym, args, ctx, node, anonArgsCode) {
    if (!supSym || supSym.qname === "java.lang.Object") {
      if (args && args.length) this.err("constructor Object in class Object cannot be applied to given types;", node);
      return "";
    }
    if (anonArgsCode) {
      return `super.${anonArgsCode.ctor.jsName}(${anonArgsCode.code.join(", ")});`;
    }
    const r = this.resolveCtor(sym.superclass, args, ctx, node, true);
    if (!r) return "";
    const outerArg = !supSym.isStatic && !supSym.isLib ? [this.outerInstanceFor(supSym, ctx, node)] : [];
    return `${this.lineMark(node.p)}super.${r.m.jsName}(${outerArg.concat(r.argCode).join(", ")});`;
  }

  genMethod(sym, m) {
    const ctx = this.newFnCtx(sym, m, m.isStatic, m.ret);
    const d = m.decl;
    const params = m.params.map((t, i) => this.declareParam(ctx, m.pnames[i], t, d.params[i].p, d.params[i].mods && d.params[i].mods.has("final")).js);
    this.info.scopes.push({ p: d.body.p, e: d.body.e, cls: sym, isStatic: m.isStatic, method: m });
    const body = this.genBlock(d.body, ctx, true);
    if (ctx.canComplete && m.ret.tag !== "void" && !TY.isErr(m.ret)) this.err("missing return statement", d.body.e - 1, d.body.e);
    const temps = this.tempDecl(ctx);
    const head = `${m.isStatic ? "static " : ""}${m.jsName}(${params.join(", ")})`;
    return `${head} { ${temps}${body} }`;
  }

  // ------------------------------------------------------------------ statements
  genBlock(block, ctx, isBody) {
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    const code = this.genStmts(block.stmts, ctx);
    ctx.scope = saved;
    return isBody ? code : `{\n${code}\n}`;
  }

  genStmts(stmts, ctx) {
    const out = [];
    ctx.canComplete = true;
    let reported = false;
    for (const s of stmts) {
      if (!ctx.canComplete && !reported) {
        this.err("unreachable statement", s.p, s.e);
        reported = true;
      }
      const wasReachable = ctx.canComplete;
      ctx.canComplete = true;
      out.push(this.genStmt(s, ctx));
      if (!wasReachable) ctx.canComplete = false;
    }
    return out.join("\n");
  }

  genStmt(s, ctx) {
    const lm = this.lineMark(s.p);
    switch (s.k) {
      case "Block": return this.genBlock(s, ctx, false);
      case "Empty": return ";";
      case "Local": return this.genLocal(s, ctx);
      case "LocalClass": return this.genLocalClass(s, ctx);
      case "ExprStmt": {
        if (s.expr.k === "CtorCall") return this.err(`call to ${s.expr.kind} must be first statement in constructor`, s.expr).c;
        const r = this.expr(s.expr, ctx, null, true);
        return `${lm}${r.c};`;
      }
      case "If": return this.genIf(s, ctx);
      case "While": return this.genWhile(s, ctx);
      case "DoWhile": return this.genDoWhile(s, ctx);
      case "For": return this.genFor(s, ctx);
      case "ForEach": return this.genForEach(s, ctx);
      case "Return": return this.genReturn(s, ctx);
      case "Break": case "Continue": return this.genJump(s, ctx);
      case "Throw": {
        const r = this.expr(s.expr, ctx);
        const thr = classType(LIB.get("java.lang.Throwable"));
        if (!TY.isErr(r.t) && !TY.isSubtype(r.t, thr)) this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to Throwable`, s.expr);
        ctx.canComplete = false;
        return `${lm}throw $rt.thrown(${r.c});`;
      }
      case "Try": return this.genTry(s, ctx);
      case "Switch": return this.genSwitch(s, ctx);
      case "Labeled": return this.genLabeled(s, ctx);
      case "Yield": {
        if (!ctx.yieldTarget) return this.err("yield outside of switch expression", s).c;
        const r = this.expr(s.expr, ctx, ctx.yieldTarget.type);
        ctx.yieldTarget.results.push({ r, node: s.expr });
        ctx.canComplete = false;
        return `${lm}return ${ctx.yieldTarget.type ? this.coerce(r, ctx.yieldTarget.type, s.expr, ctx) : "%YIELD" + (ctx.yieldTarget.results.length - 1) + "%"};`;
      }
      case "Assert": {
        const r = this.expr(s.cond, ctx);
        this.requireBool(r, s.cond);
        return `${lm}/* assert (disabled, like java without -ea) */`;
      }
      default: return this.err(`unsupported statement ${s.k}`, s).c;
    }
  }

  genLocal(s, ctx) {
    const out = [];
    const isVar = s.type.name === "var";
    const baseT = isVar ? null : this.resolveType(s.type, ctx);
    for (const v of s.vars) {
      if (this.isLocalInMethod(ctx, v.name)) this.err(`variable ${v.name} is already defined in method ${ctx.method ? ctx.method.name + "(" + ctx.method.params.map(typeStr).join(",") + ")" : ""}`, v.p, v.p + v.name.length);
      let t = baseT ? arrayOf(baseT, v.dims) : null;
      let initCode = null;
      if (v.init) {
        if (isVar) {
          if (v.init.k === "ArrayInit") { this.err("cannot infer type for local variable " + v.name + "\n  (array initializer needs an explicit target-type)", v.init); t = T.error; }
          else if (v.init.k === "Lambda") { this.err("cannot infer type for local variable " + v.name + "\n  (lambda expression needs an explicit target-type)", v.init); t = T.error; }
          else {
            const r = this.expr(v.init, ctx);
            t = r.t.tag === "null" ? (this.err("cannot infer type for local variable " + v.name + "\n  (variable initializer is 'null')", v.init), T.error) : r.t;
            if (t.tag === "void") { this.err("cannot infer type for local variable " + v.name + "\n  (variable initializer is 'void')", v.init); t = T.error; }
            initCode = r.c;
            v._cv = r.cv;
          }
        } else {
          const r = this.initializer(v.init, t, ctx, v);
          initCode = r.c;
          v._cv = r.cv;
        }
      } else if (isVar) { this.err("cannot infer type for local variable " + v.name + "\n  (cannot use 'var' on variable without initializer)", v.p, v.p + v.name.length); t = T.error; }
      const lv = { name: v.name, type: t, js: `v$${v.name}$${++jsVarSeq}`, isFinal: s.mods.has("final"), assigns: v.init ? 1 : 0, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, pos: v.p };
      if (v.init && lv.isFinal && v._cv !== undefined && (TY.isPrim(t) || TY.isString(t))) lv.constValue = v._cv;
      ctx.scope.vars.set(v.name, lv);
      this.info.members.push({ kind: "local", name: v.name, type: t, p: v.p, scopeEnd: null });
      if (v.init) ctx.da.add(lv);
      out.push(`${this.lineMark(v.p)}let ${lv.js}${initCode !== null ? " = " + initCode : ""};`);
    }
    return out.join("\n");
  }

  initializer(init, t, ctx, node) {
    if (init.k === "ArrayInit") {
      if (t.tag !== "array") return this.err(`illegal initializer for ${typeStr(t)}`, init);
      return { c: this.arrayInit(init, t, ctx), t };
    }
    const r = this.expr(init, ctx, t);
    return { c: this.coerce(r, t, init, ctx, true), t, cv: r.cv !== undefined && (TY.isPrim(t) || TY.isString(t)) ? this.castConst(r.cv, r.t, t) : undefined };
  }

  genLocalClass(s, ctx) {
    const sym = this.enterClass(s.decl, null, ctx.scope, ctx);
    sym.isStatic = ctx.isStatic;
    sym.localCtx = ctx;
    sym.outer = ctx.cls;
    sym.localDA = new Set(ctx.da);
    this.resolveSupers(sym);
    const nested = this.order.slice(this.order.indexOf(sym));
    for (const n of nested) { this.resolveSupers(n); }
    for (const n of nested) this.resolveMembers(n);
    for (const n of nested) this.assignJsNames(n);
    const code = nested.map((n) => this.genClass(n) + "\n" + (n.clinit || "")).join("\n");
    for (const n of nested) { n.clinit = ""; this.order.splice(this.order.indexOf(n), 1); }
    return code;
  }

  requireBool(r, node) {
    if (TY.isErr(r.t)) return "false";
    if (r.t.tag === "prim" && r.t.name === "boolean") return r.c;
    if (r.t.tag === "class" && r.t.sym.qname === "java.lang.Boolean") return `(${r.c}).v`;
    this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to boolean`, node);
    return "false";
  }

  daSnapshot(ctx) { return new Set(ctx.da); }
  withBindings(ctx, binds, fn) {
    if (!binds || !binds.length) return fn();
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    for (const v of binds) ctx.scope.vars.set(v.name, v);
    try { return fn(); } finally { ctx.scope = saved; }
  }
  declareBindings(ctx, binds) {
    for (const v of binds || []) {
      if (this.isLocalInMethod(ctx, v.name)) this.err(`variable ${v.name} is already defined in method ${ctx.method ? ctx.method.name : ""}`, v.pos, v.pos + v.name.length);
      ctx.scope.vars.set(v.name, v);
    }
  }
  daIntersect(a, b) { return new Set([...a].filter((x) => b.has(x))); }

  genIf(s, ctx) {
    const lm = this.lineMark(s.p);
    const r = this.expr(s.cond, ctx);
    const cond = this.requireBool(r, s.cond);
    const daBefore = this.daSnapshot(ctx);
    // definite assignment when true / when false (for && / || conditions)
    const { whenTrue, whenFalse } = this.condDA(s.cond, ctx, daBefore);
    ctx.da = whenTrue;
    const thenCode = this.withBindings(ctx, r.bindT, () => this.scoped(s.then, ctx));
    const thenCompletes = ctx.canComplete;
    const daThen = this.daSnapshot(ctx);
    let elseCode = "";
    let elseCompletes = true;
    let daElse = whenFalse;
    if (s.els) {
      ctx.da = new Set(whenFalse);
      ctx.canComplete = true;
      elseCode = ` else ${this.withBindings(ctx, r.bindF, () => this.scoped(s.els, ctx))}`;
      elseCompletes = ctx.canComplete;
      daElse = this.daSnapshot(ctx);
    }
    // a branch that cannot complete leaves the other branch's pattern bindings in scope afterwards
    if (!thenCompletes) this.declareBindings(ctx, r.bindF);
    if (s.els && !elseCompletes) this.declareBindings(ctx, r.bindT);
    // merge: branches that cannot complete don't constrain
    if (!thenCompletes && elseCompletes) ctx.da = daElse;
    else if (thenCompletes && !elseCompletes) ctx.da = daThen;
    else ctx.da = this.daIntersect(daThen, daElse);
    ctx.canComplete = !s.els || thenCompletes || elseCompletes;
    if (!s.els) ctx.canComplete = true;
    return `${lm}if (${cond}) ${thenCode}${elseCode}`;
  }

  // statements used as bodies get their own scope; a bare declaration there is illegal in Java
  scoped(stmt, ctx) {
    if (stmt.k === "Local") { this.err("variable declaration not allowed here", stmt); }
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    const code = this.genStmt(stmt, ctx);
    ctx.scope = saved;
    return stmt.k === "Block" ? code : `{\n${code}\n}`;
  }

  condDA(cond, ctx, before) {
    // tracks assignments inside conditions like (x = f()) != 0 \u2014 approximated by "assigned in either case"
    const after = this.daSnapshot(ctx);
    return { whenTrue: new Set(after), whenFalse: new Set(after) };
  }

  loopBody(body, ctx, label) {
    const tick = `if ((++$steps & 1048575) === 0) $rt.tick();`;
    const saved = { loops: ctx.loops, brk: ctx.breakTargets };
    ctx.loops++;
    const target = { label, kind: "loop", broken: false, breakDA: [] };
    ctx.jumpTargets = [...(ctx.jumpTargets || []), target];
    const code = this.scoped(body, ctx);
    ctx.jumpTargets.pop();
    ctx.loops = saved.loops;
    return { code: code.startsWith("{") ? `{ ${tick}\n${code.slice(1)}` : `{ ${tick} ${code} }`, target };
  }

  genWhile(s, ctx, label) {
    const lm = this.lineMark(s.p);
    const r = this.expr(s.cond, ctx);
    const cond = this.requireBool(r, s.cond);
    const daBefore = this.daSnapshot(ctx);
    const constTrue = r.cv === true, constFalse = r.cv === false;
    if (constFalse) this.err("unreachable statement", s.body.p, s.body.e);
    ctx.canComplete = true;
    const { code, target } = this.withBindings(ctx, r.bindT, () => this.loopBody(s.body, ctx, label));
    if (!target.broken) this.declareBindings(ctx, r.bindF);
    ctx.da = constTrue ? this.mergeBreakDA(target, daBefore) : daBefore;
    ctx.canComplete = !constTrue || target.broken;
    return `${lm}${label ? `L$${label}: ` : ""}while (${cond}) ${code}`;
  }

  mergeBreakDA(target, fallback) {
    if (!target.breakDA.length) return fallback;
    return target.breakDA.reduce((a, b) => this.daIntersect(a, b));
  }

  genDoWhile(s, ctx, label) {
    const lm = this.lineMark(s.p);
    const daBefore = this.daSnapshot(ctx);
    const { code, target } = this.loopBody(s.body, ctx, label);
    const bodyCompletes = ctx.canComplete || target.continued;
    ctx.canComplete = true;
    const r = this.expr(s.cond, ctx);
    const cond = this.requireBool(r, s.cond);
    const constTrue = r.cv === true;
    ctx.canComplete = (bodyCompletes && !constTrue) || target.broken;
    if (!bodyCompletes) ctx.da = this.mergeBreakDA(target, daBefore);
    else if (constTrue) ctx.da = this.mergeBreakDA(target, daBefore);
    return `${lm}${label ? `L$${label}: ` : ""}do ${code} while (${cond});`;
  }

  genFor(s, ctx, label) {
    const lm = this.lineMark(s.p);
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    const init = s.init.map((x) => x.k === "Local" ? this.genLocal(x, ctx).replace(/\$ln = \d+; /g, "").replace(/;$/, "").replace(/;\n/g, ", ").replace(/, let /g, ", ") : this.expr(x.expr, ctx, null, true).c);
    let initCode = init.join(", ");
    if (s.init.length && s.init[0].k === "Local") initCode = init.join(", ");
    let cond = "true", cv = true;
    if (s.cond) {
      const r = this.expr(s.cond, ctx);
      cond = this.requireBool(r, s.cond);
      cv = r.cv;
    }
    const daBefore = this.daSnapshot(ctx);
    if (cv === false) this.err("unreachable statement", s.body.p, s.body.e);
    ctx.canComplete = true;
    const { code, target } = this.loopBody(s.body, ctx, label);
    const upd = s.update.map((u) => this.expr(u, ctx, null, true).c).join(", ");
    ctx.scope = saved;
    ctx.da = cv === true ? this.mergeBreakDA(target, daBefore) : daBefore;
    ctx.canComplete = cv !== true || target.broken;
    return `${lm}${label ? `L$${label}: ` : ""}for (${initCode}; ${cond}; ${upd}) ${code}`;
  }

  genForEach(s, ctx, label) {
    const lm = this.lineMark(s.p);
    const it = this.expr(s.iter, ctx);
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    let elemT;
    let isArray = false;
    if (it.t.tag === "array") { elemT = it.t.elem; isArray = true; }
    else if (TY.isErr(it.t)) elemT = T.error;
    else {
      const iterable = TY.asSuper(it.t, LIB.get("java.lang.Iterable"));
      if (!iterable) { this.err(`for-each not applicable to expression type\n  required: array or java.lang.Iterable\n  found:    ${typeStr(it.t)}`, s.iter); elemT = T.error; }
      else elemT = iterable.args.length ? TY.subst(iterable.sym.tparams[0], TY.bindings(iterable)) : OBJECT();
      if (elemT.tag === "wild") elemT = elemT.bound && !elemT.sup ? elemT.bound : OBJECT();
    }
    let vt = s.type.name === "var" ? elemT : arrayOf(this.resolveType(s.type, ctx), s.dims || 0);
    if (this.isLocalInMethod(ctx, s.name)) this.err(`variable ${s.name} is already defined in method ${ctx.method ? ctx.method.name : ""}`, s.np, s.np + s.name.length);
    const lv = { name: s.name, type: vt, js: `v$${s.name}$${++jsVarSeq}`, isFinal: s.mods.has("final"), assigns: 1, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, pos: s.np };
    ctx.scope.vars.set(s.name, lv);
    ctx.da.add(lv);
    const elemR = { c: "$e", t: elemT };
    const conv = this.coerce(elemR, vt, s, ctx);
    const daBefore = this.daSnapshot(ctx);
    ctx.canComplete = true;
    const { code } = this.loopBody(s.body, ctx, label);
    ctx.scope = saved;
    ctx.da = daBefore;
    ctx.canComplete = true;
    const lbl = label ? `L$${label}: ` : "";
    if (isArray) {
      const a = this.newTemp(ctx), i = this.newTemp(ctx);
      return `${lm}${a} = ${it.c}; ${lbl}for (${i} = 0; ${i} < ${a}.length; ${i}++) { let $e = ${a}[${i}]; let ${lv.js} = ${elemT.tag === "prim" && elemT.name === "boolean" ? conv.replace("$e", "$e") : conv}; ${code} }`;
    }
    const iter = this.newTemp(ctx);
    return `${lm}${iter} = ${it.c}.iterator$0(); ${lbl}while (${iter}.hasNext$0()) { let $e = ${iter}.next$0(); let ${lv.js} = ${conv}; ${code} }`;
  }

  genReturn(s, ctx) {
    const lm = this.lineMark(s.p);
    ctx.canComplete = false;
    if (ctx.kind === "init") return this.err("return outside method", s).c;
    if (ctx.lambda) {
      const L = ctx.lambda;
      if (!s.expr) {
        if (L.ret && L.ret.tag !== "void" && !L.inferRet) this.err("incompatible types: missing return value", s);
        L.voidReturn = true;
        return `${lm}return;`;
      }
      const r = this.expr(s.expr, ctx, L.ret && !L.inferRet ? L.ret : null);
      L.returns.push(r);
      if (L.ret && L.ret.tag === "void" && !L.inferRet) { this.err("incompatible types: unexpected return value", s.expr); return ""; }
      if (L.inferRet) return `${lm}return %RET${L.returns.length - 1}%;`;
      return `${lm}return ${this.coerce(r, L.ret, s.expr, ctx)};`;
    }
    const rt = ctx.retType;
    if (!s.expr) {
      if (rt && rt.tag !== "void" && !ctx.isCtor) this.err("incompatible types: missing return value", s);
      return `${lm}return${ctx.isCtor ? " this" : ""};`;
    }
    if (ctx.isCtor || (rt && rt.tag === "void")) {
      this.expr(s.expr, ctx);
      this.err("incompatible types: unexpected return value", s.expr);
      return "";
    }
    const r = this.expr(s.expr, ctx, rt);
    return `${lm}return ${this.coerce(r, rt, s.expr, ctx)};`;
  }

  genJump(s, ctx) {
    const lm = this.lineMark(s.p);
    ctx.canComplete = false;
    const targets = ctx.jumpTargets || [];
    if (s.label) {
      const t = [...targets].reverse().find((x) => x.label === s.label);
      if (!t) return this.err(`undefined label: ${s.label}`, s).c;
      if (s.k === "Continue" && t.kind !== "loop") return this.err(`not a loop label: ${s.label}`, s).c;
      if (s.k === "Break") { t.broken = true; t.breakDA.push(this.daSnapshot(ctx)); }
      else t.continued = true;
      return `${lm}${s.k === "Break" ? "break" : "continue"} L$${s.label};`;
    }
    if (s.k === "Break") {
      const t = [...targets].reverse().find((x) => x.kind === "loop" || x.kind === "switch");
      if (!t) return this.err("break outside switch or loop", s).c;
      t.broken = true;
      t.breakDA.push(this.daSnapshot(ctx));
      return `${lm}break;`;
    }
    const t = [...targets].reverse().find((x) => x.kind === "loop");
    if (!t) return this.err("continue outside of loop", s).c;
    t.continued = true;
    return `${lm}continue;`;
  }

  genLabeled(s, ctx) {
    const st = s.stmt;
    if (["While", "DoWhile", "For", "ForEach"].includes(st.k)) {
      const fn = { While: "genWhile", DoWhile: "genDoWhile", For: "genFor", ForEach: "genForEach" }[st.k];
      return this[fn](st, ctx, s.label);
    }
    const target = { label: s.label, kind: "block", broken: false, breakDA: [] };
    ctx.jumpTargets = [...(ctx.jumpTargets || []), target];
    const code = this.genStmt(st, ctx);
    ctx.jumpTargets.pop();
    if (target.broken) { ctx.canComplete = true; }
    return `L$${s.label}: ${code.startsWith("{") ? code : `{ ${code} }`}`;
  }

  genTry(s, ctx) {
    const lm = this.lineMark(s.p);
    const daBefore = this.daSnapshot(ctx);
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    const res = [];
    for (const r of s.resources) {
      if (r.k === "Local") res.push(this.genLocal(r, ctx));
      else res.push(this.expr(r.expr, ctx).c + ";");
    }
    ctx.canComplete = true;
    const tryCode = this.genBlock(s.block, ctx, false);
    let completes = ctx.canComplete;
    ctx.scope = saved;
    const daTry = this.daSnapshot(ctx);
    let catchCode = "";
    if (s.catches.length) {
      const parts = [];
      for (const c of s.catches) {
        const types = c.types.map((t) => this.resolveType(t, ctx));
        for (const t of types) {
          if (!TY.isErr(t) && !TY.isSubtype(t, classType(LIB.get("java.lang.Throwable")))) this.err(`incompatible types: ${typeStr(t)} cannot be converted to Throwable`, c.types[0]);
        }
        ctx.da = new Set(daBefore);
        ctx.scope = new Scope(saved);
        const vt = types.length === 1 ? types[0] : classType(LIB.get("java.lang.Exception"));
        const lv = { name: c.name, type: vt, js: `v$${c.name}$${++jsVarSeq}`, isFinal: types.length > 1, assigns: 1, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, pos: c.np };
        ctx.scope.vars.set(c.name, lv);
        ctx.da.add(lv);
        ctx.canComplete = true;
        const body = this.genBlock(c.block, ctx, false);
        completes = completes || ctx.canComplete;
        ctx.scope = saved;
        const test = types.map((t) => (TY.isErr(t) ? "true" : `$rt.isInst($e, ${JSON.stringify(t.sym ? t.sym.qname : "java.lang.Throwable")})`)).join(" || ");
        parts.push(`if (${test}) { let ${lv.js} = $e; ${body} }`);
      }
      catchCode = ` catch ($e) { $e = $rt.jex($e); ${parts.join(" else ")} else throw $e; }`;
    }
    ctx.da = daTry;
    let finCode = "";
    if (s.fin) {
      const before = ctx.canComplete;
      ctx.canComplete = true;
      const daF = this.daSnapshot(ctx);
      ctx.da = new Set(daBefore);
      finCode = ` finally ${this.genBlock(s.fin, ctx, false)}`;
      const finCompletes = ctx.canComplete;
      ctx.da = daF;
      completes = completes && finCompletes;
      void before;
    }
    ctx.canComplete = completes;
    if (res.length) return `${lm}{ ${res.join("\n")} try ${tryCode}${catchCode}${finCode} }`;
    return `${lm}try ${tryCode}${catchCode}${finCode}`;
  }

  genSwitch(s, ctx) {
    const lm = this.lineMark(s.p);
    const sel = this.expr(s.sel, ctx);
    const { selCode, kind, enumSym } = this.switchSelector(sel, s.sel, ctx);
    const target = { kind: "switch", broken: false, breakDA: [] };
    ctx.jumpTargets = [...(ctx.jumpTargets || []), target];
    const daBefore = this.daSnapshot(ctx);
    const saved = ctx.scope;
    ctx.scope = new Scope(saved);
    let hasDefault = false;
    const out = [];
    const seen = new Set();
    let lastCompletes = true;
    let anyArrowCompletes = false;
    for (const [ci, c] of s.cases.entries()) {
      const labels = this.caseLabels(c, kind, enumSym, sel, ctx, seen);
      if (labels.isDefault) hasDefault = true;
      ctx.da = s.arrow || ci === 0 || !lastCompletes ? new Set(daBefore) : this.daIntersect(ctx.da, daBefore);
      ctx.canComplete = true;
      if (s.arrow) {
        const saved2 = ctx.scope;
        ctx.scope = new Scope(saved);
        const body = this.genStmts(c.body, ctx);
        ctx.scope = saved2;
        if (ctx.canComplete) { anyArrowCompletes = true; target.breakDA.push(this.daSnapshot(ctx)); }
        out.push(`${labels.code} {\n${body}\nbreak; }`);
      } else {
        const body = this.genStmts(c.body, ctx);
        lastCompletes = ctx.canComplete;
        out.push(`${labels.code}\n${body}`);
      }
    }
    ctx.scope = saved;
    ctx.jumpTargets.pop();
    if (s.arrow) ctx.canComplete = anyArrowCompletes || !hasDefault || target.broken;
    else ctx.canComplete = lastCompletes || !hasDefault || target.broken || !s.cases.length;
    if (!s.arrow && lastCompletes && s.cases.length) target.breakDA.push(this.daSnapshot(ctx));
    if (!hasDefault) target.breakDA.push(daBefore);
    ctx.da = target.breakDA.length ? target.breakDA.reduce((a, b) => this.daIntersect(a, b)) : daBefore;
    return `${lm}switch (${selCode}) {\n${out.join("\n")}\n}`;
  }

  switchSelector(sel, node, ctx) {
    let t = sel.t;
    if (TY.isErr(t)) return { selCode: sel.c, kind: "error" };
    const u = TY.unboxedPrim(t);
    if (u && ["char", "byte", "short", "int"].includes(u.name)) return { selCode: `(${sel.c}).v`, kind: "int", primT: u };
    if (t.tag === "prim" && ["char", "byte", "short", "int"].includes(t.name)) return { selCode: sel.c, kind: "int", primT: t };
    if (TY.isString(t)) return { selCode: `$rt.nn(${sel.c}).valueOf()`, kind: "string" };
    if (t.tag === "class" && t.sym.kind === "enum") return { selCode: `$rt.nn(${sel.c})`, kind: "enum", enumSym: t.sym };
    this.err(`patterns in switch statements are not supported here; switch on ${typeStr(t)}`, node);
    return { selCode: sel.c, kind: "error" };
  }

  caseLabels(c, kind, enumSym, sel, ctx, seen) {
    if (!c.labels) return { code: "default:", isDefault: true };
    const parts = [];
    let isDefault = false;
    for (const l of c.labels) {
      if (l.k === "DefaultLabel") { parts.push("default:"); isDefault = true; continue; }
      if (kind === "enum" && l.k === "Name") {
        const f = enumSym.fields.get(l.name);
        if (!f || !f.enumConst) { this.err(`an enum switch case label must be the unqualified name of an enumeration constant`, l); continue; }
        if (seen.has(l.name)) this.err("duplicate case label", l);
        seen.add(l.name);
        parts.push(`case ${enumSym.jsName}.${f.jsName}:`);
        continue;
      }
      const r = this.expr(l, ctx);
      if (r.cv === undefined) { if (!TY.isErr(r.t)) this.err("constant expression required", l); continue; }
      if (kind === "string") {
        if (!TY.isString(r.t)) { this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to String`, l); continue; }
        const key = "s:" + r.cv;
        if (seen.has(key)) this.err("duplicate case label", l);
        seen.add(key);
        parts.push(`case ${JSON.stringify(String(r.cv))}:`);
      } else if (kind === "int") {
        if (!(r.t.tag === "prim" && TY.isIntegralPrim(r.t) && r.t.name !== "long")) { this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to int`, l); continue; }
        const v = Number(r.cv);
        const st = sel.t.tag === "prim" ? sel.t : TY.unboxedPrim(sel.t);
        if (st && !TY.convertible(r.t, st, 1, v)) this.err(`incompatible types: possible lossy conversion from ${r.t.name} to ${st.name}`, l);
        if (seen.has(v)) this.err("duplicate case label", l);
        seen.add(v);
        parts.push(`case ${v}:`);
      }
    }
    return { code: parts.join(" "), isDefault };
  }

  // ------------------------------------------------------------------ program assembly
  assemble(classParts, statics) {
    const libs = [...this.libUsed];
    const lits = [...(this.lits || new Map())].map(([text, v]) => `const ${v} = $rt.lit(${JSON.stringify(text)});`).join("\n");
    return `"use strict";
let $ln = 0, $steps = 0;
const $L = $rt.L;
${lits}
${classParts.join("\n\n")}
const $classes = { ${[...this.user.values()].filter((s) => !s.isLocal).map((s) => `${JSON.stringify(s.qname)}: ${s.jsName}`).join(", ")} };
let $inited = false;
return {
  classes: $classes,
  clinit() { if ($inited) return; $inited = true; ${statics} },
  line() { return $ln; },
  resetSteps() { $steps = 0; },
};
//# libs: ${libs.map((s) => s.qname).join(",")}`;
  }
}

function typeDesc(t) {
  if (t.tag === "array") return typeDesc(t.elem) + "A";
  if (t.tag === "prim") return t.name;
  if (t.tag === "class") return t.sym.name;
  return "O";
}

export function defaultValue(t) {
  if (t.tag !== "prim") return "null";
  if (t.name === "boolean") return "false";
  if (t.name === "long") return "0n";
  return "0";
}

export function javaName(sym) {
  if (sym.isLib) return sym.qname;
  // binary-ish name for toString(): Solution$Node
  return sym.qname.replace(/\./g, "$");
}

installExprs(Compiler);
export { CompileError };
