// java.lang runtime: String, StringBuilder, wrapper statics, Math, System, Objects, formatting.
import {
  L, rt, JObject, defClass, defIface, str, sv, s, nn, npe, jthrow, idHash, B, JInteger, JLong, JDouble, JFloat, JCharacter, JBoolean,
  JShort, JByte, TRUE, FALSE, dcmp, doubleBits, floatBits, longHash, icmp, d2i, d2l, newArr, isJArray, arrDescOf, primStr,
} from "./core.js";
import { dstr, fstr } from "../format.js";
import * as U from "./unicode-data.js";
import { jpow, jhypot } from "./jmath.js";

const SP = String.prototype;
const def = (proto, methods) => {
  for (const [k, f] of Object.entries(methods)) Object.defineProperty(proto, k, { value: f, enumerable: false, configurable: true, writable: true });
};
const sioobe = (msg) => jthrow("java.lang.StringIndexOutOfBoundsException", msg);
const checkRange = (b, e, len) => {
  if (b < 0 || e > len || b > e) throw sioobe(`Range [${b}, ${e}) out of bounds for length ${len}`);
};
const cs = (x) => (nn(x), x.valueOf ? (typeof x.valueOf() === "string" ? x.valueOf() : sv(x.toString$0())) : String(x));

// ------------------------------------------------------------------ Java regex -> JS regex
const reCache = new Map();
export function jre(pattern, flags = "") {
  const key = pattern + "/" + flags;
  let re = reCache.get(key);
  if (re) { re.lastIndex = 0; return re; }
  let p = pattern;
  let f = flags;
  // inline flags at the start: (?i)
  const m = /^\(\?([imsx]+)\)/.exec(p);
  if (m) { p = p.slice(m[0].length); for (const c of m[1]) if (c !== "x" && !f.includes(c)) f += c; }
  // possessive quantifiers -> greedy; \p{Alpha} etc -> unicode properties; \h -> [ \t]
  p = p.replace(/([*+?}])\+/g, "$1")
    .replace(/\\p\{Alpha\}/g, "[a-zA-Z]").replace(/\\p\{Digit\}/g, "[0-9]").replace(/\\p\{Alnum\}/g, "[a-zA-Z0-9]")
    .replace(/\\p\{Upper\}/g, "[A-Z]").replace(/\\p\{Lower\}/g, "[a-z]").replace(/\\p\{Punct\}/g, "[!-\\/:-@\\[-`{-~]")
    .replace(/\\p\{Space\}/g, "\\s").replace(/\\p\{L\}/g, "\\p{L}").replace(/\\h/g, "[ \\t\\xA0\\u1680\\u180e\\u2000-\\u200a\\u202f\\u205f\\u3000]")
    .replace(/\\Q([\s\S]*?)(\\E|$)/g, (_, lit) => lit.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&"))
    .replace(/\(\?<([a-zA-Z][a-zA-Z0-9]*)>/g, "(?<$1>");
  try { re = new RegExp(p, f + (/\\p\{/.test(p) ? "u" : "")); }
  catch (e) { throw jthrow("java.util.regex.PatternSyntaxException", `${e.message} near index 0\n${pattern}`); }
  reCache.set(key, re);
  return re;
}
function javaReplacement(rep, groupCount = -1) {
  // Java: $1 / ${name} groups, \x escapes; JS: $1 / $<name>, $$ for a literal $
  let out = "";
  for (let i = 0; i < rep.length; i++) {
    const c = rep[i];
    if (c === "\\") { i++; if (i >= rep.length) throw jthrow("java.lang.IllegalArgumentException", "character to be escaped is missing"); out += rep[i] === "$" ? "$$" : rep[i]; }
    else if (c === "$") {
      if (rep[i + 1] === "{") { const j = rep.indexOf("}", i); out += "$<" + rep.slice(i + 2, j) + ">"; i = j; }
      else if (/[0-9]/.test(rep[i + 1] || "")) {
        let j = i + 1, num = "";
        while (j < rep.length && /[0-9]/.test(rep[j])) { const cand = num + rep[j]; if (groupCount >= 0 && num && Number(cand) > groupCount) break; num = cand; j++; }
        if (groupCount >= 0 && Number(num) > groupCount) throw jthrow("java.lang.IndexOutOfBoundsException", "No group " + num);
        // JS two-digit group syntax ($01..$99) ends the reference exactly where Java's parsing ended
        out += num === "0" ? "$&" : "$" + (Number(num) < 10 ? "0" + Number(num) : String(Number(num)));
        i = j - 1;
      }
      else throw jthrow("java.lang.IllegalArgumentException", "Illegal group reference");
    } else out += c;
  }
  return out;
}
const groups = (re) => new RegExp(re.source + "|", re.flags.replace("g", "")).exec("").length - 1;
const META = new Set([".", "$", "|", "(", ")", "[", "{", "^", "?", "*", "+", "\\"]);
// a port of java.util.regex.Pattern.split (String.split's fast path behaves the same)
export function jsplit(text, regex, limit = 0) {
  const literal = (regex.length === 1 && !META.has(regex)) || (regex.length === 2 && regex[0] === "\\" && !/[0-9a-zA-Z]/.test(regex[1]));
  const matches = function* () {
    if (literal) {
      const sep = regex.length === 2 ? regex[1] : regex;
      let from = 0, j;
      while ((j = text.indexOf(sep, from)) >= 0) { yield [j, j + 1]; from = j + 1; }
      return;
    }
    const base = jre(regex);
    const re = new RegExp(base.source, base.flags.replace("g", "") + "g");
    let from = 0;
    while (from <= text.length) {
      re.lastIndex = from;
      const m = re.exec(text);
      if (m === null) return;
      const s = m.index, e = s + m[0].length;
      yield [s, e];
      from = e === s ? e + 1 : e;
    }
  };
  let index = 0;
  const limited = limit > 0;
  const list = [];
  for (const [s, e] of matches()) {
    if (!limited || list.length < limit - 1) {
      if (index === 0 && s === 0 && s === e) continue; // no empty leading substring for a zero-width match at 0
      list.push(text.slice(index, s));
      index = e;
    } else if (list.length === limit - 1) {
      list.push(text.slice(index));
      index = e;
    }
  }
  if (index === 0) return [text];
  if (!limited || list.length < limit) list.push(text.slice(index));
  let n = list.length;
  if (limit === 0) while (n > 0 && list[n - 1] === "") n--;
  return list.slice(0, n);
}

// ------------------------------------------------------------------ String instance methods
const toCharArr = (x) => { const a = new Uint16Array(x.length); for (let i = 0; i < x.length; i++) a[i] = x.charCodeAt(i); return a; };
function javaLower(x) { let r = ""; for (const ch of x) r += ch === "\u0130" ? "i\u0307" : ch.toLowerCase(); return r; }
function hashStr(x) { let h = 0; for (let i = 0; i < x.length; i++) h = (Math.imul(h, 31) + x.charCodeAt(i)) | 0; return h; }
def(SP, {
  length$0() { return this.length; },
  charAt$1(i) { if (i >>> 0 >= this.length) throw sioobe(`Index ${i} out of bounds for length ${this.length}`); return this.charCodeAt(i); },
  isEmpty$0() { return this.length === 0; },
  isBlank$0() { return /^[\s\u2000-\u200a\u2028\u2029\u3000\u1680\u205f]*$/.test(this.valueOf()) && !/[\u00a0\u2007\u202f]/.test(this.valueOf()); },
  substring$1(b) { if (b < 0 || b > this.length) throw sioobe(`Range [${b}, ${this.length}) out of bounds for length ${this.length}`); return b === 0 ? this : str(this.valueOf().slice(b)); },
  substring$2(b, e) { checkRange(b, e, this.length); return b === 0 && e === this.length ? this : str(this.valueOf().slice(b, e)); },
  subSequence$2(b, e) { return this.substring$2(b, e); },
  indexOf$I(c) { return this.valueOf().indexOf(String.fromCharCode(c)); },
  indexOf$S(x) { return this.valueOf().indexOf(cs(x)); },
  indexOf$II(c, f) { return this.valueOf().indexOf(String.fromCharCode(c), Math.max(0, f)); },
  indexOf$SI(x, f) { const t = cs(x); return f >= this.length ? (t.length === 0 ? this.length : -1) : this.valueOf().indexOf(t, Math.max(0, f)); },
  lastIndexOf$I(c) { return this.valueOf().lastIndexOf(String.fromCharCode(c)); },
  lastIndexOf$S(x) { return this.valueOf().lastIndexOf(cs(x)); },
  lastIndexOf$II(c, f) { return f < 0 ? -1 : this.valueOf().lastIndexOf(String.fromCharCode(c), f); },
  lastIndexOf$SI(x, f) { return f < 0 ? -1 : this.valueOf().lastIndexOf(cs(x), f); },
  contains$1(x) { return this.valueOf().includes(cs(x)); },
  startsWith$1(p) { return this.valueOf().startsWith(cs(p)); },
  startsWith$2(p, off) { return off >= 0 && off <= this.length && this.valueOf().startsWith(cs(p), off); },
  endsWith$1(x) { return this.valueOf().endsWith(cs(x)); },
  equals$1(o) { return o instanceof String && o.valueOf() === this.valueOf(); },
  equalsIgnoreCase$1(o) { return o !== null && o.length === this.length && sameIgnoreCase(this.valueOf(), o.valueOf()); },
  contentEquals$1(o) { return cs(o) === this.valueOf(); },
  compareTo$1(o) { return compareStr(this.valueOf(), nn(o).valueOf()); },
  compareToIgnoreCase$1(o) { return compareIgnoreCase(this.valueOf(), nn(o).valueOf()); },
  hashCode$0() { let h = this.$h; if (h === undefined) { h = hashStr(this.valueOf()); try { Object.defineProperty(this, "$h", { value: h }); } catch { /* */ } } return h; },
  toLowerCase$0() { const v = this.valueOf(), r = javaLower(v); return r === v ? this : str(r); },
  toUpperCase$0() { const v = this.valueOf(), r = v.toUpperCase(); return r === v ? this : str(r); },
  trim$0() { const v = this.valueOf(); let b = 0, e = v.length; while (b < e && v.charCodeAt(b) <= 32) b++; while (e > b && v.charCodeAt(e - 1) <= 32) e--; return b === 0 && e === v.length ? this : str(v.slice(b, e)); },
  strip$0() { const v = this.valueOf(), r = v.replace(/^[\s\u2000-\u200a\u2028\u2029\u3000\u1680\u205f]+|[\s\u2000-\u200a\u2028\u2029\u3000\u1680\u205f]+$/g, ""); return r === v ? this : str(r); },
  stripLeading$0() { const v = this.valueOf(), r = v.replace(/^\s+/, ""); return r === v ? this : str(r); },
  stripTrailing$0() { const v = this.valueOf(), r = v.replace(/\s+$/, ""); return r === v ? this : str(r); },
  toCharArray$0() { return toCharArr(this.valueOf()); },
  chars$0() { const v = this.valueOf(); return L["java.util.stream.IntStream"].ofArray(Array.from({ length: v.length }, (_, i) => v.charCodeAt(i))); },
  split$1(re) { return splitToArr(this.valueOf(), cs(re), 0); },
  split$2(re, lim) { return splitToArr(this.valueOf(), cs(re), lim); },
  replace$CC(a, b) { const v = this.valueOf(); if (!v.includes(String.fromCharCode(a))) return this; return str(v.split(String.fromCharCode(a)).join(String.fromCharCode(b))); },
  replace$SS(a, b) { const v = this.valueOf(), x = cs(a), y = cs(b); return str(x.length === 0 ? y + v.split("").join(y) + y : v.split(x).join(y)); },
  replaceAll$2(re, rep) { const r = jre(cs(re)); return str(this.valueOf().replace(new RegExp(r.source, r.flags.includes("g") ? r.flags : r.flags + "g"), javaReplacement(cs(rep), groups(r)))); },
  replaceFirst$2(re, rep) { const r = jre(cs(re)); return str(this.valueOf().replace(new RegExp(r.source, r.flags.replace("g", "")), javaReplacement(cs(rep), groups(r)))); },
  matches$1(re) { const r = jre(cs(re)); return new RegExp("^(?:" + r.source + ")$", r.flags.replace("g", "")).test(this.valueOf()); },
  repeat$1(n) { if (n < 0) throw jthrow("java.lang.IllegalArgumentException", "count is negative: " + n); return n === 1 ? this : str(this.valueOf().repeat(n)); },
  concat$1(o) { const x = nn(o).valueOf(); return x.length === 0 ? this : str(this.valueOf() + x); },
  intern$0() { return rt.lit(this.valueOf()); },
  toString$0() { return this; },
  getClass$0() { return rt.classOf(this); },
  codePointAt$1(i) { if (i >>> 0 >= this.length) throw sioobe(`Index ${i} out of bounds for length ${this.length}`); return this.valueOf().codePointAt(i); },
});
function splitToArr(text, re, lim) { const parts = jsplit(text, re, lim); return rt.arr(parts.map(str), "Ljava.lang.String;"); }
function sameIgnoreCase(a, b) {
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (x === y) continue;
    const ux = x.toUpperCase(), uy = y.toUpperCase();
    if (ux === uy) continue;
    if (ux.toLowerCase() === uy.toLowerCase()) continue;
    return false;
  }
  return true;
}
export function compareStr(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { const d = a.charCodeAt(i) - b.charCodeAt(i); if (d) return d; }
  return a.length - b.length;
}
function compareIgnoreCase(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    let x = a.charCodeAt(i), y = b.charCodeAt(i);
    if (x !== y) {
      x = String.fromCharCode(x).toUpperCase().charCodeAt(0); y = String.fromCharCode(y).toUpperCase().charCodeAt(0);
      if (x !== y) { x = String.fromCharCode(x).toLowerCase().charCodeAt(0); y = String.fromCharCode(y).toLowerCase().charCodeAt(0); if (x !== y) return x - y; }
    }
  }
  return a.length - b.length;
}

// String class (constructors + statics)
class JStringClass extends JObject {
  $init$0() { return str(""); }
  $init$S(x) { return str(nn(x).valueOf()); }
  $init$CA(a) { return str(charsToStr(nn(a), 0, a.length)); }
  $init$SB(sb) { return str(nn(sb).toString$0().valueOf()); }
  $init$3(a, off, n) { nn(a); if (off < 0 || n < 0 || off + n > a.length) throw sioobe(`offset ${off}, count ${n}, length ${a.length}`); return str(charsToStr(a, off, n)); }
  static valueOf$O(o) { return o === null ? str("null") : o.toString$0(); }
  static valueOf$I(i) { return str(String(i)); }
  static valueOf$J(l) { return str(String(l)); }
  static valueOf$C(c) { return str(String.fromCharCode(c)); }
  static valueOf$D(d) { return str(dstr(d)); }
  static valueOf$F(f) { return str(fstr(f)); }
  static valueOf$Z(b) { return str(String(b)); }
  static valueOf$CA(a) { return str(charsToStr(nn(a), 0, a.length)); }
  static valueOf$3(a, off, n) { return JStringClass.prototype.$init$3(a, off, n); }
  static copyValueOf$1(a) { return str(charsToStr(nn(a), 0, a.length)); }
  static join$V(sep, parts) { const sp = cs(sep); return str(Array.from(nn(parts), (p) => s(p)).join(sp)); }
  static join$I(sep, it) { const sp = cs(sep); const out = []; const i = nn(it).iterator$0(); while (i.hasNext$0()) out.push(s(i.next$0())); return str(out.join(sp)); }
  static format$2(fmt, args) { return str(jformat(nn(fmt).valueOf(), args || [])); }
}
export function charsToStr(a, off, n) {
  let r = "";
  const CH = 8192;
  for (let i = off; i < off + n; i += CH) r += String.fromCharCode.apply(null, Array.from(a.subarray ? a.subarray(i, Math.min(off + n, i + CH)) : a.slice(i, Math.min(off + n, i + CH))));
  return r;
}
defClass("java.lang.String", JStringClass, ["java.lang.CharSequence", "java.lang.Comparable"]);
defIface("java.lang.CharSequence", class CharSequence extends JObject {});
defIface("java.lang.Comparable", class Comparable extends JObject {});
defIface("java.lang.Runnable", class Runnable extends JObject {});
defIface("java.lang.AutoCloseable", class AutoCloseable extends JObject {});
class Iterable extends JObject {
  forEach$1(action) { nn(action); const it = this.iterator$0(); while (it.hasNext$0()) action.accept$1(it.next$0()); }
}
defIface("java.lang.Iterable", Iterable);

// ------------------------------------------------------------------ StringBuilder / StringBuffer
class StringBuilder extends JObject {
  constructor() { super(); this.parts = []; this.cache = ""; this.dirty = false; }
  get v() { if (this.dirty) { this.cache += this.parts.join(""); this.parts.length = 0; this.dirty = false; } return this.cache; }
  set v(x) { this.cache = x; this.parts.length = 0; this.dirty = false; }
  add(x) { this.parts.push(x); this.dirty = true; if (this.parts.length > 512) this.v; return this; }
  $init$0() { return this; }
  $init$I(n) { if (n < 0) throw jthrow("java.lang.NegativeArraySizeException", String(n)); return this; }
  $init$S(x) { this.v = nn(x).valueOf(); return this; }
  $init$CS(x) { this.v = cs(x); return this; }
  append$O(o) { return this.add(s(o)); }
  append$S(x) { return this.add(x === null ? "null" : x.valueOf()); }
  append$CS(x) { return this.add(x === null ? "null" : cs(x)); }
  append$C(c) { return this.add(String.fromCharCode(c)); }
  append$I(i) { return this.add(String(i)); }
  append$J(l) { return this.add(String(l)); }
  append$D(d) { return this.add(dstr(d)); }
  append$F(f) { return this.add(fstr(f)); }
  append$Z(b) { return this.add(String(b)); }
  append$CA(a) { return this.add(charsToStr(nn(a), 0, a.length)); }
  append$3(x, b, e) { const t = x === null ? "null" : cs(x); if (b < 0 || b > e || e > t.length) throw jthrow("java.lang.IndexOutOfBoundsException", `start ${b}, end ${e}, length ${t.length}`); return this.add(t.slice(b, e)); }
  insAt(off, t) { const v = this.v; if (off < 0 || off > v.length) throw sioobe(`offset ${off}, length ${v.length}`); this.v = v.slice(0, off) + t + v.slice(off); return this; }
  insert$O(off, o) { return this.insAt(off, s(o)); }
  insert$S(off, x) { return this.insAt(off, x === null ? "null" : x.valueOf()); }
  insert$C(off, c) { return this.insAt(off, String.fromCharCode(c)); }
  insert$I(off, i) { return this.insAt(off, String(i)); }
  insert$J(off, l) { return this.insAt(off, String(l)); }
  insert$D(off, d) { return this.insAt(off, dstr(d)); }
  insert$Z(off, b) { return this.insAt(off, String(b)); }
  insert$CA(off, a) { return this.insAt(off, charsToStr(nn(a), 0, a.length)); }
  reverse$0() {
    const v = this.v; let r = "";
    for (let i = v.length - 1; i >= 0; i--) {
      const c = v.charCodeAt(i);
      if (c >= 0xdc00 && c <= 0xdfff && i > 0) { const h = v.charCodeAt(i - 1); if (h >= 0xd800 && h <= 0xdbff) { r += v[i - 1] + v[i]; i--; continue; } }
      r += v[i];
    }
    this.v = r; return this;
  }
  deleteCharAt$1(i) { const v = this.v; if (i >>> 0 >= v.length) throw sioobe(`index ${i},length ${v.length}`); this.v = v.slice(0, i) + v.slice(i + 1); return this; }
  delete$2(b, e) { const v = this.v; if (e > v.length) e = v.length; if (b < 0 || b > e) throw sioobe(`start ${b}, end ${e}, length ${v.length}`); this.v = v.slice(0, b) + v.slice(e); return this; }
  replace$3(b, e, x) { const v = this.v; if (b < 0 || b > v.length || b > e) throw sioobe(`start ${b}, end ${e}, length ${v.length}`); if (e > v.length) e = v.length; this.v = v.slice(0, b) + nn(x).valueOf() + v.slice(e); return this; }
  setCharAt$2(i, c) { const v = this.v; if (i >>> 0 >= v.length) throw sioobe(`index ${i},length ${v.length}`); this.v = v.slice(0, i) + String.fromCharCode(c) + v.slice(i + 1); }
  setLength$1(n) { if (n < 0) throw sioobe(String(n)); const v = this.v; this.v = n <= v.length ? v.slice(0, n) : v + "\0".repeat(n - v.length); }
  charAt$1(i) { const v = this.v; if (i >>> 0 >= v.length) throw sioobe(`index ${i},length ${v.length}`); return v.charCodeAt(i); }
  length$0() { return this.dirty ? this.v.length : this.cache.length; }
  isEmpty$0() { return this.length$0() === 0; }
  indexOf$1(x) { return this.v.indexOf(nn(x).valueOf()); }
  indexOf$2(x, f) { return this.v.indexOf(nn(x).valueOf(), Math.max(0, f)); }
  lastIndexOf$1(x) { return this.v.lastIndexOf(nn(x).valueOf()); }
  lastIndexOf$2(x, f) { return f < 0 ? -1 : this.v.lastIndexOf(nn(x).valueOf(), f); }
  substring$1(b) { const v = this.v; checkRange(b, v.length, v.length); return str(v.slice(b)); }
  substring$2(b, e) { const v = this.v; checkRange(b, e, v.length); return str(v.slice(b, e)); }
  capacity$0() { return Math.max(16, this.v.length); }
  compareTo$1(o) { return compareStr(this.v, nn(o).v); }
  chars$0() { return SP.chars$0.call(this.v); }
  toString$0() { return str(this.v); }
}
defClass("java.lang.StringBuilder", StringBuilder, ["java.lang.CharSequence", "java.lang.Comparable"]);
class StringBuffer extends StringBuilder {}
defClass("java.lang.StringBuffer", StringBuffer, ["java.lang.CharSequence"]);

// ------------------------------------------------------------------ number parsing
function nfe(x) { return jthrow("java.lang.NumberFormatException", x === null ? "Cannot parse null string: null" : `For input string: "${x}"`); }
function nfeRadix(x, radix) { return jthrow("java.lang.NumberFormatException", `For input string: "${x}"${radix !== 10 ? " under radix " + radix : ""}`); }
function parseIntegral(sx, radix, bits) {
  if (sx === null) throw jthrow("java.lang.NumberFormatException", "Cannot parse null string: null");
  const x = sx.valueOf();
  if (radix < 2 || radix > 36) throw jthrow("java.lang.NumberFormatException", `radix ${radix} out of range`);
  if (!x.length) throw jthrow("java.lang.NumberFormatException", 'For input string: ""' + (radix !== 10 ? ` under radix ${radix}` : ""));
  let i = 0, neg = false;
  if (x[0] === "-" || x[0] === "+") { neg = x[0] === "-"; i = 1; if (x.length === 1) throw nfeRadix(x, radix); }
  let v = 0n;
  const R = BigInt(radix);
  for (; i < x.length; i++) {
    const d = digitOf(x.charCodeAt(i), radix);
    if (d < 0) throw nfeRadix(x, radix);
    v = v * R + BigInt(d);
    if (v > (1n << BigInt(bits - 1))) throw nfeRadix(x, radix);
  }
  if (neg) v = -v;
  if (v > (1n << BigInt(bits - 1)) - 1n || v < -(1n << BigInt(bits - 1))) throw nfeRadix(x, radix);
  return v;
}
function CH_isDigit(c) { return CH.isDigit(c); }
function CH_numeric(c) { const k = runFind(U.numeric, 4, c); return k < 0 ? -1 : U.numeric[k + 2] + U.numeric[k + 3] * (c - U.numeric[k]); }
function digitOf(c, radix) {
  let d = -1;
  if (c >= 48 && c <= 57) d = c - 48;
  else if (c >= 97 && c <= 122) d = c - 87;
  else if (c >= 65 && c <= 90) d = c - 55;
  else if (c >= 0xff10 && c <= 0xff19) d = c - 0xff10;
  else if (c < 0x10000 && CH_isDigit(c)) d = CH_numeric(c);
  return d >= 0 && d < radix ? d : -1;
}
export function parseDouble(sx) {
  if (sx === null) throw npe();
  const x = sx.valueOf().trim();
  if (/^[+-]?(NaN|Infinity)$/.test(x)) return x.includes("NaN") ? NaN : x[0] === "-" ? -Infinity : Infinity;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[fFdD]?$/.test(x)) {
    if (/^[+-]?0[xX][0-9a-fA-F]*\.?[0-9a-fA-F]*[pP][+-]?\d+[fFdD]?$/.test(x)) return hexFloat(x);
    throw jthrow("java.lang.NumberFormatException", x.length ? `For input string: "${sx.valueOf()}"` : "empty String");
  }
  return parseFloat(x.replace(/[fFdD]$/, ""));
}
function hexFloat(x) {
  const m = /^([+-]?)0[xX]([0-9a-fA-F]*)\.?([0-9a-fA-F]*)[pP]([+-]?\d+)/.exec(x);
  const mant = parseInt((m[2] || "0") + (m[3] || ""), 16) / Math.pow(16, (m[3] || "").length);
  return (m[1] === "-" ? -1 : 1) * mant * Math.pow(2, parseInt(m[4], 10));
}

// ------------------------------------------------------------------ wrapper statics
const charStr = (c) => String.fromCharCode(c);
// Character classification uses JDK 21 tables for the BMP (exactly like java.lang.Character); supplementary
// code points fall back to the JS engine's Unicode data.
const bitmap = (ranges) => {
  const b = new Uint8Array(8192);
  for (let i = 0; i < ranges.length; i += 2) for (let c = ranges[i], e = ranges[i] + ranges[i + 1]; c < e; c++) b[c >> 3] |= 1 << (c & 7);
  return b;
};
const lazyBits = (ranges) => { let b = null; return (c) => { if (b === null) b = bitmap(ranges); return (b[c >> 3] >> (c & 7)) & 1; }; };
const runFind = (runs, width, c) => {
  let lo = 0, hi = runs.length / width - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, s0 = runs[mid * width];
    if (c < s0) hi = mid - 1;
    else if (c >= s0 + runs[mid * width + 1]) lo = mid + 1;
    else return mid * width;
  }
  return -1;
};
const prop = (ranges, re) => { const t = lazyBits(ranges); return (c) => (c >= 0 && c < 0x10000 ? t(c) === 1 : c >= 0 && c <= 0x10ffff && re.test(String.fromCodePoint(c))); };
const caseMap = (runs, jsFn) => (c) => {
  if (c < 0 || c > 0x10ffff) return c;
  if (c >= 0x10000) { const u = jsFn(String.fromCodePoint(c)); return u.length === 2 && u.codePointAt(0) > 0xffff ? u.codePointAt(0) : c; }
  const k = runFind(runs, 3, c);
  return k < 0 ? c : c + runs[k + 2];
};
const isWs = prop(U.whitespace, /[\t-\r\x1c-\x20]/u);
const CH = {
  isDigit: prop(U.digit, /\p{Nd}/u),
  isLetter: prop(U.letter, /\p{L}/u),
  isLetterOrDigit: prop(U.letterOrDigit, /[\p{L}\p{Nd}]/u),
  isAlphabetic: prop(U.alphabetic, /\p{Alphabetic}/u),
  isUpperCase: prop(U.upper, /\p{Uppercase}/u),
  isLowerCase: prop(U.lower, /\p{Lowercase}/u),
  isSpaceChar: prop(U.spaceChar, /[\p{Zs}\p{Zl}\p{Zp}]/u),
  isWhitespace: isWs,
  toUpperCase: caseMap(U.toUpper, (x) => x.toUpperCase()),
  toLowerCase: caseMap(U.toLower, (x) => x.toLowerCase()),
  getNumericValue: (c) => {
    if (c < 0 || c >= 0x10000) return digitOf(c, 10);
    const k = runFind(U.numeric, 4, c);
    return k < 0 ? -1 : U.numeric[k + 2] + U.numeric[k + 3] * (c - U.numeric[k]);
  },
};
Object.assign(JCharacter, {
  isDigit$C: CH.isDigit, isDigit$I: CH.isDigit, isLetter$C: CH.isLetter, isLetter$I: CH.isLetter,
  isLetterOrDigit$C: CH.isLetterOrDigit, isLetterOrDigit$I: CH.isLetterOrDigit, isAlphabetic$1: CH.isAlphabetic,
  isUpperCase$C: CH.isUpperCase, isUpperCase$I: CH.isUpperCase, isLowerCase$C: CH.isLowerCase, isLowerCase$I: CH.isLowerCase,
  isWhitespace$C: isWs, isWhitespace$I: isWs, isSpaceChar$1: CH.isSpaceChar,
  toUpperCase$C: (c) => CH.toUpperCase(c) & 0xffff, toUpperCase$I: CH.toUpperCase, toLowerCase$C: (c) => CH.toLowerCase(c) & 0xffff, toLowerCase$I: CH.toLowerCase,
  getNumericValue$C: CH.getNumericValue, getNumericValue$I: CH.getNumericValue,
  digit$C: (c, r) => digitOf(c, r), digit$I: (c, r) => digitOf(c, r),
  forDigit$2: (d, r) => (r < 2 || r > 36 || d < 0 || d >= r ? 0 : d < 10 ? 48 + d : 87 + d),
  valueOf$1: (c) => B.C(c), toString$C: (c) => str(charStr(c)), toString$I: (c) => str(String.fromCodePoint(c)),
  compare$2: (a, b) => a - b, hashCode$C: (c) => c, toChars$1: (c) => { const st = String.fromCodePoint(c); const a = new Uint16Array(st.length); for (let i = 0; i < st.length; i++) a[i] = st.charCodeAt(i); return a; },
});
JCharacter.prototype.$init$C = function (c) { return new JCharacter(c); };

const bitCount = (i) => { i = i - ((i >>> 1) & 0x55555555); i = (i & 0x33333333) + ((i >>> 2) & 0x33333333); i = (i + (i >>> 4)) & 0x0f0f0f0f; return Math.imul(i, 0x01010101) >>> 24; };
const ntz = (i) => (i === 0 ? 32 : 31 - Math.clz32(i & -i));
Object.assign(JInteger, {
  parseInt$1: (x) => Number(parseIntegral(x, 10, 32)), parseInt$2: (x, r) => Number(parseIntegral(x, r, 32)),
  valueOf$I: (i) => B.I(i), valueOf$S: (x) => B.I(Number(parseIntegral(x, 10, 32))), valueOf$SI: (x, r) => B.I(Number(parseIntegral(x, r, 32))),
  toString$I: (i) => str(String(i)), toString$II: (i, r) => str((r < 2 || r > 36 ? 10 : r) === 10 ? String(i) : i.toString(r < 2 || r > 36 ? 10 : r)),
  toBinaryString$1: (i) => str((i >>> 0).toString(2)), toHexString$1: (i) => str((i >>> 0).toString(16)), toOctalString$1: (i) => str((i >>> 0).toString(8)),
  compare$2: icmp, sum$2: (a, b) => (a + b) | 0, max$2: Math.max, min$2: Math.min, signum$1: (i) => (i > 0 ? 1 : i < 0 ? -1 : 0),
  bitCount$1: bitCount, reverse$1: (i) => { let r = 0; for (let k = 0; k < 32; k++) { r = (r << 1) | (i & 1); i >>>= 1; } return r | 0; },
  reverseBytes$1: (i) => ((i << 24) | ((i & 0xff00) << 8) | ((i >>> 8) & 0xff00) | (i >>> 24)) | 0,
  highestOneBit$1: (i) => (i === 0 ? 0 : (1 << (31 - Math.clz32(i))) | 0), lowestOneBit$1: (i) => i & -i,
  numberOfLeadingZeros$1: (i) => Math.clz32(i), numberOfTrailingZeros$1: ntz,
  rotateLeft$2: (i, d) => (i << d) | (i >>> -d), rotateRight$2: (i, d) => (i >>> d) | (i << -d),
  abs$1: (i) => Math.abs(i) | 0, hashCode$I: (i) => i, parseUnsignedInt$1: (x) => Number(BigInt.asIntN(32, parseIntegral(x, 10, 33))),
  divideUnsigned$2: (a, b) => { if (b === 0) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return ((a >>> 0) / (b >>> 0)) | 0; },
  remainderUnsigned$2: (a, b) => { if (b === 0) throw jthrow("java.lang.ArithmeticException", "/ by zero"); return ((a >>> 0) % (b >>> 0)) | 0; },
  compareUnsigned$2: (a, b) => icmp(a >>> 0, b >>> 0), toUnsignedString$1: (i) => str(String(i >>> 0)),
});
JInteger.prototype.$init$I = function (i) { return new JInteger(i); };
const lclz = (l) => { const u = BigInt.asUintN(64, l); if (u === 0n) return 64; return 64 - u.toString(2).length; };
Object.assign(JLong, {
  parseLong$1: (x) => parseIntegral(x, 10, 64), parseLong$2: (x, r) => parseIntegral(x, r, 64),
  valueOf$J: (l) => B.J(l), valueOf$S: (x) => B.J(parseIntegral(x, 10, 64)),
  toString$J: (l) => str(String(l)), toString$JI: (l, r) => str(l.toString(r < 2 || r > 36 ? 10 : r)),
  toBinaryString$1: (l) => str(BigInt.asUintN(64, l).toString(2)), toHexString$1: (l) => str(BigInt.asUintN(64, l).toString(16)),
  compare$2: icmp, sum$2: (a, b) => BigInt.asIntN(64, a + b), max$2: (a, b) => (a > b ? a : b), min$2: (a, b) => (a < b ? a : b),
  signum$1: (l) => (l > 0n ? 1 : l < 0n ? -1 : 0), bitCount$1: (l) => BigInt.asUintN(64, l).toString(2).replace(/0/g, "").length,
  highestOneBit$1: (l) => (l === 0n ? 0n : BigInt.asIntN(64, 1n << BigInt(63 - lclz(l)))), lowestOneBit$1: (l) => BigInt.asIntN(64, l & -l),
  numberOfLeadingZeros$1: lclz, numberOfTrailingZeros$1: (l) => { if (l === 0n) return 64; let n = 0; let u = BigInt.asUintN(64, l); while (!(u & 1n)) { u >>= 1n; n++; } return n; },
  abs$1: (l) => BigInt.asIntN(64, l < 0n ? -l : l), hashCode$J: longHash,
});
JLong.prototype.$init$J = function (l) { return new JLong(l); };
Object.assign(JShort, { parseShort$1: (x) => Number(parseIntegral(x, 10, 16)), valueOf$1: (v) => B.S(v), compare$2: (a, b) => a - b });
Object.assign(JByte, { parseByte$1: (x) => Number(parseIntegral(x, 10, 8)), valueOf$1: (v) => B.B(v), compare$2: (a, b) => a - b });
Object.assign(JDouble, {
  parseDouble$1: parseDouble, valueOf$D: (d) => B.D(d), valueOf$S: (x) => B.D(parseDouble(x)), toString$D: (d) => str(dstr(d)),
  compare$2: dcmp, isNaN$D: (d) => d !== d, isInfinite$D: (d) => d === Infinity || d === -Infinity, isFinite$1: (d) => Number.isFinite(d),
  sum$2: (a, b) => a + b, max$2: (a, b) => jmax(a, b), min$2: (a, b) => jmin(a, b), doubleToLongBits$1: doubleBits, hashCode$D: (d) => longHash(doubleBits(d)),
  doubleToRawLongBits$1: (d) => { const v = new DataView(new ArrayBuffer(8)); v.setFloat64(0, d); return v.getBigInt64(0); },
  longBitsToDouble$1: (l) => { const v = new DataView(new ArrayBuffer(8)); v.setBigInt64(0, l); return v.getFloat64(0); },
  MIN_NORMAL: 2.2250738585072014e-308,
});
JDouble.prototype.$init$D = function (d) { return new JDouble(d); };
Object.assign(JFloat, {
  parseFloat$1: (x) => Math.fround(parseDouble(x)), valueOf$1: (f) => B.F(f), toString$F: (f) => str(fstr(f)), compare$2: dcmp,
  floatToIntBits$1: floatBits, intBitsToFloat$1: (i) => { const v = new DataView(new ArrayBuffer(4)); v.setInt32(0, i); return v.getFloat32(0); },
  isNaN$F: (f) => f !== f, max$2: (a, b) => jmax(a, b), min$2: (a, b) => jmin(a, b),
});
Object.assign(JBoolean, {
  parseBoolean$1: (x) => x !== null && x.valueOf().toLowerCase() === "true", valueOf$Z: (b) => B.Z(b), valueOf$S: (x) => B.Z(x !== null && x.valueOf().toLowerCase() === "true"),
  toString$Z: (b) => str(String(b)), compare$2: (a, b) => (a === b ? 0 : a ? 1 : -1), logicalAnd$2: (a, b) => a && b, logicalOr$2: (a, b) => a || b, logicalXor$2: (a, b) => a !== b,
  TRUE, FALSE,
});

// ------------------------------------------------------------------ Math
function jmax(a, b) { if (a !== a) return a; if (a === 0 && b === 0) return Object.is(a, -0) ? b : a; return a >= b ? a : b; }
function jmin(a, b) { if (a !== a) return a; if (a === 0 && b === 0) return Object.is(a, -0) ? a : b; return a <= b ? a : b; }
const arith = (m) => jthrow("java.lang.ArithmeticException", m);
const ifloorDiv = (a, b) => { if (b === 0) throw arith("/ by zero"); const q = (a / b) | 0; return (a % b !== 0 && ((a ^ b) < 0)) ? q - 1 | 0 : q; };
const lfloorDiv = (a, b) => { if (b === 0n) throw arith("/ by zero"); const q = BigInt.asIntN(64, a / b); return (a % b !== 0n && ((a < 0n) !== (b < 0n))) ? q - 1n : q; };
const ifloorMod = (a, b) => { if (b === 0) throw arith("/ by zero"); const m = a % b; return m !== 0 && ((m ^ b) < 0) ? m + b | 0 : m | 0; };
const lfloorMod = (a, b) => { if (b === 0n) throw arith("/ by zero"); const m = a % b; return m !== 0n && ((m < 0n) !== (b < 0n)) ? m + b : m; };
// OpenJDK Math.round(double): exact bit-level rounding (half up), correct near 2^53
const jround = (d) => {
  const v = new DataView(new ArrayBuffer(8));
  v.setFloat64(0, d);
  const bits = v.getBigInt64(0);
  const biasedExp = (bits & 0x7ff0000000000000n) >> 52n;
  const shift = 1074n - biasedExp;
  if ((shift & -64n) === 0n) {
    let r = (bits & 0x000fffffffffffffn) | 0x0010000000000000n;
    if (bits < 0n) r = -r;
    return ((r >> shift) + 1n) >> 1n;
  }
  return d2l(d);
};
// OpenJDK Math.round(float)
const jroundF = (f) => {
  const v = new DataView(new ArrayBuffer(4));
  v.setFloat32(0, f);
  const bits = v.getInt32(0);
  const biasedExp = (bits & 0x7f800000) >> 23;
  const shift = 149 - biasedExp;
  if ((shift & -32) === 0) {
    let r = (bits & 0x007fffff) | 0x00800000;
    if (bits < 0) r = -r;
    return ((r >> shift) + 1) >> 1;
  }
  return d2i(f);
};
const MathC = class JMath extends JObject {};
Object.assign(MathC, {
  PI: Math.PI, E: Math.E,
  abs$I: (a) => Math.abs(a) | 0, abs$J: (a) => BigInt.asIntN(64, a < 0n ? -a : a), abs$F: (a) => Math.abs(a), abs$D: (a) => Math.abs(a),
  max$I: (a, b) => (a > b ? a : b), max$J: (a, b) => (a > b ? a : b), max$F: jmax, max$D: jmax,
  min$I: (a, b) => (a < b ? a : b), min$J: (a, b) => (a < b ? a : b), min$F: jmin, min$D: jmin,
  pow$2: jpow, sqrt$1: Math.sqrt, cbrt$1: Math.cbrt, floor$1: Math.floor, ceil$1: Math.ceil,
  rint$1: (d) => { if (!Number.isFinite(d)) return d; const f = Math.floor(d), r = d - f; if (r < 0.5) return f === 0 && d < 0 ? -0 : f; if (r > 0.5) return f + 1; return f % 2 === 0 ? f : f + 1; },
  round$F: jroundF, round$D: jround,
  exp$1: Math.exp, log$1: Math.log, log10$1: Math.log10, log1p$1: Math.log1p, sin$1: Math.sin, cos$1: Math.cos, tan$1: Math.tan,
  asin$1: Math.asin, acos$1: Math.acos, atan$1: Math.atan, atan2$2: Math.atan2, hypot$2: jhypot,
  toRadians$1: (a) => (a / 180) * Math.PI, toDegrees$1: (a) => (a * 180) / Math.PI, signum$D: Math.sign, signum$F: Math.sign, random$0: Math.random,
  floorDiv$I: ifloorDiv, floorDiv$J: lfloorDiv, floorDiv$JI: (a, b) => lfloorDiv(a, BigInt(b)),
  floorMod$I: ifloorMod, floorMod$J: lfloorMod, floorMod$JI: (a, b) => Number(lfloorMod(a, BigInt(b))),
  addExact$I: (a, b) => { const r = a + b; if (r > 2147483647 || r < -2147483648) throw arith("integer overflow"); return r; },
  addExact$J: (a, b) => { const r = a + b; if (r !== BigInt.asIntN(64, r)) throw arith("long overflow"); return r; },
  subtractExact$I: (a, b) => { const r = a - b; if (r > 2147483647 || r < -2147483648) throw arith("integer overflow"); return r; },
  subtractExact$J: (a, b) => { const r = a - b; if (r !== BigInt.asIntN(64, r)) throw arith("long overflow"); return r; },
  multiplyExact$I: (a, b) => { const r = a * b; if (r > 2147483647 || r < -2147483648) throw arith("integer overflow"); return r; },
  multiplyExact$J: (a, b) => { const r = a * b; if (r !== BigInt.asIntN(64, r)) throw arith("long overflow"); return r; },
  multiplyExact$JI: (a, b) => { const r = a * BigInt(b); if (r !== BigInt.asIntN(64, r)) throw arith("long overflow"); return r; },
  negateExact$I: (a) => { if (a === -2147483648) throw arith("integer overflow"); return -a | 0; },
  negateExact$J: (a) => { if (a === -9223372036854775808n) throw arith("long overflow"); return -a; },
  incrementExact$I: (a) => { if (a === 2147483647) throw arith("integer overflow"); return a + 1; },
  decrementExact$I: (a) => { if (a === -2147483648) throw arith("integer overflow"); return a - 1; },
  toIntExact$1: (a) => { if (a !== BigInt.asIntN(32, a)) throw arith("integer overflow"); return Number(a); },
  absExact$I: (a) => { if (a === -2147483648) throw arith("Overflow to represent absolute value of Integer.MIN_VALUE"); return Math.abs(a); },
  absExact$J: (a) => { if (a === -9223372036854775808n) throw arith("Overflow to represent absolute value of Long.MIN_VALUE"); return a < 0n ? -a : a; },
  ceilDiv$I: (a, b) => -ifloorDiv(-a | 0, b) | 0, ceilDiv$J: (a, b) => -lfloorDiv(-a, b),
  clamp$I: (v, lo, hi) => { if (lo > hi) throw jthrow("java.lang.IllegalArgumentException", `${lo} > ${hi}`); return Number(v < BigInt(lo) ? BigInt(lo) : v > BigInt(hi) ? BigInt(hi) : v); },
  clamp$J: (v, lo, hi) => { if (lo > hi) throw jthrow("java.lang.IllegalArgumentException", `${lo} > ${hi}`); return v < lo ? lo : v > hi ? hi : v; },
  clamp$D: (v, lo, hi) => Math.min(Math.max(v, lo), hi),
});
defClass("java.lang.Math", MathC);
defClass("java.lang.StrictMath", class StrictMath extends JObject {});
Object.assign(L["java.lang.StrictMath"], { sqrt$1: Math.sqrt, pow$2: jpow });
defClass("java.lang.Number", class JNumber extends JObject {});

// ------------------------------------------------------------------ System / PrintStream
class PrintStream extends JObject {
  constructor(write) { super(); this.write = write; }
  println$0() { this.write("\n"); }
  println$O(o) { this.write(s(o) + "\n"); }
  println$S(x) { this.write(sv(x) + "\n"); }
  println$C(c) { this.write(charStr(c) + "\n"); }
  println$I(i) { this.write(i + "\n"); }
  println$J(l) { this.write(l + "\n"); }
  println$D(d) { this.write(dstr(d) + "\n"); }
  println$F(f) { this.write(fstr(f) + "\n"); }
  println$Z(b) { this.write(b + "\n"); }
  println$CA(a) { this.write(charsToStr(nn(a), 0, a.length) + "\n"); }
  print$O(o) { this.write(s(o)); }
  print$S(x) { this.write(sv(x)); }
  print$C(c) { this.write(charStr(c)); }
  print$I(i) { this.write(String(i)); }
  print$J(l) { this.write(String(l)); }
  print$D(d) { this.write(dstr(d)); }
  print$F(f) { this.write(fstr(f)); }
  print$Z(b) { this.write(String(b)); }
  print$CA(a) { this.write(charsToStr(nn(a), 0, a.length)); }
  printf$2(fmt, args) { this.write(jformat(nn(fmt).valueOf(), args || [])); return this; }
  format$2(fmt, args) { return this.printf$2(fmt, args); }
  flush$0() {}
}
defClass("java.io.PrintStream", PrintStream);
const startTime = Date.now();
class System extends JObject {}
Object.assign(System, {
  out: new PrintStream((t) => rt.print(t)),
  err: new PrintStream((t) => rt.err(t)),
  currentTimeMillis$0: () => BigInt(Date.now()),
  nanoTime$0: () => BigInt(Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now() - startTime)) * 1e6)),
  arraycopy$5: (src, sp, dst, dp, n) => {
    nn(src); nn(dst);
    if (!isJArray(src) || !isJArray(dst)) throw jthrow("java.lang.ArrayStoreException", "arraycopy: source type is not an array");
    if (arrDescOf(src) !== arrDescOf(dst) && (arrDescOf(src).length === 2 || arrDescOf(dst).length === 2)) throw jthrow("java.lang.ArrayStoreException", `arraycopy: type mismatch: can not copy ${arrDescOf(src)} into ${arrDescOf(dst)}`);
    if (sp < 0 || dp < 0 || n < 0 || sp + n > src.length || dp + n > dst.length) throw jthrow("java.lang.ArrayIndexOutOfBoundsException", `arraycopy: last source index ${sp + n} out of bounds for length ${src.length}`);
    if (src === dst && sp < dp) { for (let i = n - 1; i >= 0; i--) dst[dp + i] = src[sp + i]; }
    else for (let i = 0; i < n; i++) dst[dp + i] = src[sp + i];
  },
  identityHashCode$1: (o) => (o === null ? 0 : idHash(o)),
  lineSeparator$0: () => str("\n"),
});
defClass("java.lang.System", System);

// ------------------------------------------------------------------ Objects
class Objects extends JObject {}
Object.assign(Objects, {
  equals$2: (a, b) => a === b || (a !== null && a.equals$1(b)),
  hash$1: (vals) => { if (vals === null) return 0; let h = 1; for (const v of vals) h = (Math.imul(h, 31) + (v === null ? 0 : v.hashCode$0())) | 0; return h; },
  hashCode$1: (o) => (o === null ? 0 : o.hashCode$0()),
  isNull$1: (o) => o === null, nonNull$1: (o) => o !== null,
  requireNonNull$1: (o) => { if (o === null) throw npe(); return o; },
  requireNonNull$2: (o, m) => { if (o === null) throw npe(m === null ? null : m.valueOf()); return o; },
  requireNonNullElse$2: (o, d) => (o !== null ? o : Objects.requireNonNull$2(d, str("defaultObj"))),
  toString$1: (o) => str(s(o)), toString$2: (o, d) => (o === null ? d : o.toString$0()),
  compare$3: (a, b, c) => (a === b ? 0 : c.compare$2(a, b)),
  checkIndex$2: (i, n) => { if (i < 0 || i >= n) throw jthrow("java.lang.IndexOutOfBoundsException", `Index ${i} out of bounds for length ${n}`); return i; },
});
defClass("java.util.Objects", Objects);

// ------------------------------------------------------------------ String.format (java.util.Formatter subset)
export function jformat(fmt, args) {
  let out = "", ai = 0;
  const re = /%(\d+\$)?([-#+ 0,(<]*)(\d+)?(\.\d+)?([a-zA-Z%])/g;
  let last = 0, m;
  while ((m = re.exec(fmt)) !== null) {
    out += fmt.slice(last, m.index);
    last = re.lastIndex;
    const [, pos, flags, width, prec, conv] = m;
    if (conv === "%") { out += pad("%", flags, width); continue; }
    if (conv === "n") { out += "\n"; continue; }
    let arg;
    if (pos) arg = args[parseInt(pos, 10) - 1];
    else if (flags.includes("<")) arg = args[ai - 1];
    else { if (ai >= args.length) throw jthrow("java.util.MissingFormatArgumentException", `Format specifier '${m[0]}'`); arg = args[ai++]; }
    const p = prec ? parseInt(prec.slice(1), 10) : -1;
    let text;
    const v = arg !== null && arg !== undefined && arg.v !== undefined && !(arg instanceof String) ? arg.v : arg;
    switch (conv) {
      case "d": {
        if (arg === null) { text = "null"; break; }
        if (!(arg instanceof JInteger || arg instanceof JLong || arg instanceof JShort || arg instanceof JByte)) throw jthrow("java.util.IllegalFormatConversionException", `d != ${arg.constructor.$name}`);
        let num = BigInt(v);
        const neg = num < 0n;
        let digits = (neg ? -num : num).toString();
        if (flags.includes(",")) digits = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        text = (neg ? (flags.includes("(") ? "(" : "-") : flags.includes("+") ? "+" : flags.includes(" ") ? " " : "") + digits + (neg && flags.includes("(") ? ")" : "");
        if (flags.includes("0") && width) { const w = parseInt(width, 10); const sign = /^[-+ (]/.test(text) ? text[0] : ""; const body = sign ? text.slice(1) : text; text = sign + body.padStart(w - sign.length, "0"); }
        break;
      }
      case "x": case "X": case "o": {
        if (arg === null) { text = "null"; break; }
        const bits = arg instanceof JLong ? 64 : 32;
        const u = BigInt.asUintN(bits, BigInt(v));
        text = u.toString(conv === "o" ? 8 : 16);
        if (conv === "X") text = text.toUpperCase();
        if (flags.includes("#")) text = (conv === "o" ? "0" : conv === "X" ? "0X" : "0x") + text;
        if (flags.includes("0") && width) text = text.padStart(parseInt(width, 10), "0");
        break;
      }
      case "f": case "e": case "E": case "g": {
        if (arg === null) { text = "null"; break; }
        if (!(arg instanceof JDouble || arg instanceof JFloat)) throw jthrow("java.util.IllegalFormatConversionException", `${conv} != ${arg.constructor.$name}`);
        const num = Number(v);
        if (!Number.isFinite(num)) { text = num !== num ? "NaN" : num > 0 ? (flags.includes("+") ? "+Infinity" : "Infinity") : "-Infinity"; break; }
        if (conv === "f") text = fixedHalfUp(num, p < 0 ? 6 : p, arg instanceof JFloat);
        else if (conv === "e" || conv === "E") { text = sciHalfUp(num, p < 0 ? 6 : p, arg instanceof JFloat); if (conv === "E") text = text.toUpperCase(); }
        else text = num.toPrecision(p < 0 ? 6 : p === 0 ? 1 : p);
        if (flags.includes(",")) { const [i, f] = text.split("."); text = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (f !== undefined ? "." + f : ""); }
        if (num >= 0 && !Object.is(num, -0) && flags.includes("+")) text = "+" + text;
        else if (num >= 0 && flags.includes(" ")) text = " " + text;
        if (flags.includes("0") && width) { const w = parseInt(width, 10); const sign = /^[-+ ]/.test(text) ? text[0] : ""; const body = sign ? text.slice(1) : text; text = sign + body.padStart(w - sign.length, "0"); }
        break;
      }
      case "s": case "S": text = s(arg); if (p >= 0) text = text.slice(0, p); if (conv === "S") text = text.toUpperCase(); break;
      case "c": case "C": text = arg === null ? "null" : String.fromCodePoint(typeof v === "number" ? v : 0); if (conv === "C") text = text.toUpperCase(); break;
      case "b": case "B": text = arg === null ? "false" : arg instanceof JBoolean ? String(arg.v) : "true"; if (conv === "B") text = text.toUpperCase(); break;
      case "h": text = arg === null ? "null" : (arg.hashCode$0() >>> 0).toString(16); break;
      default: throw jthrow("java.util.UnknownFormatConversionException", `Conversion = '${conv}'`);
    }
    out += pad(text, flags, width);
  }
  out += fmt.slice(last);
  return out;
}
function pad(text, flags, width) {
  if (!width) return text;
  const w = parseInt(width, 10);
  if (text.length >= w) return text;
  return flags.includes("-") ? text.padEnd(w) : text.padStart(w);
}
/** Java's %.ne: HALF_UP rounding of the shortest decimal representation's digits */
export function sciHalfUp(num, prec, isFloat) {
  const neg = num < 0 || Object.is(num, -0);
  const a = Math.abs(num);
  if (a === 0) return (neg ? "-" : "") + (prec > 0 ? "0." + "0".repeat(prec) : "0") + "e+00";
  const repr = isFloat ? fstr(a) : dstr(a);
  const m = /^(\d+)\.(\d+)(?:E(-?\d+))?$/.exec(repr);
  let all = (m[1] + m[2]).replace(/^0+/, "");
  let exp = m[1].replace(/^0+/, "").length - 1 + (m[3] ? parseInt(m[3], 10) : 0);
  if (m[1] === "0") { const lead = m[2].match(/^0*/)[0].length; exp = -(lead + 1) + (m[3] ? parseInt(m[3], 10) : 0); }
  all = all.replace(/0+$/, "") || "0";
  let digits = all.padEnd(prec + 1, "0");
  if (all.length > prec + 1) {
    digits = all.slice(0, prec + 1);
    if (all.charCodeAt(prec + 1) >= 53) {
      const arr = digits.split("").map(Number);
      let k = arr.length - 1;
      while (k >= 0) { if (arr[k] === 9) { arr[k] = 0; k--; } else { arr[k]++; break; } }
      digits = arr.join("");
      if (k < 0) { digits = "1" + digits.slice(0, prec); exp++; }
    }
  }
  const body = prec > 0 ? `${digits[0]}.${digits.slice(1)}` : digits[0];
  const es = Math.abs(exp) < 10 ? "0" + Math.abs(exp) : String(Math.abs(exp));
  return (neg ? "-" : "") + body + "e" + (exp < 0 ? "-" : "+") + es;
}
/** Java's %.nf: HALF_UP rounding of the shortest decimal representation */
export function fixedHalfUp(num, prec, isFloat) {
  const neg = num < 0 || Object.is(num, -0);
  const repr = isFloat ? fstr(Math.abs(num)) : dstr(Math.abs(num)); // e.g. "2.675" or "1.0E-5"
  let digits, exp;
  const m = /^(\d+)\.(\d+)(?:E(-?\d+))?$/.exec(repr);
  const ip = m[1], fp = m[2], e = m[3] ? parseInt(m[3], 10) : 0;
  digits = (ip + fp).replace(/^0+(?=\d)/, "");
  // value = 0.digits * 10^(len(ip)+e) after stripping; compute integer + fraction strings
  let pointPos = ip.length + e; // position of decimal point within ip+fp
  let all = ip + fp;
  if (pointPos < 0) { all = "0".repeat(-pointPos) + all; pointPos = 0; }
  if (pointPos > all.length) all = all + "0".repeat(pointPos - all.length);
  let intPart = all.slice(0, pointPos) || "0";
  let frac = all.slice(pointPos);
  if (frac.length <= prec) frac = frac.padEnd(prec, "0");
  else {
    const roundUp = frac.charCodeAt(prec) >= 53; // '5'
    frac = frac.slice(0, prec);
    if (roundUp) {
      // increment intPart.frac as a decimal string
      const joined = (intPart + frac).split("").map(Number);
      let k = joined.length - 1;
      while (k >= 0) { if (joined[k] === 9) { joined[k] = 0; k--; } else { joined[k]++; break; } }
      let res = joined.join("");
      if (k < 0) res = "1" + res;
      intPart = res.slice(0, res.length - prec) || "0";
      frac = res.slice(res.length - prec);
    }
  }
  void digits; void exp;
  intPart = intPart.replace(/^0+(?=\d)/, "");
  const body = prec > 0 ? `${intPart}.${frac}` : intPart;
  const isZero = /^[0.]*$/.test(body);
  return (neg && !(isZero && !Object.is(num, -0) && num === 0) && (num < 0 || Object.is(num, -0)) ? "-" : "") + body;
}

export { primStr, newArr };
