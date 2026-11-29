// Recursive-descent parser for the Java subset used in interview code (Java 17 syntax, plus a few Java 21 bits).
import { lex, CompileError } from "./lexer.js";

const PRIMS = new Set(["int", "long", "double", "float", "boolean", "char", "byte", "short"]);
const MODS = new Set(["public", "private", "protected", "static", "final", "abstract", "native", "synchronized",
  "transient", "volatile", "strictfp", "default", "sealed", "non-sealed"]);
const ASSIGN_OPS = new Set(["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>=", ">>>="]);
const BIN_PREC = { "||": 1, "&&": 2, "|": 3, "^": 4, "&": 5, "==": 6, "!=": 6, "<": 7, ">": 7, "<=": 7, ">=": 7,
  instanceof: 7, "<<": 8, ">>": 8, ">>>": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10 };

export function parse(src, opts = {}) {
  const p = new Parser(src, opts);
  return p.compilationUnit();
}

class Parser {
  constructor(src, opts = {}) {
    this.stub = !!opts.stub;
    this.opts = opts;
    this.src = src;
    this.toks = lex(src);
    this.i = 0;
    this.journal = [];
  }

  // ---------------------------------------------------------------- token helpers
  get tok() { return this.toks[this.i]; }
  peek(k = 1) { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; }
  next() { const t = this.toks[this.i]; if (this.i < this.toks.length - 1) this.i++; return t; }
  is(v, k = 0) { const t = this.peek(k); return (t.t === "op" || t.t === "kw") && t.v === v; }
  isId(k = 0) { return this.peek(k).t === "id"; }
  accept(v) { if (this.is(v)) { return this.next(); } return null; }
  fail(msg, tok = this.tok) { throw new CompileError(msg, tok.p, Math.max(tok.e, tok.p + 1)); }
  expect(v) {
    if (this.is(v)) return this.next();
    // javac reports a missing ';' at the end of the previous token
    if (v === ";" || v === ")" || v === "]") {
      const prev = this.toks[Math.max(0, this.i - 1)];
      throw new CompileError(`'${v}' expected`, prev.e, prev.e + 1);
    }
    this.fail(`'${v}' expected`);
  }
  ident(what = "<identifier>") {
    const t = this.tok;
    if (t.t === "id") { this.next(); return t.v; }
    this.fail(`${what} expected`);
  }
  // split '>>', '>>>', '>=', '>>=' when closing type arguments
  splitGt() {
    const t = this.tok;
    if (t.t === "op" && t.v.length > 1 && t.v[0] === ">") {
      const a = { t: "op", v: ">", p: t.p, e: t.p + 1 };
      const b = { t: "op", v: t.v.slice(1), p: t.p + 1, e: t.e };
      this.toks.splice(this.i, 1, a, b);
      this.journal.push({ i: this.i, old: t });
    }
  }
  mark() { return { i: this.i, j: this.journal.length }; }
  reset(m) {
    while (this.journal.length > m.j) {
      const { i, old } = this.journal.pop();
      this.toks.splice(i, 2, old);
    }
    this.i = m.i;
  }
  attempt(fn) {
    const m = this.mark();
    try { return fn(); } catch (e) { if (!(e instanceof CompileError)) throw e; this.reset(m); return null; }
  }
  node(k, start, props) { return { k, p: start, e: this.toks[Math.max(0, this.i - 1)].e, ...props }; }

  // ---------------------------------------------------------------- compilation unit
  compilationUnit() {
    const start = this.tok.p;
    const imports = [];
    this.skipAnnotations();
    if (this.accept("package")) { this.qualifiedName(); this.expect(";"); }
    while (this.is("import")) {
      const s = this.next().p;
      const isStatic = !!this.accept("static");
      let name = this.ident();
      let star = false;
      while (this.accept(".")) {
        if (this.accept("*")) { star = true; break; }
        name += "." + this.ident();
      }
      this.expect(";");
      imports.push({ name, star, isStatic, p: s });
    }
    const types = [];
    while (this.tok.t !== "eof") {
      if (this.accept(";")) continue;
      const mods = this.modifiers();
      types.push(this.typeDecl(mods));
    }
    return { k: "Unit", imports, types, p: start, src: this.src };
  }

  qualifiedName() {
    let n = this.ident();
    while (this.is(".") && this.isId(1)) { this.next(); n += "." + this.ident(); }
    return n;
  }

  skipAnnotations() {
    while (this.is("@") && !(this.peek(1).t === "kw" && this.peek(1).v === "interface")) {
      this.next();
      this.qualifiedName();
      if (this.is("(")) this.skipParens();
    }
  }
  skipParens() {
    let depth = 0;
    do {
      if (this.is("(")) depth++;
      else if (this.is(")")) depth--;
      else if (this.tok.t === "eof") this.fail("')' expected");
      this.next();
    } while (depth > 0);
  }

  modifiers() {
    const mods = new Set();
    while (true) {
      this.skipAnnotations();
      const t = this.tok;
      if ((t.t === "kw" || t.t === "id") && MODS.has(t.v)) {
        if (t.v === "sealed" || t.v === "non-sealed") { if (!(this.isId(1) || this.peek(1).t === "kw")) break; }
        if (t.v === "default" && (this.is(":", 1) || this.is("->", 1))) break;
        mods.add(t.v);
        this.next();
        continue;
      }
      break;
    }
    return mods;
  }

  isTypeDeclStart() {
    const t = this.tok;
    if (t.t === "kw" && (t.v === "class" || t.v === "interface" || t.v === "enum")) return true;
    if (this.is("@") && this.is("interface", 1)) return true;
    return t.t === "id" && t.v === "record" && this.isId(1) && (this.is("(", 2) || this.is("<", 2));
  }

  typeDecl(mods) {
    const start = this.tok.p;
    if (this.accept("class")) return this.classDecl("class", mods, start);
    if (this.accept("interface")) return this.classDecl("interface", mods, start);
    if (this.accept("enum")) return this.classDecl("enum", mods, start);
    if (this.is("@") && this.is("interface", 1)) this.fail("annotation types are not supported");
    if (this.tok.t === "id" && this.tok.v === "record") { this.next(); return this.classDecl("record", mods, start); }
    this.fail("class, interface, enum, or record expected");
  }

  classDecl(kind, mods, start) {
    const nameTok = this.tok;
    const name = this.ident();
    const tparams = this.is("<") ? this.typeParams() : [];
    const decl = { k: "Class", kind, name, mods, tparams, ext: null, impls: [], members: [], comps: [], consts: [], p: start, np: nameTok.p };
    if (kind === "record") {
      this.expect("(");
      if (!this.is(")")) {
        do {
          this.skipAnnotations();
          const ct = this.type();
          const cp = this.tok.p;
          decl.comps.push({ type: ct, name: this.ident(), p: cp });
        } while (this.accept(","));
      }
      this.expect(")");
    }
    if (this.accept("extends")) {
      if (kind === "interface") { do decl.impls.push(this.type()); while (this.accept(",")); }
      else decl.ext = this.type();
    }
    if (this.accept("implements")) { do decl.impls.push(this.type()); while (this.accept(",")); }
    if (this.tok.t === "id" && this.tok.v === "permits") { this.next(); do this.type(); while (this.accept(",")); }
    decl.members = this.classBody(decl);
    decl.e = this.toks[this.i - 1].e;
    return decl;
  }

  typeParams() {
    const out = [];
    this.expect("<");
    do {
      this.skipAnnotations();
      const name = this.ident();
      const bounds = [];
      if (this.accept("extends")) { do bounds.push(this.type()); while (this.accept("&")); }
      out.push({ name, bounds });
    } while (this.accept(","));
    this.splitGt();
    this.expect(">");
    return out;
  }

  classBody(decl) {
    this.expect("{");
    const members = [];
    if (decl && decl.kind === "enum") {
      while (!this.is(";") && !this.is("}")) {
        this.skipAnnotations();
        const s = this.tok.p;
        const name = this.ident();
        const args = this.is("(") ? this.arguments() : [];
        let body = null;
        if (this.is("{")) body = this.classBody({ kind: "class" });
        decl.consts.push({ name, args, body, p: s });
        if (!this.accept(",")) break;
      }
      if (!this.accept(";") && !this.is("}")) this.fail("',', '}', or ';' expected");
    }
    while (!this.accept("}")) {
      if (this.tok.t === "eof") this.fail("reached end of file while parsing");
      if (this.accept(";")) continue;
      members.push(this.member(decl));
    }
    return members;
  }

  member(decl) {
    const start = this.tok.p;
    if (this.is("{")) return { k: "Init", isStatic: false, body: this.block(), p: start };
    if (this.is("static") && this.is("{", 1)) { this.next(); return { k: "Init", isStatic: true, body: this.block(), p: start }; }
    const mods = this.modifiers();
    if (this.isTypeDeclStart()) return this.typeDecl(mods);
    const tparams = this.is("<") ? this.typeParams() : [];
    // constructor: Name '('   (compact record constructor: Name '{')
    if (this.tok.t === "id" && decl && this.tok.v === decl.name && (this.is("(", 1) || (decl.kind === "record" && this.is("{", 1)))) {
      const np = this.tok.p;
      const name = this.ident();
      let params = null;
      if (this.is("(")) params = this.formalParams();
      this.throwsClause();
      if (this.stub) {
        const js = this.tok.t === "string" ? this.next().v : null;
        this.expect(";");
        return { k: "Ctor", mods, tparams, name, params, compact: false, body: null, js, p: start, np };
      }
      const body = this.block();
      return { k: "Ctor", mods, tparams, name, params, compact: params === null, body, p: start, np, e: body.e };
    }
    let ret;
    if (this.is("void")) { const t = this.next(); ret = { k: "Type", name: "void", args: [], dims: 0, p: t.p, e: t.e }; }
    else ret = this.type();
    const np = this.tok.p;
    const name = this.ident();
    if (this.is("(")) {
      const params = this.formalParams();
      let extra = 0;
      while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); extra++; }
      if (extra) ret = { ...ret, dims: ret.dims + extra };
      this.throwsClause();
      let body = null, js = null;
      if (this.stub && this.tok.t === "string") js = this.next().v;
      if (this.is("{")) body = this.block();
      else this.expect(";");
      return { k: "Method", mods, tparams, ret, name, params, body, js, p: start, np, e: this.toks[this.i - 1].e };
    }
    // field(s)
    const vars = [];
    let vname = name, vp = np;
    while (true) {
      let dims = 0;
      while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); dims++; }
      let init = null;
      if (this.accept("=")) init = this.is("{") ? this.arrayInit() : this.expression();
      vars.push({ name: vname, dims, init, p: vp });
      if (!this.accept(",")) break;
      vp = this.tok.p;
      vname = this.ident();
    }
    this.expect(";");
    return { k: "Field", mods, type: ret, vars, p: start, e: this.toks[this.i - 1].e };
  }

  throwsClause() { if (this.accept("throws")) { do this.type(); while (this.accept(",")); } }

  formalParams() {
    this.expect("(");
    const params = [];
    if (!this.is(")")) {
      do {
        const mods = this.modifiers();
        let type = this.type();
        let varargs = false;
        if (this.accept("...")) { varargs = true; type = { ...type, dims: type.dims + 1 }; }
        const p = this.tok.p;
        if (this.is("this")) { this.next(); continue; } // receiver parameter
        const name = this.ident();
        let dims = 0;
        while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); dims++; }
        if (dims) type = { ...type, dims: type.dims + dims };
        params.push({ mods, type, name, varargs, p });
      } while (this.accept(","));
    }
    this.expect(")");
    return params;
  }

  // ---------------------------------------------------------------- types
  type() {
    const start = this.tok.p;
    this.skipAnnotations();
    let t;
    if (this.tok.t === "kw" && PRIMS.has(this.tok.v)) {
      t = { k: "Type", name: this.next().v, args: [], dims: 0 };
    } else if (this.tok.t === "id") {
      let name = this.ident();
      let args = this.is("<") ? this.typeArgs() : [];
      while (this.is(".") && this.isId(1)) {
        this.next();
        name += "." + this.ident();
        args = this.is("<") ? this.typeArgs() : args.length ? args : [];
      }
      t = { k: "Type", name, args, dims: 0 };
    } else if (this.is("?")) {
      this.fail("<identifier> expected");
    } else this.fail("<identifier> expected");
    while (this.is("[") && this.is("]", 1)) { this.skipAnnotations(); this.next(); this.next(); t.dims++; }
    t.p = start;
    t.e = this.toks[this.i - 1].e;
    return t;
  }

  typeArgs() {
    this.expect("<");
    const args = [];
    if (this.is(">")) { this.next(); return [{ k: "Diamond" }]; }
    do {
      this.skipAnnotations();
      if (this.accept("?")) {
        if (this.accept("extends")) args.push({ k: "Wild", bound: this.type(), sup: false });
        else if (this.accept("super")) args.push({ k: "Wild", bound: this.type(), sup: true });
        else args.push({ k: "Wild", bound: null, sup: false });
      } else args.push(this.type());
    } while (this.accept(","));
    this.splitGt();
    this.expect(">");
    return args;
  }

  // ---------------------------------------------------------------- statements
  block() {
    const start = this.tok.p;
    this.expect("{");
    const stmts = [];
    while (!this.is("}")) {
      if (this.tok.t === "eof") this.fail("reached end of file while parsing");
      stmts.push(this.blockStatement());
    }
    this.next();
    return { k: "Block", stmts, p: start, e: this.toks[this.i - 1].e };
  }

  blockStatement() {
    const start = this.tok.p;
    // local class / record / interface / enum
    if (this.isTypeDeclStart() || ((this.is("final") || this.is("abstract") || this.is("static")) && (this.is("class", 1) || this.is("interface", 1)))) {
      const mods = this.modifiers();
      return { k: "LocalClass", decl: this.typeDecl(mods), p: start };
    }
    const decl = this.tryLocalVarDecl();
    if (decl) { this.expect(";"); decl.e = this.toks[this.i - 1].e; return decl; }
    return this.statement();
  }

  // returns a Local node (without consuming the trailing ';') or null
  tryLocalVarDecl(forHeader = false) {
    const start = this.tok.p;
    const t = this.tok;
    const looksDecl = (t.t === "kw" && (PRIMS.has(t.v) || t.v === "final")) || this.is("@") ||
      (t.t === "id" && (this.isId(1) || this.is("<", 1) || this.is(".", 1) || this.is("[", 1)));
    if (!looksDecl) return null;
    const m = this.mark();
    try {
      const mods = this.modifiers();
      let type;
      if (this.tok.t === "id" && this.tok.v === "var" && this.isId(1)) { this.next(); type = { k: "Type", name: "var", args: [], dims: 0, p: start }; }
      else type = this.type();
      if (!this.isId()) { this.reset(m); return null; }
      // the token after the name decides: '=', ';', ',', '[' or ':' (for-each)
      const after = this.peek(1);
      if (!(after.t === "op" && ["=", ";", ",", "[", ":"].includes(after.v))) {
        if (mods.size || (t.t === "kw" && PRIMS.has(t.v))) { /* clearly a declaration: report the error */ }
        else { this.reset(m); return null; }
      }
      const vars = [];
      do {
        const vp = this.tok.p;
        const name = this.ident();
        let dims = 0;
        while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); dims++; }
        let init = null;
        if (forHeader && this.is(":")) { vars.push({ name, dims, init: null, p: vp }); break; }
        if (this.accept("=")) init = this.is("{") ? this.arrayInit() : this.expression();
        vars.push({ name, dims, init, p: vp });
      } while (this.accept(","));
      return { k: "Local", mods, type, vars, p: start };
    } catch (e) {
      if (!(e instanceof CompileError)) throw e;
      // a primitive type / modifier start can only be a declaration: keep the error
      if (t.t === "kw" && (PRIMS.has(t.v) || t.v === "final")) throw e;
      this.reset(m);
      return null;
    }
  }

  statement() {
    const t = this.tok;
    const start = t.p;
    if (this.is("{")) return this.block();
    if (this.is(";")) { this.next(); return { k: "Empty", p: start, e: t.e }; }
    if (t.t === "id" && this.is(":", 1) && !this.is("::", 1)) {
      const label = this.ident();
      this.next();
      const stmt = this.statement();
      return { k: "Labeled", label, stmt, p: start, e: stmt.e };
    }
    if (t.t === "id" && t.v === "yield" && !this.is("=", 1) && !this.is("(", 1) && !this.is(".", 1) && !this.is("[", 1) && !this.is("++", 1) && !this.is("--", 1)) {
      this.next();
      const ex = this.expression();
      this.expect(";");
      return { k: "Yield", expr: ex, p: start, e: this.toks[this.i - 1].e };
    }
    if (t.t === "kw") {
      switch (t.v) {
        case "if": {
          this.next();
          const cond = this.parExpr();
          const then = this.statement();
          let els = null;
          if (this.accept("else")) els = this.statement();
          return { k: "If", cond, then, els, p: start, e: (els || then).e };
        }
        case "while": {
          this.next();
          const cond = this.parExpr();
          const body = this.statement();
          return { k: "While", cond, body, p: start, e: body.e };
        }
        case "do": {
          this.next();
          const body = this.statement();
          this.expect("while");
          const cond = this.parExpr();
          this.expect(";");
          return { k: "DoWhile", cond, body, p: start, e: this.toks[this.i - 1].e };
        }
        case "for": return this.forStatement();
        case "return": {
          this.next();
          const e = this.is(";") ? null : this.expression();
          this.expect(";");
          return { k: "Return", expr: e, p: start, e: this.toks[this.i - 1].e };
        }
        case "break": case "continue": {
          this.next();
          const label = this.isId() ? this.ident() : null;
          this.expect(";");
          return { k: t.v === "break" ? "Break" : "Continue", label, p: start, e: this.toks[this.i - 1].e };
        }
        case "throw": {
          this.next();
          const e = this.expression();
          this.expect(";");
          return { k: "Throw", expr: e, p: start, e: this.toks[this.i - 1].e };
        }
        case "try": return this.tryStatement();
        case "switch": {
          const sw = this.switchBody(false);
          return sw;
        }
        case "synchronized": {
          this.next();
          this.parExpr();
          return this.block();
        }
        case "assert": {
          this.next();
          const cond = this.expression();
          let msg = null;
          if (this.accept(":")) msg = this.expression();
          this.expect(";");
          return { k: "Assert", cond, msg, p: start, e: this.toks[this.i - 1].e };
        }
        case "else": this.fail("'else' without 'if'");
        case "case": case "default": this.fail(`orphaned ${t.v}`);
        case "catch": this.fail("'catch' without 'try'");
        case "finally": this.fail("'finally' without 'try'");
        default: break;
      }
    }
    const e = this.expression();
    if (!isStatementExpr(e) && !this.opts.anyExprStmt) throw new CompileError("not a statement", e.p, e.e);
    this.expect(";");
    return { k: "ExprStmt", expr: e, p: start, e: this.toks[this.i - 1].e };
  }

  parExpr() {
    this.expect("(");
    const e = this.expression();
    this.expect(")");
    return e;
  }

  forStatement() {
    const start = this.tok.p;
    this.expect("for");
    this.expect("(");
    // for-each?
    const m = this.mark();
    const decl = this.tryLocalVarDecl(true);
    if (decl && this.is(":")) {
      if (decl.vars.length !== 1) this.fail("';' expected");
      this.next();
      const iter = this.expression();
      this.expect(")");
      const body = this.statement();
      return { k: "ForEach", mods: decl.mods, type: decl.type, name: decl.vars[0].name, dims: decl.vars[0].dims, np: decl.vars[0].p, iter, body, p: start, e: body.e };
    }
    let init = [];
    if (decl) init = [decl];
    else {
      this.reset(m);
      if (!this.is(";")) {
        do {
          const ex = this.expression();
          if (!isStatementExpr(ex) && !this.opts.anyExprStmt) throw new CompileError("not a statement", ex.p, ex.e);
          init.push({ k: "ExprStmt", expr: ex, p: ex.p, e: ex.e });
        } while (this.accept(","));
      }
    }
    this.expect(";");
    const cond = this.is(";") ? null : this.expression();
    this.expect(";");
    const update = [];
    if (!this.is(")")) {
      do {
        const ex = this.expression();
        if (!isStatementExpr(ex) && !this.opts.anyExprStmt) throw new CompileError("not a statement", ex.p, ex.e);
        update.push(ex);
      } while (this.accept(","));
    }
    this.expect(")");
    const body = this.statement();
    return { k: "For", init, cond, update, body, p: start, e: body.e };
  }

  tryStatement() {
    const start = this.tok.p;
    this.expect("try");
    const resources = [];
    if (this.accept("(")) {
      while (!this.is(")")) {
        const d = this.tryLocalVarDecl();
        if (d) resources.push(d); else resources.push({ k: "ExprStmt", expr: this.expression() });
        if (!this.accept(";")) break;
      }
      this.expect(")");
    }
    const block = this.block();
    const catches = [];
    while (this.is("catch")) {
      const cs = this.next().p;
      this.expect("(");
      const mods = this.modifiers();
      const types = [this.type()];
      while (this.accept("|")) types.push(this.type());
      const np = this.tok.p;
      const name = this.ident();
      this.expect(")");
      catches.push({ types, name, np, block: this.block(), mods, p: cs });
    }
    let fin = null;
    if (this.accept("finally")) fin = this.block();
    if (!catches.length && !fin && !resources.length) this.fail("'catch' or 'finally' expected");
    return { k: "Try", resources, block, catches, fin, p: start, e: this.toks[this.i - 1].e };
  }

  // switch statement or expression
  switchBody(isExpr) {
    const start = this.tok.p;
    this.expect("switch");
    const sel = this.parExpr();
    this.expect("{");
    const cases = [];
    let arrow = null;
    while (!this.accept("}")) {
      const cs = this.tok.p;
      let labels;
      if (this.accept("default")) labels = null;
      else {
        this.expect("case");
        labels = [];
        do {
          if (this.is("default")) { this.next(); labels.push({ k: "DefaultLabel", p: cs }); continue; }
          labels.push(this.ternary());
        } while (this.accept(","));
      }
      let isArrow;
      if (this.accept("->")) isArrow = true;
      else { this.expect(":"); isArrow = false; }
      if (arrow === null) arrow = isArrow;
      else if (arrow !== isArrow) this.fail("different case kinds used in the switch");
      let body;
      if (isArrow) {
        if (this.is("{")) body = [this.block()];
        else if (this.is("throw")) body = [this.statement()];
        else {
          const ex = this.expression();
          this.expect(";");
          body = [{ k: isExpr ? "Yield" : "ExprStmt", expr: ex, p: ex.p, e: ex.e, arrowExpr: true }];
        }
      } else {
        body = [];
        while (!this.is("case") && !this.is("default") && !this.is("}")) {
          if (this.tok.t === "eof") this.fail("reached end of file while parsing");
          body.push(this.blockStatement());
        }
      }
      cases.push({ labels, body, arrow: isArrow, p: cs });
    }
    return { k: isExpr ? "SwitchExpr" : "Switch", sel, cases, arrow: !!arrow, p: start, e: this.toks[this.i - 1].e };
  }

  // ---------------------------------------------------------------- expressions
  expression() {
    return this.assignment();
  }

  assignment() {
    const lam = this.tryLambda();
    if (lam) return lam;
    const start = this.tok.p;
    const lhs = this.ternary();
    const t = this.tok;
    if (t.t === "op" && ASSIGN_OPS.has(t.v)) {
      if (!["Name", "FieldAccess", "Index"].includes(lhs.k)) throw new CompileError("unexpected type\n  required: variable\n  found:    value", lhs.p, lhs.e);
      this.next();
      const value = this.is("{") && t.v === "=" ? this.fail("illegal start of expression") : this.assignment();
      return { k: "Assign", op: t.v, target: lhs, value, p: start, e: value.e };
    }
    return lhs;
  }

  tryLambda() {
    const start = this.tok.p;
    // x -> ...
    if (this.tok.t === "id" && this.is("->", 1)) {
      const np = this.tok.p;
      const name = this.ident();
      this.next();
      return this.lambdaBody([{ name, type: null, p: np }], start);
    }
    if (!this.is("(")) return null;
    // scan to the matching ')'
    let depth = 0, j = this.i;
    for (; j < this.toks.length; j++) {
      const tk = this.toks[j];
      if (tk.t === "op" && tk.v === "(") depth++;
      else if (tk.t === "op" && tk.v === ")") { depth--; if (depth === 0) break; }
      else if (tk.t === "eof") return null;
    }
    const after = this.toks[j + 1];
    if (!(after && after.t === "op" && after.v === "->")) return null;
    this.next(); // (
    const params = [];
    if (!this.is(")")) {
      do {
        const mods = this.modifiers();
        if (this.tok.t === "id" && (this.is(",", 1) || this.is(")", 1))) {
          const np = this.tok.p;
          params.push({ name: this.ident(), type: null, p: np });
        } else {
          let type;
          if (this.tok.t === "id" && this.tok.v === "var") { this.next(); type = null; }
          else type = this.type();
          if (this.accept("...")) type = { ...type, dims: type.dims + 1 };
          const np = this.tok.p;
          params.push({ name: this.ident(), type, mods, p: np });
        }
      } while (this.accept(","));
    }
    this.expect(")");
    this.expect("->");
    return this.lambdaBody(params, start);
  }

  lambdaBody(params, start) {
    let body;
    if (this.is("{")) body = this.block();
    else body = this.expression();
    return { k: "Lambda", params, body, p: start, e: body.e };
  }

  ternary() {
    const start = this.tok.p;
    const cond = this.binary(1);
    if (this.accept("?")) {
      const a = this.tryLambda() || this.ternary();
      this.expect(":");
      const b = this.tryLambda() || this.ternary();
      return { k: "Cond", cond, a, b, p: start, e: b.e };
    }
    return cond;
  }

  binary(minPrec) {
    const start = this.tok.p;
    let left = this.unary();
    while (true) {
      const t = this.tok;
      if (!(t.t === "op" || (t.t === "kw" && t.v === "instanceof"))) break;
      const prec = BIN_PREC[t.v];
      if (!prec || prec < minPrec) break;
      this.next();
      if (t.v === "instanceof") {
        const fin = !!this.accept("final");
        const type = this.type();
        let bind = null, bp = 0;
        if (this.isId()) { bp = this.tok.p; bind = this.ident(); }
        left = { k: "InstanceOf", expr: left, type, bind, bp, final: fin, p: start, e: this.toks[this.i - 1].e };
        continue;
      }
      const right = this.binary(prec + 1);
      left = { k: "Binary", op: t.v, l: left, r: right, p: start, e: right.e, opPos: t.p };
    }
    return left;
  }

  unary() {
    const t = this.tok;
    const start = t.p;
    if (t.t === "op") {
      if (t.v === "+" || t.v === "-") {
        this.next();
        // -2147483648 and -9223372036854775808L
        if (t.v === "-" && (this.tok.t === "int" || this.tok.t === "long") && this.tok.raw !== undefined) {
          const lit = this.tok;
          const limit = lit.t === "int" ? 2147483648n : 9223372036854775808n;
          if (lit.raw === limit && !/^0[xXbB0-7]/.test(this.src.slice(lit.p, lit.e))) {
            this.next();
            const lnode = { k: "Literal", type: lit.t, value: lit.t === "int" ? -2147483648 : -9223372036854775808n, p: start, e: lit.e };
            return this.postfix(lnode);
          }
        }
        const e = this.unary();
        return { k: "Unary", op: t.v, expr: e, p: start, e: e.e };
      }
      if (t.v === "!" || t.v === "~") { this.next(); const e = this.unary(); return { k: "Unary", op: t.v, expr: e, p: start, e: e.e }; }
      if (t.v === "++" || t.v === "--") {
        this.next();
        const e = this.unary();
        return { k: "PreInc", op: t.v, expr: e, p: start, e: e.e };
      }
      if (t.v === "(") {
        const cast = this.tryCast();
        if (cast) return cast;
      }
    }
    return this.postfix(this.primary());
  }

  tryCast() {
    const start = this.tok.p;
    const m = this.mark();
    this.next(); // (
    // primitive cast
    if (this.tok.t === "kw" && PRIMS.has(this.tok.v)) {
      const type = this.attempt(() => this.type());
      if (type && this.accept(")")) {
        const e = this.unary();
        return { k: "Cast", type, expr: e, p: start, e: e.e };
      }
      this.reset(m);
      return null;
    }
    if (this.tok.t !== "id") { this.reset(m); return null; }
    const type = this.attempt(() => {
      const ty = this.type();
      while (this.accept("&")) this.type();
      return ty;
    });
    if (!type || !this.is(")")) { this.reset(m); return null; }
    this.next();
    const nt = this.tok;
    const castable = nt.t === "id" || nt.t === "string" || nt.t === "char" || nt.t === "int" || nt.t === "long" || nt.t === "double" || nt.t === "float" ||
      (nt.t === "kw" && ["this", "new", "super", "true", "false", "null", "switch"].includes(nt.v) || (nt.t === "kw" && PRIMS.has(nt.v))) ||
      (nt.t === "op" && (nt.v === "(" || nt.v === "!" || nt.v === "~"));
    if (!castable) { this.reset(m); return null; }
    const lam = this.tryLambda();
    const e = lam || this.unary();
    return { k: "Cast", type, expr: e, p: start, e: e.e };
  }

  primary() {
    const t = this.tok;
    const start = t.p;
    switch (t.t) {
      case "int": case "long": {
        this.next();
        const limit = t.t === "int" ? 2147483648n : 9223372036854775808n;
        if (t.raw === limit && !/^0[xXbB0-7]/.test(this.src.slice(t.p, t.e))) throw new CompileError("integer number too large", t.p, t.e);
        return { k: "Literal", type: t.t, value: t.v, p: start, e: t.e };
      }
      case "float": case "double": this.next(); return { k: "Literal", type: t.t, value: t.v, p: start, e: t.e };
      case "char": this.next(); return { k: "Literal", type: "char", value: t.v, p: start, e: t.e };
      case "string": this.next(); return { k: "Literal", type: "String", value: t.v, p: start, e: t.e };
      case "id": {
        this.next();
        if (this.is("(")) {
          const args = this.arguments();
          return { k: "Call", obj: null, name: t.v, args, p: start, e: this.toks[this.i - 1].e, np: t.p };
        }
        // generic type method reference: ArrayList<Integer>::new
        if (this.is("<")) {
          const m = this.mark();
          const ok = this.attempt(() => { this.typeArgs(); while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); } if (!this.is("::")) throw new CompileError("x", 0); return true; });
          if (ok) return { k: "Name", name: t.v, p: start, e: t.e };
          this.reset(m);
        }
        if (this.is("[") && this.is("]", 1)) {
          // Type[]::new or Type[].class
          let dims = 0;
          const m = this.mark();
          while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); dims++; }
          if (this.is("::")) return { k: "TypeExpr", type: { k: "Type", name: t.v, args: [], dims, p: start, e: this.toks[this.i - 1].e }, p: start, e: this.toks[this.i - 1].e };
          if (this.is(".") && this.is("class", 1)) { this.next(); this.next(); return { k: "ClassLit", type: { k: "Type", name: t.v, args: [], dims }, p: start, e: this.toks[this.i - 1].e }; }
          this.reset(m);
        }
        return { k: "Name", name: t.v, p: start, e: t.e };
      }
      case "kw":
        switch (t.v) {
          case "true": case "false": this.next(); return { k: "Literal", type: "boolean", value: t.v === "true", p: start, e: t.e };
          case "null": this.next(); return { k: "Literal", type: "null", value: null, p: start, e: t.e };
          case "this":
            this.next();
            if (this.is("(")) { const args = this.arguments(); return { k: "CtorCall", kind: "this", args, p: start, e: this.toks[this.i - 1].e }; }
            return { k: "This", p: start, e: t.e };
          case "super":
            this.next();
            if (this.is("(")) { const args = this.arguments(); return { k: "CtorCall", kind: "super", args, p: start, e: this.toks[this.i - 1].e }; }
            if (this.accept("::")) { const name = this.ident(); return { k: "MethodRef", target: { k: "Super", p: start, e: t.e }, name, p: start, e: this.toks[this.i - 1].e }; }
            this.expect(".");
            {
              const np = this.tok.p;
              const name = this.ident();
              if (this.is("(")) { const args = this.arguments(); return { k: "Call", obj: { k: "Super", p: start, e: t.e }, name, args, p: start, e: this.toks[this.i - 1].e, np }; }
              return { k: "FieldAccess", obj: { k: "Super", p: start, e: t.e }, name, p: start, e: this.toks[this.i - 1].e, np };
            }
          case "new": return this.creator();
          case "switch": return this.switchBody(true);
          default:
            if (PRIMS.has(t.v) || t.v === "void") {
              // int.class, int[]::new, int[].class
              this.next();
              let dims = 0;
              while (this.is("[") && this.is("]", 1)) { this.next(); this.next(); dims++; }
              const type = { k: "Type", name: t.v, args: [], dims, p: start, e: this.toks[this.i - 1].e };
              if (this.is("::")) return { k: "TypeExpr", type, p: start, e: type.e };
              if (this.accept(".")) { this.expect("class"); return { k: "ClassLit", type, p: start, e: this.toks[this.i - 1].e }; }
              this.fail(`'.class' expected`, t);
            }
        }
        break;
      case "op":
        if (t.v === "(") {
          this.next();
          const e = this.expression();
          this.expect(")");
          return { k: "Paren", expr: e, p: start, e: this.toks[this.i - 1].e };
        }
        break;
      default: break;
    }
    this.fail("illegal start of expression");
  }

  arguments() {
    this.expect("(");
    const args = [];
    if (!this.is(")")) {
      do args.push(this.expression()); while (this.accept(","));
    }
    this.expect(")");
    return args;
  }

  postfix(e) {
    while (true) {
      const t = this.tok;
      if (this.is(".")) {
        this.next();
        if (this.is("new")) { // inner class creation: outer.new Inner()
          const c = this.creator();
          c.outer = e;
          e = c;
          continue;
        }
        if (this.is("this")) { this.next(); e = { k: "This", qual: e, p: e.p, e: this.toks[this.i - 1].e }; continue; }
        if (this.is("super")) {
          // Interface.super.method(...)
          const sp = this.next();
          this.expect(".");
          const np = this.tok.p;
          const name = this.ident();
          const args = this.arguments();
          e = { k: "Call", obj: { k: "Super", qual: e, p: e.p, e: sp.e }, name, args, p: e.p, e: this.toks[this.i - 1].e, np };
          continue;
        }
        if (this.is("class")) { this.next(); e = { k: "ClassLit", type: exprToType(e), p: e.p, e: this.toks[this.i - 1].e }; continue; }
        let targs = null;
        if (this.is("<")) targs = this.typeArgs();
        const np = this.tok.p;
        const name = this.ident();
        if (this.is("(")) {
          const args = this.arguments();
          e = { k: "Call", obj: e, name, args, targs, p: e.p, e: this.toks[this.i - 1].e, np };
        } else {
          e = { k: "FieldAccess", obj: e, name, p: e.p, e: this.toks[this.i - 1].e, np };
        }
        continue;
      }
      if (this.is("[")) {
        this.next();
        const idx = this.expression();
        this.expect("]");
        e = { k: "Index", arr: e, index: idx, p: e.p, e: this.toks[this.i - 1].e };
        continue;
      }
      if (this.is("::")) {
        this.next();
        const name = this.is("new") ? (this.next(), "new") : this.ident();
        e = { k: "MethodRef", target: e, name, p: e.p, e: this.toks[this.i - 1].e };
        continue;
      }
      if (t.t === "op" && (t.v === "++" || t.v === "--")) {
        this.next();
        e = { k: "PostInc", op: t.v, expr: e, p: e.p, e: t.e };
        continue;
      }
      break;
    }
    return e;
  }

  creator() {
    const start = this.tok.p;
    this.expect("new");
    this.skipAnnotations();
    const tstart = this.tok.p;
    let name, args = [];
    if (this.tok.t === "kw" && PRIMS.has(this.tok.v)) name = this.next().v;
    else {
      name = this.ident();
      if (this.is("<")) args = this.typeArgs();
      while (this.is(".") && this.isId(1)) { this.next(); name += "." + this.ident(); if (this.is("<")) args = this.typeArgs(); }
    }
    const type = { k: "Type", name, args, dims: 0, p: tstart, e: this.toks[this.i - 1].e };
    if (this.is("[")) {
      const dims = [];
      let extra = 0;
      while (this.is("[")) {
        this.next();
        if (this.is("]")) { this.next(); extra++; continue; }
        if (extra) this.fail("']' expected");
        dims.push(this.expression());
        this.expect("]");
      }
      let init = null;
      if (!dims.length) {
        if (!this.is("{")) this.fail("array dimension missing");
        init = this.arrayInit();
      }
      return { k: "NewArray", elem: type, dims, extra, init, p: start, e: this.toks[this.i - 1].e };
    }
    if (PRIMS.has(name)) this.fail("'[' expected");
    const cargs = this.arguments();
    let body = null;
    if (this.is("{")) body = this.classBody({ kind: "class", name: "" });
    return { k: "New", type, args: cargs, body, p: start, e: this.toks[this.i - 1].e };
  }

  arrayInit() {
    const start = this.tok.p;
    this.expect("{");
    const elems = [];
    while (!this.is("}")) {
      elems.push(this.is("{") ? this.arrayInit() : this.expression());
      if (!this.accept(",")) break;
    }
    this.expect("}");
    return { k: "ArrayInit", elems, p: start, e: this.toks[this.i - 1].e };
  }
}

function isStatementExpr(e) {
  return ["Assign", "PreInc", "PostInc", "Call", "New", "CtorCall"].includes(e.k);
}

function exprToType(e) {
  if (e.k === "Name") return { k: "Type", name: e.name, args: [], dims: 0, p: e.p, e: e.e };
  if (e.k === "FieldAccess") { const t = exprToType(e.obj); return { ...t, name: t.name + "." + e.name, e: e.e }; }
  throw new CompileError("<identifier> expected", e.p, e.e);
}
