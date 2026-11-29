// Expression attribution and code generation for the offline Java compiler.
import * as TY from "./types.js";
import { dstr, fstr } from "./format.js";

const { T, classType, arrayOf, typeStr, OBJECT, STRING, LIB } = TY;
const isBoolT = (t) => (t.tag === "prim" && t.name === "boolean") || (t.tag === "class" && t.sym.qname === "java.lang.Boolean");
const primOf = (t) => (t.tag === "prim" ? t : TY.unboxedPrim(t));
const numPrim = (t) => { const p = primOf(t); return p && p.name !== "boolean" ? p : null; };
const BOXFN = { boolean: "Z", byte: "B", short: "S", char: "C", int: "I", long: "J", float: "F", double: "D" };
const DESC = { boolean: "Z", byte: "B", short: "S", char: "C", int: "I", long: "J", float: "F", double: "D" };

export function arrDesc(t) {
  if (t.tag === "array") return "[" + arrDesc(t.elem);
  if (t.tag === "prim") return DESC[t.name];
  if (t.tag === "class") return `L${t.sym.isLib ? t.sym.qname : t.sym.qname.replace(/\./g, "$")};`;
  return "Ljava.lang.Object;";
}

let freeSeq = 0;
function freeVar(tv) { return { tag: "tvar", name: tv.name, bounds: tv.bounds, free: true, uid: 1e9 + ++freeSeq, origin: tv }; }
function hasFree(t) {
  if (!t) return false;
  switch (t.tag) {
    case "tvar": return !!t.free;
    case "array": return hasFree(t.elem);
    case "wild": return !!t.bound && hasFree(t.bound);
    case "class": return t.args.some(hasFree);
    default: return false;
  }
}
function resolveFree(t) {
  // free type variables nobody constrained become their bound (javac infers Object)
  if (!t) return t;
  switch (t.tag) {
    case "tvar": return t.free ? (t.bounds && t.bounds.length && !hasFree(t.bounds[0]) ? t.bounds[0] : OBJECT()) : t;
    case "array": return arrayOf(resolveFree(t.elem));
    case "wild": return t.bound ? TY.wild(resolveFree(t.bound), t.sup) : t;
    case "class": return t.args.length ? classType(t.sym, t.args.map(resolveFree)) : t;
    default: return t;
  }
}
function lenientSub(a, b) {
  if (hasFree(a) || hasFree(b)) {
    const ea = TY.erasure(a), eb = TY.erasure(b);
    if (a.tag === "tvar" && a.free) return true;
    if (b.tag === "tvar" && b.free) return true;
    return TY.isSubtype(ea, eb) || TY.isSubtype(eb, ea) && false || TY.isSubtype(ea, eb);
  }
  return TY.isSubtype(a, b);
}
function convertibleLenient(from, to, phase, cv) {
  if (hasFree(from) || hasFree(to)) {
    if (from.tag === "prim") {
      if (to.tag === "tvar" && to.free) return phase >= 2;
      if (phase < 2) return false;
      return lenientSub(TY.boxType(from), to);
    }
    if (to.tag === "prim") return phase >= 2 && (from.tag === "tvar" || !!TY.unboxedPrim(from));
    return lenientSub(from, to);
  }
  return TY.convertible(from, to, phase, cv);
}

// unify formal (with inference vars in `vars`) against actual; record bindings in map
function unify(formal, actual, vars, map, depth = 0) {
  if (!formal || !actual || depth > 20) return;
  if (actual.tag === "lambda") return;
  if (formal.tag === "tvar" && vars.has(formal)) {
    if (actual.tag === "null" || TY.isErr(actual)) return;
    let a = actual.tag === "prim" ? TY.boxType(actual) : actual;
    if (a.tag === "wild") a = a.bound && !a.sup ? a.bound : a.bound || OBJECT();
    const cur = map.get(formal);
    if (!cur || (cur.tag === "tvar" && cur.free && !(a.tag === "tvar" && a.free)) || (hasFree(cur) && !hasFree(a))) map.set(formal, a);
    else if (cur && !TY.isErr(cur) && !hasFree(a) && !hasFree(cur) && !TY.sameType(cur, a)) {
      // two different constraints: pick the common supertype when possible
      if (TY.isSubtype(cur, a)) map.set(formal, a);
    }
    return;
  }
  if (formal.tag === "wild") { if (formal.bound) unify(formal.bound, actual.tag === "wild" ? actual.bound || OBJECT() : actual, vars, map, depth + 1); return; }
  if (formal.tag === "array") {
    if (actual.tag === "array") unify(formal.elem, actual.elem, vars, map, depth + 1);
    return;
  }
  if (formal.tag === "class" && formal.args.length) {
    let a = actual.tag === "wild" ? actual.bound : actual;
    if (!a) return;
    if (a.tag === "prim") a = TY.boxType(a);
    if (a.tag !== "class" && a.tag !== "tvar") return;
    let sup = TY.asSuper(a, formal.sym);
    if (!sup && a.tag === "class") {
      // contravariant positions (Comparator<? super T>): actual may be a supertype parameterization
      const rev = TY.asSuper(formal, a.sym);
      if (rev && rev.args.length === a.args.length) { rev.args.forEach((fa, i) => unify(fa, a.args[i], vars, map, depth + 1)); }
      return;
    }
    if (!sup || !sup.args.length) return;
    formal.args.forEach((fa, i) => {
      const aa = sup.args[i];
      // capture: an inference variable matched against an unbounded wildcard stands for that wildcard
      if (fa.tag === "tvar" && vars.has(fa) && aa && aa.tag === "wild" && !aa.bound) {
        if (!map.has(fa) || hasFree(map.get(fa))) map.set(fa, aa);
        return;
      }
      unify(fa, aa, vars, map, depth + 1);
    });
  }
}

export function installExprs(C) {
  const P = C.prototype;

  P.lit = function (s) {
    if (!this.lits) this.lits = new Map();
    if (!this.lits.has(s)) this.lits.set(s, `$s${this.lits.size}`);
    return this.lits.get(s);
  };

  P.expr = function (node, ctx, target = null, asStmt = false) {
    const r = this.expr0(node, ctx, target, asStmt);
    if (r && r.t && r.t.tag === "class" && r.t.sym.isLib) this.libUsed.add(r.t.sym);
    if (this.opts.collectTypes && r && node) (this.exprTypes || (this.exprTypes = [])).push({ p: node.p, e: node.e, t: r.t, kind: node.k });
    return r;
  };

  P.expr0 = function (node, ctx, target, asStmt) {
    switch (node.k) {
      case "Literal": return this.literal(node);
      case "Paren": { const r = this.expr(node.expr, ctx, target); return { ...r, c: `(${r.c})`, paren: true }; }
      case "Name": return this.nameExpr(node, ctx);
      case "FieldAccess": return this.fieldAccess(node, ctx);
      case "Call": return this.callExpr(node, ctx, target);
      case "New": return this.newExpr(node, ctx, target);
      case "NewArray": return this.newArrayExpr(node, ctx);
      case "ArrayInit": return target && target.tag === "array" ? { c: this.arrayInit(node, target, ctx), t: target } : this.err("illegal initializer for " + (target ? typeStr(target) : "<none>"), node);
      case "Index": return this.indexExpr(node, ctx);
      case "Unary": return this.unaryExpr(node, ctx);
      case "PreInc": case "PostInc": return this.incExpr(node, ctx, asStmt);
      case "Binary": return this.binaryExpr(node, ctx);
      case "Assign": return this.assignExpr(node, ctx, asStmt);
      case "Cond": return this.condExpr(node, ctx, target);
      case "Cast": return this.castExpr(node, ctx);
      case "InstanceOf": return this.instanceOfExpr(node, ctx);
      case "Lambda": return target ? this.lambdaExpr(node, target, ctx) : this.err("lambda expression not expected here", node);
      case "MethodRef": return target ? this.methodRefExpr(node, target, ctx) : this.err("method reference not expected here", node);
      case "This": return this.thisExpr(node, ctx);
      case "SwitchExpr": return this.switchExpr(node, ctx, target);
      case "ClassLit": return this.err("class literals (X.class) are not supported in offline mode", node);
      case "TypeExpr": return this.err("illegal start of expression", node);
      case "CtorCall": return this.err(`call to ${node.kind} must be first statement in constructor`, node);
      case "Super": return this.err("'.' expected", node);
      default: return this.err(`unsupported expression ${node.k}`, node);
    }
  };

  // ------------------------------------------------------------------ literals & names
  P.literal = function (n) {
    switch (n.type) {
      case "int": return { c: n.value < 0 ? `(${n.value})` : String(n.value), t: T.int, cv: n.value };
      case "long": return { c: `(${n.value}n)`, t: T.long, cv: n.value };
      case "float": return { c: numLit(Math.fround(n.value)), t: T.float, cv: Math.fround(n.value) };
      case "double": return { c: numLit(n.value), t: T.double, cv: n.value };
      case "char": return { c: String(n.value), t: T.char, cv: n.value };
      case "String": return { c: this.lit(n.value), t: STRING(), cv: n.value };
      case "boolean": return { c: String(n.value), t: T.boolean, cv: n.value };
      case "null": return { c: "null", t: T.null };
    }
  };

  P.nameExpr = function (node, ctx) {
    const name = node.name;
    const v = ctx.scope.lookup(name);
    if (v) return this.localRef(v, node, ctx);
    const f = this.findFieldInScope(name, ctx, node);
    if (f) return f;
    const cs = this.lookupSimpleClass(name, ctx);
    if (cs) return { c: this.classRef(cs), t: classType(cs), kind: "type", sym: cs };
    if (["java", "javax", "jdk"].includes(name)) return { c: "", t: T.error, kind: "pkg", pkg: name };
    return this.err(`cannot find symbol\n  symbol:   variable ${name}\n  location: class ${ctx.cls.name}`, node.p, node.e);
  };

  P.localRef = function (v, node, ctx) {
    if (!ctx.da.has(v) && !v.param && !this.inLambdaOrClassBody(v, ctx)) {
      this.err(`variable ${v.name} might not have been initialized`, node.p, node.e);
    }
    if (v.fnId !== undefined && v.fnId !== ctx.fnId) {
      (ctx.root || ctx).captures = (ctx.root || ctx).captures || [];
      (ctx.root || ctx).captures.push({ v, node, inLambda: true });
      v.captured = true;
      if (v.mutated || v.assigns > 1) this.err(`local variables referenced from ${ctx.lambda ? "a lambda expression" : "an inner class"} must be final or effectively final`, node.p, node.e);
    }
    const r = { c: v.js, t: v.type, local: v };
    if (v.constValue !== undefined) r.cv = v.constValue;
    return r;
  };
  P.inLambdaOrClassBody = function (v, ctx) { return (v.fnDepth || 0) < (ctx.fnDepth || 0) && ctx.da.has(v) === false && v.capturedDA; };

  // field reachable by simple name: current class & supers, then enclosing classes
  P.findFieldInScope = function (name, ctx, node) {
    let hops = [];
    for (let s = ctx.cls; s; s = s.outer) {
      const f = TY.findField(s.thisType(), name);
      if (f) return this.fieldRef(f, s, hops, ctx, node);
      if (s.localCtx && !s.isStatic) {
        // local / anonymous class: enclosing method locals are found through the scope chain already
      }
      hops = hops.concat([s]);
      if (s.isStatic && !s.isLocal) hops.staticBreak = hops.staticBreak || s;
    }
    return null;
  };

  P.fieldRef = function (f, holderSym, hops, ctx, node) {
    const fs = f.field;
    if (fs.constValue !== undefined && fs.isStatic && fs.isFinal) {
      return { c: constCode(fs.constValue, f.type, this), t: f.type, cv: fs.constValue, field: fs, staticField: true };
    }
    if (fs.isStatic) {
      const owner = fs.owner;
      return { c: `${this.classRef(owner)}.${fs.jsName}`, t: f.type, field: fs, staticField: true, lval: true };
    }
    // instance field: need an instance of holderSym
    if (!hops.length && ctx.isStatic) return this.err(`non-static variable ${fs.name} cannot be referenced from a static context`, node.p, node.e);
    const inst = this.instanceChain(hops, ctx, node, fs.name);
    if (inst === null) return { c: "undefined", t: T.error };
    if (ctx.kind === "init" && ctx.isCtorField && hops.length === 0) { /* forward refs ok */ }
    return { c: `${inst}.${fs.jsName}`, t: f.type, field: fs, lval: true, objCode: inst };
  };

  // code that reaches the enclosing instance after leaving `hops` classes
  P.instanceChain = function (hops, ctx, node, what) {
    let code = "this";
    for (const s of hops) {
      if (s.isStatic) { this.err(`non-static ${what.includes("(") ? "method" : "variable"} ${what} cannot be referenced from a static context`, node.p, node.e); return null; }
      code += `.$o_${s.jsName}`;
    }
    if (ctx.isStatic && hops.length === 0) { this.err(`non-static variable ${what} cannot be referenced from a static context`, node.p, node.e); return null; }
    if (ctx.isStatic && hops.length) { this.err(`non-static variable this cannot be referenced from a static context`, node.p, node.e); return null; }
    return code;
  };

  P.thisExpr = function (node, ctx) {
    if (node.qual) {
      const qn = node.qual.k === "Name" ? node.qual.name : null;
      const hops = [];
      for (let s = ctx.cls; s; s = s.outer) {
        if (s.name === qn) {
          const inst = this.instanceChain(hops, ctx, node, "this");
          return inst === null ? { c: "undefined", t: T.error } : { c: inst, t: s.thisType() };
        }
        hops.push(s);
      }
      return this.err(`not an enclosing class: ${qn}`, node);
    }
    if (ctx.isStatic) return this.err("non-static variable this cannot be referenced from a static context", node);
    return { c: "this", t: ctx.cls.thisType() };
  };

  P.fieldAccess = function (node, ctx) {
    if (node.obj.k === "Super") {
      if (ctx.isStatic) return this.err("non-static variable super cannot be referenced from a static context", node.obj);
      const st = ctx.cls.superclass || OBJECT();
      const f = TY.findField(st, node.name);
      if (!f) return this.err(`cannot find symbol\n  symbol: variable ${node.name}`, node.np, node.e);
      return { c: `this.${f.field.jsName}`, t: f.type, field: f.field, lval: true, objCode: "this" };
    }
    const o = this.expr(node.obj, ctx);
    if (TY.isErr(o.t) && o.kind !== "pkg") return o;
    if (o.kind === "pkg") {
      const full = o.pkg + "." + node.name;
      const cs = LIB.get(full);
      if (cs) return { c: this.classRef(cs), t: classType(cs), kind: "type", sym: cs };
      return { c: "", t: T.error, kind: "pkg", pkg: full };
    }
    if (o.kind === "type") {
      // static member or nested class
      const f = TY.findField(o.t, node.name);
      if (f) {
        if (!f.field.isStatic) return this.err(`non-static variable ${node.name} cannot be referenced from a static context`, node.np, node.e);
        return this.fieldRef(f, o.sym, [], ctx, node);
      }
      const nested = this.memberClass(o.sym, node.name);
      if (nested) return { c: this.classRef(nested), t: classType(nested), kind: "type", sym: nested };
      if (node.name === "length") return this.err("cannot find symbol\n  symbol:   variable length", node.np, node.e);
      return this.err(`cannot find symbol\n  symbol:   variable ${node.name}\n  location: class ${o.sym.name}`, node.np, node.e);
    }
    let t = resolveFree(o.t);
    if (t.tag === "array") {
      if (node.name === "length") return { c: `${o.c}.length`, t: T.int };
      return this.err(`cannot find symbol\n  symbol:   variable ${node.name}`, node.np, node.e);
    }
    if (t.tag === "prim") return this.err(`${t.name} cannot be dereferenced`, node.np, node.e);
    if (t.tag === "null") return this.err("<nulltype> cannot be dereferenced", node.np, node.e);
    const f = TY.findField(t, node.name);
    if (!f) return this.err(`cannot find symbol\n  symbol:   variable ${node.name}\n  location: ${o.local ? "variable " + o.local.name + " of type " : "class "}${typeStr(t)}`, node.np, node.e);
    if (f.field.isStatic) return this.fieldRef(f, null, [], ctx, node);
    return { c: `${o.c}.${f.field.jsName}`, t: f.type, field: f.field, lval: true, objCode: o.c, objNode: node.obj };
  };

  // ------------------------------------------------------------------ method calls
  P.callExpr = function (node, ctx, target) {
    let recv = null, recvType = null, candidates, isSuper = false, staticOnly = false, hops = [];
    const name = node.name;
    if (!node.obj) {
      // innermost enclosing class with a method of that name
      let found = null;
      for (let s = ctx.cls; s; s = s.outer) {
        const ms = TY.findMethods(s.thisType(), name);
        if (ms.length) { found = { s, ms }; break; }
        hops = hops.concat([s]);
      }
      if (!found) return this.err(`cannot find symbol\n  symbol:   method ${name}(${this.argTypesStr(node.args, ctx)})\n  location: class ${ctx.cls.name}`, node.np, node.np + name.length);
      candidates = found.ms;
      recvType = found.s.thisType();
    } else if (node.obj.k === "Super" && node.obj.qual) {
      if (ctx.isStatic) return this.err("non-static variable super cannot be referenced from a static context", node.obj);
      const q = this.expr(node.obj.qual, ctx);
      if (q.kind !== "type" || !q.sym.isInterface) return this.err(`not an enclosing class: ${node.obj.qual.name || "?"}`, node.obj);
      if (!ctx.cls.interfaces.some((i) => i.sym === q.sym)) return this.err(`not an enclosing class: ${q.sym.name}`, node.obj);
      const it = ctx.cls.interfaces.find((i) => i.sym === q.sym);
      const ms = TY.findMethods(it, name);
      if (!ms.length) return this.err(`cannot find symbol\n  symbol: method ${name}`, node.np, node.np + name.length);
      const sel = this.selectMethod(ms, node.args, ctx, node, target, name);
      if (!sel) return { c: "undefined", t: T.error };
      if (sel.m.isAbstract) return this.err(`abstract method ${name} in ${q.sym.name} cannot be accessed directly`, node.np);
      return { c: `${this.classRef(sel.m.owner)}.prototype.${sel.m.jsName}.call(this${sel.argCode.length ? ", " + sel.argCode.join(", ") : ""})`, t: sel.ret, method: sel.m };
    } else if (node.obj.k === "Super") {
      if (ctx.isStatic) return this.err("non-static variable super cannot be referenced from a static context", node.obj);
      isSuper = true;
      recvType = ctx.cls.superclass || OBJECT();
      candidates = TY.findMethods(recvType, name);
      // interface default via Iface.super.m() not supported; plain super only
    } else {
      recv = this.expr(node.obj, ctx);
      if (recv.kind === "pkg") return this.err(`package ${recv.pkg} does not exist`, node.obj);
      if (TY.isErr(recv.t)) { this.typeArgsOnly(node.args, ctx); return { c: "undefined", t: T.error }; }
      if (recv.kind === "type") { staticOnly = true; recvType = recv.t; }
      else {
        recvType = resolveFree(recv.t);
        if (recvType.tag === "prim") return this.err(`${recvType.name} cannot be dereferenced`, node.np, node.np + name.length);
        if (recvType.tag === "null") return this.err("<nulltype> cannot be dereferenced", node.np);
      }
      candidates = TY.findMethods(recvType.tag === "array" ? OBJECT() : recvType, name);
      if (recvType.tag === "array" && name === "clone" && !node.args.length) {
        return { c: `$rt.aclone(${recv.c})`, t: recvType };
      }
    }
    if (!candidates.length) {
      const where = recv && recv.local ? `variable ${recv.local.name} of type ${typeStr(recvType)}` : recv && recv.kind === "type" ? `class ${typeStr(recvType)}` : `class ${typeStr(recvType)}`;
      this.typeArgsOnly(node.args, ctx);
      return this.err(`cannot find symbol\n  symbol:   method ${name}(${this.argTypesStr(node.args, ctx)})\n  location: ${where}`, node.np, node.np + name.length);
    }
    const targs = node.targs && !(node.targs.length === 1 && node.targs[0].k === "Diamond") ? node.targs.map((a) => this.resolveTypeArg(a, ctx)) : null;
    const sel = this.selectMethod(candidates, node.args, ctx, node, target, name, false, null, targs);
    if (!sel) return { c: "undefined", t: T.error };
    const m = sel.m;
    let retT = sel.ret;
    // static/instance checks
    if (staticOnly && !m.isStatic) return this.err(`non-static method ${name}(${m.params.map(typeStr).join(",")}) cannot be referenced from a static context`, node.np, node.np + name.length);
    let code;
    const args = sel.argCode.join(", ");
    if (m.isStatic) {
      code = `${this.classRef(m.owner)}.${m.jsName}(${args})`;
      if (recv && recv.kind !== "type") code = `(${recv.c}, ${code})`;
    } else if (isSuper) {
      if (m.isAbstract) return this.err(`abstract method ${name}(${m.params.map(typeStr).join(",")}) in ${m.owner.name} cannot be accessed directly`, node.np);
      code = m.owner.isLib && m.owner.qname === "java.lang.Object" ? `$rt.JObject.prototype.${m.jsName}.call(this${args ? ", " + args : ""})` : `super.${m.jsName}(${args})`;
    } else if (!node.obj) {
      const inst = this.instanceChain(hops, ctx, node, name + "()");
      if (inst === null) return { c: "undefined", t: T.error };
      code = `${inst}.${m.jsName}(${args})`;
    } else {
      code = `${recv.c}.${m.jsName}(${args})`;
    }
    // erasure-based unchecked conversion for raw receivers
    return { c: code, t: retT, method: m };
  };

  P.typeArgsOnly = function (args, ctx) { for (const a of args) if (!["Lambda", "MethodRef"].includes(a.k)) this.expr(a, ctx); };
  P.argTypesStr = function (args, ctx) {
    const saved = this.diags.length;
    const s = args.map((a) => (["Lambda", "MethodRef"].includes(a.k) ? (a.k === "Lambda" ? "(" + a.params.map(() => "...").join(",") + ")->{ }" : "<method reference>") : typeStr(this.expr(a, ctx).t))).join(",");
    this.diags.length = Math.min(this.diags.length, saved + 1);
    return s;
  };

  // overload resolution + inference; returns {m, argCode, ret, map}
  P.selectMethod = function (cands, args, ctx, node, target, name, isCtor = false, classMapOverride = null, explicitTargs = null) {
    // 1. attribute standalone args (lambdas / method refs / generic calls are deferred)
    const pre = args.map((a) => this.preArg(a, ctx));
    const tries = [];
    for (const phase of [1, 2, 3]) {
      const ok = [];
      for (const c of cands) {
        const res = this.applicable(c, pre, args, phase, ctx, classMapOverride, explicitTargs);
        if (res) ok.push(res);
      }
      if (ok.length) { tries.push(...ok); break; }
    }
    if (!tries.length) {
      const sig = pre.map((p, i) => (p.poly ? (args[i].k === "Lambda" ? "lambda" : "method reference") : typeStr(p.r.t))).join(",");
      if (cands.length === 1) {
        const c = cands[0];
        const fp = c.m.params.map((p) => typeStr(TY.subst(p, c.map))).join(",");
        const what = isCtor ? `constructor ${c.m.owner.name} in class ${c.m.owner.name}` : `method ${name} in ${c.m.owner.isInterface ? "interface" : "class"} ${typeStr(c.owner)}`;
        let reason = "actual and formal argument lists differ in length";
        if (c.m.params.length === args.length || c.m.varargs) {
          const bad = pre.findIndex((p, i) => !p.poly && c.m.params[i] && !convertibleLenient(p.r.t, TY.subst(c.m.params[i], c.map), 2, p.r.cv));
          if (bad >= 0) reason = `argument mismatch; ${lossy(pre[bad].r.t, TY.subst(c.m.params[bad], c.map)) ? "possible lossy conversion from " + typeStr(pre[bad].r.t) + " to " + typeStr(TY.subst(c.m.params[bad], c.map)) : typeStr(pre[bad].r.t) + " cannot be converted to " + typeStr(TY.subst(c.m.params[bad], c.map))}`;
          else reason = "argument mismatch";
        }
        this.err(`${what} cannot be applied to given types;\n  required: ${fp || "no arguments"}\n  found:    ${sig || "no arguments"}\n  reason: ${reason}`, node.np ?? node.p, (node.np ?? node.p) + (name ? name.length : 3));
      } else {
        this.err(`no suitable ${isCtor ? "constructor" : "method"} found for ${name}(${sig})`, node.np ?? node.p, (node.np ?? node.p) + (name ? name.length : 3));
      }
      return null;
    }
    let best = tries[0];
    if (tries.length > 1) {
      const better = (a, b) => {
        // a more specific than b
        const n = Math.max(a.params.length, b.params.length);
        for (let i = 0; i < args.length && i < n; i++) {
          const pa = a.paramAt(i), pb = b.paramAt(i);
          if (pa.tag === "prim" && pb.tag === "prim") { if (!TY.primWidens(pa, pb)) return false; continue; }
          if (pa.tag === "prim" && pb.tag !== "prim") { if (!pre[i].poly && pre[i].r.t.tag === "prim") continue; return false; }
          if (pb.tag === "prim" && pa.tag !== "prim") { if (!pre[i].poly && pre[i].r.t.tag !== "prim") continue; return false; }
          if (!TY.isSubtype(TY.erasure(pa), TY.erasure(pb)) && !TY.isSubtype(pa, pb)) {
            // functional interfaces: prefer the one whose descriptor fits the lambda (by arity already) \u2014 treat equal
            if (pre[i].poly) continue;
            return false;
          }
        }
        return true;
      };
      const maximal = tries.filter((a) => tries.every((b) => a === b || better(a, b)));
      if (maximal.length >= 1) best = maximal[0];
      else {
        // prefer non-generic / declared in subclass
        const first = tries[0];
        const sig = pre.map((p) => (p.poly ? "lambda" : typeStr(p.r.t))).join(",");
        if (!pre.some((p) => !p.poly && TY.isErr(p.r.t))) this.err(`reference to ${name} is ambiguous\n  both ${tries[0].m.name}(${tries[0].m.params.map(typeStr).join(",")}) and ${tries[1].m.name}(${tries[1].m.params.map(typeStr).join(",")}) match`, node.np ?? node.p);
        void first; void sig;
        best = tries[0];
      }
    }
    return this.finishCall(best, pre, args, ctx, node, target);
  };

  P.preArg = function (a, ctx) {
    const inner = a.k === "Paren" ? a.expr : a;
    if (inner.k === "Lambda") return { poly: true, kind: "lambda", arity: inner.params.length, explicit: inner.params.every((p) => p.type), node: inner };
    if (inner.k === "MethodRef") return { poly: true, kind: "mref", node: inner };
    if (inner.k === "Cond" && (isPolyNode(inner.a) || isPolyNode(inner.b))) return { poly: true, kind: "cond", node: inner };
    if (inner.k === "SwitchExpr") return { poly: true, kind: "switch", node: inner };
    if (inner.k === "ArrayInit") return { poly: true, kind: "arrinit", node: inner };
    const savedLight = ctx.light;
    const generic = inner.k === "Call" || (inner.k === "New" && inner.type.args.length === 1 && inner.type.args[0].k === "Diamond");
    if (!generic) {
      const r = this.expr(a, ctx);
      return { poly: false, r, node: a, refine: false };
    }
    // speculative typing: generic calls may need the parameter type as a target to type their lambdas
    const savedDiags = this.diags.length;
    ctx.light = true;
    let r;
    try { r = this.expr(a, ctx); } finally { ctx.light = savedLight; }
    const refine = hasFree(r.t) || r.lightSkipped;
    if (refine) this.diags.length = savedDiags;
    return { poly: false, r, node: a, refine };
  };

  P.applicable = function (c, pre, args, phase, ctx, classMapOverride, explicitTargs) {
    const m = c.m;
    const n = args.length;
    const np = m.params.length;
    if (phase < 3 && np !== n) return null;
    if (phase === 3 && (!m.varargs || n < np - 1)) return null;
    const classMap = classMapOverride || c.map;
    const vars = new Set(m.tparams);
    const map = new Map();
    if (explicitTargs && m.tparams.length) {
      if (explicitTargs.length !== m.tparams.length) return null;
      m.tparams.forEach((tv, i) => map.set(tv, explicitTargs[i].tag === "wild" ? explicitTargs[i].bound || OBJECT() : explicitTargs[i]));
    }
    // fresh inference variables
    const tmap = new Map();
    for (const tv of m.tparams) tmap.set(tv, tv);
    const paramAt = (i) => {
      if (phase === 3 && i >= np - 1) return TY.subst(m.params[np - 1], classMap).elem;
      return TY.subst(m.params[i], classMap);
    };
    // inference from standalone args
    for (let i = 0; i < n; i++) {
      if (pre[i].poly) continue;
      unify(paramAt(i), pre[i].r.t, vars, map);
    }
    const subAll = (t) => TY.subst(TY.subst(t, classMap), map);
    const fpAt = (i) => {
      let t = paramAt(i);
      t = TY.subst(t, map);
      return t;
    };
    for (let i = 0; i < n; i++) {
      const p = pre[i];
      let ft = fpAt(i);
      // remaining inference vars in parameter types are free
      if (m.tparams.length) ft = freeIn(ft, vars, map);
      if (p.poly) {
        if (p.kind === "lambda") {
          const sam = TY.functionalSig(resolveWildTop(ft));
          if (!sam) return null;
          if (sam.params.length !== p.arity) return null;
          // void-compatibility: expression lambdas with a non-void SAM need a value
          if (sam.ret.tag === "void" && p.node.body.k !== "Block" && !isStatementExprNode(p.node.body)) return null;
          if (sam.ret.tag !== "void" && p.node.body.k === "Block" && !blockReturnsValue(p.node.body)) return null;
          if (p.explicit) {
            // explicit types must match
            const ok = p.node.params.every((pp, k) => {
              const t = this.resolveType(pp.type, ctx);
              const st = resolveWildTop(sam.params[k]);
              return TY.isErr(t) || hasFree(st) || TY.sameType(t, st) || (st.tag === "tvar");
            });
            if (!ok) return null;
          }
        } else if (p.kind === "mref") {
          if (!TY.functionalSig(resolveWildTop(ft))) return null;
          if (!this.mrefPotentiallyCompatible(p.node, TY.functionalSig(resolveWildTop(ft)), ctx)) return null;
        } else if (p.kind === "arrinit") return null;
        continue;
      }
      const at = p.r.t;
      if (TY.isErr(at)) continue;
      if (!convertibleLenient(at, ft, phase === 1 ? 1 : 2, undefined)) return null;
    }
    return { m, map, classMap, phase, params: m.params, paramAt: (i) => subAll(paramAt(i)), vars, owner: c.owner, cand: c };
  };

  P.mrefPotentiallyCompatible = function (node, sam, ctx) {
    if (!sam) return false;
    const n = sam.params.length;
    if (node.name === "new") return true;
    const tgt = node.target;
    let tr;
    if (tgt.k === "TypeExpr") return true;
    if (tgt.k === "Super" || tgt.k === "This") return true;
    const saved = this.diags.length;
    tr = this.expr(tgt, ctx);
    this.diags.length = saved;
    if (TY.isErr(tr.t)) return true;
    const t = tr.kind === "type" ? tr.t : resolveFree(tr.t);
    const ms = TY.findMethods(t.tag === "array" ? OBJECT() : t, node.name);
    if (tr.kind === "type") return ms.some((r) => (r.m.isStatic && (r.m.params.length === n || r.m.varargs)) || (!r.m.isStatic && r.m.params.length === n - 1));
    return ms.some((r) => r.m.params.length === n || r.m.varargs);
  };

  P.finishCall = function (sel, pre, args, ctx, node, target) {
    const m = sel.m;
    const map = sel.map;
    const vars = sel.vars;
    const classMap = sel.classMap;
    // target typing for the return type
    const retFormal = TY.subst(m.ret, classMap);
    if (target && m.tparams.length && !TY.isErr(target) && target.tag !== "void") unify(retFormal, target.tag === "prim" ? TY.boxType(target) : target, vars, map);
    // poly args in order; re-run inference after each
    const argCode = new Array(args.length);
    const n = args.length;
    const np = m.params.length;
    const varargsPhase = sel.phase === 3;
    const paramFormal = (i) => (varargsPhase && i >= np - 1 ? TY.subst(m.params[np - 1], classMap).elem : TY.subst(m.params[i], classMap));
    // first: refine generic-call args whose type has free vars, using param types as targets
    for (let i = 0; i < n; i++) {
      const p = pre[i];
      if (p.poly || !p.refine) continue;
      const ft = TY.subst(paramFormal(i), map);
      const r2 = this.expr(args[i], ctx, freeIn(ft, vars, map, true));
      p.r = r2;
      unify(paramFormal(i), r2.t, vars, map);
    }
    // exact method references and explicitly typed lambdas constrain inference variables (like javac)
    for (let i = 0; i < n; i++) {
      const p = pre[i];
      if (!p.poly) continue;
      const formal = resolveWildTop(paramFormal(i));
      const samF = TY.functionalSig(formal);
      if (!samF) continue;
      if (p.kind === "mref") {
        const ex = this.exactMref(p.node, ctx, samF, vars, map);
        if (ex && ex.params.length === samF.params.length) {
          samF.params.forEach((fp, k) => unify(resolveWildParam(fp), ex.params[k], vars, map));
          if (ex.ret && ex.ret.tag !== "void") unify(samF.ret.tag === "wild" ? samF.ret.bound || OBJECT() : samF.ret, ex.ret, vars, map);
        }
      } else if (p.kind === "lambda" && p.explicit) {
        p.node.params.forEach((pp, k) => { if (samF.params[k]) unify(resolveWildParam(samF.params[k]), this.resolveType(pp.type, ctx), vars, map); });
      }
    }
    let skipped = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const p = pre[i];
        if (!p.poly || p.done) continue;
        let ft = TY.subst(paramFormal(i), map);
        const sam = TY.functionalSig(resolveWildTop(ft));
        // lambda params must be known (no inference vars) unless this is the last pass
        if (pass === 0 && sam && p.kind === "lambda" && !p.explicit && sam.params.some((x) => mentions(x, vars, map))) continue;
        if (ctx.light && sam && (p.kind === "lambda" || p.kind === "mref") && sam.params.some((x) => mentions(x, vars, map))) {
          // speculative pass: leave it for the targeted pass
          p.r = { c: "undefined", t: ft };
          p.done = true;
          skipped = true;
          continue;
        }
        ft = resolveWildTop(freeIn(ft, vars, map, true));
        let r;
        if (p.kind === "lambda") r = this.lambdaExpr(p.node, ft, ctx, { inferRet: mentions(sam ? sam.ret : T.void, vars, map) });
        else if (p.kind === "mref") r = this.methodRefExpr(p.node, ft, ctx, { inferRet: true });
        else r = this.expr(p.node, ctx, ft);
        p.r = r;
        p.done = true;
        // bind inference vars from the lambda's body type
        if (sam && r.bodyType && !TY.isErr(r.bodyType)) {
          const samF = TY.functionalSig(resolveWildTop(TY.subst(paramFormal(i), map)));
          if (samF) {
            const rawSam = rawSamRet(paramFormal(i));
            if (rawSam) unify(rawSam, r.bodyType.tag === "void" ? r.bodyType : r.bodyType, vars, map);
          }
        }
      }
    }
    // remaining unresolved vars
    const finalMap = new Map(map);
    for (const tv of vars) {
      if (!finalMap.has(tv)) finalMap.set(tv, target ? (tv.bounds[0] && !mentions(tv.bounds[0], vars, map) ? tv.bounds[0] : OBJECT()) : freeVar(tv));
    }
    // bounds check (T extends Comparable<? super T>) for common cases
    for (const tv of m.tparams) {
      const actual = finalMap.get(tv);
      if (!actual || actual.free || TY.isErr(actual)) continue;
      for (const b of tv.bounds) {
        const bb = TY.subst(b, finalMap);
        if (hasFree(bb)) continue;
        if (!lenientSub(actual, bb) && !(bb.tag === "class" && bb.sym.qname === "java.lang.Comparable" && TY.asSuper(actual, bb.sym))) {
          this.err(`incompatible types: inference variable ${tv.name} has incompatible bounds\n    upper bounds: ${typeStr(bb)}\n    lower bounds: ${typeStr(actual)}`, node.np ?? node.p, (node.np ?? node.p) + (m.name.length || 3));
        }
      }
    }
    // generate arg code with conversions
    for (let i = 0; i < n; i++) {
      const ft = resolveFree(TY.subst(TY.subst(paramFormal(i), map), finalMap));
      const p = pre[i];
      if (p.poly) { argCode[i] = p.r.c; continue; }
      argCode[i] = this.coerce(p.r, ft.tag === "wild" ? (ft.bound || OBJECT()) : ft, args[i], ctx, false, true);
    }
    let finalArgs = argCode;
    if (varargsPhase) {
      const vt = TY.subst(TY.subst(TY.subst(m.params[np - 1], classMap), map), finalMap);
      const fixed = argCode.slice(0, np - 1);
      const rest = argCode.slice(np - 1);
      finalArgs = fixed.concat([this.arrayLiteral(resolveFree(vt), rest)]);
    }
    let ret = TY.subst(TY.subst(retFormal, map), finalMap);
    if (sel.cand && sel.cand.owner && sel.cand.owner.tag === "class" && sel.cand.owner.sym.tparams.length && !sel.cand.owner.args.length && !m.isStatic) ret = TY.erasure(ret); // raw receiver
    if (ret.tag === "wild") ret = ret.bound && !ret.sup ? ret.bound : OBJECT();
    ret = captureTop(ret);
    return { m, argCode: finalArgs, ret, map: finalMap, lightSkipped: skipped };
  };

  // parameter/return types of an exact method reference (one candidate method), else null
  P.exactMref = function (node, ctx, sam, vars, imap) {
    const tgt = node.target;
    const saved = this.diags.length;
    try {
      if (node.name === "new") {
        if (tgt.k === "TypeExpr") return tgt.type.dims ? { params: [T.int], ret: this.resolveType(tgt.type, ctx) } : null;
        const tn = exprToTypeNode(tgt);
        const cs = tn && this.lookupClassName(tn.name, ctx);
        if (!cs || cs.ctors.length !== 1 || cs.tparams.length) return null;
        return { params: cs.ctors[0].params, ret: classType(cs) };
      }
      if (tgt.k === "Super" || tgt.k === "This") return null;
      const tr = tgt.k === "TypeExpr" ? { kind: "type", t: this.resolveType(tgt.type, ctx) } : this.expr(tgt, ctx);
      if (TY.isErr(tr.t) || tr.t.tag === "prim") return null;
      let t = tr.kind === "type" ? tr.t : resolveFree(tr.t);
      // raw ReferenceType: search the parameterization found in the first descriptor parameter (JLS 15.13.1)
      if (tr.kind === "type" && t.tag === "class" && t.sym.tparams.length && !t.args.length && sam && sam.params.length) {
        const p0 = resolveWildParam(sam.params[0]);
        const sup = p0 && (p0.tag === "class" || p0.tag === "tvar") ? TY.asSuper(p0, t.sym) : null;
        if (sup && sup.args.length && !hasFree(sup) && !(vars && mentions(sup, vars, imap || new Map()))) t = sup;
      }
      const ms = TY.findMethods(t.tag === "array" ? OBJECT() : t, node.name);
      if (ms.length !== 1 || ms[0].m.tparams.length || ms[0].m.varargs) return null;
      const m = ms[0].m;
      const params = m.params.map((p) => TY.subst(p, ms[0].map));
      const ret = TY.subst(m.ret, ms[0].map);
      if (tr.kind === "type" && !m.isStatic) return { params: [t].concat(params), ret };
      return { params, ret };
    } finally {
      this.diags.length = saved;
    }
  };

  P.arrayLiteral = function (arrT, codes) {
    const desc = arrDesc(arrT);
    return `$rt.al(${JSON.stringify(desc)}, [${codes.join(", ")}])`;
  };

  // ------------------------------------------------------------------ object creation
  P.resolveCtor = function (ct, args, ctx, node, isExplicit) {
    const sym = ct.sym;
    const cands = sym.ctors.map((m) => ({ m, map: TY.bindings(ct), owner: ct }));
    if (!cands.length) { this.err(`cannot find symbol: constructor ${sym.name}`, node); return null; }
    return this.selectMethod(cands, args || [], ctx, node, null, sym.name, true);
  };

  P.newExpr = function (node, ctx, target) {
    let t = this.resolveType(node.type, ctx, true);
    if (TY.isErr(t)) { this.typeArgsOnly(node.args, ctx); return { c: "undefined", t: T.error }; }
    if (t.tag !== "class") return this.err("unexpected type", node.type);
    const sym = t.sym;
    let classMap = null;
    if (t.diamond) {
      // infer type arguments: from the target first, then from the selected constructor's arguments
      const vars = new Set(sym.tparams);
      const map = new Map();
      if (target && target.tag === "class") {
        const sup = TY.asSuper(sym.thisType(), target.sym);
        if (sup) sup.args.forEach((a, i) => { if (target.args[i]) unify(a, target.args[i].tag === "wild" ? (target.args[i].bound || OBJECT()) : target.args[i], vars, map); });
      }
      if (!node.body && !sym.isAbstract && sym.ctors.length) {
        const ident = new Map(sym.tparams.map((tv) => [tv, map.get(tv) || tv]));
        const cands = sym.ctors.map((m) => ({ m: { ...m, tparams: m.tparams.concat(sym.tparams.filter((tv) => !map.has(tv))) }, map: ident, owner: sym.thisType(), real: m }));
        const sel = this.selectMethod(cands, node.args, ctx, node.type, target ? sym.thisType() : null, sym.name, true, ident);
        if (!sel) return { c: "undefined", t: T.error };
        const args = sym.tparams.map((tv) => {
          const a = map.get(tv) || sel.map.get(tv);
          return a ? (a.tag === "wild" ? a.bound || OBJECT() : a) : target ? tv.bounds[0] || OBJECT() : freeVar(tv);
        });
        t = classType(sym, args);
        let outerD = [];
        if (!sym.isStatic && !sym.isLib) {
          const oi = node.outer ? this.expr(node.outer, ctx).c : this.outerInstanceFor(sym, ctx, node);
          if (oi === null) return { c: "undefined", t: T.error };
          outerD = [oi];
        }
        if (sym.isLib) this.libUsed.add(sym);
        return { c: `new ${this.classRef(sym)}().${sel.m.jsName}(${outerD.concat(sel.argCode).join(", ")})`, t };
      }
      const args = sym.tparams.map((tv) => map.get(tv) || (target ? (tv.bounds[0] || OBJECT()) : freeVar(tv)));
      t = classType(sym, args.map((a) => (a.tag === "wild" ? a.bound || OBJECT() : a)));
      if (node.body) t = classType(sym, t.args.map(resolveFree));
      classMap = TY.bindings(t);
    }
    if (node.body) return this.anonClassExpr(node, t, ctx, target);
    if (sym.isAbstract) return this.err(`${sym.name} is abstract; cannot be instantiated`, node.type);
    if (sym.kind === "enum") return this.err("enum classes may not be instantiated", node.type);
    const cands = sym.ctors.map((m) => ({ m, map: classMap || TY.bindings(t), owner: t }));
    if (!cands.length) return this.err(`${sym.name} cannot be instantiated`, node.type);
    const sel = this.selectMethod(cands, node.args, ctx, node.type, null, sym.name, true, classMap || TY.bindings(t));
    if (!sel) return { c: "undefined", t };
    let outer = [];
    if (!sym.isStatic && !sym.isLib) {
      if (node.outer) { const o = this.expr(node.outer, ctx); outer = [o.c]; }
      else {
        const oi = this.outerInstanceFor(sym, ctx, node);
        if (oi === null) return { c: "undefined", t: T.error };
        outer = [oi];
      }
    }
    if (sym.isLib) this.libUsed.add(sym);
    return { c: `new ${this.classRef(sym)}().${sel.m.jsName}(${outer.concat(sel.argCode).join(", ")})`, t };
  };

  P.outerInstanceFor = function (sym, ctx, node) {
    const want = sym.isLocal ? sym.outer : sym.outer;
    if (!want) return "null";
    const hops = [];
    for (let s = ctx.cls; s; s = s.outer) {
      if (s === want || TY.isSubClass(s, want)) {
        if (ctx.isStatic && !hops.length) { this.err(`non-static variable this cannot be referenced from a static context`, node.p, node.e); return null; }
        const inst = this.instanceChain(hops, ctx, node, "this");
        return inst;
      }
      hops.push(s);
    }
    this.err(`an enclosing instance that contains ${sym.qname} is required`, node.p, node.e);
    return null;
  };

  P.anonClassExpr = function (node, baseT, ctx, target) {
    if (!node._anon) {
      const owner = ctx.cls;
      const top = topLevelOf(owner);
      const n = (this.anonCount.get(top.qname) || 0) + 1;
      this.anonCount.set(top.qname, n);
      const decl = { k: "Class", kind: "class", name: "", mods: new Set(["final"]), tparams: [], ext: null, impls: [], members: node.body, comps: [], consts: [], p: node.p, np: node.type.p, anon: true, anonName: `${top.qname}$${n}`, anonBase: baseT };
      const sym = this.enterClass(decl, ctx.cls, ctx.scope, ctx);
      sym.isStatic = ctx.isStatic;
      sym.localCtx = ctx;
      sym.outer = ctx.cls;
      sym.localDA = new Set(ctx.da);
      node._anon = sym;
      this.resolveSupers(sym);
      const nested = this.order.slice(this.order.indexOf(sym));
      for (const s of nested) this.resolveSupers(s);
      for (const s of nested) this.resolveMembers(s);
      // anonymous constructor forwards args to the superclass constructor
      const supT = sym.superclass;
      let ctorSel = null;
      if (baseT.sym.isInterface) {
        if (node.args.length) this.err("anonymous class implements interface; cannot have arguments", node);
      } else {
        ctorSel = this.resolveCtor(supT, node.args, ctx, node.type);
      }
      const c0 = sym.ctors[0];
      c0.params = [];
      c0.anonArgs = ctorSel ? { ctor: ctorSel.m, code: ctorSel.argCode.map((_, i) => `$a${i}`) } : null;
      node._anonArgs = ctorSel ? ctorSel.argCode : [];
      for (const s of nested) this.assignJsNames(s);
      const saved = ctx.fnDepth;
      const code = nested.map((s) => this.genClass(s) + "\n" + (s.clinit || "")).join("\n");
      ctx.fnDepth = saved;
      for (const s of nested) { this.order.splice(this.order.indexOf(s), 1); }
      node._anonCode = code;
    }
    const sym = node._anon;
    const outer = sym.isStatic ? [] : ["this"];
    const argc = node._anonArgs || [];
    const ctor = sym.ctors[0];
    void target;
    return { c: `new ((() => { ${node._anonCode}\nreturn ${sym.jsName}; })())().${ctor.jsName}(${outer.concat(argc).join(", ")})`, t: baseT };
  };

  P.newArrayExpr = function (node, ctx) {
    const elem = this.resolveType(node.elem, ctx);
    if (TY.isErr(elem)) return { c: "undefined", t: T.error };
    if (elem.tag === "class" && elem.args.length && node.elem.args.length && node.elem.args[0].k !== "Wild") return this.err("generic array creation", node);
    const total = node.dims.length + node.extra;
    const t = arrayOf(elem, total);
    if (node.init) return { c: this.arrayInit(node.init, t, ctx), t };
    const dims = node.dims.map((d) => {
      const r = this.expr(d, ctx);
      const p = numPrim(r.t);
      if (!TY.isErr(r.t) && (!p || !["byte", "short", "char", "int"].includes(p.name))) {
        this.err(p && p.name === "long" ? "incompatible types: possible lossy conversion from long to int" : `incompatible types: ${typeStr(r.t)} cannot be converted to int`, d);
      }
      return this.num(r, T.int);
    });
    return { c: `$rt.na(${JSON.stringify(arrDesc(t))}, [${dims.join(", ")}])`, t };
  };

  P.arrayInit = function (init, t, ctx) {
    const elemT = t.elem;
    const codes = init.elems.map((e) => {
      if (e.k === "ArrayInit") {
        if (elemT.tag !== "array") { this.err(`illegal initializer for ${typeStr(elemT)}`, e); return "null"; }
        return this.arrayInit(e, elemT, ctx);
      }
      const r = this.expr(e, ctx, elemT);
      return this.coerce(r, elemT, e, ctx, true);
    });
    return `$rt.al(${JSON.stringify(arrDesc(t))}, [${codes.join(", ")}])`;
  };

  P.indexExpr = function (node, ctx) {
    const a = this.expr(node.arr, ctx);
    const i = this.expr(node.index, ctx);
    if (TY.isErr(a.t)) return { c: "undefined", t: T.error };
    if (a.t.tag !== "array") return this.err(`array required, but ${typeStr(a.t)} found`, node.arr);
    const ip = numPrim(i.t);
    if (!TY.isErr(i.t) && (!ip || !["byte", "short", "char", "int"].includes(ip.name))) this.err(ip && ip.name === "long" ? "incompatible types: possible lossy conversion from long to int" : `incompatible types: ${typeStr(i.t)} cannot be converted to int`, node.index);
    const ic = this.num(i, T.int);
    return { c: `$rt.ai(${a.c}, ${ic})`, t: a.t.elem, arrCode: a.c, idxCode: ic, lval: true, isIndex: true };
  };

  // ------------------------------------------------------------------ conversions
  P.num = function (r, to) {
    // numeric value of r converted (unbox + widen) to primitive `to`
    let c = r.c, t = r.t;
    if (TY.isErr(t)) return c;
    if (t.tag !== "prim") { const u = TY.unboxedPrim(t); if (!u) return c; c = `(${c}).v`; t = u; }
    return primConv(c, t, to);
  };

  P.coerce = function (r, to, node, ctx, assignCtx = false, quiet = false) {
    if (!r || TY.isErr(r.t) || TY.isErr(to) || !to) return r ? r.c : "undefined";
    if (to.tag === "void") return r.c;
    let from = r.t;
    if (hasFree(from) || hasFree(to)) {
      if (!convertibleLenient(from, to, 2, r.cv)) this.incompatible(from, to, node);
      return conv(r.c, from, to);
    }
    if (from.tag === "void") { this.err("incompatible types: void cannot be converted to " + typeStr(to), node); return r.c; }
    if (!TY.convertible(from, to, 2, assignCtx ? r.cv : undefined)) { this.incompatible(from, to, node); return r.c; }
    void quiet; void ctx;
    return conv(r.c, from, to);
  };

  P.incompatible = function (from, to, node) {
    if (lossy(from, to)) this.err(`incompatible types: possible lossy conversion from ${typeStr(from)} to ${typeStr(to)}`, node);
    else if (from.tag === "null" && to.tag === "prim") this.err(`incompatible types: <null> cannot be converted to ${typeStr(to)}`, node);
    else this.err(`incompatible types: ${typeStr(from)} cannot be converted to ${typeStr(to)}`, node);
  };

  P.castConst = function (cv, from, to) {
    if (cv === undefined) return undefined;
    if (to.tag === "class" && TY.isString(to)) return typeof cv === "string" ? cv : undefined;
    if (to.tag !== "prim") return undefined;
    return castConstVal(cv, from.tag === "prim" ? from : TY.unboxedPrim(from) || from, to);
  };

  // ------------------------------------------------------------------ operators
  P.unaryExpr = function (node, ctx) {
    const r = this.expr(node.expr, ctx);
    if (TY.isErr(r.t)) return r;
    const op = node.op;
    if (op === "!") {
      if (!isBoolT(r.t)) return this.err(`bad operand type ${typeStr(r.t)} for unary operator '!'`, node);
      const c = r.t.tag === "prim" ? r.c : `(${r.c}).v`;
      return { c: `(!${c})`, t: T.boolean, cv: r.cv !== undefined ? !r.cv : undefined, bindT: r.bindF, bindF: r.bindT };
    }
    const p = numPrim(r.t);
    if (!p || (op === "~" && !TY.isIntegralPrim(p))) return this.err(`bad operand type ${typeStr(r.t)} for unary operator '${op}'`, node);
    const pt = promote1(p);
    const v = this.num(r, pt);
    let c, cv;
    if (op === "+") { c = v; cv = r.cv !== undefined ? castConstVal(r.cv, p, pt) : undefined; }
    else if (op === "-") {
      if (pt.name === "int") c = `(-(${v}) | 0)`;
      else if (pt.name === "long") c = `BigInt.asIntN(64, -(${v}))`;
      else if (pt.name === "float") c = `Math.fround(-(${v}))`;
      else c = `(-(${v}))`;
      if (r.cv !== undefined) { const x = castConstVal(r.cv, p, pt); cv = pt.name === "int" ? (-x | 0) : pt.name === "long" ? BigInt.asIntN(64, -x) : pt.name === "float" ? Math.fround(-x) : -x; }
    } else {
      if (pt.name === "int") c = `(~(${v}))`; else c = `BigInt.asIntN(64, ~(${v}))`;
      if (r.cv !== undefined) { const x = castConstVal(r.cv, p, pt); cv = pt.name === "int" ? ~x : BigInt.asIntN(64, ~x); }
    }
    return { c, t: pt, cv };
  };

  P.binaryExpr = function (node, ctx) {
    const op = node.op;
    if (op === "&&" || op === "||") {
      const l = this.expr(node.l, ctx);
      const r = this.withBindings(ctx, op === "&&" ? l.bindT : l.bindF, () => this.expr(node.r, ctx));
      const binds = op === "&&" ? { bindT: [...(l.bindT || []), ...(r.bindT || [])], bindF: [] } : { bindT: [], bindF: [...(l.bindF || []), ...(r.bindF || [])] };
      if (TY.isErr(l.t) || TY.isErr(r.t)) return { c: "false", t: T.boolean };
      if (!isBoolT(l.t) || !isBoolT(r.t)) return this.err(`bad operand types for binary operator '${op}'\n  first type:  ${typeStr(l.t)}\n  second type: ${typeStr(r.t)}`, node.opPos, node.opPos + op.length);
      const lc = l.t.tag === "prim" ? l.c : `(${l.c}).v`, rc = r.t.tag === "prim" ? r.c : `(${r.c}).v`;
      const cv = l.cv !== undefined && r.cv !== undefined ? (op === "&&" ? l.cv && r.cv : l.cv || r.cv) : undefined;
      return { c: `(${lc} ${op} ${rc})`, t: T.boolean, cv, ...binds };
    }
    // string concatenation (flattened)
    const l = this.expr(node.l, ctx);
    const r = this.expr(node.r, ctx);
    if (TY.isErr(l.t) || TY.isErr(r.t)) return { c: "undefined", t: T.error };
    if (op === "+" && (TY.isString(l.t) || TY.isString(r.t))) {
      if (l.t.tag === "void" || r.t.tag === "void") return this.err("'void' type not allowed here", l.t.tag === "void" ? node.l : node.r);
      const parts = [...(l.concat || [this.strPart(l)]), ...(r.concat || [this.strPart(r)])];
      let cv;
      if (l.cv !== undefined && r.cv !== undefined) cv = constStr(l.cv, l.t) + constStr(r.cv, r.t);
      if (cv !== undefined) return { c: this.lit(cv), t: STRING(), cv };
      return { c: `$rt.str(${parts.join(" + ")})`, t: STRING(), concat: parts };
    }
    const err = () => this.err(`bad operand types for binary operator '${op}'\n  first type:  ${typeStr(l.t)}\n  second type: ${typeStr(r.t)}`, node.opPos, node.opPos + op.length);
    if (op === "==" || op === "!=") return this.equality(node, l, r, op, err);
    if (op === "&" || op === "|" || op === "^") {
      if (isBoolT(l.t) && isBoolT(r.t)) {
        const lc = l.t.tag === "prim" ? l.c : `(${l.c}).v`, rc = r.t.tag === "prim" ? r.c : `(${r.c}).v`;
        const cv = l.cv !== undefined && r.cv !== undefined ? (op === "&" ? l.cv && r.cv : op === "|" ? l.cv || r.cv : l.cv !== r.cv) : undefined;
        if (op === "^") return { c: `(${lc} !== ${rc})`, t: T.boolean, cv };
        return { c: `!!(${lc} ${op} ${rc})`, t: T.boolean, cv };
      }
    }
    const lp = numPrim(l.t), rp = numPrim(r.t);
    if (!lp || !rp) return err();
    if (op === "<<" || op === ">>" || op === ">>>") {
      if (!TY.isIntegralPrim(lp) || !TY.isIntegralPrim(rp)) return err();
      const lt = promote1(lp), rt = promote1(rp);
      const a = this.num(l, lt), b = this.num(r, rt);
      const sh = rt.name === "long" ? `Number(BigInt.asUintN(6, ${b}))` : `(${b})`;
      let c;
      if (lt.name === "int") c = op === ">>>" ? `((${a}) >>> ${sh} | 0)` : `((${a}) ${op} ${sh})`;
      else {
        const s = rt.name === "long" ? `BigInt.asUintN(6, ${b})` : `BigInt((${b}) & 63)`;
        if (op === "<<") c = `BigInt.asIntN(64, (${a}) << ${s})`;
        else if (op === ">>") c = `((${a}) >> ${s})`;
        else c = `BigInt.asIntN(64, BigInt.asUintN(64, ${a}) >> ${s})`;
      }
      let cv;
      if (l.cv !== undefined && r.cv !== undefined) cv = foldShift(castConstVal(l.cv, lp, lt), castConstVal(r.cv, rp, rt), op, lt);
      return { c, t: lt, cv };
    }
    if (op === "&" || op === "|" || op === "^") {
      if (!TY.isIntegralPrim(lp) || !TY.isIntegralPrim(rp)) return err();
      const pt = promote2(lp, rp);
      const c = `((${this.num(l, pt)}) ${op} (${this.num(r, pt)}))`;
      let cv;
      if (l.cv !== undefined && r.cv !== undefined) { const a = castConstVal(l.cv, lp, pt), b = castConstVal(r.cv, rp, pt); cv = op === "&" ? a & b : op === "|" ? a | b : a ^ b; }
      return { c, t: pt, cv };
    }
    const pt = promote2(lp, rp);
    const a = this.num(l, pt), b = this.num(r, pt);
    if (["<", ">", "<=", ">="].includes(op)) {
      let cv;
      if (l.cv !== undefined && r.cv !== undefined) { const x = castConstVal(l.cv, lp, pt), y = castConstVal(r.cv, rp, pt); cv = op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y; }
      return { c: `((${a}) ${op} (${b}))`, t: T.boolean, cv };
    }
    let c;
    switch (pt.name) {
      case "int":
        c = op === "+" ? `((${a}) + (${b}) | 0)` : op === "-" ? `((${a}) - (${b}) | 0)` : op === "*" ? `Math.imul(${a}, ${b})` : op === "/" ? `$rt.idiv(${a}, ${b})` : `$rt.imod(${a}, ${b})`;
        break;
      case "long":
        c = op === "/" ? `$rt.ldiv(${a}, ${b})` : op === "%" ? `$rt.lmod(${a}, ${b})` : `BigInt.asIntN(64, (${a}) ${op} (${b}))`;
        break;
      case "float": c = `Math.fround((${a}) ${op} (${b}))`; break;
      default: c = `((${a}) ${op} (${b}))`;
    }
    let cv;
    if (l.cv !== undefined && r.cv !== undefined) cv = foldArith(castConstVal(l.cv, lp, pt), castConstVal(r.cv, rp, pt), op, pt);
    return { c, t: pt, cv };
  };

  P.strPart = function (r) {
    const t = r.t;
    if (TY.isString(t)) return `$rt.sv(${r.c})`;
    if (t.tag === "prim") {
      switch (t.name) {
        case "char": return `String.fromCharCode(${r.c})`;
        case "double": return `$rt.dstr(${r.c})`;
        case "float": return `$rt.fstr(${r.c})`;
        default: return `String(${r.c})`;
      }
    }
    if (t.tag === "null") return `"null"`;
    if (t.tag === "array" && t.elem.tag === "prim" && t.elem.name === "char") return `$rt.s(${r.c})`;
    return `$rt.s(${r.c})`;
  };

  P.equality = function (node, l, r, op, err) {
    const neg = op === "!=";
    const lp = primOf(l.t), rp = primOf(r.t);
    const lPrim = l.t.tag === "prim", rPrim = r.t.tag === "prim";
    // numeric / boolean comparison when at least one side is primitive
    if ((lPrim || rPrim) && lp && rp) {
      if ((lp.name === "boolean") !== (rp.name === "boolean")) return err();
      if (lp.name === "boolean") {
        const a = lPrim ? l.c : `(${l.c}).v`, b = rPrim ? r.c : `(${r.c}).v`;
        const cv = l.cv !== undefined && r.cv !== undefined ? (l.cv === r.cv) !== neg : undefined;
        return { c: `((${a}) ${neg ? "!==" : "==="} (${b}))`, t: T.boolean, cv };
      }
      const pt = promote2(lp, rp);
      const a = this.num(l, pt), b = this.num(r, pt);
      let cv;
      if (l.cv !== undefined && r.cv !== undefined) cv = (castConstVal(l.cv, lp, pt) === castConstVal(r.cv, rp, pt)) !== neg;
      return { c: `((${a}) ${neg ? "!==" : "==="} (${b}))`, t: T.boolean, cv };
    }
    if ((lPrim && r.t.tag === "null") || (rPrim && l.t.tag === "null")) return err();
    if (lPrim || rPrim) return err();
    // reference comparison
    if (!TY.isCastable(l.t, r.t) && !TY.isCastable(r.t, l.t) && l.t.tag !== "null" && r.t.tag !== "null") {
      return this.err(`incomparable types: ${typeStr(l.t)} and ${typeStr(r.t)}`, node.opPos, node.opPos + 2);
    }
    let cv;
    if (l.cv !== undefined && r.cv !== undefined && typeof l.cv === "string") cv = (l.cv === r.cv) !== neg;
    return { c: `(${l.c} ${neg ? "!==" : "==="} ${r.c})`, t: T.boolean, cv };
  };

  // ------------------------------------------------------------------ assignment
  P.lvalue = function (node, ctx) {
    const target = node.k === "Paren" ? node.expr : node;
    if (!["Name", "FieldAccess", "Index"].includes(target.k)) { this.err("unexpected type\n  required: variable\n  found:    value", node); return null; }
    if (target.k === "Name") {
      const v = ctx.scope.lookup(target.name);
      if (v) return { kind: "local", v, t: v.type, node: target };
    }
    const r = this.expr(target, ctx);
    if (TY.isErr(r.t)) return { kind: "error", t: T.error };
    if (r.kind === "type") { this.err("unexpected type\n  required: variable\n  found:    class", node); return null; }
    if (r.isIndex) return { kind: "index", r, t: r.t };
    if (r.field) {
      if (r.field.isFinal && !this.finalAssignOk(r.field, ctx, target)) this.err(`cannot assign a value to final variable ${r.field.name}`, target.np ?? target.p, target.e);
      return { kind: r.field.isStatic ? "static" : "field", r, t: r.t, field: r.field };
    }
    if (target.k === "FieldAccess" && r.t.tag === "prim" && target.name === "length") { this.err("cannot assign a value to final variable length", target.np, target.e); return null; }
    this.err("unexpected type\n  required: variable\n  found:    value", node);
    return null;
  };
  P.finalAssignOk = function (f, ctx) {
    return !f.isLib && f.owner === ctx.cls && ((ctx.isCtor && !f.isStatic) || (ctx.kind === "init" && ctx.isStatic === f.isStatic));
  };

  P.assignExpr = function (node, ctx, asStmt) {
    const lv = this.lvalue(node.target, ctx);
    if (!lv) { this.expr(node.value, ctx); return { c: "undefined", t: T.error }; }
    const t = lv.t;
    if (lv.kind === "local") this.noteAssign(lv.v, ctx, node, node.op !== "=");
    if (node.op === "=") {
      const r = node.value.k === "ArrayInit" ? this.err("illegal start of expression", node.value) : this.expr(node.value, ctx, t);
      const code = this.coerce(r, t, node.value, ctx, true);
      if (lv.kind === "local") { ctx.da.add(lv.v); return { c: `(${lv.v.js} = ${code})`, t }; }
      if (lv.kind === "error") return { c: "undefined", t: T.error };
      return { c: `(${this.storeTo(lv, ctx, () => code)})`, t };
    }
    // compound
    const bop = node.op.slice(0, -1);
    if (lv.kind === "local" && !ctx.da.has(lv.v) && !lv.v.param) this.err(`variable ${lv.v.name} might not have been initialized`, node.target);
    const rv = this.expr(node.value, ctx);
    if (TY.isErr(t) || TY.isErr(rv.t)) return { c: "undefined", t: T.error };
    const make = (cur) => {
      const left = { c: cur, t };
      if (bop === "+" && TY.isString(t)) return `$rt.str(${this.strPart(left)} + ${this.strPart(rv)})`;
      const fake = { k: "Binary", op: bop, l: { k: "$raw", r: left }, r: { k: "$raw", r: rv }, opPos: node.p, p: node.p, e: node.e };
      const res = this.binaryFromResults(fake, left, rv, ctx);
      if (TY.isErr(res.t)) return "undefined";
      // implicit narrowing cast back to the variable type
      return castCode(res.c, res.t, t, this);
    };
    if (lv.kind === "local") { return { c: `(${lv.v.js} = ${make(lv.v.js)})`, t }; }
    return { c: `(${this.storeTo(lv, ctx, make)})`, t };
  };

  // binaryExpr on already attributed operands (compound assignment)
  P.binaryFromResults = function (node, l, r, ctx) {
    const saved = this.expr0;
    const self = this;
    this.expr0 = function (n, c, t, s) { return n.k === "$raw" ? n.r : saved.call(self, n, c, t, s); };
    try { return this.binaryExpr(node, ctx); }
    finally { this.expr0 = saved; }
  };

  // emit code storing make(currentValueCode) into an lvalue; returns expression code
  P.storeTo = function (lv, ctx, make) {
    if (lv.kind === "static") { const ref = lv.r.c; return `${ref} = ${make(ref)}`; }
    if (lv.kind === "field") {
      const obj = lv.r.objCode;
      if (obj === "this" || /^this(\.\$o_\w+)*$/.test(obj)) { const ref = lv.r.c; return `${ref} = ${make(ref)}`; }
      const t1 = this.newTemp(ctx);
      const ref = `${t1}.${lv.field.jsName}`;
      return `${t1} = ${obj}, ${ref} = ${make(ref)}`;
    }
    if (lv.kind === "index") {
      const a = this.newTemp(ctx), i = this.newTemp(ctx);
      return `${a} = ${lv.r.arrCode}, ${i} = $rt.ix(${a}, ${lv.r.idxCode}), ${a}[${i}] = ${make(`${a}[${i}]`)}`;
    }
    return "undefined";
  };

  P.noteAssign = function (v, ctx, node, compound) {
    v.assigns++;
    if (compound) v.mutated = true;
    if (v.isFinal && (v.assigns > 1 || compound || ctx.da.has(v))) this.err(`cannot assign a value to final variable ${v.name}`, node.target ? node.target.p : node.p, node.target ? node.target.e : node.e);
    if (v.fnId !== undefined && v.fnId !== ctx.fnId) this.err(`local variables referenced from ${ctx.lambda ? "a lambda expression" : "an inner class"} must be final or effectively final`, node.target ? node.target.p : node.p, node.target ? node.target.e : node.e);
    else if (v.captured && (v.assigns > 1 || compound)) {
      const cap = ((ctx.root || ctx).captures || []).find((c) => c.v === v);
      if (cap) this.err(`local variables referenced from ${cap.inLambda ? "a lambda expression" : "an inner class"} must be final or effectively final`, cap.node.p, cap.node.e);
    }
  };

  P.incExpr = function (node, ctx, asStmt) {
    const lv = this.lvalue(node.expr, ctx);
    if (!lv) return { c: "undefined", t: T.error };
    const t = lv.t;
    if (TY.isErr(t)) return { c: "undefined", t: T.error };
    const p = numPrim(t);
    if (!p) return this.err(`bad operand type ${typeStr(t)} for unary operator '${node.op}'`, node);
    if (lv.kind === "local") {
      this.noteAssign(lv.v, ctx, node, true);
      if (!ctx.da.has(lv.v) && !lv.v.param) this.err(`variable ${lv.v.name} might not have been initialized`, node.expr);
    }
    const delta = node.op === "++" ? "+" : "-";
    const step = (cur) => {
      let v = t.tag === "prim" ? cur : `(${cur}).v`;
      let res;
      switch (p.name) {
        case "int": res = `((${v}) ${delta} 1 | 0)`; break;
        case "long": res = `BigInt.asIntN(64, (${v}) ${delta} 1n)`; break;
        case "char": res = `((${v}) ${delta} 1 & 65535)`; break;
        case "short": res = `(((${v}) ${delta} 1) << 16 >> 16)`; break;
        case "byte": res = `(((${v}) ${delta} 1) << 24 >> 24)`; break;
        case "float": res = `Math.fround((${v}) ${delta} 1)`; break;
        default: res = `((${v}) ${delta} 1)`;
      }
      return t.tag === "prim" ? res : `$rt.B.${BOXFN[p.name]}(${res})`;
    };
    const post = node.k === "PostInc" && !asStmt;
    if (lv.kind === "local") {
      const js = lv.v.js;
      if (!post) return { c: `(${js} = ${step(js)})`, t };
      const tmp = this.newTemp(ctx);
      return { c: `(${tmp} = ${js}, ${js} = ${step(js)}, ${tmp})`, t };
    }
    if (!post) return { c: `(${this.storeTo(lv, ctx, step)})`, t };
    const tmp = this.newTemp(ctx);
    return { c: `(${this.storeTo(lv, ctx, (cur) => `(${tmp} = ${cur}, ${step(tmp)})`)}, ${tmp})`, t };
  };

  // ------------------------------------------------------------------ conditional, cast, instanceof
  P.condExpr = function (node, ctx, target) {
    const c = this.expr(node.cond, ctx);
    const cc = this.requireBool(c, node.cond);
    const polyTarget = target && TY.isRef(target) && (isPolyNode(node.a) || isPolyNode(node.b) || node.a.k === "New" || node.b.k === "New");
    const a = this.withBindings(ctx, c.bindT, () => this.expr(node.a, ctx, polyTarget ? target : target));
    const b = this.withBindings(ctx, c.bindF, () => this.expr(node.b, ctx, polyTarget ? target : target));
    if (TY.isErr(a.t) || TY.isErr(b.t)) return { c: "undefined", t: T.error };
    let t;
    const ap = primOf(a.t), bp = primOf(b.t);
    if (TY.sameType(a.t, b.t) && !hasFree(a.t)) t = a.t;
    else if (ap && bp && ap.name === "boolean" && bp.name === "boolean") t = T.boolean;
    else if (ap && bp && ap.name !== "boolean" && bp.name !== "boolean" && (a.t.tag === "prim" || b.t.tag === "prim" || !target || !TY.isRef(target))) {
      // numeric conditional
      if ((["byte", "short", "char"].includes(ap.name) && bp.name === "int" && b.cv !== undefined && TY.convertible(T.int, ap, 1, b.cv))) t = ap;
      else if ((["byte", "short", "char"].includes(bp.name) && ap.name === "int" && a.cv !== undefined && TY.convertible(T.int, bp, 1, a.cv))) t = bp;
      else if ((ap.name === "byte" && bp.name === "short") || (ap.name === "short" && bp.name === "byte")) t = T.short;
      else t = ap.name === bp.name ? ap : promote2(ap, bp);
    } else if (a.t.tag === "null" && b.t.tag === "prim") t = TY.boxType(b.t);
    else if (b.t.tag === "null" && a.t.tag === "prim") t = TY.boxType(a.t);
    else if (target && TY.isRef(target)) t = target;
    else {
      const at = a.t.tag === "prim" ? TY.boxType(a.t) : a.t, bt = b.t.tag === "prim" ? TY.boxType(b.t) : b.t;
      if (at.tag === "null") t = bt; else if (bt.tag === "null") t = at;
      else if (lenientSub(at, bt)) t = bt; else if (lenientSub(bt, at)) t = at;
      else t = lub(at, bt);
    }
    let cv;
    if (c.cv !== undefined && a.cv !== undefined && b.cv !== undefined && (t.tag === "prim" || TY.isString(t))) cv = c.cv ? this.castConst(a.cv, a.t, t) : this.castConst(b.cv, b.t, t);
    const ac = this.coerce(a, t, node.a, ctx, true), bc = this.coerce(b, t, node.b, ctx, true);
    return { c: `(${cc} ? ${ac} : ${bc})`, t, cv };
  };

  P.castExpr = function (node, ctx) {
    const t = this.resolveType(node.type, ctx);
    const inner = node.expr.k === "Paren" ? node.expr.expr : node.expr;
    const r = (inner.k === "Lambda" || inner.k === "MethodRef") ? this.expr(node.expr, ctx, t) : this.expr(node.expr, ctx, t);
    if (TY.isErr(t) || TY.isErr(r.t)) return { c: "undefined", t: T.error };
    if (r.t.tag === "void") return this.err("incompatible types: void cannot be converted to " + typeStr(t), node);
    if (!TY.isCastable(r.t, t)) return this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to ${typeStr(t)}`, node);
    const cv = r.cv !== undefined && (t.tag === "prim" || TY.isString(t)) ? this.castConst(r.cv, r.t, t) : undefined;
    return { c: castCode(r.c, r.t, t, this), t, cv };
  };

  P.instanceOfExpr = function (node, ctx) {
    const r = this.expr(node.expr, ctx);
    const t = this.resolveType(node.type, ctx);
    if (TY.isErr(r.t) || TY.isErr(t)) return { c: "false", t: T.boolean };
    if (r.t.tag === "prim") return this.err(`unexpected type\n  required: reference\n  found:    ${r.t.name}`, node.expr);
    if (!TY.isCastable(r.t, t)) return this.err(`incompatible types: ${typeStr(r.t)} cannot be converted to ${typeStr(t)}`, node);
    const test = (x) => instTest(x, t, this);
    if (node.bind) {
      const tmp = this.newTemp(ctx);
      if (this.isLocalInMethod(ctx, node.bind)) this.err(`variable ${node.bind} is already defined in method`, node.bp, node.bp + node.bind.length);
      const v = { name: node.bind, type: t, js: this.newTemp(ctx), isFinal: false, assigns: 1, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, pos: node.bp, param: true };
      return { c: `(${test(`(${tmp} = ${r.c})`)} && (${v.js} = ${tmp}, true))`, t: T.boolean, bindT: [v], bindF: [] };
    }
    return { c: test(r.c), t: T.boolean };
  };

  // ------------------------------------------------------------------ lambdas & method references
  P.lambdaExpr = function (node, target, ctx, opts = {}) {
    const ft = resolveWildTop(target);
    const sam = TY.functionalSig(ft);
    if (!sam) return this.err(`incompatible types: ${typeStr(target)} is not a functional interface`, node);
    if (sam.params.length !== node.params.length) return this.err("incompatible types: incompatible parameter types in lambda expression", node);
    const lctx = Object.create(ctx);
    lctx.scope = new ctx.scope.constructor(ctx.scope, "lambda");
    lctx.temps = { n: 0 };
    lctx.fnDepth = (ctx.fnDepth || 0) + 1;
    lctx.fnId = ++this.fnSeq;
    lctx.da = new Set(ctx.da);
    lctx.jumpTargets = [];
    lctx.yieldTarget = null;
    lctx.root = ctx.root || ctx;
    const ret = sam.ret.tag === "wild" ? (sam.ret.bound || OBJECT()) : sam.ret;
    const inferRet = !!opts.inferRet || hasFree(ret);
    lctx.lambda = { ret: inferRet ? null : resolveFree(ret), inferRet, returns: [] };
    const params = node.params.map((p, i) => {
      let pt = resolveWildParam(sam.params[i]);
      if (p.type) {
        const et = this.resolveType(p.type, ctx);
        if (!TY.isErr(et) && !hasFree(pt) && !TY.sameType(et, pt) && pt.tag !== "tvar") this.err(`incompatible types: incompatible parameter types in lambda expression`, p.p, p.p + p.name.length);
        pt = et;
      } else pt = resolveFree(pt);
      if (ctx.scope.lookup(p.name) && this.isLocalInMethodChain(ctx, p.name)) this.err(`variable ${p.name} is already defined in method ${ctx.method ? ctx.method.name : ""}`, p.p, p.p + p.name.length);
      const v = { name: p.name, type: pt, js: `v$${p.name}$L${++this.lambdaSeq}`, isFinal: false, assigns: 1, fnDepth: lctx.fnDepth, fnId: lctx.fnId, pos: p.p, param: true };
      lctx.scope.vars.set(p.name, v);
      lctx.da.add(v);
      return v;
    });
    let body, bodyType;
    if (node.body.k === "Block") {
      lctx.canComplete = true;
      body = this.genStmts(node.body.stmts, lctx);
      const completes = lctx.canComplete;
      if (lctx.lambda.inferRet) {
        const rs = lctx.lambda.returns;
        bodyType = rs.length ? rs.map((r) => r.t).reduce((a, b) => (TY.sameType(a, b) ? a : a.tag === "prim" && b.tag === "prim" ? promote2(a, b) : lub(boxIfPrim(a), boxIfPrim(b)))) : T.void;
        const rt = ret.tag === "void" ? T.void : bodyType;
        body = body.replace(/%RET(\d+)%/g, (_, k) => (rt.tag === "void" ? rs[+k].c : this.coerce(rs[+k], resolveFree(boxIfNeeded(ret, rs[+k].t)), node, lctx)));
      } else bodyType = lctx.lambda.ret;
      if (completes && ret.tag !== "void" && !lctx.lambda.inferRet && !TY.isErr(ret)) this.err("lambda body is neither value nor void compatible", node.body.e - 1, node.body.e);
      if (completes && lctx.lambda.inferRet && lctx.lambda.returns.length && ret.tag !== "void") this.err("lambda body is neither value nor void compatible", node.body.e - 1, node.body.e);
    } else {
      const want = ret.tag === "void" ? null : (inferRet ? null : resolveFree(ret));
      const r = this.expr(node.body, lctx, want, ret.tag === "void");
      bodyType = r.t;
      if (ret.tag === "void") {
        if (!isStatementExprNode(node.body) && !TY.isErr(r.t)) this.err("bad return type in lambda expression\n    " + typeStr(r.t) + " cannot be converted to void", node.body);
        body = `${r.c};`;
      } else {
        if (r.t.tag === "void") this.err("bad return type in lambda expression\n    void cannot be converted to " + typeStr(ret), node.body);
        const tgt = inferRet ? resolveFree(boxIfNeeded(ret, r.t)) : resolveFree(ret);
        body = `return ${inferRet ? conv(r.c, r.t, tgt.tag === "tvar" || tgt.tag === "class" && !TY.unboxedPrim(tgt) && r.t.tag === "prim" ? TY.boxType(r.t) : tgt) : this.coerce(r, tgt, node.body, lctx)};`;
      }
    }
    const temps = this.tempDecl(lctx);
    const iface = this.classRef(ft.sym);
    const code = `$rt.fn(${iface}, ${JSON.stringify(sam.m.jsName)}, (${params.map((p) => p.js).join(", ")}) => { ${temps}${body} })`;
    return { c: code, t: ft, bodyType };
  };
  P.isLocalInMethodChain = function (ctx, name) {
    for (let s = ctx.scope; s; s = s.parent) {
      if (s.vars.has(name)) return true;
      if (s.kind === "method") return false;
    }
    return false;
  };

  P.methodRefExpr = function (node, target, ctx, opts = {}) {
    const ft = resolveWildTop(target);
    const sam = TY.functionalSig(ft);
    if (!sam) return this.err(`incompatible types: ${typeStr(target)} is not a functional interface`, node);
    const n = sam.params.length;
    const pnames = Array.from({ length: n }, (_, i) => `$mr${i}`);
    const mkName = (i) => ({ k: "Name", name: pnames[i], p: node.p, e: node.e });
    const tgt = node.target;
    // build an equivalent lambda and compile it
    let bodyNode, pre = "";
    if (node.name === "new") {
      if (tgt.k === "TypeExpr" && tgt.type.dims > 0) {
        bodyNode = { k: "NewArray", elem: { ...tgt.type, dims: 0 }, dims: [mkName(0)], extra: tgt.type.dims - 1, init: null, p: node.p, e: node.e };
      } else {
        const typeNode = tgt.k === "TypeExpr" ? tgt.type : exprToTypeNode(tgt);
        if (!typeNode) return this.err("invalid method reference", node);
        const hasArgs = typeNode.args && typeNode.args.length;
        bodyNode = { k: "New", type: { ...typeNode, args: hasArgs ? typeNode.args : (this.lookupClassName(typeNode.name, ctx)?.tparams.length ? [{ k: "Diamond" }] : []) }, args: pnames.map((_, i) => mkName(i)), body: null, p: node.p, e: node.e };
      }
    } else if (tgt.k === "Super") {
      bodyNode = { k: "Call", obj: tgt, name: node.name, args: pnames.map((_, i) => mkName(i)), p: node.p, e: node.e, np: node.p };
    } else {
      const saved = this.diags.length;
      const tr = tgt.k === "TypeExpr" ? { kind: "type", t: this.resolveType(tgt.type, ctx) } : this.expr(tgt, ctx);
      if (TY.isErr(tr.t)) return { c: "undefined", t: T.error };
      if (tr.kind === "type") {
        const tt = tr.t;
        const ms = TY.findMethods(tt, node.name);
        if (!ms.length) { this.diags.length = saved; return this.err(`invalid method reference\n  cannot find symbol\n    symbol:   method ${node.name}`, node); }
        const statics = ms.filter((r) => r.m.isStatic && (r.m.params.length === n || (r.m.varargs && n >= r.m.params.length - 1)));
        const insts = ms.filter((r) => !r.m.isStatic && (r.m.params.length === n - 1 || (r.m.varargs && n - 1 >= r.m.params.length - 1)));
        // prefer the form whose arguments fit
        const fitsStatic = statics.some((r) => r.m.params.every((p, i) => i >= n || convertibleLenient(resolveWildParam(sam.params[i]), TY.subst(p, r.map), 2)));
        const fitsInst = n >= 1 && insts.length && TY.isSubtype(TY.erasure(resolveWildParam(sam.params[0])), TY.erasure(tt));
        if (fitsStatic || (!fitsInst && statics.length)) {
          bodyNode = { k: "Call", obj: tgt, name: node.name, args: pnames.map((_, i) => mkName(i)), p: node.p, e: node.e, np: node.p };
        } else if (insts.length) {
          bodyNode = { k: "Call", obj: { k: "Cast", type: typeToNode(tt), expr: mkName(0), p: node.p, e: node.e, synthetic: true }, name: node.name, args: pnames.slice(1).map((_, i) => mkName(i + 1)), p: node.p, e: node.e, np: node.p };
          if (TY.sameType(TY.erasure(resolveWildParam(sam.params[0])), TY.erasure(tt)) || resolveWildParam(sam.params[0]).tag !== "tvar") bodyNode.obj = mkName(0);
        } else {
          return this.err(`invalid method reference\n  cannot find symbol\n    symbol:   method ${node.name}`, node);
        }
      } else {
        // bound receiver: evaluate once now
        const tmp = this.newTemp(ctx);
        pre = `${tmp} = $rt.nn(${tr.c}), `;
        const recvVar = { name: tmp, type: tr.t, js: tmp, assigns: 1, fnDepth: ctx.fnDepth || 0, fnId: ctx.fnId, param: true };
        ctx.scope.vars.set(tmp, recvVar);
        ctx.da.add(recvVar);
        bodyNode = { k: "Call", obj: { k: "Name", name: tmp, p: node.p, e: node.e }, name: node.name, args: pnames.map((_, i) => mkName(i)), p: node.p, e: node.e, np: node.p };
      }
    }
    const lam = { k: "Lambda", params: pnames.map((nm) => ({ name: nm, type: null, p: node.p })), body: bodyNode, p: node.p, e: node.e };
    const r = this.lambdaExpr(lam, target, ctx, opts);
    if (pre) r.c = `(${pre}${r.c})`;
    return r;
  };

  // ------------------------------------------------------------------ switch expression
  P.switchExpr = function (node, ctx, target) {
    const sel = this.expr(node.sel, ctx);
    const { selCode, kind, enumSym } = this.switchSelector(sel, node.sel, ctx);
    const yt = { type: target && !hasFree(target) ? target : null, results: [] };
    const sctx = Object.create(ctx);
    sctx.yieldTarget = yt;
    sctx.temps = ctx.temps;
    sctx.jumpTargets = [];
    const seen = new Set();
    let hasDefault = false;
    const parts = [];
    for (const c of node.cases) {
      const labels = this.caseLabels(c, kind, enumSym, sel, ctx, seen);
      if (labels.isDefault) hasDefault = true;
      sctx.scope = new ctx.scope.constructor(ctx.scope);
      sctx.canComplete = true;
      const body = this.genStmts(c.body, sctx);
      if (sctx.canComplete && node.arrow) this.err("switch rule completes without providing a value\n  (switch rules in switch expressions should either provide a value or throw)", c.p);
      parts.push(`${labels.code} {\n${body}\n}`);
    }
    if (!hasDefault && kind !== "enum") this.err("the switch expression does not cover all possible input values", node);
    if (!hasDefault && kind === "enum" && seen.size < [...enumSym.fields.values()].filter((f) => f.enumConst).length) this.err("the switch expression does not cover all possible input values", node);
    let t = yt.type;
    let code = `switch (${selCode}) {\n${parts.join("\n")}\n}`;
    if (!t) {
      const ts = yt.results.map((x) => x.r.t).filter((x) => !TY.isErr(x));
      t = ts.length ? ts.reduce((a, b) => (TY.sameType(a, b) ? a : primOf(a) && primOf(b) && primOf(a).name !== "boolean" && primOf(b).name !== "boolean" ? promote2(primOf(a), primOf(b)) : lub(boxIfPrim(a), boxIfPrim(b)))) : T.error;
      code = code.replace(/%YIELD(\d+)%/g, (_, k) => this.coerce(yt.results[+k].r, t, yt.results[+k].node, ctx));
    }
    return { c: `(() => { ${code}\nthrow $rt.matchErr(); })()`, t };
  };
}

// ------------------------------------------------------------------ helpers
function numLit(v) {
  if (Number.isNaN(v)) return "NaN";
  if (v === Infinity) return "Infinity";
  if (v === -Infinity) return "(-Infinity)";
  if (Object.is(v, -0)) return "(-0)";
  const s = String(v);
  return v < 0 ? `(${s})` : s;
}
function constCode(cv, t, comp) {
  if (typeof cv === "string") return comp.lit(cv);
  if (typeof cv === "bigint") return `(${cv}n)`;
  if (typeof cv === "boolean") return String(cv);
  return numLit(cv);
}
function constStr(cv, t) {
  if (t.tag === "prim") {
    switch (t.name) {
      case "char": return String.fromCharCode(cv);
      case "double": return dstr(cv);
      case "float": return fstr(cv);
      default: return String(cv);
    }
  }
  return String(cv);
}
function promote1(p) { return ["byte", "short", "char"].includes(p.name) ? T.int : p; }
function promote2(a, b) {
  if (a.name === "double" || b.name === "double") return T.double;
  if (a.name === "float" || b.name === "float") return T.float;
  if (a.name === "long" || b.name === "long") return T.long;
  return T.int;
}
function lossy(from, to) {
  const f = from.tag === "prim" ? from : TY.unboxedPrim(from);
  return !!(f && to.tag === "prim" && f.name !== "boolean" && to.name !== "boolean" && !TY.primWidens(f, to));
}

export function primConv(c, from, to) {
  if (from.name === to.name) return c;
  const F = from.name, To = to.name;
  if (To === "boolean" || F === "boolean") return c;
  if (To === "long") {
    if (F === "float" || F === "double") return `$rt.d2l(${c})`;
    return `BigInt(${c})`;
  }
  if (F === "long") {
    if (To === "double") return `Number(${c})`;
    if (To === "float") return `Math.fround(Number(${c}))`;
    if (To === "int") return `Number(BigInt.asIntN(32, ${c}))`;
    if (To === "char") return `Number(BigInt.asUintN(16, ${c}))`;
    if (To === "short") return `Number(BigInt.asIntN(16, ${c}))`;
    if (To === "byte") return `Number(BigInt.asIntN(8, ${c}))`;
  }
  if (F === "float" || F === "double") {
    if (To === "double") return c;
    if (To === "float") return `Math.fround(${c})`;
    if (To === "int") return `$rt.d2i(${c})`;
    if (To === "char") return `($rt.d2i(${c}) & 65535)`;
    if (To === "short") return `($rt.d2i(${c}) << 16 >> 16)`;
    if (To === "byte") return `($rt.d2i(${c}) << 24 >> 24)`;
  }
  // from int/short/char/byte
  if (To === "double" || To === "int") return c;
  if (To === "float") return `Math.fround(${c})`;
  if (To === "char") return `((${c}) & 65535)`;
  if (To === "short") return F === "byte" ? c : `((${c}) << 16 >> 16)`;
  if (To === "byte") return `((${c}) << 24 >> 24)`;
  return c;
}

function conv(c, from, to) {
  if (TY.isErr(from) || TY.isErr(to)) return c;
  if (from.tag === "prim" && to.tag === "prim") return primConv(c, from, to);
  if (from.tag === "prim") {
    // boxing (target box type decides for constant narrowing like Character c = 65)
    const u = to.tag === "class" ? TY.unboxedPrim(to) : null;
    const bp = u || from;
    return `$rt.B.${BOXFN[bp.name]}(${u ? primConv(c, from, u) : c})`;
  }
  if (to.tag === "prim") {
    let u = TY.unboxedPrim(from);
    if (!u) {
      // T extends Integer etc.: cast then unbox
      const b = from.tag === "tvar" && from.bounds[0];
      u = b && TY.unboxedPrim(b);
      if (!u) return `$rt.unbox(${c})`;
    }
    return primConv(`(${c}).v`, u, to);
  }
  return c;
}

function castCode(c, from, to, comp) {
  if (from.tag === "prim" && to.tag === "prim") return primConv(c, from, to);
  if (from.tag === "prim") return conv(c, from, to);
  if (to.tag === "prim") {
    const u = TY.unboxedPrim(from);
    if (u) return primConv(`(${c}).v`, u, to);
    // Object -> int: checked cast to the box type, then unbox
    const box = TY.boxType(to);
    return primConv(`$rt.cast(${c}, ${JSON.stringify(box.sym.qname)}).v`, to, to);
  }
  if (TY.isSubtype(from, to) || from.tag === "null") return c;
  if (to.tag === "tvar") return c;
  if (to.tag === "array") return `$rt.castArr(${c}, ${JSON.stringify(arrDesc(to))})`;
  if (to.tag === "class") return `$rt.cast(${c}, ${JSON.stringify(to.sym.qname)})`;
  void comp;
  return c;
}

function instTest(x, t, comp) {
  if (t.tag === "array") return `$rt.isArr(${x}, ${JSON.stringify(arrDesc(t))})`;
  if (t.tag === "class") return `$rt.isInst(${x}, ${JSON.stringify(t.sym.qname)})`;
  void comp;
  return `(${x} !== null)`;
}

export function castConstVal(v, from, to) {
  if (v === undefined || !to || to.tag !== "prim") return v;
  const fromName = from && from.name;
  if (to.name === "boolean") return v;
  let x = v;
  if (typeof x === "boolean") return x;
  const toNum = (y) => (typeof y === "bigint" ? Number(y) : y);
  switch (to.name) {
    case "long":
      if (typeof x === "bigint") return x;
      if (fromName === "double" || fromName === "float") return d2l(x);
      return BigInt(x);
    case "int":
      if (typeof x === "bigint") return Number(BigInt.asIntN(32, x));
      if (fromName === "double" || fromName === "float") return d2i(x);
      return x | 0;
    case "char": return (typeof x === "bigint" ? Number(BigInt.asUintN(16, x)) : (fromName === "double" || fromName === "float") ? d2i(x) & 65535 : x & 65535);
    case "short": return (typeof x === "bigint" ? Number(BigInt.asIntN(16, x)) : ((fromName === "double" || fromName === "float") ? d2i(x) : x) << 16 >> 16);
    case "byte": return (typeof x === "bigint" ? Number(BigInt.asIntN(8, x)) : ((fromName === "double" || fromName === "float") ? d2i(x) : x) << 24 >> 24);
    case "float": return Math.fround(toNum(x));
    case "double": return toNum(x);
  }
  return x;
}
export function d2i(d) {
  if (Number.isNaN(d)) return 0;
  if (d >= 2147483647) return 2147483647;
  if (d <= -2147483648) return -2147483648;
  return Math.trunc(d) | 0;
}
export function d2l(d) {
  if (Number.isNaN(d)) return 0n;
  if (d >= 9223372036854775807) return 9223372036854775807n;
  if (d <= -9223372036854775808) return -9223372036854775808n;
  return BigInt(Math.trunc(d));
}
function foldArith(a, b, op, pt) {
  switch (pt.name) {
    case "int":
      if ((op === "/" || op === "%") && b === 0) return undefined;
      return op === "+" ? (a + b) | 0 : op === "-" ? (a - b) | 0 : op === "*" ? Math.imul(a, b) : op === "/" ? (a / b) | 0 : (a % b) | 0;
    case "long":
      if ((op === "/" || op === "%") && b === 0n) return undefined;
      return BigInt.asIntN(64, op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : op === "/" ? a / b : a % b);
    case "float": return Math.fround(op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : op === "/" ? a / b : a % b);
    default: return op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : op === "/" ? a / b : a % b;
  }
}
function foldShift(a, b, op, lt) {
  if (lt.name === "int") {
    const s = Number(typeof b === "bigint" ? BigInt.asUintN(6, b) : b) & 31;
    return op === "<<" ? a << s : op === ">>" ? a >> s : (a >>> s) | 0;
  }
  const s = BigInt(Number(typeof b === "bigint" ? BigInt.asUintN(6, b) : BigInt(b & 63)));
  return op === "<<" ? BigInt.asIntN(64, a << s) : op === ">>" ? a >> s : BigInt.asIntN(64, BigInt.asUintN(64, a) >> s);
}

function isPolyNode(n) { const x = n.k === "Paren" ? n.expr : n; return x.k === "Lambda" || x.k === "MethodRef"; }
function isStatementExprNode(n) { return ["Assign", "PreInc", "PostInc", "Call", "New"].includes(n.k); }
function blockReturnsValue(b) {
  let found = false;
  const visit = (s) => {
    if (!s || found) return;
    if (s.k === "Return") { if (s.expr) found = true; return; }
    if (s.k === "Lambda" || s.k === "LocalClass") return;
    for (const key of ["stmts", "then", "els", "body", "block", "fin", "stmt"]) {
      const v = s[key];
      if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === "object" && v.k) visit(v);
    }
    if (s.catches) s.catches.forEach((c) => visit(c.block));
    if (s.cases) s.cases.forEach((c) => c.body.forEach(visit));
  };
  visit(b);
  // a block that only throws is compatible with both
  return found || !b.stmts.some((s) => s.k === "Return") ;
}
function mentions(t, vars, map) {
  if (!t) return false;
  switch (t.tag) {
    case "tvar": return vars.has(t) && !map.has(t);
    case "array": return mentions(t.elem, vars, map);
    case "wild": return !!t.bound && mentions(t.bound, vars, map);
    case "class": return t.args.some((a) => mentions(a, vars, map));
    default: return false;
  }
}
function freeIn(t, vars, map, keepFree) {
  // replace unresolved inference vars by free vars
  const m = new Map();
  for (const v of vars) if (!map.has(v)) m.set(v, freeVar(v));
  void keepFree;
  return TY.subst(t, m);
}
function resolveWildTop(t) {
  if (!t) return t;
  if (t.tag === "wild") return t.bound && !t.sup ? t.bound : t.bound || OBJECT();
  if (t.tag === "class" && t.args.some((a) => a.tag === "wild")) {
    // functional interface parameterization: Comparator<? super T> -> Comparator<T>
    return classType(t.sym, t.args.map((a) => (a.tag === "wild" ? (a.bound ? a.bound : OBJECT()) : a)));
  }
  return t;
}
function resolveWildParam(t) { return t && t.tag === "wild" ? (t.bound || OBJECT()) : t; }
function rawSamRet(ft) {
  const t = resolveWildTop(ft);
  const sam = TY.functionalSig(t);
  return sam ? (sam.ret.tag === "wild" ? sam.ret.bound : sam.ret) : null;
}
function boxIfPrim(t) { return t.tag === "prim" ? TY.boxType(t) : t; }
function boxIfNeeded(ret, bodyT) {
  if (ret.tag === "prim") return ret;
  if (bodyT.tag === "prim" && (ret.tag === "tvar" || hasFree(ret))) return TY.boxType(bodyT);
  if (hasFree(ret)) return boxIfPrim(bodyT);
  return ret;
}
function captureTop(t) { return t; }
function lub(a, b) {
  if (a.tag === "class" && b.tag === "class") {
    for (let s = a.sym; s; s = s.superclass && s.superclass.sym) if (TY.isSubClass(b.sym, s)) return classType(s);
  }
  return OBJECT();
}
function topLevelOf(sym) { let s = sym; while (s.outer) s = s.outer; return s; }
function exprToTypeNode(e) {
  if (e.k === "Name") return { k: "Type", name: e.name, args: [], dims: 0, p: e.p, e: e.e };
  if (e.k === "FieldAccess") { const t = exprToTypeNode(e.obj); return t ? { ...t, name: t.name + "." + e.name, e: e.e } : null; }
  return null;
}
function typeToNode(t) {
  // synthetic type node that resolves back to t (used for method references)
  return { k: "TypeResolved", t, name: "$resolved", args: [], dims: 0 };
}
