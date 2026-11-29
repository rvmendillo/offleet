// Runtime core for compiled Java: object model, strings, boxing, arrays, exceptions, arithmetic helpers.
import { dstr, fstr } from "../format.js";

export const L = Object.create(null); // qname -> JS class
export const rt = { L };

// ------------------------------------------------------------------ identity hash
let hashSeed = 0x2545f491;
export function idHash(o) {
  let h = o.$ih;
  if (h === undefined) {
    hashSeed ^= hashSeed << 13; hashSeed ^= hashSeed >>> 17; hashSeed ^= hashSeed << 5;
    h = (hashSeed & 0x7fffffff) || 1;
    try { Object.defineProperty(o, "$ih", { value: h, enumerable: false }); } catch { /* frozen */ }
  }
  return h;
}
export function resetIdentity() { hashSeed = 0x2545f491; }

// ------------------------------------------------------------------ strings
const interned = new Map();
export function lit(s) {
  let o = interned.get(s);
  if (!o) { o = new String(s); interned.set(s, o); }
  return o;
}
export const str = (s) => new String(s);
export const sv = (s) => (s === null || s === undefined ? "null" : s.valueOf());
/** String.valueOf(Object) as used by string concatenation; returns a primitive */
export function s(x) {
  if (x === null || x === undefined) return "null";
  if (typeof x === "string") return x;
  if (x instanceof String) return x.valueOf();
  if (typeof x === "object") {
    const r = x.toString$0();
    return r === null ? "null" : r.valueOf();
  }
  return String(x);
}

// ------------------------------------------------------------------ base object
export class JObject {
  equals$1(o) { return this === o; }
  hashCode$0() { return idHash(this); }
  toString$0() { return str(className(this) + "@" + idHash(this).toString(16)); }
  $enum(name, ord) { this.$nm = name; this.$ord = ord; return this; }
}
JObject.$q = "java.lang.Object";
JObject.$name = "java.lang.Object";
JObject.$supers = new Set(["java.lang.Object"]);
L["java.lang.Object"] = JObject;
JObject.prototype.$init$0 = function () { return this; };

// java.lang.Class (getClass() / getSimpleName() / getName())
export class JClass extends JObject {
  constructor(name, simple) { super(); this.name = name; this.simple = simple; }
  getName$0() { return str(this.name); }
  getSimpleName$0() { return str(this.simple); }
  toString$0() { return str((this.name.startsWith("[") ? "class " : this.iface ? "interface " : "class ") + this.name); }
}
const classObjs = new Map();
export function classOf(o) {
  let name;
  if (o instanceof String) name = "java.lang.String";
  else if (isJArray(o)) name = arrDescOf(o);
  else name = (o.constructor && o.constructor.$name) || "java.lang.Object";
  let c = classObjs.get(name);
  if (!c) {
    let simple = name.startsWith("[") ? "" : name.slice(name.lastIndexOf(".") + 1);
    if (!name.startsWith("[")) simple = simple.slice(simple.lastIndexOf("$") + 1);
    if (/^\d+$/.test(simple)) simple = "";
    if (name.startsWith("[")) simple = arrSimple(name);
    c = new JClass(name, simple);
    classObjs.set(name, c);
  }
  return c;
}
function arrSimple(d) {
  let dims = 0;
  while (d[dims] === "[") dims++;
  const base = d.slice(dims);
  const prim = { I: "int", J: "long", C: "char", D: "double", F: "float", Z: "boolean", B: "byte", S: "short" }[base];
  const n = prim || base.slice(1, -1).split(/[.$]/).pop();
  return n + "[]".repeat(dims);
}
JObject.prototype.getClass$0 = function () { return classOf(this); };

export function className(o) {
  if (o instanceof String) return "java.lang.String";
  if (isJArray(o)) return arrDescOf(o);
  const c = o && o.constructor;
  return (c && c.$name) || "java.lang.Object";
}

/** define a runtime class for `qname` extending `base`, implementing `ifaces` */
export function defClass(qname, cls, supers = []) {
  cls.$q = qname;
  cls.$name = qname;
  const set = new Set([qname, "java.lang.Object"]);
  const parent = Object.getPrototypeOf(cls);
  if (parent && parent.$supers) for (const x of parent.$supers) set.add(x);
  for (const sup of supers) {
    set.add(sup);
    const ic = L[sup];
    if (ic && ic.$supers) for (const x of ic.$supers) set.add(x);
  }
  cls.$supers = set;
  L[qname] = cls;
  return cls;
}
/** interfaces are JS classes holding default methods; `mixin` copies them into implementing classes */
export function defIface(qname, cls, supers = []) {
  defClass(qname, cls, supers);
  cls.$iface = true;
  cls.$superIfaces = supers;
  return cls;
}
export function mixin(cls, iface) {
  if (!iface || !iface.prototype) return;
  const walk = (ic) => {
    for (const k of Object.getOwnPropertyNames(ic.prototype)) {
      if (k === "constructor" || k in cls.prototype) continue;
      Object.defineProperty(cls.prototype, k, Object.getOwnPropertyDescriptor(ic.prototype, k));
    }
    for (const sup of ic.$superIfaces || []) if (L[sup]) walk(L[sup]);
  };
  walk(iface);
}
/** lambda / method reference as an instance of a functional interface */
export function fn(iface, sam, f) {
  const o = Object.create(iface.prototype);
  o[sam] = f;
  return o;
}

// ------------------------------------------------------------------ exceptions
export class TimeLimitExceeded { constructor(msg) { this.message = msg || "Time Limit Exceeded"; } }
export class EngineError { constructor(msg) { this.message = msg; } }

export class Throwable extends JObject {
  constructor() { super(); this.msg = null; this.cause = null; }
  $init$0() { return this; }
  $init$S(m) { this.msg = m; return this; }
  $init$2(m, c) { this.msg = m; this.cause = c; return this; }
  $init$T(c) { this.cause = c; this.msg = c === null ? null : c.toString$0(); return this; }
  $init$I(i) { this.msg = str(`Index out of range: ${i}`); return this; }
  $init$O(o) { this.msg = o === null ? null : str(s(o)); return this; }
  getMessage$0() { return this.msg; }
  getLocalizedMessage$0() { return this.msg; }
  getCause$0() { return this.cause; }
  printStackTrace$0() { rt.err(s(this.toString$0()) + "\n"); }
  toString$0() { return str(this.constructor.$name + (this.msg !== null ? ": " + sv(this.msg) : "")); }
}
defClass("java.lang.Throwable", Throwable);
const EXC = [
  ["java.lang.Exception", "java.lang.Throwable"], ["java.lang.Error", "java.lang.Throwable"],
  ["java.lang.RuntimeException", "java.lang.Exception"], ["java.lang.IllegalArgumentException", "java.lang.RuntimeException"],
  ["java.lang.IllegalStateException", "java.lang.RuntimeException"], ["java.lang.ArithmeticException", "java.lang.RuntimeException"],
  ["java.lang.IndexOutOfBoundsException", "java.lang.RuntimeException"], ["java.lang.ArrayIndexOutOfBoundsException", "java.lang.IndexOutOfBoundsException"],
  ["java.lang.StringIndexOutOfBoundsException", "java.lang.IndexOutOfBoundsException"], ["java.lang.NullPointerException", "java.lang.RuntimeException"],
  ["java.lang.NumberFormatException", "java.lang.IllegalArgumentException"], ["java.lang.UnsupportedOperationException", "java.lang.RuntimeException"],
  ["java.lang.ClassCastException", "java.lang.RuntimeException"], ["java.lang.NegativeArraySizeException", "java.lang.RuntimeException"],
  ["java.lang.ArrayStoreException", "java.lang.RuntimeException"], ["java.lang.CloneNotSupportedException", "java.lang.Exception"],
  ["java.lang.InterruptedException", "java.lang.Exception"], ["java.lang.StackOverflowError", "java.lang.Error"],
  ["java.lang.OutOfMemoryError", "java.lang.Error"], ["java.lang.AssertionError", "java.lang.Error"],
  ["java.util.NoSuchElementException", "java.lang.RuntimeException"], ["java.util.ConcurrentModificationException", "java.lang.RuntimeException"],
  ["java.util.EmptyStackException", "java.lang.RuntimeException"], ["java.lang.MatchException", "java.lang.RuntimeException"],
];
for (const [q, sup] of EXC) {
  const Base = L[sup];
  const C = { [q.split(".").pop()]: class extends Base {} }[q.split(".").pop()];
  defClass(q, C);
}
export function jthrow(q, msg) {
  const e = new L[q]();
  e.msg = msg === undefined || msg === null ? null : str(msg);
  return e;
}
export const npe = (m) => jthrow("java.lang.NullPointerException", m);
export const thrown = (x) => (x === null ? npe() : x);
export function nn(x) { if (x === null || x === undefined) throw npe(); return x; }

export function jex(e) {
  if (e instanceof Throwable) return e;
  if (e instanceof TimeLimitExceeded || e instanceof EngineError) throw e;
  if (e instanceof RangeError && /call stack|too much recursion|stack size/i.test(e.message)) return jthrow("java.lang.StackOverflowError");
  if (e instanceof TypeError && /null/.test(e.message) && !/is not a function|is not a constructor/.test(e.message)) return npe();
  if (e instanceof RangeError && /Invalid (typed )?array length|Array buffer allocation|out of memory/i.test(e.message)) return jthrow("java.lang.OutOfMemoryError", "Java heap space");
  throw new EngineError(`${e && e.constructor && e.constructor.name}: ${e && e.message}`);
}
export const matchErr = () => jthrow("java.lang.MatchException");

// ------------------------------------------------------------------ time limit
rt.deadline = Infinity;
export function tick() { if (Date.now() > rt.deadline) throw new TimeLimitExceeded(); }

// ------------------------------------------------------------------ arithmetic
export function idiv(a, b) { if (b === 0) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return (a / b) | 0; }
export function imod(a, b) { if (b === 0) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return (a % b) | 0; }
export function ldiv(a, b) { if (b === 0n) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return BigInt.asIntN(64, a / b); }
export function lmod(a, b) { if (b === 0n) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return a % b; }
export function d2i(d) {
  if (d !== d) return 0;
  if (d >= 2147483647) return 2147483647;
  if (d <= -2147483648) return -2147483648;
  return Math.trunc(d) | 0;
}
export function d2l(d) {
  if (d !== d) return 0n;
  if (d >= 9223372036854775807) return 9223372036854775807n;
  if (d <= -9223372036854775808) return -9223372036854775808n;
  return BigInt(Math.trunc(d));
}
export const icmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export { dstr, fstr };

// ------------------------------------------------------------------ boxing
function boxClass(qname, prim) {
  const C = class extends JObject {
    constructor(v) { super(); this.v = v; }
    toString$0() { return str(primStr(this.v, prim)); }
  };
  Object.defineProperty(C, "name", { value: qname.split(".").pop() });
  C.$comparableSelf = true;
  defClass(qname, C, ["java.lang.Comparable", ...(prim === "boolean" || prim === "char" ? [] : ["java.lang.Number"])]);
  return C;
}
export function primStr(v, prim) {
  switch (prim) {
    case "char": return String.fromCharCode(v);
    case "double": return dstr(v);
    case "float": return fstr(v);
    default: return String(v);
  }
}
export const JInteger = boxClass("java.lang.Integer", "int");
export const JLong = boxClass("java.lang.Long", "long");
export const JShort = boxClass("java.lang.Short", "short");
export const JByte = boxClass("java.lang.Byte", "byte");
export const JCharacter = boxClass("java.lang.Character", "char");
export const JDouble = boxClass("java.lang.Double", "double");
export const JFloat = boxClass("java.lang.Float", "float");
export const JBoolean = boxClass("java.lang.Boolean", "boolean");
const NUMBERS = [JInteger, JLong, JShort, JByte, JDouble, JFloat];
for (const C of NUMBERS) {
  const isLong = C === JLong;
  Object.assign(C.prototype, {
    intValue$0() { return isLong ? Number(BigInt.asIntN(32, this.v)) : C === JDouble || C === JFloat ? d2i(this.v) : this.v; },
    longValue$0() { return isLong ? this.v : C === JDouble || C === JFloat ? d2l(this.v) : BigInt(this.v); },
    doubleValue$0() { return Number(this.v); },
    floatValue$0() { return Math.fround(Number(this.v)); },
    shortValue$0() { return (isLong ? Number(BigInt.asIntN(16, this.v)) : d2i(Number(this.v)) << 16 >> 16); },
    byteValue$0() { return (isLong ? Number(BigInt.asIntN(8, this.v)) : d2i(Number(this.v)) << 24 >> 24); },
  });
}
const intCache = [], charCache = [], longCache = [], shortCache = [], byteCache = [];
for (let i = -128; i <= 127; i++) {
  intCache.push(new JInteger(i));
  longCache.push(new JLong(BigInt(i)));
  shortCache.push(new JShort(i));
  byteCache.push(new JByte(i));
}
for (let i = 0; i <= 127; i++) charCache.push(new JCharacter(i));
export const TRUE = new JBoolean(true), FALSE = new JBoolean(false);
export const B = {
  I: (v) => (v >= -128 && v <= 127 ? intCache[v + 128] : new JInteger(v)),
  J: (v) => (v >= -128n && v <= 127n ? longCache[Number(v) + 128] : new JLong(v)),
  S: (v) => (v >= -128 && v <= 127 ? shortCache[v + 128] : new JShort(v)),
  B: (v) => byteCache[v + 128],
  C: (v) => (v <= 127 ? charCache[v] : new JCharacter(v)),
  D: (v) => new JDouble(v),
  F: (v) => new JFloat(v),
  Z: (v) => (v ? TRUE : FALSE),
};
export function unbox(x) { if (x === null) throw npe(); return x.v; }

// hashing helpers shared with collections
export function doubleBits(d) {
  if (d !== d) return 0x7ff8000000000000n;
  const buf = new DataView(new ArrayBuffer(8));
  buf.setFloat64(0, d);
  return buf.getBigInt64(0);
}
export function floatBits(f) {
  if (f !== f) return 0x7fc00000;
  const buf = new DataView(new ArrayBuffer(4));
  buf.setFloat32(0, f);
  return buf.getInt32(0);
}
export const longHash = (v) => Number(BigInt.asIntN(32, v ^ (BigInt.asUintN(64, v) >> 32n)));
Object.assign(JInteger.prototype, {
  equals$1(o) { return o instanceof JInteger && o.v === this.v; }, hashCode$0() { return this.v; },
  compareTo$1(o) { return icmp(this.v, nn(o).v); },
});
Object.assign(JShort.prototype, { equals$1(o) { return o instanceof JShort && o.v === this.v; }, hashCode$0() { return this.v; }, compareTo$1(o) { return this.v - nn(o).v; } });
Object.assign(JByte.prototype, { equals$1(o) { return o instanceof JByte && o.v === this.v; }, hashCode$0() { return this.v; }, compareTo$1(o) { return this.v - nn(o).v; } });
Object.assign(JLong.prototype, {
  equals$1(o) { return o instanceof JLong && o.v === this.v; }, hashCode$0() { return longHash(this.v); },
  compareTo$1(o) { return icmp(this.v, nn(o).v); },
});
Object.assign(JCharacter.prototype, {
  equals$1(o) { return o instanceof JCharacter && o.v === this.v; }, hashCode$0() { return this.v; },
  compareTo$1(o) { return this.v - nn(o).v; }, charValue$0() { return this.v; },
});
export function dcmp(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  const x = doubleBits(a), y = doubleBits(b);
  return x === y ? 0 : x < y ? -1 : 1;
}
Object.assign(JDouble.prototype, {
  equals$1(o) { return o instanceof JDouble && doubleBits(o.v) === doubleBits(this.v); }, hashCode$0() { return longHash(doubleBits(this.v)); },
  compareTo$1(o) { return dcmp(this.v, nn(o).v); }, isNaN$0() { return this.v !== this.v; }, isInfinite$0() { return this.v === Infinity || this.v === -Infinity; },
});
Object.assign(JFloat.prototype, {
  equals$1(o) { return o instanceof JFloat && floatBits(o.v) === floatBits(this.v); }, hashCode$0() { return floatBits(this.v); },
  compareTo$1(o) { return dcmp(this.v, nn(o).v); }, isNaN$0() { return this.v !== this.v; },
});
Object.assign(JBoolean.prototype, {
  equals$1(o) { return o instanceof JBoolean && o.v === this.v; }, hashCode$0() { return this.v ? 1231 : 1237; },
  compareTo$1(o) { return this.v === nn(o).v ? 0 : this.v ? 1 : -1; }, booleanValue$0() { return this.v; },
});

// ------------------------------------------------------------------ arrays
const TYPED = { I: Int32Array, J: BigInt64Array, C: Uint16Array, D: Float64Array, F: Float32Array, B: Int8Array, S: Int16Array };
const TYPED_DESC = new Map([[Int32Array, "[I"], [BigInt64Array, "[J"], [Uint16Array, "[C"], [Float64Array, "[D"], [Float32Array, "[F"], [Int8Array, "[B"], [Int16Array, "[S"]]);
export function isJArray(x) { return Array.isArray(x) || (ArrayBuffer.isView(x) && !(x instanceof DataView)); }
export function arrDescOf(a) {
  if (Array.isArray(a)) return a.$t || "[Ljava.lang.Object;";
  return TYPED_DESC.get(a.constructor) || "[Ljava.lang.Object;";
}
function tagged(a, desc) { Object.defineProperty(a, "$t", { value: desc, enumerable: false, writable: true }); return a; }
export function newArr(desc, n) {
  if (n < 0) throw jthrow("java.lang.NegativeArraySizeException", String(n));
  const k = desc[1];
  if (desc.length === 2 && TYPED[k]) return new TYPED[k](n);
  if (desc === "[Z") return tagged(new Array(n).fill(false), desc);
  return tagged(new Array(n).fill(null), desc);
}
export function na(desc, lens) {
  const make = (d, i) => {
    const a = newArr(d, lens[i]);
    if (i + 1 < lens.length) for (let k = 0; k < a.length; k++) a[k] = make(d.slice(1), i + 1);
    return a;
  };
  for (const n of lens) if (n < 0) throw jthrow("java.lang.NegativeArraySizeException", String(n));
  return make(desc, 0);
}
export function al(desc, elems) {
  const k = desc[1];
  if (desc.length === 2 && TYPED[k]) return TYPED[k].from(elems);
  return tagged(elems, desc);
}
export function arr(elems, desc) { return tagged(elems, "[" + desc); }
function aioobe(i, a) { return jthrow("java.lang.ArrayIndexOutOfBoundsException", `Index ${i} out of bounds for length ${a.length}`); }
export function ai(a, i) { if (i >>> 0 >= a.length) throw aioobe(i, a); return a[i]; }
export function ix(a, i) { if (i >>> 0 >= a.length) throw aioobe(i, a); return i; }
export function aclone(a) {
  nn(a);
  if (Array.isArray(a)) return tagged(a.slice(), a.$t);
  return a.slice();
}
export function isArr(x, desc) {
  if (x === null || !isJArray(x)) return false;
  const d = arrDescOf(x);
  if (d === desc) return true;
  if (desc === "[Ljava.lang.Object;") return d.length > 2 || d[1] === "L";
  return false;
}
export function castArr(x, desc) {
  if (x === null || isArr(x, desc)) return x;
  throw jthrow("java.lang.ClassCastException", cceMessage(className(x), desc));
}
for (const P of [Array.prototype, ...Object.values(TYPED).map((C) => C.prototype)]) {
  for (const [k, f] of Object.entries({
    getClass$0() { return classOf(this); },
    equals$1(o) { return this === o; },
    hashCode$0() { return idHash(this); },
    toString$0() { return str(arrDescOf(this) + "@" + idHash(this).toString(16)); },
  })) Object.defineProperty(P, k, { value: f, enumerable: false, configurable: true, writable: true });
}

// ------------------------------------------------------------------ type tests & casts
const STRING_SUPERS = new Set(["java.lang.String", "java.lang.Object", "java.lang.CharSequence", "java.lang.Comparable"]);
export function isInst(x, q) {
  if (x === null || x === undefined) return false;
  if (x instanceof String) return STRING_SUPERS.has(q);
  if (isJArray(x)) return q === "java.lang.Object";
  const c = x.constructor;
  return !!(c && c.$supers && c.$supers.has(q));
}
// JDK 21 message: "class A cannot be cast to class B (A and B are in module java.base of loader 'bootstrap')"
export function cceMessage(from, to) {
  const where = (n) => (/^(java|javax|jdk)\./.test(n) ? "module java.base of loader 'bootstrap'" : "unnamed module of loader 'app'");
  const wf = where(from), wt = where(to);
  const tail = wf === wt ? `${from} and ${to} are in ${wf}` : `${from} is in ${wf}; ${to} is in ${wt}`;
  return `class ${from} cannot be cast to class ${to} (${tail})`;
}
export function cast(x, q) {
  if (x === null || isInst(x, q)) return x;
  const target = (L[q] && L[q].$name) || q;
  throw jthrow("java.lang.ClassCastException", cceMessage(className(x), target));
}

// ------------------------------------------------------------------ misc helpers used by generated code
export const eq = (a, b) => a === b || (a !== null && a !== undefined && b !== undefined && a.equals$1(b));
export const hash = (o) => (o === null || o === undefined ? 0 : o.hashCode$0());
export function enumValueOf(cls, name) {
  nn(name);
  for (const v of cls.$values) if (v.$nm === name.valueOf()) return v;
  throw jthrow("java.lang.IllegalArgumentException", `No enum constant ${cls.$name.replace(/\$/g, ".")}.${name.valueOf()}`);
}

// ------------------------------------------------------------------ console
rt.outBuf = [];
rt.outLen = 0;
rt.outLimit = 1 << 20;
rt.print = (text) => {
  if (rt.outLen > rt.outLimit) return;
  rt.outBuf.push(text);
  rt.outLen += text.length;
  if (rt.outLen > rt.outLimit) rt.outBuf.push("\n... output truncated ...\n");
};
rt.err = rt.print;

Object.assign(rt, {
  JObject, lit, str, sv, s, fn, mixin, thrown, nn, jex, matchErr, tick, idiv, imod, ldiv, lmod, d2i, d2l, icmp, dstr, fstr,
  B, unbox, na, al, arr, ai, ix, aclone, isArr, castArr, isInst, cast, eq, hash, enumValueOf, classOf, cceMessage, className,
  longHash, dblHash: (d) => longHash(doubleBits(d)), fltHash: (f) => floatBits(f),
  dblEq: (a, b) => doubleBits(a) === doubleBits(b), fltEq: (a, b) => floatBits(a) === floatBits(b),
});
defClass("java.lang.Class", JClass);
