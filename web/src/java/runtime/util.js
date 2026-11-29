// java.util runtime: functional interfaces, Comparator, collections (Java-faithful iteration order), Arrays,
// Collections, Random, Optional and friends.
import {
  L, rt, JObject, defClass, defIface, mixin, fn, str, sv, s, nn, npe, jthrow, eq, hash, B, JInteger, JLong, JDouble,
  newArr, isJArray, arrDescOf, dcmp, idHash, primStr,
} from "./core.js";
import { dstr, fstr } from "../format.js";
import { compareStr } from "./lang.js";
import { treeifyBin as treeifyBinAt, putTreeVal, removeTreeNode, splitTree, MIN_TREEIFY_CAPACITY } from "./hashtree.js";

const cme = () => jthrow("java.util.ConcurrentModificationException");
const nse = (m) => jthrow("java.util.NoSuchElementException", m);
const uoe = (m) => jthrow("java.lang.UnsupportedOperationException", m);
const ioobe = (i, n) => jthrow("java.lang.IndexOutOfBoundsException", `Index ${i} out of bounds for length ${n}`);
const iae = (m) => jthrow("java.lang.IllegalArgumentException", m);

// ------------------------------------------------------------------ functional interfaces
const F = (q, cls, sup = []) => defIface(q, cls, sup);
const lam = (q, sam, f) => fn(L[q], sam, f);
F("java.util.function.Function", class Function extends JObject {
  andThen$1(after) { nn(after); return lam("java.util.function.Function", "apply$1", (x) => after.apply$1(this.apply$1(x))); }
  compose$1(before) { nn(before); return lam("java.util.function.Function", "apply$1", (x) => this.apply$1(before.apply$1(x))); }
  static identity$0() { return lam("java.util.function.Function", "apply$1", (x) => x); }
});
F("java.util.function.BiFunction", class BiFunction extends JObject {
  andThen$1(after) { return lam("java.util.function.BiFunction", "apply$2", (a, b) => after.apply$1(this.apply$2(a, b))); }
});
F("java.util.function.UnaryOperator", class UnaryOperator extends JObject { static identity$0() { return lam("java.util.function.UnaryOperator", "apply$1", (x) => x); } }, ["java.util.function.Function"]);
F("java.util.function.BinaryOperator", class BinaryOperator extends JObject {
  static minBy$1(c) { return lam("java.util.function.BinaryOperator", "apply$2", (a, b) => (c.compare$2(a, b) <= 0 ? a : b)); }
  static maxBy$1(c) { return lam("java.util.function.BinaryOperator", "apply$2", (a, b) => (c.compare$2(a, b) >= 0 ? a : b)); }
}, ["java.util.function.BiFunction"]);
F("java.util.function.Predicate", class Predicate extends JObject {
  and$1(o) { nn(o); return lam("java.util.function.Predicate", "test$1", (x) => this.test$1(x) && o.test$1(x)); }
  or$1(o) { nn(o); return lam("java.util.function.Predicate", "test$1", (x) => this.test$1(x) || o.test$1(x)); }
  negate$0() { return lam("java.util.function.Predicate", "test$1", (x) => !this.test$1(x)); }
  static not$1(p) { return nn(p).negate$0(); }
  static isEqual$1(o) { return lam("java.util.function.Predicate", "test$1", (x) => eq(o, x)); }
});
F("java.util.function.Consumer", class Consumer extends JObject {
  andThen$1(after) { nn(after); return lam("java.util.function.Consumer", "accept$1", (x) => { this.accept$1(x); after.accept$1(x); }); }
});
for (const q of ["BiPredicate", "Supplier", "BiConsumer", "IntBinaryOperator", "IntUnaryOperator", "IntPredicate", "IntFunction", "IntConsumer", "IntSupplier",
  "IntToLongFunction", "IntToDoubleFunction", "ToIntFunction", "ToLongFunction", "ToDoubleFunction", "ToIntBiFunction", "LongBinaryOperator",
  "LongUnaryOperator", "DoubleBinaryOperator", "DoubleUnaryOperator", "BooleanSupplier"]) {
  F("java.util.function." + q, { [q]: class extends JObject {} }[q]);
}

// ------------------------------------------------------------------ Comparator
export const natural = (a, b) => {
  nn(a);
  if (typeof a.compareTo$1 !== "function") throw jthrow("java.lang.ClassCastException", rt.cceMessage(rt.className(a), "java.lang.Comparable"));
  return a.compareTo$1(nn(b));
};
const C = (f) => lam("java.util.Comparator", "compare$2", f);
class Comparator extends JObject {
  reversed$0() { return C((a, b) => this.compare$2(b, a)); }
  thenComparing$C(o) { nn(o); return C((a, b) => { const r = this.compare$2(a, b); return r !== 0 ? r : o.compare$2(a, b); }); }
  thenComparing$F(key) { return this.thenComparing$C(Comparator.comparing$1(key)); }
  thenComparing$2(key, cmp) { return this.thenComparing$C(Comparator.comparing$2(key, cmp)); }
  thenComparingInt$1(key) { return this.thenComparing$C(Comparator.comparingInt$1(key)); }
  thenComparingLong$1(key) { return this.thenComparing$C(Comparator.comparingLong$1(key)); }
  thenComparingDouble$1(key) { return this.thenComparing$C(Comparator.comparingDouble$1(key)); }
  static comparing$1(key) { nn(key); return C((a, b) => natural(key.apply$1(a), key.apply$1(b))); }
  static comparing$2(key, cmp) { nn(key); nn(cmp); return C((a, b) => cmp.compare$2(key.apply$1(a), key.apply$1(b))); }
  static comparingInt$1(key) { nn(key); return C((a, b) => { const x = key.applyAsInt$1(a), y = key.applyAsInt$1(b); return x < y ? -1 : x > y ? 1 : 0; }); }
  static comparingLong$1(key) { nn(key); return C((a, b) => { const x = key.applyAsLong$1(a), y = key.applyAsLong$1(b); return x < y ? -1 : x > y ? 1 : 0; }); }
  static comparingDouble$1(key) { nn(key); return C((a, b) => dcmp(key.applyAsDouble$1(a), key.applyAsDouble$1(b))); }
  static naturalOrder$0() { return NATURAL; }
  static reverseOrder$0() { return REVERSE; }
  static nullsFirst$1(c) { return C((a, b) => (a === null ? (b === null ? 0 : -1) : b === null ? 1 : c === null ? 0 : c.compare$2(a, b))); }
  static nullsLast$1(c) { return C((a, b) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : c === null ? 0 : c.compare$2(a, b))); }
}
defIface("java.util.Comparator", Comparator);
const NATURAL = C(natural);
L["java.lang.String"].CASE_INSENSITIVE_ORDER = C((a, b) => nn(a).compareToIgnoreCase$1(nn(b)));
const REVERSE = C((a, b) => natural(b, a));
NATURAL.reversed$0 = () => REVERSE;
REVERSE.reversed$0 = () => NATURAL;
const cmpOf = (c) => (c === null || c === undefined ? natural : (a, b) => c.compare$2(a, b));

// ------------------------------------------------------------------ iterators & interfaces
class Iterator extends JObject { remove$0() { throw uoe("remove"); } }
defIface("java.util.Iterator", Iterator);
defIface("java.util.ListIterator", class ListIterator extends JObject {}, ["java.util.Iterator"]);
class JSIter extends JObject {
  // iterator over a JS generator/array snapshot
  constructor(it, onRemove) { super(); this.it = it; this.nx = it.next(); this.last = undefined; this.onRemove = onRemove; }
  hasNext$0() { return !this.nx.done; }
  next$0() { if (this.nx.done) throw nse(); const v = this.nx.value; this.last = v; this.nx = this.it.next(); return v; }
  remove$0() { if (!this.onRemove || this.last === undefined) throw jthrow("java.lang.IllegalStateException"); this.onRemove(this.last); this.last = undefined; }
}
defClass("java.util.$JSIter", JSIter, ["java.util.Iterator"]);
export const jsIter = (iterable, onRemove) => new JSIter(iterable[Symbol.iterator](), onRemove);
/** iterate any Java Iterable from JS */
export function* each(c) {
  if (c instanceof ArrayList && !(c instanceof SubList)) { const mc = c.mod; for (let i = 0; i < c.a.length; i++) { if (c.mod !== mc) throw cme(); yield c.a[i]; } return; }
  const it = c.iterator$0();
  while (it.hasNext$0()) yield it.next$0();
}

class Collection extends JObject {
  removeIf$1(p) { nn(p); let removed = false; const it = this.iterator$0(); while (it.hasNext$0()) if (p.test$1(it.next$0())) { it.remove$0(); removed = true; } return removed; }
  stream$0() { return L["java.util.stream.Stream"].fromIter(() => each(this)); }
}
defIface("java.lang.Iterable$", class extends JObject {});
defIface("java.util.Collection", Collection, ["java.lang.Iterable"]);
class SequencedCollection extends JObject {
  getFirst$0() { const it = this.iterator$0(); if (!it.hasNext$0()) throw nse(); return it.next$0(); }
  getLast$0() { let last, any = false; for (const x of each(this)) { last = x; any = true; } if (!any) throw nse(); return last; }
  removeFirst$0() { const it = this.iterator$0(); if (!it.hasNext$0()) throw nse(); const v = it.next$0(); it.remove$0(); return v; }
  removeLast$0() { throw uoe(); }
  addFirst$1() { throw uoe(); }
  addLast$1() { throw uoe(); }
}
defIface("java.util.SequencedCollection", SequencedCollection, ["java.util.Collection"]);
class List extends JObject {
  sort$1(c) { const a = this.toArray$0(); sortArr(a, cmpOf(c)); for (let i = 0; i < a.length; i++) this.set$2(i, a[i]); if (this.mod !== undefined) this.mod++; }
  replaceAll$1(op) { nn(op); for (let i = 0, n = this.size$0(); i < n; i++) this.set$2(i, op.apply$1(this.get$1(i))); }
  reversed$0() { const a = this.toArray$0().reverse(); return ArrayList.of(a); }
  getFirst$0() { if (this.isEmpty$0()) throw nse(); return this.get$1(0); }
  getLast$0() { if (this.isEmpty$0()) throw nse(); return this.get$1(this.size$0() - 1); }
  removeFirst$0() { if (this.isEmpty$0()) throw nse(); return this.remove$I(0); }
  removeLast$0() { if (this.isEmpty$0()) throw nse(); return this.remove$I(this.size$0() - 1); }
  addFirst$1(e) { this.add$2(0, e); }
  addLast$1(e) { this.add$1(e); }
  static of$1(arr) { for (const x of nn(arr)) if (x === null) throw npe(); return ImmutableList.of(Array.from(arr)); }
  static copyOf$1(c) { const a = Array.from(each(nn(c))); for (const x of a) if (x === null) throw npe(); return ImmutableList.of(a); }
}
defIface("java.util.List", List, ["java.util.SequencedCollection"]);
defIface("java.util.RandomAccess", class RandomAccess extends JObject {});
defIface("java.util.Queue", class Queue extends JObject {}, ["java.util.Collection"]);
defIface("java.util.Deque", class Deque extends JObject {}, ["java.util.Queue", "java.util.SequencedCollection"]);
class SetI extends JObject {
  static of$1(arr) {
    const set = new LinkedHashSet().$init$0();
    for (const x of nn(arr)) { if (x === null) throw npe(); if (!set.add$1(x)) throw iae("duplicate element: " + s(x)); }
    set.immutable = true;
    return set;
  }
  static copyOf$1(c) { const set = new LinkedHashSet().$init$0(); for (const x of each(nn(c))) { if (x === null) throw npe(); set.add$1(x); } set.immutable = true; return set; }
}
defIface("java.util.Set", SetI, ["java.util.Collection"]);
defIface("java.util.SortedSet", class SortedSet extends JObject {}, ["java.util.Set", "java.util.SequencedCollection"]);
defIface("java.util.NavigableSet", class NavigableSet extends JObject {}, ["java.util.SortedSet"]);

// ------------------------------------------------------------------ AbstractCollection
export class AbstractCollection extends JObject {
  isEmpty$0() { return this.size$0() === 0; }
  contains$1(o) { for (const x of each(this)) if (eq(o, x)) return true; return false; }
  containsAll$1(c) { for (const x of each(nn(c))) if (!this.contains$1(x)) return false; return true; }
  addAll$1(c) { let ch = false; for (const x of Array.from(each(nn(c)))) if (this.add$1(x)) ch = true; return ch; }
  removeAll$1(c) { nn(c); let ch = false; const it = this.iterator$0(); while (it.hasNext$0()) if (c.contains$1(it.next$0())) { it.remove$0(); ch = true; } return ch; }
  retainAll$1(c) { nn(c); let ch = false; const it = this.iterator$0(); while (it.hasNext$0()) if (!c.contains$1(it.next$0())) { it.remove$0(); ch = true; } return ch; }
  remove$O(o) { const it = this.iterator$0(); while (it.hasNext$0()) if (eq(o, it.next$0())) { it.remove$0(); return true; } return false; }
  clear$0() { const it = this.iterator$0(); while (it.hasNext$0()) { it.next$0(); it.remove$0(); } }
  add$1() { throw uoe(); }
  toArray$0() { return rt.arr(Array.from(each(this)), "Ljava.lang.Object;"); }
  toArray$A(a) { const items = Array.from(each(this)); const desc = arrDescOf(nn(a)); if (a.length >= items.length) { for (let i = 0; i < items.length; i++) a[i] = items[i]; if (a.length > items.length) a[items.length] = null; return a; } return rt.arr(items, desc.slice(1)); }
  toString$0() { const parts = []; for (const x of each(this)) parts.push(x === this ? "(this Collection)" : s(x)); return str("[" + parts.join(", ") + "]"); }
  forEach$1(action) { nn(action); for (const x of each(this)) action.accept$1(x); }
}
defClass("java.util.AbstractCollection", AbstractCollection, ["java.util.Collection"]);
mixin(AbstractCollection, L["java.util.Collection"]);
mixin(AbstractCollection, L["java.lang.Iterable"]);

function listEquals(a, o) {
  if (o === a) return true;
  if (!rt.isInst(o, "java.util.List")) return false;
  const x = Array.from(each(a)), y = Array.from(each(o));
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (!eq(x[i], y[i])) return false;
  return true;
}
function listHash(a) { let h = 1; for (const x of each(a)) h = (Math.imul(h, 31) + hash(x)) | 0; return h; }

// ------------------------------------------------------------------ ArrayList
export class ArrayList extends AbstractCollection {
  constructor() { super(); this.a = []; this.mod = 0; }
  static of(arr) { const l = new ArrayList(); l.a = arr; return l; }
  $init$0() { return this; }
  $init$I(n) { if (n < 0) throw iae("Illegal Capacity: " + n); return this; }
  $init$C(c) { this.a = Array.from(each(nn(c))); return this; }
  ensureCapacity$1() {}
  trimToSize$0() { this.mod++; }
  size$0() { return this.a.length; }
  isEmpty$0() { return this.a.length === 0; }
  ck(i) { if (i < 0 || i >= this.a.length) throw ioobe(i, this.a.length); }
  get$1(i) { this.ck(i); return this.a[i]; }
  set$2(i, e) { this.ck(i); const old = this.a[i]; this.a[i] = e; return old; }
  add$1(e) { this.mod++; this.a.push(e); return true; }
  add$2(i, e) { if (i < 0 || i > this.a.length) throw ioobe(i, this.a.length); this.mod++; if (i === this.a.length) this.a.push(e); else this.a.splice(i, 0, e); }
  remove$I(i) { this.ck(i); this.mod++; return i === this.a.length - 1 ? this.a.pop() : this.a.splice(i, 1)[0]; }
  remove$O(o) { const i = this.indexOf$1(o); if (i < 0) return false; this.mod++; this.a.splice(i, 1); return true; }
  addAll$1(c) { const items = Array.from(each(nn(c))); this.mod++; for (const x of items) this.a.push(x); return items.length > 0; }
  addAll$2(i, c) { if (i < 0 || i > this.a.length) throw ioobe(i, this.a.length); const items = Array.from(each(nn(c))); this.mod++; this.a.splice(i, 0, ...items); return items.length > 0; }
  removeAll$1(c) { nn(c); const keep = this.a.filter((x) => !c.contains$1(x)); const ch = keep.length !== this.a.length; if (ch) { this.a = keep; this.mod++; } return ch; }
  retainAll$1(c) { nn(c); const keep = this.a.filter((x) => c.contains$1(x)); const ch = keep.length !== this.a.length; if (ch) { this.a = keep; this.mod++; } return ch; }
  removeIf$1(p) { nn(p); const keep = this.a.filter((x) => !p.test$1(x)); const ch = keep.length !== this.a.length; if (ch) { this.a = keep; this.mod++; } return ch; }
  contains$1(o) { return this.indexOf$1(o) >= 0; }
  indexOf$1(o) { for (let i = 0; i < this.a.length; i++) if (eq(o, this.a[i])) return i; return -1; }
  lastIndexOf$1(o) { for (let i = this.a.length - 1; i >= 0; i--) if (eq(o, this.a[i])) return i; return -1; }
  clear$0() { this.mod++; this.a = []; }
  iterator$0() { return new ListItr(this, 0); }
  listIterator$0() { return new ListItr(this, 0); }
  listIterator$1(i) { if (i < 0 || i > this.a.length) throw ioobe(i, this.a.length); return new ListItr(this, i); }
  subList$2(f, t) { if (f < 0 || t > this.size$0() || f > t) throw jthrow("java.lang.IndexOutOfBoundsException", `fromIndex: ${f}, toIndex: ${t}, size: ${this.size$0()}`); return new SubList(this, f, t); }
  sort$1(c) { const mc = this.mod; sortArr(this.a, cmpOf(c)); if (this.mod !== mc) throw cme(); this.mod++; }
  toArray$0() { return rt.arr(this.a.slice(), "Ljava.lang.Object;"); }
  forEach$1(action) { nn(action); const mc = this.mod; for (let i = 0; i < this.a.length && this.mod === mc; i++) action.accept$1(this.a[i]); if (this.mod !== mc) throw cme(); }
  replaceAll$1(op) { nn(op); const mc = this.mod; for (let i = 0; i < this.a.length; i++) this.a[i] = op.apply$1(this.a[i]); if (this.mod !== mc) throw cme(); this.mod++; }
  equals$1(o) { return listEquals(this, o); }
  hashCode$0() { return listHash(this); }
  getFirst$0() { if (!this.a.length) throw nse(); return this.a[0]; }
  getLast$0() { if (!this.a.length) throw nse(); return this.a[this.a.length - 1]; }
  removeFirst$0() { if (!this.a.length) throw nse(); this.mod++; return this.a.shift(); }
  removeLast$0() { if (!this.a.length) throw nse(); this.mod++; return this.a.pop(); }
  addFirst$1(e) { this.mod++; this.a.unshift(e); }
  addLast$1(e) { this.mod++; this.a.push(e); }
  reversed$0() { return ArrayList.of(this.a.slice().reverse()); }
}
defClass("java.util.ArrayList", ArrayList, ["java.util.List", "java.util.RandomAccess"]);
mixin(ArrayList, L["java.util.List"]);
class ListItr extends JObject {
  constructor(list, i) { super(); this.l = list; this.cur = i; this.last = -1; this.mc = list.mod; }
  chk() { if (this.l.mod !== this.mc) throw cme(); }
  hasNext$0() { return this.cur !== this.l.size$0(); }
  next$0() { this.chk(); const i = this.cur; if (i >= this.l.size$0()) throw nse(); this.cur = i + 1; this.last = i; return this.l.get$1(i); }
  hasPrevious$0() { return this.cur !== 0; }
  previous$0() { this.chk(); const i = this.cur - 1; if (i < 0) throw nse(); this.cur = i; this.last = i; return this.l.get$1(i); }
  nextIndex$0() { return this.cur; }
  previousIndex$0() { return this.cur - 1; }
  remove$0() { if (this.last < 0) throw jthrow("java.lang.IllegalStateException"); this.chk(); this.l.remove$I(this.last); this.cur = this.last; this.last = -1; this.mc = this.l.mod; }
  set$1(e) { if (this.last < 0) throw jthrow("java.lang.IllegalStateException"); this.chk(); this.l.set$2(this.last, e); }
  add$1(e) { this.chk(); this.l.add$2(this.cur++, e); this.last = -1; this.mc = this.l.mod; }
}
defClass("java.util.ArrayList$Itr", ListItr, ["java.util.ListIterator", "java.util.Iterator"]);
class SubList extends AbstractCollection {
  constructor(parent, f, t) { super(); this.p = parent; this.off = f; this.n = t - f; this.mc = parent.mod; }
  get mod() { return this.p.mod; }
  chk() { if (this.p.mod !== this.mc) throw cme(); }
  size$0() { this.chk(); return this.n; }
  get$1(i) { this.chk(); if (i < 0 || i >= this.n) throw ioobe(i, this.n); return this.p.get$1(this.off + i); }
  set$2(i, e) { this.chk(); if (i < 0 || i >= this.n) throw ioobe(i, this.n); return this.p.set$2(this.off + i, e); }
  add$1(e) { this.add$2(this.n, e); return true; }
  add$2(i, e) { this.chk(); if (i < 0 || i > this.n) throw ioobe(i, this.n); this.p.add$2(this.off + i, e); this.mc = this.p.mod; this.n++; }
  remove$I(i) { this.chk(); if (i < 0 || i >= this.n) throw ioobe(i, this.n); const v = this.p.remove$I(this.off + i); this.mc = this.p.mod; this.n--; return v; }
  clear$0() { this.chk(); for (let i = this.n - 1; i >= 0; i--) this.p.remove$I(this.off + i); this.mc = this.p.mod; this.n = 0; }
  indexOf$1(o) { for (let i = 0; i < this.n; i++) if (eq(o, this.get$1(i))) return i; return -1; }
  lastIndexOf$1(o) { for (let i = this.n - 1; i >= 0; i--) if (eq(o, this.get$1(i))) return i; return -1; }
  contains$1(o) { return this.indexOf$1(o) >= 0; }
  iterator$0() { return new ListItr(this, 0); }
  listIterator$0() { return new ListItr(this, 0); }
  subList$2(f, t) { if (f < 0 || t > this.n || f > t) throw jthrow("java.lang.IndexOutOfBoundsException", `fromIndex: ${f}, toIndex: ${t}, size: ${this.n}`); return new SubList(this, f, t); }
  addAll$1(c) { for (const x of Array.from(each(nn(c)))) this.add$1(x); return true; }
  equals$1(o) { return listEquals(this, o); }
  hashCode$0() { return listHash(this); }
}
defClass("java.util.ArrayList$SubList", SubList, ["java.util.List", "java.util.RandomAccess"]);
mixin(SubList, L["java.util.List"]);

class ImmutableList extends AbstractCollection {
  static of(arr) { const l = new this(); l.a = arr; return l; }
  size$0() { return this.a.length; }
  get$1(i) { if (i < 0 || i >= this.a.length) throw ioobe(i, this.a.length); return this.a[i]; }
  iterator$0() { return jsIter(this.a); }
  listIterator$0() { const l = ArrayList.of(this.a); return new ListItr(l, 0); }
  contains$1(o) { if (o === null) throw npe(); return this.a.some((x) => eq(o, x)); }
  indexOf$1(o) { if (o === null) throw npe(); return this.a.findIndex((x) => eq(o, x)); }
  lastIndexOf$1(o) { for (let i = this.a.length - 1; i >= 0; i--) if (eq(o, this.a[i])) return i; return -1; }
  subList$2(f, t) { return ImmutableList.of(this.a.slice(f, t)); }
  equals$1(o) { return listEquals(this, o); }
  hashCode$0() { return listHash(this); }
  toArray$0() { return rt.arr(this.a.slice(), "Ljava.lang.Object;"); }
}
for (const m of ["add$1", "add$2", "set$2", "remove$I", "remove$O", "addAll$1", "addAll$2", "removeAll$1", "retainAll$1", "clear$0", "removeIf$1", "sort$1", "replaceAll$1", "removeFirst$0", "removeLast$0", "addFirst$1", "addLast$1"]) {
  ImmutableList.prototype[m] = function () { throw uoe(); };
}
defClass("java.util.ImmutableCollections$ListN", ImmutableList, ["java.util.List", "java.util.RandomAccess"]);
mixin(ImmutableList, L["java.util.List"]);

class ArraysList extends ImmutableList {
  // Arrays.asList: fixed size, writes through
  set$2(i, e) { if (i < 0 || i >= this.a.length) throw jthrow("java.lang.ArrayIndexOutOfBoundsException", `Index ${i} out of bounds for length ${this.a.length}`); const o = this.a[i]; this.a[i] = e; return o; }
  contains$1(o) { return this.a.some((x) => eq(o, x)); }
  indexOf$1(o) { return this.a.findIndex((x) => eq(o, x)); }
  sort$1(c) { sortArr(this.a, cmpOf(c)); }
  replaceAll$1(op) { for (let i = 0; i < this.a.length; i++) this.a[i] = op.apply$1(this.a[i]); }
  get mod() { return 0; }
}
defClass("java.util.Arrays$ArrayList", ArraysList, ["java.util.List", "java.util.RandomAccess"]);

// ------------------------------------------------------------------ ring buffer deque (ArrayDeque, LinkedList)
class Ring extends AbstractCollection {
  constructor() { super(); this.buf = new Array(16); this.h = 0; this.n = 0; this.mod = 0; }
  grow() { const nb = new Array(this.buf.length * 2); for (let i = 0; i < this.n; i++) nb[i] = this.buf[(this.h + i) & (this.buf.length - 1)]; this.buf = nb; this.h = 0; }
  at(i) { return this.buf[(this.h + i) & (this.buf.length - 1)]; }
  put(i, v) { this.buf[(this.h + i) & (this.buf.length - 1)] = v; }
  pushL(e) { if (this.n === this.buf.length) this.grow(); this.put(this.n, e); this.n++; this.mod++; }
  pushF(e) { if (this.n === this.buf.length) this.grow(); this.h = (this.h - 1) & (this.buf.length - 1); this.buf[this.h] = e; this.n++; this.mod++; }
  popF() { const v = this.buf[this.h]; this.buf[this.h] = undefined; this.h = (this.h + 1) & (this.buf.length - 1); this.n--; this.mod++; return v; }
  popL() { const i = (this.h + this.n - 1) & (this.buf.length - 1); const v = this.buf[i]; this.buf[i] = undefined; this.n--; this.mod++; return v; }
  delAt(i) { for (let k = i; k < this.n - 1; k++) this.put(k, this.at(k + 1)); this.put(this.n - 1, undefined); this.n--; this.mod++; }
  insAt(i, e) { if (this.n === this.buf.length) this.grow(); for (let k = this.n; k > i; k--) this.put(k, this.at(k - 1)); this.put(i, e); this.n++; this.mod++; }
  size$0() { return this.n; }
  isEmpty$0() { return this.n === 0; }
  chkNull(e) { if (e === null && this.noNulls) throw npe(); }
  add$1(e) { this.chkNull(e); this.pushL(e); return true; }
  addLast$1(e) { this.chkNull(e); this.pushL(e); }
  addFirst$1(e) { this.chkNull(e); this.pushF(e); }
  offer$1(e) { this.chkNull(e); this.pushL(e); return true; }
  offerLast$1(e) { this.chkNull(e); this.pushL(e); return true; }
  offerFirst$1(e) { this.chkNull(e); this.pushF(e); return true; }
  push$1(e) { this.chkNull(e); this.pushF(e); }
  pop$0() { if (!this.n) throw nse(); return this.popF(); }
  poll$0() { return this.n ? this.popF() : null; }
  pollFirst$0() { return this.n ? this.popF() : null; }
  pollLast$0() { return this.n ? this.popL() : null; }
  peek$0() { return this.n ? this.at(0) : null; }
  peekFirst$0() { return this.n ? this.at(0) : null; }
  peekLast$0() { return this.n ? this.at(this.n - 1) : null; }
  element$0() { if (!this.n) throw nse(); return this.at(0); }
  getFirst$0() { if (!this.n) throw nse(); return this.at(0); }
  getLast$0() { if (!this.n) throw nse(); return this.at(this.n - 1); }
  remove$0() { if (!this.n) throw nse(); return this.popF(); }
  removeFirst$0() { if (!this.n) throw nse(); return this.popF(); }
  removeLast$0() { if (!this.n) throw nse(); return this.popL(); }
  removeFirstOccurrence$1(o) { for (let i = 0; i < this.n; i++) if (eq(o, this.at(i))) { this.delAt(i); return true; } return false; }
  removeLastOccurrence$1(o) { for (let i = this.n - 1; i >= 0; i--) if (eq(o, this.at(i))) { this.delAt(i); return true; } return false; }
  remove$O(o) { return this.removeFirstOccurrence$1(o); }
  contains$1(o) { for (let i = 0; i < this.n; i++) if (eq(o, this.at(i))) return true; return false; }
  clear$0() { this.buf = new Array(16); this.h = 0; this.n = 0; this.mod++; }
  iterator$0() { return new RingItr(this, false); }
  descendingIterator$0() { return new RingItr(this, true); }
  toArray$0() { const a = []; for (let i = 0; i < this.n; i++) a.push(this.at(i)); return rt.arr(a, "Ljava.lang.Object;"); }
}
class RingItr extends JObject {
  constructor(r, desc) { super(); this.r = r; this.desc = desc; this.i = 0; this.last = -1; this.mc = r.mod; }
  hasNext$0() { return this.i < this.r.n; }
  next$0() { if (this.r.mod !== this.mc) throw cme(); if (this.i >= this.r.n) throw nse(); this.last = this.i; const k = this.desc ? this.r.n - 1 - this.i : this.i; this.i++; return this.r.at(k); }
  remove$0() { if (this.last < 0) throw jthrow("java.lang.IllegalStateException"); const k = this.desc ? this.r.n - 1 - this.last : this.last; this.r.delAt(k); this.i = this.last; this.last = -1; this.mc = this.r.mod; }
}
defClass("java.util.ArrayDeque$DeqIterator", RingItr, ["java.util.Iterator"]);
export class ArrayDeque extends Ring {
  constructor() { super(); this.noNulls = true; }
  $init$0() { return this; }
  $init$I() { return this; }
  $init$C(c) { for (const x of each(nn(c))) this.add$1(x); return this; }
}
defClass("java.util.ArrayDeque", ArrayDeque, ["java.util.Deque"]);
mixin(ArrayDeque, L["java.util.Deque"]);
export class LinkedList extends Ring {
  $init$0() { return this; }
  $init$C(c) { for (const x of each(nn(c))) this.add$1(x); return this; }
  ck(i) { if (i < 0 || i >= this.n) throw ioobe(i, this.n); }
  get$1(i) { this.ck(i); return this.at(i); }
  set$2(i, e) { this.ck(i); const o = this.at(i); this.put(i, e); return o; }
  add$2(i, e) { if (i < 0 || i > this.n) throw ioobe(i, this.n); this.insAt(i, e); }
  remove$I(i) { this.ck(i); const v = this.at(i); this.delAt(i); return v; }
  indexOf$1(o) { for (let i = 0; i < this.n; i++) if (eq(o, this.at(i))) return i; return -1; }
  lastIndexOf$1(o) { for (let i = this.n - 1; i >= 0; i--) if (eq(o, this.at(i))) return i; return -1; }
  addAll$2(i, c) { const items = Array.from(each(nn(c))); items.forEach((x, k) => this.insAt(i + k, x)); return items.length > 0; }
  listIterator$0() { return new ListItr(this, 0); }
  listIterator$1(i) { return new ListItr(this, i); }
  iterator$0() { return new ListItr(this, 0); }
  subList$2(f, t) { return new SubList(this, f, t); }
  sort$1(c) { const a = this.toArray$0(); sortArr(a, cmpOf(c)); for (let i = 0; i < a.length; i++) this.put(i, a[i]); this.mod++; }
  equals$1(o) { return listEquals(this, o); }
  hashCode$0() { return listHash(this); }
}
defClass("java.util.LinkedList", LinkedList, ["java.util.List", "java.util.Deque"]);
mixin(LinkedList, L["java.util.List"]);
mixin(LinkedList, L["java.util.Deque"]);

export class Vector extends ArrayList {}
defClass("java.util.Vector", Vector, ["java.util.List", "java.util.RandomAccess"]);
export class Stack extends Vector {
  push$1(e) { this.add$1(e); return e; }
  pop$0() { if (!this.a.length) throw jthrow("java.util.EmptyStackException"); this.mod++; return this.a.pop(); }
  peek$0() { if (!this.a.length) throw jthrow("java.util.EmptyStackException"); return this.a[this.a.length - 1]; }
  empty$0() { return this.a.length === 0; }
  search$1(o) { const i = this.lastIndexOf$1(o); return i >= 0 ? this.a.length - i : -1; }
}
defClass("java.util.Stack", Stack, ["java.util.List", "java.util.RandomAccess"]);

// ------------------------------------------------------------------ PriorityQueue (java.util algorithms)
export class PriorityQueue extends AbstractCollection {
  constructor() { super(); this.q = []; this.cmp = null; this.c = natural; this.mod = 0; }
  $init$0() { return this; }
  $init$I(n) { if (n < 1) throw iae(); return this; }
  $init$Cmp(c) { this.cmp = c; this.c = cmpOf(c); return this; }
  $init$2(n, c) { if (n < 1) throw iae(); return this.$init$Cmp(c); }
  $init$C(col) {
    nn(col);
    if (col instanceof PriorityQueue) { this.cmp = col.cmp; this.c = col.c; this.q = col.q.slice(); return this; }
    if (col instanceof TreeSet) { this.cmp = col.m.cmp; this.c = cmpOf(col.m.cmp); this.q = Array.from(each(col)); return this; }
    this.q = Array.from(each(col));
    for (const x of this.q) if (x === null) throw npe();
    for (let i = (this.q.length >>> 1) - 1; i >= 0; i--) this.down(i, this.q[i]);
    return this;
  }
  comparator$0() { return this.cmp; }
  up(k, x) { const q = this.q, c = this.c; while (k > 0) { const p = (k - 1) >>> 1; const e = q[p]; if (c(x, e) >= 0) break; q[k] = e; k = p; } q[k] = x; }
  down(k, x) {
    const q = this.q, c = this.c, n = q.length, half = n >>> 1;
    while (k < half) {
      let child = 2 * k + 1, o = q[child];
      const r = child + 1;
      if (r < n && c(o, q[r]) > 0) o = q[child = r];
      if (c(x, o) <= 0) break;
      q[k] = o; k = child;
    }
    q[k] = x;
  }
  offer$1(e) { if (e === null) throw npe(); this.mod++; const k = this.q.length; this.q.push(e); if (k === 0) { if (this.cmp === null) natural(e, e); } else this.up(k, e); return true; }
  add$1(e) { return this.offer$1(e); }
  peek$0() { return this.q.length ? this.q[0] : null; }
  element$0() { if (!this.q.length) throw nse(); return this.q[0]; }
  poll$0() {
    const q = this.q;
    if (!q.length) return null;
    this.mod++;
    const res = q[0];
    const x = q.pop();
    if (q.length) this.down(0, x);
    return res;
  }
  remove$0() { if (!this.q.length) throw nse(); return this.poll$0(); }
  size$0() { return this.q.length; }
  clear$0() { this.mod++; this.q = []; }
  indexOf(o) { if (o !== null) for (let i = 0; i < this.q.length; i++) if (eq(o, this.q[i])) return i; return -1; }
  contains$1(o) { return this.indexOf(o) >= 0; }
  removeAt(i) {
    const q = this.q;
    this.mod++;
    const s = q.length - 1;
    if (s === i) { q.pop(); return null; }
    const moved = q.pop();
    this.down(i, moved);
    if (q[i] === moved) { this.up(i, moved); if (q[i] !== moved) return moved; }
    return null;
  }
  remove$O(o) { const i = this.indexOf(o); if (i < 0) return false; this.removeAt(i); return true; }
  iterator$0() { return new PQItr(this); }
  toArray$0() { return rt.arr(this.q.slice(), "Ljava.lang.Object;"); }
  removeIf$1(p) { nn(p); const keep = this.q.filter((x) => !p.test$1(x)); if (keep.length === this.q.length) return false; this.q = keep; for (let i = (keep.length >>> 1) - 1; i >= 0; i--) this.down(i, keep[i]); this.mod++; return true; }
}
class PQItr extends JObject {
  constructor(pq) { super(); this.pq = pq; this.i = 0; this.last = -1; this.mc = pq.mod; this.forget = null; this.lastElt = null; }
  hasNext$0() { return this.i < this.pq.q.length || (this.forget !== null && this.forget.length > 0); }
  next$0() {
    if (this.mc !== this.pq.mod) throw cme();
    if (this.i < this.pq.q.length) { this.last = this.i; return this.pq.q[this.i++]; }
    if (this.forget && this.forget.length) { this.last = -1; this.lastElt = this.forget.shift(); return this.lastElt; }
    throw nse();
  }
  remove$0() {
    if (this.mc !== this.pq.mod) throw cme();
    if (this.last !== -1) {
      const moved = this.pq.removeAt(this.last);
      this.last = -1;
      if (moved === null) this.i--;
      else (this.forget || (this.forget = [])).push(moved);
    } else if (this.lastElt !== null) {
      const k = this.pq.q.indexOf(this.lastElt);
      if (k >= 0) this.pq.removeAt(k);
      this.lastElt = null;
    } else throw jthrow("java.lang.IllegalStateException");
    this.mc = this.pq.mod;
  }
}
defClass("java.util.PriorityQueue$Itr", PQItr, ["java.util.Iterator"]);
defClass("java.util.PriorityQueue", PriorityQueue, ["java.util.Queue"]);
mixin(PriorityQueue, L["java.util.Queue"]);

// ------------------------------------------------------------------ Map interfaces
class MapI extends JObject {
  getOrDefault$2(k, d) { const v = this.get$1(k); return v !== null || this.containsKey$1(k) ? v : d; }
  putIfAbsent$2(k, v) { let cur = this.get$1(k); if (cur === null) cur = this.put$2(k, v); return cur; }
  computeIfAbsent$2(k, f) { nn(f); let v = this.get$1(k); if (v === null) { const nv = f.apply$1(k); if (nv !== null) { this.put$2(k, nv); return nv; } } return v; }
  computeIfPresent$2(k, f) { nn(f); const old = this.get$1(k); if (old !== null) { const nv = f.apply$2(k, old); if (nv !== null) { this.put$2(k, nv); return nv; } this.remove$O(k); return null; } return null; }
  compute$2(k, f) { nn(f); const old = this.get$1(k); const nv = f.apply$2(k, old); if (nv === null) { if (old !== null || this.containsKey$1(k)) this.remove$O(k); return null; } this.put$2(k, nv); return nv; }
  merge$3(k, v, f) { nn(f); nn(v); const old = this.get$1(k); const nv = old === null ? v : f.apply$2(old, v); if (nv === null) this.remove$O(k); else this.put$2(k, nv); return nv; }
  forEach$1(action) { nn(action); for (const e of each(this.entrySet$0())) action.accept$2(e.getKey$0(), e.getValue$0()); }
  replace$2(k, v) { return this.containsKey$1(k) ? this.put$2(k, v) : null; }
  replaceAll$1(f) { nn(f); for (const e of each(this.entrySet$0())) e.setValue$1(f.apply$2(e.getKey$0(), e.getValue$0())); }
  remove$2(k, v) { if (this.containsKey$1(k) && eq(this.get$1(k), v)) { this.remove$O(k); return true; } return false; }
  static of$0() { return immMap([]); }
  static of$2(...kv) { return immMap(kv); }
  static of$4(...kv) { return immMap(kv); }
  static of$6(...kv) { return immMap(kv); }
  static of$8(...kv) { return immMap(kv); }
  static of$10(...kv) { return immMap(kv); }
  static of$12(...kv) { return immMap(kv); }
  static of$14(...kv) { return immMap(kv); }
  static of$16(...kv) { return immMap(kv); }
  static ofEntries$1(es) { const kv = []; for (const e of nn(es)) kv.push(e.getKey$0(), e.getValue$0()); return immMap(kv); }
  static entry$2(k, v) { if (k === null || v === null) throw npe(); return new SimpleImmutableEntry().$init$2(k, v); }
  static copyOf$1(m) { const kv = []; for (const e of each(nn(m).entrySet$0())) kv.push(e.getKey$0(), e.getValue$0()); return immMap(kv); }
}
defIface("java.util.Map", MapI);
class EntryI extends JObject {
  static comparingByKey$0() { return C((a, b) => natural(a.getKey$0(), b.getKey$0())); }
  static comparingByValue$0() { return C((a, b) => natural(a.getValue$0(), b.getValue$0())); }
  static comparingByKey$1(c) { return C((a, b) => c.compare$2(a.getKey$0(), b.getKey$0())); }
  static comparingByValue$1(c) { return C((a, b) => c.compare$2(a.getValue$0(), b.getValue$0())); }
}
defIface("java.util.Map.Entry", EntryI);
defIface("java.util.SortedMap", class SortedMap extends JObject {}, ["java.util.Map"]);
defIface("java.util.NavigableMap", class NavigableMap extends JObject {}, ["java.util.SortedMap"]);

export class AbstractMap extends JObject {
  isEmpty$0() { return this.size$0() === 0; }
  containsValue$1(v) { for (const e of each(this.entrySet$0())) if (eq(v, e.getValue$0())) return true; return false; }
  putAll$1(m) { for (const e of Array.from(each(nn(m).entrySet$0()))) this.put$2(e.getKey$0(), e.getValue$0()); }
  equals$1(o) {
    if (o === this) return true;
    if (!rt.isInst(o, "java.util.Map") || o.size$0() !== this.size$0()) return false;
    for (const e of each(this.entrySet$0())) {
      const k = e.getKey$0(), v = e.getValue$0();
      if (v === null) { if (!(o.get$1(k) === null && o.containsKey$1(k))) return false; }
      else if (!eq(v, o.get$1(k))) return false;
    }
    return true;
  }
  hashCode$0() { let h = 0; for (const e of each(this.entrySet$0())) h = (h + e.hashCode$0()) | 0; return h; }
  toString$0() {
    const parts = [];
    for (const e of each(this.entrySet$0())) {
      const k = e.getKey$0(), v = e.getValue$0();
      parts.push((k === this ? "(this Map)" : s(k)) + "=" + (v === this ? "(this Map)" : s(v)));
    }
    return str("{" + parts.join(", ") + "}");
  }
}
defClass("java.util.AbstractMap", AbstractMap, ["java.util.Map"]);
mixin(AbstractMap, L["java.util.Map"]);

class SimpleEntry extends JObject {
  $init$2(k, v) { this.k = k; this.v = v; return this; }
  getKey$0() { return this.k; }
  getValue$0() { return this.v; }
  setValue$1(v) { const o = this.v; this.v = v; return o; }
  equals$1(o) { return rt.isInst(o, "java.util.Map.Entry") && eq(this.k, o.getKey$0()) && eq(this.v, o.getValue$0()); }
  hashCode$0() { return hash(this.k) ^ hash(this.v); }
  toString$0() { return str(s(this.k) + "=" + s(this.v)); }
}
defClass("java.util.AbstractMap.SimpleEntry", SimpleEntry, ["java.util.Map.Entry"]);
class SimpleImmutableEntry extends SimpleEntry { setValue$1() { throw uoe(); } }
defClass("java.util.AbstractMap.SimpleImmutableEntry", SimpleImmutableEntry, ["java.util.Map.Entry"]);

// ------------------------------------------------------------------ HashMap (same table layout & iteration order as OpenJDK)
class HNode extends JObject {
  constructor(h, k, v, nx) { super(); this.h = h; this.k = k; this.v = v; this.nx = nx; this.before = null; this.after = null; this.tree = false; this.prv = null; this.tp = null; this.tl = null; this.tr = null; this.red = false; }
  getKey$0() { return this.k; }
  getValue$0() { return this.v; }
  setValue$1(v) { const o = this.v; this.v = v; return o; }
  equals$1(o) { return rt.isInst(o, "java.util.Map.Entry") && eq(this.k, o.getKey$0()) && eq(this.v, o.getValue$0()); }
  hashCode$0() { return hash(this.k) ^ hash(this.v); }
  toString$0() { return str(s(this.k) + "=" + s(this.v)); }
}
defClass("java.util.HashMap$Node", HNode, ["java.util.Map.Entry"]);
const spread = (k) => { if (k === null) return 0; const h = k.hashCode$0(); return h ^ (h >>> 16); };
const tableSizeFor = (c) => { let n = -1 >>> Math.clz32(c - 1); n = n < 0 ? 1 : n >= 1 << 30 ? 1 << 30 : n + 1; return n; };
const keyEq = (n, h, k) => n.h === h && (n.k === k || (k !== null && k.equals$1(n.k)));
export class HashMap extends AbstractMap {
  constructor() { super(); this.tab = null; this.size = 0; this.thr = 0; this.lf = 0.75; this.mod = 0; this.head = null; this.tail = null; this.linked = false; this.access = false; }
  $init$0() { return this; }
  $init$I(c) { if (c < 0) throw iae("Illegal initial capacity: " + c); this.thr = tableSizeFor(Math.max(c, 1)); if (c === 0) this.thr = 1; return this; }
  $init$2(c, lf) { if (!(lf > 0)) throw iae("Illegal load factor: " + lf); this.lf = lf; return this.$init$I(c); }
  $init$M(m) { this.putMapEntries(nn(m)); return this; }
  putMapEntries(m) {
    const s0 = m.size$0();
    if (s0 > 0) {
      if (this.tab === null) {
        const ft = Math.fround(Math.fround(s0 / this.lf) + 1);
        const t = ft < (1 << 30) ? Math.trunc(ft) : 1 << 30;
        if (t > this.thr) this.thr = tableSizeFor(t);
      } else { while (s0 > this.thr && this.tab.length < (1 << 30)) this.resize(); }
      for (const e of Array.from(each(m.entrySet$0()))) this.putVal(spread(e.getKey$0()), e.getKey$0(), e.getValue$0(), false, true);
    }
  }
  resize() {
    const old = this.tab;
    const oldCap = old === null ? 0 : old.length, oldThr = this.thr;
    let newCap, newThr = 0;
    if (oldCap > 0) {
      if (oldCap >= 1 << 30) { this.thr = 0x7fffffff; return old; }
      newCap = oldCap << 1;
      if (newCap < 1 << 30 && oldCap >= 16) newThr = oldThr << 1;
    } else if (oldThr > 0) newCap = oldThr;
    else { newCap = 16; newThr = 12; }
    if (newThr === 0) { const ft = newCap * this.lf; newThr = newCap < 1 << 30 && ft < 1 << 30 ? Math.trunc(Math.fround(ft)) : 0x7fffffff; }
    this.thr = newThr;
    const tab = new Array(newCap).fill(null);
    this.tab = tab;
    if (old !== null) {
      for (let j = 0; j < oldCap; j++) {
        let e = old[j];
        if (e === null) continue;
        if (e.nx === null && !e.tree) { tab[e.h & (newCap - 1)] = e; continue; }
        if (e.tree) { splitTree(e, tab, j, oldCap); continue; }
        let loH = null, loT = null, hiH = null, hiT = null;
        do {
          const nx = e.nx;
          if ((e.h & oldCap) === 0) { if (loT === null) loH = e; else loT.nx = e; loT = e; }
          else { if (hiT === null) hiH = e; else hiT.nx = e; hiT = e; }
          e = nx;
        } while (e !== null);
        if (loT !== null) { loT.nx = null; tab[j] = loH; }
        if (hiT !== null) { hiT.nx = null; tab[j + oldCap] = hiH; }
      }
    }
    return tab;
  }
  getNode(k) {
    const tab = this.tab;
    if (tab === null) return null;
    const h = spread(k);
    for (let e = tab[h & (tab.length - 1)]; e !== null; e = e.nx) if (keyEq(e, h, k)) return e;
    return null;
  }
  newNode(h, k, v) {
    const n = new HNode(h, k, v, null);
    if (this.tail === null) this.head = this.tail = n;
    else { n.before = this.tail; this.tail.after = n; this.tail = n; }
    return n;
  }
  unlink(n) {
    if (n.before === null) this.head = n.after; else n.before.after = n.after;
    if (n.after === null) this.tail = n.before; else n.after.before = n.before;
    n.before = n.after = null;
  }
  touch(n) {
    // access order: move to the end
    if (this.access && this.tail !== n) { this.unlink(n); if (this.tail === null) this.head = this.tail = n; else { n.before = this.tail; this.tail.after = n; this.tail = n; } this.mod++; }
  }
  putVal(h, k, v, onlyIfAbsent, evict) {
    let tab = this.tab;
    if (tab === null || tab.length === 0) tab = this.resize();
    const n = tab.length, i = (n - 1) & h;
    let p = tab[i];
    if (p === null) tab[i] = this.newNode(h, k, v);
    else {
      let e = null;
      if (keyEq(p, h, k)) e = p;
      else if (p.tree) e = putTreeVal(this, tab, p, h, k, v);
      else {
        for (let q = p, binCount = 0; ; q = q.nx, binCount++) {
          if (q.nx === null) { q.nx = this.newNode(h, k, v); if (binCount >= 7) this.treeifyBin(tab, h); break; }
          if (keyEq(q.nx, h, k)) { e = q.nx; break; }
        }
      }
      if (e !== null) {
        const old = e.v;
        if (!onlyIfAbsent || old === null) e.v = v;
        this.touch(e);
        return old;
      }
    }
    this.mod++;
    if (++this.size > this.thr) this.resize();
    if (evict) this.afterInsertion();
    return null;
  }
  afterInsertion() {
    const first = this.head;
    if (this.linked && first !== null && this.removeEldestEntry$1(first)) this.removeNode(first.h, first.k);
  }
  removeEldestEntry$1() { return false; }
  removeNode(h, k) {
    const tab = this.tab;
    if (tab === null) return null;
    const i = (tab.length - 1) & h;
    let prev = null;
    for (let e = tab[i]; e !== null; prev = e, e = e.nx) {
      if (keyEq(e, h, k)) {
        if (e.tree) removeTreeNode(e, tab, true);
        else if (prev === null) tab[i] = e.nx;
        else prev.nx = e.nx;
        this.mod++;
        this.size--;
        this.unlink(e);
        return e;
      }
    }
    return null;
  }
  size$0() { return this.size; }
  isEmpty$0() { return this.size === 0; }
  get$1(k) { const e = this.getNode(k); if (e === null) return null; this.touch(e); return e.v; }
  getOrDefault$2(k, d) { const e = this.getNode(k); if (e === null) return d; this.touch(e); return e.v; }
  containsKey$1(k) { return this.getNode(k) !== null; }
  containsValue$1(v) { for (let e = this.head; e !== null; e = e.after) if (eq(v, e.v)) return true; return false; }
  put$2(k, v) { return this.putVal(spread(k), k, v, false, true); }
  putIfAbsent$2(k, v) { return this.putVal(spread(k), k, v, true, true); }
  remove$O(k) { const e = this.removeNode(spread(k), k); return e === null ? null : e.v; }
  clear$0() { this.mod++; if (this.tab !== null && this.size > 0) { this.size = 0; this.tab.fill(null); } this.head = this.tail = null; }
  // compute* / merge follow HashMap's own implementations (resize timing differs from put)
  preCompute(k) {
    const h = spread(k);
    let tab = this.tab;
    if (this.size > this.thr || tab === null || tab.length === 0) tab = this.resize();
    const i = (tab.length - 1) & h;
    let old = null;
    for (let e = tab[i]; e !== null; e = e.nx) if (keyEq(e, h, k)) { old = e; break; }
    return { h, tab, i, old };
  }
  treeifyBin(tab, h) {
    // OpenJDK grows small tables instead of treeifying a long bin
    if (tab.length < MIN_TREEIFY_CAPACITY) this.resize();
    else treeifyBinAt(tab, h);
  }
  insertFirst(tab, i, h, k, v) {
    const first = tab[i];
    if (first !== null && first.tree) {
      putTreeVal(this, tab, first, h, k, v);
      this.mod++;
      this.size++;
      this.afterInsertion();
      return;
    }
    // OpenJDK appends new nodes at the head of the bin in compute*/merge
    let binCount = 0;
    for (let e = first; e !== null; e = e.nx) binCount++;
    const n = this.newNode(h, k, v);
    n.nx = first;
    tab[i] = n;
    if (binCount >= 7) this.treeifyBin(tab, h);
    this.mod++;
    this.size++;
    this.afterInsertion();
  }
  computeIfAbsent$2(k, f) {
    nn(f);
    const { h, tab, i, old } = this.preCompute(k);
    if (old !== null && old.v !== null) { this.touch(old); return old.v; }
    const mc = this.mod;
    const v = f.apply$1(k);
    if (this.mod !== mc) throw cme();
    if (v === null) return null;
    if (old !== null) { old.v = v; this.touch(old); return v; }
    this.insertFirst(tab, i, h, k, v);
    return v;
  }
  computeIfPresent$2(k, f) {
    nn(f);
    const e = this.getNode(k);
    if (e !== null && e.v !== null) {
      const mc = this.mod;
      const v = f.apply$2(k, e.v);
      if (this.mod !== mc) throw cme();
      if (v === null) this.removeNode(e.h, k);
      else { e.v = v; this.touch(e); }
      return v;
    }
    return null;
  }
  compute$2(k, f) {
    nn(f);
    const { h, tab, i, old } = this.preCompute(k);
    const ov = old === null ? null : old.v;
    const mc = this.mod;
    const v = f.apply$2(k, ov);
    if (this.mod !== mc) throw cme();
    if (old !== null) {
      if (v !== null) { old.v = v; this.touch(old); }
      else this.removeNode(h, k);
    } else if (v !== null) this.insertFirst(tab, i, h, k, v);
    return v;
  }
  merge$3(k, v, f) {
    nn(v); nn(f);
    const { h, tab, i, old } = this.preCompute(k);
    if (old !== null) {
      let nv;
      if (old.v !== null) { const mc = this.mod; nv = f.apply$2(old.v, v); if (this.mod !== mc) throw cme(); }
      else nv = v;
      if (nv !== null) { old.v = nv; this.touch(old); }
      else this.removeNode(h, k);
      return nv;
    }
    this.insertFirst(tab, i, h, k, v);
    return v;
  }
  *nodes() {
    if (this.linked) { const mc = this.mod; for (let e = this.head; e !== null; ) { const nx = e.after; yield e; if (this.mod !== mc) throw cme(); e = nx; } return; }
    const tab = this.tab;
    if (tab === null) return;
    const mc = this.mod;
    for (let i = 0; i < tab.length; i++) for (let e = tab[i]; e !== null; e = e.nx) { if (this.mod !== mc) throw cme(); yield e; }
  }
  iter(kind) { return new HashItr(this, kind); }
  keySet$0() { return new MapView(this, "k"); }
  values$0() { return new MapView(this, "v"); }
  entrySet$0() { return new MapView(this, "e"); }
  forEach$1(action) { nn(action); const mc = this.mod; for (const e of this.nodes()) action.accept$2(e.k, e.v); if (this.mod !== mc) throw cme(); }
  replaceAll$1(f) { nn(f); const mc = this.mod; for (const e of this.nodes()) e.v = f.apply$2(e.k, e.v); if (this.mod !== mc) throw cme(); }
}
defClass("java.util.HashMap", HashMap, ["java.util.Map"]);
class HashItr extends JObject {
  constructor(m, kind) {
    super(); this.m = m; this.kind = kind; this.mc = m.mod; this.cur = null; this.nextNode = null; this.idx = 0;
    if (m.linked) this.nextNode = m.head;
    else if (m.tab !== null && m.size > 0) this.advanceFrom(null);
  }
  advanceFrom(e) {
    const tab = this.m.tab;
    if (e !== null && e.nx !== null) { this.nextNode = e.nx; return; }
    this.nextNode = null;
    while (this.idx < tab.length) { const b = tab[this.idx++]; if (b !== null) { this.nextNode = b; return; } }
  }
  hasNext$0() { return this.nextNode !== null; }
  next$0() {
    if (this.m.mod !== this.mc) throw cme();
    const e = this.nextNode;
    if (e === null) throw nse();
    this.cur = e;
    if (this.m.linked) this.nextNode = e.after; else this.advanceFrom(e);
    return this.kind === "k" ? e.k : this.kind === "v" ? e.v : e;
  }
  remove$0() {
    const p = this.cur;
    if (p === null) throw jthrow("java.lang.IllegalStateException");
    if (this.m.mod !== this.mc) throw cme();
    this.cur = null;
    this.m.removeNode(p.h, p.k);
    this.mc = this.m.mod;
  }
}
defClass("java.util.HashMap$HashIterator", HashItr, ["java.util.Iterator"]);
class MapView extends AbstractCollection {
  constructor(m, kind) { super(); this.m = m; this.kind = kind; }
  size$0() { return this.m.size$0(); }
  iterator$0() { return this.m.iter(this.kind); }
  contains$1(o) {
    if (this.kind === "k") return this.m.containsKey$1(o);
    if (this.kind === "v") return this.m.containsValue$1(o);
    if (!rt.isInst(o, "java.util.Map.Entry")) return false;
    const k = o.getKey$0();
    return this.m.containsKey$1(k) && eq(this.m.get$1(k), o.getValue$0());
  }
  remove$O(o) {
    if (this.kind === "k") { if (!this.m.containsKey$1(o)) return false; this.m.remove$O(o); return true; }
    return super.remove$O(o);
  }
  clear$0() { this.m.clear$0(); }
  equals$1(o) {
    if (this.kind === "v") return this === o;
    if (o === this) return true;
    if (!rt.isInst(o, "java.util.Set") || o.size$0() !== this.size$0()) return false;
    for (const x of each(o)) if (!this.contains$1(x)) return false;
    return true;
  }
  hashCode$0() { if (this.kind === "v") return idHash(this); let h = 0; for (const x of each(this)) h = (h + hash(x)) | 0; return h; }
}
defClass("java.util.HashMap$KeySet", MapView, ["java.util.Set"]);
mixin(MapView, L["java.util.Set"]);
export class LinkedHashMap extends HashMap {
  constructor() { super(); this.linked = true; }
  $init$3(c, lf, ao) { this.$init$2(c, lf); this.access = ao; return this; }
}
defClass("java.util.LinkedHashMap", LinkedHashMap, ["java.util.Map", "java.util.SequencedMap"]);

function immMap(kv) {
  const m = new LinkedHashMap().$init$0();
  for (let i = 0; i < kv.length; i += 2) {
    if (kv[i] === null || kv[i + 1] === null) throw npe();
    if (m.containsKey$1(kv[i])) throw iae("duplicate key: " + s(kv[i]));
    m.put$2(kv[i], kv[i + 1]);
  }
  return makeImmutableMap(m);
}
function makeImmutableMap(m) {
  for (const k of ["put$2", "remove$O", "remove$2", "putAll$1", "clear$0", "putIfAbsent$2", "computeIfAbsent$2", "computeIfPresent$2", "compute$2", "merge$3", "replace$2", "replaceAll$1"]) m[k] = () => { throw uoe(); };
  m.containsKey$1 = function (k) { if (k === null) throw npe(); return HashMap.prototype.containsKey$1.call(this, k); };
  m.get$1 = function (k) { if (k === null) throw npe(); return HashMap.prototype.get$1.call(this, k); };
  return m;
}

// ------------------------------------------------------------------ HashSet / LinkedHashSet
const PRESENT = new JObject();
export class HashSet extends AbstractCollection {
  constructor() { super(); this.m = new HashMap(); }
  $init$0() { return this; }
  $init$I(c) { this.m.$init$I(c); return this; }
  $init$2(c, lf) { this.m.$init$2(c, lf); return this; }
  $init$C(c) { nn(c); this.m.$init$I(Math.max(Math.trunc(Math.fround(c.size$0() / 0.75)) + 1, 16)); this.addAll$1(c); return this; }
  get mod() { return this.m.mod; }
  chkImm() { if (this.immutable) throw uoe(); }
  size$0() { return this.m.size; }
  isEmpty$0() { return this.m.size === 0; }
  contains$1(o) { if (this.immutable && o === null) throw npe(); return this.m.containsKey$1(o); }
  add$1(e) { this.chkImm(); return this.m.put$2(e, PRESENT) === null; }
  remove$O(o) { this.chkImm(); return this.m.remove$O(o) === PRESENT; }
  clear$0() { this.chkImm(); this.m.clear$0(); }
  iterator$0() { const it = this.m.iter("k"); if (this.immutable) it.remove$0 = () => { throw uoe(); }; return it; }
  addAll$1(c) { this.chkImm(); let ch = false; for (const x of Array.from(each(nn(c)))) if (this.add$1(x)) ch = true; return ch; }
  removeIf$1(p) { this.chkImm(); return super.removeIf$1(p); }
  equals$1(o) {
    if (o === this) return true;
    if (!rt.isInst(o, "java.util.Set") || o.size$0() !== this.size$0()) return false;
    for (const x of each(o)) if (!this.contains$1(x)) return false;
    return true;
  }
  hashCode$0() { let h = 0; for (const x of each(this)) h = (h + hash(x)) | 0; return h; }
}
defClass("java.util.HashSet", HashSet, ["java.util.Set"]);
mixin(HashSet, L["java.util.Set"]);
export class LinkedHashSet extends HashSet {
  constructor() { super(); this.m = new LinkedHashMap(); }
  $init$C(c) { nn(c); this.m.$init$I(Math.max(2 * c.size$0(), 11)); this.addAll$1(c); return this; }
  getFirst$0() { if (!this.m.head) throw nse(); return this.m.head.k; }
  getLast$0() { if (!this.m.tail) throw nse(); return this.m.tail.k; }
  removeFirst$0() { const v = this.getFirst$0(); this.remove$O(v); return v; }
  removeLast$0() { const v = this.getLast$0(); this.remove$O(v); return v; }
}
defClass("java.util.LinkedHashSet", LinkedHashSet, ["java.util.Set", "java.util.SequencedCollection"]);

// ------------------------------------------------------------------ TreeMap (AVL) + navigable views
class TNode extends JObject {
  constructor(k, v, p) { super(); this.k = k; this.v = v; this.l = null; this.r = null; this.p = p; this.ht = 1; }
  getKey$0() { return this.k; }
  getValue$0() { return this.v; }
  setValue$1(v) { const o = this.v; this.v = v; return o; }
  equals$1(o) { return rt.isInst(o, "java.util.Map.Entry") && eq(this.k, o.getKey$0()) && eq(this.v, o.getValue$0()); }
  hashCode$0() { return hash(this.k) ^ hash(this.v); }
  toString$0() { return str(s(this.k) + "=" + s(this.v)); }
}
defClass("java.util.TreeMap$Entry", TNode, ["java.util.Map.Entry"]);
const ht = (n) => (n === null ? 0 : n.ht);
const fix = (n) => { n.ht = 1 + Math.max(ht(n.l), ht(n.r)); };
export class TreeMap extends AbstractMap {
  constructor() { super(); this.root = null; this.n = 0; this.cmp = null; this.c = natural; this.mod = 0; }
  $init$0() { return this; }
  $init$Cmp(c) { this.cmp = c; this.c = cmpOf(c); return this; }
  $init$M(m) { nn(m); if (m instanceof TreeMap) { this.cmp = m.cmp; this.c = m.c; } this.putAll$1(m); return this; }
  comparator$0() { return this.cmp; }
  rotL(x) { const y = x.r; x.r = y.l; if (y.l) y.l.p = x; y.p = x.p; this.replaceChild(x, y); y.l = x; x.p = y; fix(x); fix(y); return y; }
  rotR(x) { const y = x.l; x.l = y.r; if (y.r) y.r.p = x; y.p = x.p; this.replaceChild(x, y); y.r = x; x.p = y; fix(x); fix(y); return y; }
  replaceChild(old, nw) { const p = nw.p; if (p === null) this.root = nw; else if (p.l === old) p.l = nw; else p.r = nw; }
  rebalance(n) {
    while (n !== null) {
      fix(n);
      const b = ht(n.l) - ht(n.r);
      if (b > 1) { if (ht(n.l.l) < ht(n.l.r)) this.rotL(n.l); n = this.rotR(n); }
      else if (b < -1) { if (ht(n.r.r) < ht(n.r.l)) this.rotR(n.r); n = this.rotL(n); }
      n = n.p;
    }
  }
  find(k) { let x = this.root; while (x !== null) { const r = this.c(k, x.k); if (r === 0) return x; x = r < 0 ? x.l : x.r; } return null; }
  first() { let x = this.root; if (!x) return null; while (x.l) x = x.l; return x; }
  last() { let x = this.root; if (!x) return null; while (x.r) x = x.r; return x; }
  succ(x) { if (x.r) { x = x.r; while (x.l) x = x.l; return x; } let p = x.p; while (p && x === p.r) { x = p; p = p.p; } return p; }
  pred(x) { if (x.l) { x = x.l; while (x.r) x = x.r; return x; } let p = x.p; while (p && x === p.l) { x = p; p = p.p; } return p; }
  // floor: greatest <= k ; ceiling: least >= k ; lower: greatest < k ; higher: least > k
  rel(k, kind) {
    if (k === null && this.cmp === null) throw npe();
    let x = this.root, best = null;
    while (x !== null) {
      const r = this.c(k, x.k);
      if (kind === "floor") { if (r === 0) return x; if (r > 0) { best = x; x = x.r; } else x = x.l; }
      else if (kind === "ceiling") { if (r === 0) return x; if (r < 0) { best = x; x = x.l; } else x = x.r; }
      else if (kind === "lower") { if (r > 0) { best = x; x = x.r; } else x = x.l; }
      else { if (r < 0) { best = x; x = x.l; } else x = x.r; }
    }
    return best;
  }
  put$2(k, v) {
    if (this.root === null) { if (k === null && this.cmp === null) throw npe(); this.c(k, k); this.root = new TNode(k, v, null); this.n = 1; this.mod++; return null; }
    if (k === null && this.cmp === null) throw npe();
    let x = this.root, p = null, r = 0;
    while (x !== null) { p = x; r = this.c(k, x.k); if (r === 0) { const o = x.v; x.v = v; return o; } x = r < 0 ? x.l : x.r; }
    const nd = new TNode(k, v, p);
    if (r < 0) p.l = nd; else p.r = nd;
    this.n++; this.mod++;
    this.rebalance(p);
    return null;
  }
  del(z) {
    this.mod++; this.n--;
    if (z.l && z.r) {
      const y = this.succ(z);
      z.k = y.k; z.v = y.v;
      z = y;
    }
    const child = z.l || z.r;
    const p = z.p;
    if (child) child.p = p;
    if (p === null) this.root = child; else if (p.l === z) p.l = child; else p.r = child;
    this.rebalance(p);
  }
  size$0() { return this.n; }
  isEmpty$0() { return this.n === 0; }
  get$1(k) { if (k === null && this.cmp === null) throw npe(); const x = this.find(k); return x === null ? null : x.v; }
  containsKey$1(k) { if (k === null && this.cmp === null) throw npe(); return this.find(k) !== null; }
  remove$O(k) { if (k === null && this.cmp === null) throw npe(); const x = this.find(k); if (x === null) return null; const v = x.v; this.del(x); return v; }
  clear$0() { this.root = null; this.n = 0; this.mod++; }
  firstKey$0() { const x = this.first(); if (!x) throw nse(); return x.k; }
  lastKey$0() { const x = this.last(); if (!x) throw nse(); return x.k; }
  exp(x) { return x === null ? null : new SimpleImmutableEntry().$init$2(x.k, x.v); }
  firstEntry$0() { return this.exp(this.first()); }
  lastEntry$0() { return this.exp(this.last()); }
  pollFirstEntry$0() { const x = this.first(); const e = this.exp(x); if (x) this.del(x); return e; }
  pollLastEntry$0() { const x = this.last(); const e = this.exp(x); if (x) this.del(x); return e; }
  floorKey$1(k) { const x = this.rel(k, "floor"); return x ? x.k : null; }
  ceilingKey$1(k) { const x = this.rel(k, "ceiling"); return x ? x.k : null; }
  lowerKey$1(k) { const x = this.rel(k, "lower"); return x ? x.k : null; }
  higherKey$1(k) { const x = this.rel(k, "higher"); return x ? x.k : null; }
  floorEntry$1(k) { return this.exp(this.rel(k, "floor")); }
  ceilingEntry$1(k) { return this.exp(this.rel(k, "ceiling")); }
  lowerEntry$1(k) { return this.exp(this.rel(k, "lower")); }
  higherEntry$1(k) { return this.exp(this.rel(k, "higher")); }
  *nodesAsc(lo, hi) {
    let x = lo === undefined ? this.first() : lo;
    const mc = this.mod;
    while (x !== null && x !== hi) { const nx = this.succ(x); yield x; if (this.mod !== mc) throw cme(); x = nx; }
  }
  view(lo, loInc, hi, hiInc, desc) { return new NavMapView(this, lo, loInc, hi, hiInc, desc); }
  iter(kind) { return this.view(undefined, true, undefined, true, false).iter(kind); }
  keySet$0() { return new TreeKeySet(this.view(undefined, true, undefined, true, false)); }
  navigableKeySet$0() { return this.keySet$0(); }
  descendingKeySet$0() { return new TreeKeySet(this.view(undefined, true, undefined, true, true)); }
  values$0() { return new MapView(this, "v"); }
  entrySet$0() { return new MapView(this, "e"); }
  headMap$1(k) { return this.view(undefined, true, k, false, false); }
  headMap$2(k, inc) { return this.view(undefined, true, k, inc, false); }
  tailMap$1(k) { return this.view(k, true, undefined, true, false); }
  tailMap$2(k, inc) { return this.view(k, inc, undefined, true, false); }
  subMap$2(a, b) { return this.subMap$4(a, true, b, false); }
  subMap$4(a, ai, b, bi) { if (this.c(a, b) > 0) throw iae("fromKey > toKey"); return this.view(a, ai, b, bi, false); }
  descendingMap$0() { return this.view(undefined, true, undefined, true, true); }
  forEach$1(action) { nn(action); for (const x of this.nodesAsc()) action.accept$2(x.k, x.v); }
}
defClass("java.util.TreeMap", TreeMap, ["java.util.NavigableMap"]);
mixin(TreeMap, L["java.util.Map"]);

class NavMapView extends AbstractMap {
  constructor(m, lo, loInc, hi, hiInc, desc) { super(); this.m = m; this.lo = lo; this.loInc = loInc; this.hi = hi; this.hiInc = hiInc; this.desc = desc; }
  tooLow(k) { if (this.lo === undefined) return false; const r = this.m.c(k, this.lo); return r < 0 || (r === 0 && !this.loInc); }
  tooHigh(k) { if (this.hi === undefined) return false; const r = this.m.c(k, this.hi); return r > 0 || (r === 0 && !this.hiInc); }
  inRange(k) { return !this.tooLow(k) && !this.tooHigh(k); }
  absLowest() { const x = this.lo === undefined ? this.m.first() : this.loInc ? this.m.rel(this.lo, "ceiling") : this.m.rel(this.lo, "higher"); return x === null || this.tooHigh(x.k) ? null : x; }
  absHighest() { const x = this.hi === undefined ? this.m.last() : this.hiInc ? this.m.rel(this.hi, "floor") : this.m.rel(this.hi, "lower"); return x === null || this.tooLow(x.k) ? null : x; }
  lowest() { return this.desc ? this.absHighest() : this.absLowest(); }
  highest() { return this.desc ? this.absLowest() : this.absHighest(); }
  *nodes() {
    const mc = this.m.mod;
    let x = this.lowest();
    while (x !== null && this.inRange(x.k)) {
      const nx = this.desc ? this.m.pred(x) : this.m.succ(x);
      yield x;
      if (this.m.mod !== mc) throw cme();
      x = nx;
    }
  }
  iter(kind) { return new TreeItr(this, kind); }
  size$0() { let n = 0; for (const x of this.nodes()) { void x; n++; } return n; }
  isEmpty$0() { return this.lowest() === null || !this.inRange(this.lowest().k); }
  get$1(k) { return this.inRange(nn(k)) ? this.m.get$1(k) : null; }
  containsKey$1(k) { return this.inRange(nn(k)) && this.m.containsKey$1(k); }
  put$2(k, v) { if (!this.inRange(k)) throw iae("key out of range"); return this.m.put$2(k, v); }
  remove$O(k) { return this.inRange(nn(k)) ? this.m.remove$O(k) : null; }
  clear$0() { for (const x of Array.from(this.nodes())) this.m.del(this.m.find(x.k)); }
  firstKey$0() { const x = this.lowest(); if (!x) throw nse(); return x.k; }
  lastKey$0() { const x = this.highest(); if (!x) throw nse(); return x.k; }
  firstEntry$0() { return this.m.exp(this.lowest()); }
  lastEntry$0() { return this.m.exp(this.highest()); }
  pollFirstEntry$0() { const x = this.lowest(); const e = this.m.exp(x); if (x) this.m.del(x); return e; }
  pollLastEntry$0() { const x = this.highest(); const e = this.m.exp(x); if (x) this.m.del(x); return e; }
  relN(k, kind) {
    const k2 = this.desc ? { floor: "ceiling", ceiling: "floor", lower: "higher", higher: "lower" }[kind] : kind;
    let x = this.m.rel(k, k2);
    if (x !== null && this.inRange(x.k)) return x;
    if (x === null) {
      // the bound itself may make the answer the view's edge
      const edge = (k2 === "ceiling" || k2 === "higher") ? this.absLowest() : this.absHighest();
      if (edge && ((k2 === "ceiling" && this.m.c(edge.k, k) >= 0) || (k2 === "higher" && this.m.c(edge.k, k) > 0) || (k2 === "floor" && this.m.c(edge.k, k) <= 0) || (k2 === "lower" && this.m.c(edge.k, k) < 0))) return edge;
      return null;
    }
    if ((k2 === "ceiling" || k2 === "higher") && this.tooLow(x.k)) { const e = this.absLowest(); return e && (k2 === "ceiling" ? this.m.c(e.k, k) >= 0 : this.m.c(e.k, k) > 0) ? e : null; }
    if ((k2 === "floor" || k2 === "lower") && this.tooHigh(x.k)) { const e = this.absHighest(); return e && (k2 === "floor" ? this.m.c(e.k, k) <= 0 : this.m.c(e.k, k) < 0) ? e : null; }
    return null;
  }
  floorKey$1(k) { const x = this.relN(k, "floor"); return x ? x.k : null; }
  ceilingKey$1(k) { const x = this.relN(k, "ceiling"); return x ? x.k : null; }
  lowerKey$1(k) { const x = this.relN(k, "lower"); return x ? x.k : null; }
  higherKey$1(k) { const x = this.relN(k, "higher"); return x ? x.k : null; }
  floorEntry$1(k) { return this.m.exp(this.relN(k, "floor")); }
  ceilingEntry$1(k) { return this.m.exp(this.relN(k, "ceiling")); }
  lowerEntry$1(k) { return this.m.exp(this.relN(k, "lower")); }
  higherEntry$1(k) { return this.m.exp(this.relN(k, "higher")); }
  sub(lo, loInc, hi, hiInc) {
    // intersect bounds (expressed in ascending terms)
    const nl = lo === undefined ? this.lo : this.lo !== undefined && (this.m.c(lo, this.lo) < 0 || (this.m.c(lo, this.lo) === 0 && !this.loInc)) ? this.lo : lo;
    const nli = nl === this.lo && lo !== this.lo ? this.loInc : loInc;
    const nh = hi === undefined ? this.hi : this.hi !== undefined && (this.m.c(hi, this.hi) > 0 || (this.m.c(hi, this.hi) === 0 && !this.hiInc)) ? this.hi : hi;
    const nhi = nh === this.hi && hi !== this.hi ? this.hiInc : hiInc;
    return new NavMapView(this.m, nl, nli, nh, nhi, this.desc);
  }
  headMap$1(k) { return this.headMap$2(k, false); }
  headMap$2(k, inc) { return this.desc ? this.sub(k, inc, undefined, true) : this.sub(undefined, true, k, inc); }
  tailMap$1(k) { return this.tailMap$2(k, true); }
  tailMap$2(k, inc) { return this.desc ? this.sub(undefined, true, k, inc) : this.sub(k, inc, undefined, true); }
  subMap$2(a, b) { return this.subMap$4(a, true, b, false); }
  subMap$4(a, ai, b, bi) { return this.desc ? this.sub(b, bi, a, ai) : this.sub(a, ai, b, bi); }
  descendingMap$0() { return new NavMapView(this.m, this.lo, this.loInc, this.hi, this.hiInc, !this.desc); }
  keySet$0() { return new TreeKeySet(this); }
  navigableKeySet$0() { return new TreeKeySet(this); }
  descendingKeySet$0() { return new TreeKeySet(this.descendingMap$0()); }
  values$0() { return new MapView(this, "v"); }
  entrySet$0() { return new MapView(this, "e"); }
  comparator$0() { return this.desc ? (this.m.cmp ? this.m.cmp.reversed$0() : REVERSE) : this.m.cmp; }
}
class TreeItr extends JObject {
  constructor(v, kind) {
    super(); this.v = v; this.kind = kind; this.mc = v.m.mod; this.lastRet = null;
    const lo = v.lowest();
    this.nx = lo !== null && v.inRange(lo.k) ? lo : null;
  }
  step(e) { const x = this.v.desc ? this.v.m.pred(e) : this.v.m.succ(e); return x !== null && this.v.inRange(x.k) ? x : null; }
  hasNext$0() { return this.nx !== null; }
  next$0() {
    if (this.v.m.mod !== this.mc) throw cme();
    const e = this.nx;
    if (e === null) throw nse();
    this.nx = this.step(e);
    this.lastRet = e;
    return this.kind === "k" ? e.k : this.kind === "v" ? e.v : e;
  }
  remove$0() {
    const e = this.lastRet;
    if (e === null) throw jthrow("java.lang.IllegalStateException");
    if (this.v.m.mod !== this.mc) throw cme();
    // deleting a node with two children copies its successor into it (like OpenJDK's deleteEntry)
    if (!this.v.desc && e.l !== null && e.r !== null) this.nx = e;
    this.v.m.del(e);
    this.mc = this.v.m.mod;
    this.lastRet = null;
  }
}
defClass("java.util.TreeMap$PrivateEntryIterator", TreeItr, ["java.util.Iterator"]);
defClass("java.util.TreeMap$NavigableSubMap", NavMapView, ["java.util.NavigableMap"]);
mixin(NavMapView, L["java.util.Map"]);
// keySet of a TreeMap / view: a NavigableSet
class TreeKeySet extends AbstractCollection {
  constructor(v) { super(); this.v = v; }
  get mod() { return this.v.m.mod; }
  size$0() { return this.v.size$0(); }
  isEmpty$0() { return this.v.isEmpty$0(); }
  iterator$0() { return this.v.iter("k"); }
  descendingIterator$0() { return this.v.descendingMap$0().iter("k"); }
  contains$1(o) { return this.v.containsKey$1(o); }
  remove$O(o) { if (!this.v.containsKey$1(o)) return false; this.v.remove$O(o); return true; }
  clear$0() { this.v.clear$0(); }
  first$0() { return this.v.firstKey$0(); }
  last$0() { return this.v.lastKey$0(); }
  floor$1(k) { return this.v.floorKey$1(k); }
  ceiling$1(k) { return this.v.ceilingKey$1(k); }
  lower$1(k) { return this.v.lowerKey$1(k); }
  higher$1(k) { return this.v.higherKey$1(k); }
  pollFirst$0() { const e = this.v.pollFirstEntry$0(); return e === null ? null : e.getKey$0(); }
  pollLast$0() { const e = this.v.pollLastEntry$0(); return e === null ? null : e.getKey$0(); }
  descendingSet$0() { return new TreeKeySet(this.v.descendingMap$0()); }
  headSet$1(k) { return new TreeKeySet(this.v.headMap$2(k, false)); }
  headSet$2(k, inc) { return new TreeKeySet(this.v.headMap$2(k, inc)); }
  tailSet$1(k) { return new TreeKeySet(this.v.tailMap$2(k, true)); }
  tailSet$2(k, inc) { return new TreeKeySet(this.v.tailMap$2(k, inc)); }
  subSet$2(a, b) { return new TreeKeySet(this.v.subMap$4(a, true, b, false)); }
  subSet$4(a, ai, b, bi) { return new TreeKeySet(this.v.subMap$4(a, ai, b, bi)); }
  getFirst$0() { return this.first$0(); }
  getLast$0() { return this.last$0(); }
  removeFirst$0() { const v = this.first$0(); this.remove$O(v); return v; }
  removeLast$0() { const v = this.last$0(); this.remove$O(v); return v; }
  comparator$0() { return this.v.comparator$0 ? this.v.comparator$0() : null; }
  equals$1(o) { return HashSet.prototype.equals$1.call(this, o); }
  hashCode$0() { return HashSet.prototype.hashCode$0.call(this); }
}
defClass("java.util.TreeMap$KeySet", TreeKeySet, ["java.util.NavigableSet"]);
mixin(TreeKeySet, L["java.util.Set"]);
export class TreeSet extends TreeKeySet {
  constructor() { const m = new TreeMap(); super(m.view(undefined, true, undefined, true, false)); this.m = m; }
  $init$0() { return this; }
  $init$Cmp(c) { this.m.$init$Cmp(c); return this; }
  $init$C(c) { nn(c); if (c instanceof TreeSet) this.m.$init$Cmp(c.m.cmp); this.addAll$1(c); return this; }
  add$1(e) { return this.m.put$2(e, PRESENT) === null; }
  size$0() { return this.m.n; }
  isEmpty$0() { return this.m.n === 0; }
  contains$1(o) { return this.m.containsKey$1(o); }
  remove$O(o) { return this.m.remove$O(o) === PRESENT; }
  clear$0() { this.m.clear$0(); }
  first$0() { return this.m.firstKey$0(); }
  last$0() { return this.m.lastKey$0(); }
  floor$1(k) { return this.m.floorKey$1(k); }
  ceiling$1(k) { return this.m.ceilingKey$1(k); }
  lower$1(k) { return this.m.lowerKey$1(k); }
  higher$1(k) { return this.m.higherKey$1(k); }
  pollFirst$0() { const e = this.m.pollFirstEntry$0(); return e === null ? null : e.getKey$0(); }
  pollLast$0() { const e = this.m.pollLastEntry$0(); return e === null ? null : e.getKey$0(); }
  comparator$0() { return this.m.cmp; }
}
defClass("java.util.TreeSet", TreeSet, ["java.util.NavigableSet"]);

// ------------------------------------------------------------------ sorting helpers
export function sortArr(a, c) {
  // stable merge sort (TimSort is stable too); avoids engine sort quirks with throwing comparators
  const n = a.length;
  if (n < 2) return a;
  const tmp = new Array(n);
  for (let w = 1; w < n; w *= 2) {
    for (let lo = 0; lo < n - w; lo += 2 * w) {
      const mid = lo + w, hi = Math.min(lo + 2 * w, n);
      if (c(a[mid - 1], a[mid]) <= 0) continue;
      let i = lo, j = mid, k = lo;
      while (i < mid && j < hi) tmp[k++] = c(a[j], a[i]) < 0 ? a[j++] : a[i++];
      while (i < mid) tmp[k++] = a[i++];
      while (j < hi) tmp[k++] = a[j++];
      for (let t = lo; t < hi; t++) a[t] = tmp[t];
    }
  }
  return a;
}
const rangeCheck = (len, f, t) => {
  if (f > t) throw iae(`fromIndex(${f}) > toIndex(${t})`);
  if (f < 0) throw jthrow("java.lang.ArrayIndexOutOfBoundsException", `Array index out of range: ${f}`);
  if (t > len) throw jthrow("java.lang.ArrayIndexOutOfBoundsException", `Array index out of range: ${t}`);
};

// ------------------------------------------------------------------ Arrays
const primStrFor = (a) => {
  const d = arrDescOf(a);
  return d === "[C" ? (x) => String.fromCharCode(x) : d === "[D" ? dstr : d === "[F" ? fstr : (x) => String(x);
};
function arrToString(a) {
  if (a === null) return str("null");
  const f = primStrFor(a);
  const parts = [];
  if (Array.isArray(a)) for (const x of a) parts.push(typeof x === "boolean" ? String(x) : s(x));
  else for (const x of a) parts.push(f(x));
  return str("[" + parts.join(", ") + "]");
}
function deepToString(a, seen = new Set()) {
  if (a === null) return "null";
  seen.add(a);
  const parts = [];
  for (const x of a) {
    if (x !== null && isJArray(x)) {
      if (Array.isArray(x) && arrDescOf(x).length > 2 && arrDescOf(x)[1] !== "Z") parts.push(seen.has(x) ? "[...]" : deepToString(x, seen));
      else parts.push(arrToString(x).valueOf());
    } else parts.push(typeof x === "boolean" ? String(x) : s(x));
  }
  seen.delete(a);
  return "[" + parts.join(", ") + "]";
}
function arrEquals(a, b, deep) {
  if (a === b) return true;
  if (a === null || b === null || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (typeof x === "number" && typeof y === "number") { if (arrDescOf(a) === "[D" || arrDescOf(a) === "[F") { if (dcmp(x, y) !== 0) return false; } else if (x !== y) return false; }
    else if (typeof x !== "object" || x === null) { if (x !== y) return false; }
    else if (deep && isJArray(x) && isJArray(y)) { if (!arrEquals(x, y, true)) return false; }
    else if (!eq(x, y)) return false;
  }
  return true;
}
function arrHash(a) {
  if (a === null) return 0;
  let h = 1;
  const d = arrDescOf(a);
  for (const x of a) {
    let eh;
    if (typeof x === "bigint") eh = Number(BigInt.asIntN(32, x ^ (BigInt.asUintN(64, x) >> 32n)));
    else if (typeof x === "boolean") eh = x ? 1231 : 1237;
    else if (typeof x === "number") eh = d === "[D" ? L["java.lang.Double"].hashCode$D(x) : d === "[F" ? new (L["java.lang.Float"])(x).hashCode$0() : x;
    else eh = hash(x);
    h = (Math.imul(31, h) + eh) | 0;
  }
  return h;
}
function bsearch(a, from, to, key, c) {
  let lo = from, hi = to - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const r = c(a[mid], key);
    if (r < 0) lo = mid + 1; else if (r > 0) hi = mid - 1; else return mid;
  }
  return -(lo + 1);
}
const numCmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
const primSort = (a, f, t) => { rangeCheck(nn(a).length, f ?? 0, t ?? a.length); a.subarray(f ?? 0, t ?? a.length).sort(); };
class Arrays extends JObject {}
Object.assign(Arrays, {
  sort$I: (a) => primSort(a), sort$J: (a) => primSort(a), sort$C: (a) => primSort(a), sort$D: (a) => primSort(a), sort$F: (a) => primSort(a),
  sort$S: (a) => primSort(a), sort$B: (a) => primSort(a),
  sort$O: (a) => { nn(a); for (const x of a) if (x === null) throw npe(); sortArr(a, natural); },
  sort$OC: (a, c) => { nn(a); sortArr(a, cmpOf(c)); },
  sort$III: (a, f, t) => primSort(a, f, t), sort$JII: (a, f, t) => primSort(a, f, t), sort$CII: (a, f, t) => primSort(a, f, t), sort$DII: (a, f, t) => primSort(a, f, t),
  sort$OII: (a, f, t) => { rangeCheck(nn(a).length, f, t); const part = a.slice(f, t); sortArr(part, natural); for (let i = 0; i < part.length; i++) a[f + i] = part[i]; },
  sort$OIIC: (a, f, t, c) => { rangeCheck(nn(a).length, f, t); const part = a.slice(f, t); sortArr(part, cmpOf(c)); for (let i = 0; i < part.length; i++) a[f + i] = part[i]; },
  fill$I: (a, v) => { nn(a).fill(v); }, fill$J: (a, v) => { nn(a).fill(v); }, fill$C: (a, v) => { nn(a).fill(v); }, fill$D: (a, v) => { nn(a).fill(v); },
  fill$F: (a, v) => { nn(a).fill(v); }, fill$Z: (a, v) => { nn(a).fill(v); }, fill$B: (a, v) => { nn(a).fill(v); }, fill$S: (a, v) => { nn(a).fill(v); },
  fill$O: (a, v) => { nn(a).fill(v); },
  fill$IIII: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); }, fill$JIIJ: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); },
  fill$CIIC: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); }, fill$DIID: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); },
  fill$ZIIZ: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); }, fill$OIIO: (a, f, t, v) => { rangeCheck(nn(a).length, f, t); a.fill(v, f, t); },
  asList$1: (arr) => ArraysList.of(nn(arr)),
  toString$I: arrToString, toString$J: arrToString, toString$C: arrToString, toString$D: arrToString, toString$F: arrToString, toString$Z: arrToString,
  toString$B: arrToString, toString$S: arrToString, toString$O: arrToString,
  deepToString$1: (a) => str(deepToString(a)),
  equals$I: (a, b) => arrEquals(a, b), equals$J: (a, b) => arrEquals(a, b), equals$C: (a, b) => arrEquals(a, b), equals$D: (a, b) => arrEquals(a, b),
  equals$Z: (a, b) => arrEquals(a, b), equals$O: (a, b) => arrEquals(a, b), deepEquals$2: (a, b) => arrEquals(a, b, true),
  hashCode$I: arrHash, hashCode$J: arrHash, hashCode$C: arrHash, hashCode$O: arrHash, deepHashCode$1: (a) => { if (a === null) return 0; let h = 1; for (const x of a) h = (Math.imul(31, h) + (x !== null && isJArray(x) ? (Array.isArray(x) ? Arrays.deepHashCode$1(x) : arrHash(x)) : hash(x))) | 0; return h; },
  stream$I: (a) => L["java.util.stream.IntStream"].ofArray(Array.from(nn(a))),
  stream$J: (a) => L["java.util.stream.LongStream"].ofArray(Array.from(nn(a))),
  stream$D: (a) => L["java.util.stream.DoubleStream"].ofArray(Array.from(nn(a))),
  stream$O: (a) => L["java.util.stream.Stream"].ofArray(Array.from(nn(a))),
  stream$III: (a, f, t) => { rangeCheck(nn(a).length, f, t); return L["java.util.stream.IntStream"].ofArray(Array.from(a.subarray(f, t))); },
  binarySearch$I: (a, k) => bsearch(nn(a), 0, a.length, k, numCmp), binarySearch$J: (a, k) => bsearch(nn(a), 0, a.length, k, numCmp),
  binarySearch$C: (a, k) => bsearch(nn(a), 0, a.length, k, numCmp), binarySearch$D: (a, k) => bsearch(nn(a), 0, a.length, k, dcmp),
  binarySearch$O: (a, k) => bsearch(nn(a), 0, a.length, k, natural), binarySearch$OC: (a, k, c) => bsearch(nn(a), 0, a.length, k, cmpOf(c)),
  binarySearch$IIII: (a, f, t, k) => { rangeCheck(nn(a).length, f, t); return bsearch(a, f, t, k, numCmp); },
  setAll$I: (a, f) => { for (let i = 0; i < a.length; i++) a[i] = f.applyAsInt$1(i); }, setAll$J: (a, f) => { for (let i = 0; i < a.length; i++) a[i] = f.applyAsLong$1(i); },
  setAll$D: (a, f) => { for (let i = 0; i < a.length; i++) a[i] = f.applyAsDouble$1(i); }, setAll$O: (a, f) => { for (let i = 0; i < a.length; i++) a[i] = f.apply$1(i); },
});
const copyOf = (a, n) => {
  nn(a);
  if (n < 0) throw jthrow("java.lang.NegativeArraySizeException", String(n));
  const out = newArr(arrDescOf(a), n);
  const m = Math.min(n, a.length);
  for (let i = 0; i < m; i++) out[i] = a[i];
  return out;
};
const copyOfRange = (a, f, t) => {
  nn(a);
  if (f > t) throw iae(`${f} > ${t}`);
  if (f < 0 || f > a.length) throw jthrow("java.lang.ArrayIndexOutOfBoundsException", `Array index out of range: ${f}`);
  const out = newArr(arrDescOf(a), t - f);
  for (let i = f; i < Math.min(t, a.length); i++) out[i - f] = a[i];
  return out;
};
for (const k of ["I", "J", "C", "D", "Z", "O"]) { Arrays["copyOf$" + k] = copyOf; Arrays["copyOfRange$" + k] = copyOfRange; }
defClass("java.util.Arrays", Arrays);

// ------------------------------------------------------------------ Random (java.util.Random LCG)
const MULT = 0x5deece66dn, MASK = (1n << 48n) - 1n;
let seedUniq = 8682522807148012n;
class Random extends JObject {
  $init$0() { seedUniq = BigInt.asIntN(64, seedUniq * 1181783497276652981n); return this.$init$1(BigInt.asIntN(64, seedUniq ^ BigInt(Date.now()) * 1000003n)); }
  $init$1(seed) { this.seed = (seed ^ MULT) & MASK; this.haveG = false; return this; }
  setSeed$1(seed) { this.seed = (seed ^ MULT) & MASK; this.haveG = false; }
  next(bits) { this.seed = (this.seed * MULT + 0xbn) & MASK; return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits))); }
  nextInt$0() { return this.next(32); }
  nextInt$1(bound) {
    if (bound <= 0) throw iae("bound must be positive");
    let r = this.next(31);
    const m = bound - 1;
    if ((bound & m) === 0) return Number((BigInt(bound) * BigInt(r)) >> 31n);
    for (let u = r; u - (r = u % bound) + m < 0 || u - r + m > 2147483647; u = this.next(31));
    return r;
  }
  nextInt$2(origin, bound) {
    if (origin >= bound) throw iae("bound must be greater than origin");
    const n = bound - origin;
    if (n > 0 && n <= 2147483647) return origin + this.nextInt$1(n);
    let r; do r = this.nextInt$0(); while (r < origin || r >= bound); return r;
  }
  nextLong$0() { return BigInt.asIntN(64, (BigInt(this.next(32)) << 32n) + BigInt(this.next(32))); }
  nextBoolean$0() { return this.next(1) !== 0; }
  nextDouble$0() { return Number((BigInt(this.next(26)) << 27n) + BigInt(this.next(27))) * 2 ** -53; }
  nextFloat$0() { return this.next(24) / (1 << 24); }
  nextGaussian$0() {
    if (this.haveG) { this.haveG = false; return this.nextG; }
    let v1, v2, sq;
    do { v1 = 2 * this.nextDouble$0() - 1; v2 = 2 * this.nextDouble$0() - 1; sq = v1 * v1 + v2 * v2; } while (sq >= 1 || sq === 0);
    const mul = Math.sqrt((-2 * Math.log(sq)) / sq);
    this.nextG = v2 * mul; this.haveG = true;
    return v1 * mul;
  }
}
defClass("java.util.Random", Random);

// ------------------------------------------------------------------ Collections
class Collections extends JObject {}
const unmod = (c, kind) => {
  const o = Object.create(c);
  for (const k of ["add$1", "add$2", "set$2", "remove$I", "remove$O", "addAll$1", "addAll$2", "removeAll$1", "retainAll$1", "clear$0", "removeIf$1", "sort$1", "replaceAll$1",
    "put$2", "putAll$1", "putIfAbsent$2", "computeIfAbsent$2", "computeIfPresent$2", "compute$2", "merge$3", "push$1", "pop$0", "poll$0", "offer$1"]) o[k] = () => { throw uoe(); };
  o.iterator$0 = function () { const it = c.iterator$0(); it.remove$0 = () => { throw uoe(); }; return it; };
  void kind;
  return o;
};
Object.assign(Collections, {
  sort$1: (l) => nn(l).sort$1(null), sort$2: (l, c) => nn(l).sort$1(c),
  reverse$1: (l) => { const a = Array.from(each(nn(l))).reverse(); for (let i = 0; i < a.length; i++) l.set$2(i, a[i]); },
  shuffle$1: (l) => Collections.shuffle$2(l, new Random().$init$0()),
  shuffle$2: (l, r) => { const a = Array.from(each(nn(l))); for (let i = a.length; i > 1; i--) { const j = r.nextInt$1(i); const t = a[i - 1]; a[i - 1] = a[j]; a[j] = t; } for (let i = 0; i < a.length; i++) l.set$2(i, a[i]); },
  swap$3: (l, i, j) => { l.set$2(i, l.set$2(j, l.get$1(i))); },
  max$1: (c) => { const it = nn(c).iterator$0(); let best = it.next$0(); while (it.hasNext$0()) { const x = it.next$0(); if (natural(x, best) > 0) best = x; } return best; },
  max$2: (c, cmp) => { if (cmp === null) return Collections.max$1(c); const it = nn(c).iterator$0(); let best = it.next$0(); while (it.hasNext$0()) { const x = it.next$0(); if (cmp.compare$2(x, best) > 0) best = x; } return best; },
  min$1: (c) => { const it = nn(c).iterator$0(); let best = it.next$0(); while (it.hasNext$0()) { const x = it.next$0(); if (natural(x, best) < 0) best = x; } return best; },
  min$2: (c, cmp) => { if (cmp === null) return Collections.min$1(c); const it = nn(c).iterator$0(); let best = it.next$0(); while (it.hasNext$0()) { const x = it.next$0(); if (cmp.compare$2(x, best) < 0) best = x; } return best; },
  frequency$2: (c, o) => { let n = 0; for (const x of each(nn(c))) if (eq(o, x)) n++; return n; },
  reverseOrder$0: () => REVERSE, reverseOrder$1: (c) => (c === null ? REVERSE : c.reversed$0()),
  unmodifiableList$1: (l) => unmod(nn(l)), unmodifiableSet$1: (x) => unmod(nn(x)), unmodifiableMap$1: (m) => unmod(nn(m)),
  emptyList$0: () => ImmutableList.of([]), emptySet$0: () => SetI.of$1([]), emptyMap$0: () => immMap([]),
  singletonList$1: (o) => { const l = ImmutableList.of([o]); l.contains$1 = function (x) { return eq(x, o); }; return l; },
  singleton$1: (o) => { const st = new LinkedHashSet().$init$0(); st.add$1(o); st.immutable = true; return st; },
  nCopies$2: (n, o) => { if (n < 0) throw iae("List length = " + n); const l = ImmutableList.of(new Array(n).fill(o)); l.contains$1 = function (x) { return n > 0 && eq(x, o); }; return l; },
  addAll$2: (c, arr) => { let ch = false; for (const x of nn(arr)) if (c.add$1(x)) ch = true; return ch; },
  binarySearch$2: (l, k) => { const a = Array.from(each(nn(l))); return bsearch(a, 0, a.length, k, natural); },
  binarySearch$3: (l, k, c) => { const a = Array.from(each(nn(l))); return bsearch(a, 0, a.length, k, cmpOf(c)); },
  fill$2: (l, o) => { for (let i = 0, n = l.size$0(); i < n; i++) l.set$2(i, o); },
  rotate$2: (l, d) => { const a = Array.from(each(nn(l))); const n = a.length; if (!n) return; d = ((d % n) + n) % n; for (let i = 0; i < n; i++) l.set$2((i + d) % n, a[i]); },
  disjoint$2: (a, b) => { for (const x of each(nn(a))) if (nn(b).contains$1(x)) return false; return true; },
});
defClass("java.util.Collections", Collections);

// ------------------------------------------------------------------ Optional & co
class Optional extends JObject {
  static of(v) { const o = new Optional(); o.v = v; return o; }
  isPresent$0() { return this.v !== null; }
  isEmpty$0() { return this.v === null; }
  get$0() { if (this.v === null) throw nse("No value present"); return this.v; }
  orElseThrow$0() { return this.get$0(); }
  orElse$1(o) { return this.v !== null ? this.v : o; }
  orElseGet$1(sup) { return this.v !== null ? this.v : sup.get$0(); }
  ifPresent$1(c) { if (this.v !== null) c.accept$1(this.v); }
  map$1(f) { return this.v === null ? this : Optional.of(f.apply$1(this.v)); }
  filter$1(p) { return this.v === null || p.test$1(this.v) ? this : EMPTY_OPT; }
  equals$1(o) { return o instanceof Optional && eq(this.v, o.v); }
  hashCode$0() { return hash(this.v); }
  toString$0() { return str(this.v === null ? "Optional.empty" : `Optional[${s(this.v)}]`); }
  static of$1(v) { return Optional.of(nn(v)); }
  static ofNullable$1(v) { return Optional.of(v); }
  static empty$0() { return EMPTY_OPT; }
}
const EMPTY_OPT = Optional.of(null);
defClass("java.util.Optional", Optional);
function primOptional(q, getter, prim) {
  const Cls = class extends JObject {
    static of(present, v) { const o = new Cls(); o.p = present; o.v = v; return o; }
    isPresent$0() { return this.p; }
    isEmpty$0() { return !this.p; }
    orElse$1(o) { return this.p ? this.v : o; }
    orElseThrow$0() { if (!this.p) throw nse("No value present"); return this.v; }
    ifPresent$1(c) { if (this.p) c.accept$1(this.v); }
    toString$0() { return str(this.p ? `${q.split(".").pop()}[${primStr(this.v, prim)}]` : `${q.split(".").pop()}.empty`); }
    equals$1(o) { return o instanceof Cls && o.p === this.p && (!this.p || o.v === this.v); }
  };
  Cls.prototype[getter] = function () { if (!this.p) throw nse("No value present"); return this.v; };
  defClass(q, Cls);
  return Cls;
}
export const OptionalInt = primOptional("java.util.OptionalInt", "getAsInt$0", "int");
export const OptionalLong = primOptional("java.util.OptionalLong", "getAsLong$0", "long");
export const OptionalDouble = primOptional("java.util.OptionalDouble", "getAsDouble$0", "double");

class StringJoiner extends JObject {
  $init$1(sep) { return this.$init$3(sep, str(""), str("")); }
  $init$3(sep, pre, suf) { this.sep = nn(sep).toString$0().valueOf(); this.pre = nn(pre).toString$0().valueOf(); this.suf = nn(suf).toString$0().valueOf(); this.parts = []; return this; }
  add$1(x) { this.parts.push(x === null ? "null" : x.toString$0().valueOf()); return this; }
  length$0() { return this.toString$0().length; }
  toString$0() { return str(this.pre + this.parts.join(this.sep) + this.suf); }
}
defClass("java.util.StringJoiner", StringJoiner);
class BitSet extends JObject {
  $init$0() { this.b = []; return this; }
  $init$1(n) { if (n < 0) throw jthrow("java.lang.NegativeArraySizeException", "nbits < 0: " + n); this.b = []; return this; }
  set$1(i) { if (i < 0) throw jthrow("java.lang.IndexOutOfBoundsException", "bitIndex < 0: " + i); this.b[i] = true; }
  set$2(i, v) { if (v) this.set$1(i); else this.clear$1(i); }
  clear$1(i) { if (i < 0) throw jthrow("java.lang.IndexOutOfBoundsException", "bitIndex < 0: " + i); this.b[i] = false; }
  clear$0() { this.b = []; }
  get$1(i) { if (i < 0) throw jthrow("java.lang.IndexOutOfBoundsException", "bitIndex < 0: " + i); return !!this.b[i]; }
  flip$1(i) { this.b[i] = !this.b[i]; }
  cardinality$0() { return this.b.filter(Boolean).length; }
  nextSetBit$1(f) { for (let i = Math.max(0, f); i < this.b.length; i++) if (this.b[i]) return i; return -1; }
  nextClearBit$1(f) { let i = f; while (this.b[i]) i++; return i; }
  length$0() { for (let i = this.b.length - 1; i >= 0; i--) if (this.b[i]) return i + 1; return 0; }
  isEmpty$0() { return this.length$0() === 0; }
  toString$0() { const on = []; this.b.forEach((v, i) => v && on.push(i)); return str("{" + on.join(", ") + "}"); }
}
defClass("java.util.BitSet", BitSet);

// ------------------------------------------------------------------ LeetCode data types
export class ListNode extends JObject {
  constructor() { super(); this.val = 0; this.next = null; }
  $init$0() { return this; }
  $init$1(v) { this.val = v; return this; }
  $init$2(v, n) { this.val = v; this.next = n; return this; }
}
defClass("offleet.ListNode", ListNode);
ListNode.$name = "ListNode";
export class TreeNode extends JObject {
  constructor() { super(); this.val = 0; this.left = null; this.right = null; }
  $init$0() { return this; }
  $init$1(v) { this.val = v; return this; }
  $init$3(v, l, r) { this.val = v; this.left = l; this.right = r; return this; }
}
defClass("offleet.TreeNode", TreeNode);
TreeNode.$name = "TreeNode";
export class GNode extends JObject {
  constructor() { super(); this.val = 0; this.neighbors = new ArrayList(); }
  $init$0() { return this; }
  $init$1(v) { this.val = v; return this; }
  $init$2(v, n) { this.val = v; this.neighbors = n; return this; }
}
defClass("offleet.Node", GNode);
GNode.$name = "Node";

export { natural as naturalCompare, cmpOf, REVERSE, NATURAL, ImmutableList, ArraysList, compareStr, B, JInteger, JLong, JDouble };
