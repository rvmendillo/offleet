// java.util.stream runtime: lazy (generator based) Stream / IntStream / LongStream / DoubleStream + Collectors.
import { L, rt, JObject, defClass, defIface, str, s, nn, jthrow, eq, B, JInteger, JLong, JDouble, dcmp } from "./core.js";
import {
  each, ArrayList, HashMap, HashSet, LinkedHashSet, sortArr, naturalCompare, cmpOf, OptionalInt, OptionalLong, OptionalDouble, ImmutableList,
} from "./util.js";

const ise = (m) => jthrow("java.lang.IllegalStateException", m);
const toNum = (n) => (typeof n === "bigint" ? n : BigInt(n));

class Base extends JObject {
  constructor(gen) { super(); this.gen = gen; this.used = false; }
  src() { if (this.used) throw ise("stream has already been operated upon or closed"); this.used = true; return this.gen(); }
  wrap(genFn) { const it = this; return new this.constructor(() => genFn(it.src())); }
  limitN(n) { n = Number(toNum(n)); if (n < 0) throw jthrow("java.lang.IllegalArgumentException", String(n)); return this.wrap(function* (src) { if (n === 0) return; let i = 0; for (const x of src) { yield x; if (++i >= n) return; } }); }
  skipN(n) { n = Number(toNum(n)); if (n < 0) throw jthrow("java.lang.IllegalArgumentException", String(n)); return this.wrap(function* (src) { let i = 0; for (const x of src) { if (i++ >= n) yield x; } }); }
  arr() { return Array.from(this.src()); }
}

// ------------------------------------------------------------------ Stream<T>
export class Stream extends Base {
  static ofArray(a) { return new Stream(() => a[Symbol.iterator]()); }
  static fromIter(genFn) { return new Stream(genFn); }
  static of$1(a) { return Stream.ofArray(Array.from(nn(a))); }
  static empty$0() { return Stream.ofArray([]); }
  filter$1(p) { nn(p); return this.wrap(function* (src) { for (const x of src) if (p.test$1(x)) yield x; }); }
  map$1(f) { nn(f); return this.wrap(function* (src) { for (const x of src) yield f.apply$1(x); }); }
  mapToInt$1(f) { nn(f); const it = this; return new IntStream(function* () { for (const x of it.src()) yield f.applyAsInt$1(x); }); }
  mapToLong$1(f) { nn(f); const it = this; return new LongStream(function* () { for (const x of it.src()) yield f.applyAsLong$1(x); }); }
  mapToDouble$1(f) { nn(f); const it = this; return new DoubleStream(function* () { for (const x of it.src()) yield f.applyAsDouble$1(x); }); }
  flatMap$1(f) { nn(f); return this.wrap(function* (src) { for (const x of src) { const st = f.apply$1(x); if (st !== null) yield* st.src(); } }); }
  distinct$0() { return this.wrap(function* (src) { const seen = new HashSet().$init$0(); for (const x of src) if (seen.add$1(x)) yield x; }); }
  flatMapToInt$1(f) { nn(f); const it = this; return new IntStream(function* () { for (const x of it.src()) { const st = f.apply$1(x); if (st !== null) yield* st.src(); } }); }
  sorted$0() { return this.wrap(function* (src) { const a = Array.from(src); sortArr(a, naturalCompare); yield* a; }); }
  sorted$1(c) { return this.wrap(function* (src) { const a = Array.from(src); sortArr(a, cmpOf(c)); yield* a; }); }
  limit$1(n) { return this.limitN(n); }
  skip$1(n) { return this.skipN(n); }
  peek$1(c) { nn(c); return this.wrap(function* (src) { for (const x of src) { c.accept$1(x); yield x; } }); }
  forEach$1(c) { nn(c); for (const x of this.src()) c.accept$1(x); }
  toArray$0() { return rt.arr(this.arr(), "Ljava.lang.Object;"); }
  toArray$1(gen) { const a = this.arr(); const out = gen.apply$1(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i]; return out; }
  reduce$2(id, op) { let acc = id; for (const x of this.src()) acc = op.apply$2(acc, x); return acc; }
  reduce$1(op) { let acc, any = false; for (const x of this.src()) { if (!any) { acc = x; any = true; } else acc = op.apply$2(acc, x); } return any ? L["java.util.Optional"].of$1(acc) : L["java.util.Optional"].empty$0(); }
  collect$1(c) { const a = c.sup(); for (const x of this.src()) c.acc(a, x); return c.fin(a); }
  min$1(c) { const cmp = cmpOf(nn(c)); return this.reduce$1({ apply$2: (a, b) => (cmp(a, b) <= 0 ? a : b) }); }
  max$1(c) { const cmp = cmpOf(nn(c)); return this.reduce$1({ apply$2: (a, b) => (cmp(a, b) >= 0 ? a : b) }); }
  count$0() { let n = 0n; for (const x of this.src()) { void x; n++; } return n; }
  anyMatch$1(p) { for (const x of this.src()) if (p.test$1(x)) return true; return false; }
  allMatch$1(p) { for (const x of this.src()) if (!p.test$1(x)) return false; return true; }
  noneMatch$1(p) { for (const x of this.src()) if (p.test$1(x)) return false; return true; }
  findFirst$0() { for (const x of this.src()) return L["java.util.Optional"].of$1(x); return L["java.util.Optional"].empty$0(); }
  findAny$0() { return this.findFirst$0(); }
  toList$0() { return ImmutableList.of(this.arr()); }
}
defIface("java.util.stream.Stream", Stream);

// ------------------------------------------------------------------ primitive streams
function primStream(q, kind) {
  const isLong = kind === "long", isDouble = kind === "double";
  const Opt = isLong ? OptionalLong : isDouble ? OptionalDouble : OptionalInt;
  const box = isLong ? B.J : isDouble ? B.D : B.I;
  const zero = isLong ? 0n : 0;
  const Cls = class extends Base {
    static ofArray(a) { return new Cls(() => a[Symbol.iterator]()); }
    static of$1(a) { return Cls.ofArray(Array.from(nn(a))); }
    static range$2(a, b) { return new Cls(function* () { for (let i = a; i < b; i++) yield i; }); }
    static rangeClosed$2(a, b) { return new Cls(function* () { for (let i = a; i <= b; i++) yield i; }); }
    static iterate$2(seed, f) { return new Cls(function* () { let x = seed; for (;;) { yield x; x = isLong ? f.applyAsLong$1(x) : isDouble ? f.applyAsDouble$1(x) : f.applyAsInt$1(x); } }); }
    sum$0() {
      if (isDouble) { let sum = 0, c = 0; for (const x of this.src()) { const y = x - c; const t = sum + y; c = (t - sum) - y; sum = t; } return sum; }
      let acc = zero; for (const x of this.src()) acc = isLong ? BigInt.asIntN(64, acc + x) : (acc + x) | 0; return acc;
    }
    average$0() {
      let n = 0, sum = isLong || !isDouble ? 0n : 0;
      for (const x of this.src()) { n++; sum = isDouble ? sum + x : sum + BigInt(x); }
      return n ? OptionalDouble.of(true, isDouble ? sum / n : Number(sum) / n) : OptionalDouble.of(false, 0);
    }
    max$0() { let any = false, m; for (const x of this.src()) { if (!any || (isDouble ? dcmp(x, m) > 0 : x > m)) m = x; any = true; } return any ? Opt.of(true, m) : Opt.of(false, zero); }
    min$0() { let any = false, m; for (const x of this.src()) { if (!any || (isDouble ? dcmp(x, m) < 0 : x < m)) m = x; any = true; } return any ? Opt.of(true, m) : Opt.of(false, zero); }
    count$0() { let n = 0n; for (const x of this.src()) { void x; n++; } return n; }
    map$1(f) { nn(f); return this.wrap(function* (src) { for (const x of src) yield isLong ? f.applyAsLong$1(x) : isDouble ? f.applyAsDouble$1(x) : f.applyAsInt$1(x); }); }
    filter$1(p) { nn(p); return this.wrap(function* (src) { for (const x of src) if (p.test$1(x)) yield x; }); }
    mapToObj$1(f) { nn(f); const it = this; return new Stream(function* () { for (const x of it.src()) yield f.apply$1(x); }); }
    mapToLong$1(f) { const it = this; return new LongStream(function* () { for (const x of it.src()) yield f.applyAsLong$1(x); }); }
    mapToDouble$1(f) { const it = this; return new DoubleStream(function* () { for (const x of it.src()) yield f.applyAsDouble$1(x); }); }
    asLongStream$0() { const it = this; return new LongStream(function* () { for (const x of it.src()) yield BigInt(x); }); }
    asDoubleStream$0() { const it = this; return new DoubleStream(function* () { for (const x of it.src()) yield Number(x); }); }
    boxed$0() { const it = this; return new Stream(function* () { for (const x of it.src()) yield box(x); }); }
    toArray$0() { const a = this.arr(); return isLong ? BigInt64Array.from(a) : isDouble ? Float64Array.from(a) : Int32Array.from(a); }
    forEach$1(c) { nn(c); for (const x of this.src()) c.accept$1(x); }
    anyMatch$1(p) { for (const x of this.src()) if (p.test$1(x)) return true; return false; }
    allMatch$1(p) { for (const x of this.src()) if (!p.test$1(x)) return false; return true; }
    noneMatch$1(p) { for (const x of this.src()) if (p.test$1(x)) return false; return true; }
    sorted$0() { return this.wrap(function* (src) { const a = isLong ? BigInt64Array.from(src) : isDouble ? Float64Array.from(src) : Int32Array.from(src); a.sort(); yield* a; }); }
    distinct$0() { return this.wrap(function* (src) { const seen = new Set(); for (const x of src) { const k = isDouble && Object.is(x, -0) ? "-0" : x; if (!seen.has(k)) { seen.add(k); yield x; } } }); }
    limit$1(n) { return this.limitN(n); }
    skip$1(n) { return this.skipN(n); }
    peek$1(c) { return this.wrap(function* (src) { for (const x of src) { c.accept$1(x); yield x; } }); }
    reduce$2(id, op) { let acc = id; for (const x of this.src()) acc = isLong ? op.applyAsLong$2(acc, x) : isDouble ? op.applyAsDouble$2(acc, x) : op.applyAsInt$2(acc, x); return acc; }
    reduce$1(op) { let acc, any = false; for (const x of this.src()) { if (!any) { acc = x; any = true; } else acc = isLong ? op.applyAsLong$2(acc, x) : op.applyAsInt$2(acc, x); } return any ? Opt.of(true, acc) : Opt.of(false, zero); }
    findFirst$0() { for (const x of this.src()) return Opt.of(true, x); return Opt.of(false, zero); }
    findAny$0() { return this.findFirst$0(); }
  };
  defIface(q, Cls);
  return Cls;
}
export const IntStream = primStream("java.util.stream.IntStream", "int");
export const LongStream = primStream("java.util.stream.LongStream", "long");
export const DoubleStream = primStream("java.util.stream.DoubleStream", "double");

// ------------------------------------------------------------------ Collectors
class Collector extends JObject {
  constructor(sup, acc, fin) { super(); this.sup = sup; this.acc = acc; this.fin = fin || ((a) => a); }
}
defIface("java.util.stream.Collector", Collector);
const coll = (sup, acc, fin) => new Collector(sup, acc, fin);
class Collectors extends JObject {}
Object.assign(Collectors, {
  toList$0: () => coll(() => new ArrayList(), (a, x) => a.add$1(x)),
  toSet$0: () => coll(() => new HashSet(), (a, x) => a.add$1(x)),
  joining$0: () => Collectors.joining$3(str(""), str(""), str("")),
  joining$1: (sep) => Collectors.joining$3(sep, str(""), str("")),
  joining$3: (sep, pre, suf) => coll(() => [], (a, x) => a.push(s(x)), (a) => str(s(pre) + a.join(s(sep)) + s(suf))),
  groupingBy$1: (f) => Collectors.groupingBy$2(f, Collectors.toList$0()),
  groupingBy$3: (f, factory, down) => {
    const c = Collectors.groupingBy$2(f, down);
    return coll(() => factory.get$0(), c.acc, c.fin);
  },
  groupingBy$2: (f, down) => coll(() => new HashMap(), (m, x) => {
    const k = f.apply$1(x);
    if (k === null) throw jthrow("java.lang.NullPointerException", "element cannot be mapped to a null key");
    let a = m.get$1(k);
    if (a === null && !m.containsKey$1(k)) { a = { box: down.sup() }; m.put$2(k, a); }
    down.acc(a.box, x);
  }, (m) => { for (const e of each(m.entrySet$0())) e.setValue$1(down.fin(e.getValue$0().box)); return m; }),
  counting$0: () => coll(() => [0n], (a) => { a[0]++; }, (a) => B.J(a[0])),
  summingInt$1: (f) => coll(() => [0], (a, x) => { a[0] = (a[0] + f.applyAsInt$1(x)) | 0; }, (a) => B.I(a[0])),
  summingLong$1: (f) => coll(() => [0n], (a, x) => { a[0] = BigInt.asIntN(64, a[0] + f.applyAsLong$1(x)); }, (a) => B.J(a[0])),
  averagingInt$1: (f) => coll(() => [0n, 0], (a, x) => { a[0] += BigInt(f.applyAsInt$1(x)); a[1]++; }, (a) => B.D(a[1] ? Number(a[0]) / a[1] : 0)),
  toMap$2: (kf, vf) => coll(() => new HashMap(), (m, x) => {
    const k = kf.apply$1(x), v = nn(vf.apply$1(x));
    const old = m.putIfAbsent$2(k, v);
    if (old !== null) throw ise(`Duplicate key ${s(k)} (attempted merging values ${s(old)} and ${s(v)})`);
  }),
  toMap$3: (kf, vf, merge) => coll(() => new HashMap(), (m, x) => { m.merge$3(kf.apply$1(x), vf.apply$1(x), merge); }),
  mapping$2: (f, down) => coll(() => down.sup(), (a, x) => down.acc(a, f.apply$1(x)), (a) => down.fin(a)),
  partitioningBy$1: (p) => coll(() => ({ f: new ArrayList(), t: new ArrayList() }), (a, x) => (p.test$1(x) ? a.t : a.f).add$1(x), (a) => {
    const m = new (L["java.util.LinkedHashMap"])().$init$0();
    m.put$2(B.Z(false), a.f); m.put$2(B.Z(true), a.t);
    return m;
  }),
  toCollection$1: (sup) => coll(() => sup.get$0(), (a, x) => a.add$1(x)),
});
defClass("java.util.stream.Collectors", Collectors);
void eq; void JInteger; void JLong; void JDouble; void LinkedHashSet;
