// Port of java.util.HashMap.TreeNode (OpenJDK 21) operating on HashMap nodes in place.
// Treeified bins change the `nx` (next) order that HashMap iteration follows, so iteration order depends on it.
// Node fields used: h (hash), k, v, nx (next), prv (prev), tp (parent), tl (left), tr (right), red, tree.
import { idHash } from "./core.js";

export const TREEIFY_THRESHOLD = 8, UNTREEIFY_THRESHOLD = 6, MIN_TREEIFY_CAPACITY = 64;

function className(o) {
  if (o instanceof String) return "java.lang.String";
  return (o.constructor && o.constructor.$name) || "java.lang.Object";
}
// a key's class if it is "class C implements Comparable<C>" (String, boxed types, such user classes)
function comparableClassFor(k) {
  if (k instanceof String) return "java.lang.String";
  const c = k && k.constructor;
  return c && c.$comparableSelf ? c.$name : null;
}
function compareComparables(kc, k, x) { return x === null || className(x) !== kc ? 0 : k.compareTo$1(x); }
function tieBreakOrder(a, b) {
  let d = 0;
  if (a === null || b === null || (d = cmpStr(className(a), className(b))) === 0) d = idHash(a) <= idHash(b) ? -1 : 1;
  return d;
}
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const keyEq = (x, k) => x.k === k || (k !== null && k.equals$1(x.k));

function root(t) { for (let r = t; ;) { const p = r.tp; if (p === null) return r; r = p; } }

function moveRootToFront(tab, rt) {
  const n = tab.length;
  if (rt === null || n === 0) return;
  const index = (n - 1) & rt.h;
  const first = tab[index];
  if (rt !== first) {
    tab[index] = rt;
    const rp = rt.prv, rn = rt.nx;
    if (rn !== null) rn.prv = rp;
    if (rp !== null) rp.nx = rn;
    if (first !== null) first.prv = rt;
    rt.nx = first;
    rt.prv = null;
  }
}

function find(p, h, k, kc) {
  do {
    let dir;
    const pl = p.tl, pr = p.tr, ph = p.h;
    if (ph > h) p = pl;
    else if (ph < h) p = pr;
    else if (keyEq(p, k)) return p;
    else if (pl === null) p = pr;
    else if (pr === null) p = pl;
    else if ((kc !== null || (kc = comparableClassFor(k)) !== null) && (dir = compareComparables(kc, k, p.k)) !== 0) p = dir < 0 ? pl : pr;
    else { const q = find(pr, h, k, kc); if (q !== null) return q; p = pl; }
  } while (p !== null);
  return null;
}
export function getTreeNode(first, h, k) { return find(first.tp !== null ? root(first) : first, h, k, null); }

function rotateLeft(rt, p) {
  let r, pp, rl;
  if (p !== null && (r = p.tr) !== null) {
    if ((rl = p.tr = r.tl) !== null) rl.tp = p;
    if ((pp = r.tp = p.tp) === null) (rt = r).red = false;
    else if (pp.tl === p) pp.tl = r;
    else pp.tr = r;
    r.tl = p;
    p.tp = r;
  }
  return rt;
}
function rotateRight(rt, p) {
  let l, pp, lr;
  if (p !== null && (l = p.tl) !== null) {
    if ((lr = p.tl = l.tr) !== null) lr.tp = p;
    if ((pp = l.tp = p.tp) === null) (rt = l).red = false;
    else if (pp.tr === p) pp.tr = l;
    else pp.tl = l;
    l.tr = p;
    p.tp = l;
  }
  return rt;
}
function balanceInsertion(rt, x) {
  x.red = true;
  for (let xp, xpp, xppl, xppr; ;) {
    if ((xp = x.tp) === null) { x.red = false; return x; }
    else if (!xp.red || (xpp = xp.tp) === null) return rt;
    if (xp === (xppl = xpp.tl)) {
      if ((xppr = xpp.tr) !== null && xppr.red) { xppr.red = false; xp.red = false; xpp.red = true; x = xpp; }
      else {
        if (x === xp.tr) { rt = rotateLeft(rt, x = xp); xpp = (xp = x.tp) === null ? null : xp.tp; }
        if (xp !== null) { xp.red = false; if (xpp !== null) { xpp.red = true; rt = rotateRight(rt, xpp); } }
      }
    } else {
      if (xppl !== null && xppl.red) { xppl.red = false; xp.red = false; xpp.red = true; x = xpp; }
      else {
        if (x === xp.tl) { rt = rotateRight(rt, x = xp); xpp = (xp = x.tp) === null ? null : xp.tp; }
        if (xp !== null) { xp.red = false; if (xpp !== null) { xpp.red = true; rt = rotateLeft(rt, xpp); } }
      }
    }
  }
}
function balanceDeletion(rt, x) {
  for (let xp, xpl, xpr; ;) {
    if (x === null || x === rt) return rt;
    else if ((xp = x.tp) === null) { x.red = false; return x; }
    else if (x.red) { x.red = false; return rt; }
    else if ((xpl = xp.tl) === x) {
      if ((xpr = xp.tr) !== null && xpr.red) { xpr.red = false; xp.red = true; rt = rotateLeft(rt, xp); xpr = (xp = x.tp) === null ? null : xp.tr; }
      if (xpr === null) x = xp;
      else {
        const sl = xpr.tl;
        let sr = xpr.tr;
        if ((sr === null || !sr.red) && (sl === null || !sl.red)) { xpr.red = true; x = xp; }
        else {
          if (sr === null || !sr.red) { if (sl !== null) sl.red = false; xpr.red = true; rt = rotateRight(rt, xpr); xpr = (xp = x.tp) === null ? null : xp.tr; }
          if (xpr !== null) { xpr.red = xp === null ? false : xp.red; if ((sr = xpr.tr) !== null) sr.red = false; }
          if (xp !== null) { xp.red = false; rt = rotateLeft(rt, xp); }
          x = rt;
        }
      }
    } else {
      if (xpl !== null && xpl.red) { xpl.red = false; xp.red = true; rt = rotateRight(rt, xp); xpl = (xp = x.tp) === null ? null : xp.tl; }
      if (xpl === null) x = xp;
      else {
        let sl = xpl.tl;
        const sr = xpl.tr;
        if ((sl === null || !sl.red) && (sr === null || !sr.red)) { xpl.red = true; x = xp; }
        else {
          if (sl === null || !sl.red) { if (sr !== null) sr.red = false; xpl.red = true; rt = rotateLeft(rt, xpl); xpl = (xp = x.tp) === null ? null : xp.tl; }
          if (xpl !== null) { xpl.red = xp === null ? false : xp.red; if ((sl = xpl.tl) !== null) sl.red = false; }
          if (xp !== null) { xp.red = false; rt = rotateRight(rt, xp); }
          x = rt;
        }
      }
    }
  }
}

/** convert the plain list starting at `hd` (already linked through nx/prv) into a tree */
function treeify(hd, tab) {
  let rt = null;
  for (let x = hd, next; x !== null; x = next) {
    next = x.nx;
    x.tl = x.tr = null;
    if (rt === null) { x.tp = null; x.red = false; rt = x; }
    else {
      const k = x.k, h = x.h;
      let kc = null;
      for (let p = rt; ;) {
        let dir;
        const ph = p.h, pk = p.k;
        if (ph > h) dir = -1;
        else if (ph < h) dir = 1;
        else if ((kc === null && (kc = comparableClassFor(k)) === null) || (dir = compareComparables(kc, k, pk)) === 0) dir = tieBreakOrder(k, pk);
        const xp = p;
        if ((p = dir <= 0 ? p.tl : p.tr) === null) {
          x.tp = xp;
          if (dir <= 0) xp.tl = x; else xp.tr = x;
          rt = balanceInsertion(rt, x);
          break;
        }
      }
    }
  }
  moveRootToFront(tab, rt);
}
function untreeify(hd) {
  for (let q = hd; q !== null; q = q.nx) { q.tree = false; q.tp = q.tl = q.tr = q.prv = null; q.red = false; }
  return hd;
}

/** HashMap.treeifyBin for the bin of hash h (table already >= MIN_TREEIFY_CAPACITY) */
export function treeifyBin(tab, h) {
  const index = (tab.length - 1) & h;
  let hd = tab[index];
  if (hd === null) return;
  let prev = null;
  for (let e = hd; e !== null; e = e.nx) { e.tree = true; e.prv = prev; e.tp = e.tl = e.tr = null; prev = e; }
  tab[index] = hd;
  treeify(hd, tab);
}

/** TreeNode.putTreeVal: returns the existing node for k, or null after inserting newNode(h,k,v,xpn) */
export function putTreeVal(map, tab, first, h, k, v) {
  let kc = null, searched = false;
  const rt = first.tp !== null ? root(first) : first;
  for (let p = rt; ;) {
    let dir, pk;
    const ph = p.h;
    if (ph > h) dir = -1;
    else if (ph < h) dir = 1;
    else if ((pk = p.k) === k || (k !== null && k.equals$1(pk))) return p;
    else if ((kc === null && (kc = comparableClassFor(k)) === null) || (dir = compareComparables(kc, k, pk)) === 0) {
      if (!searched) {
        let q, ch;
        searched = true;
        if (((ch = p.tl) !== null && (q = find(ch, h, k, kc)) !== null) || ((ch = p.tr) !== null && (q = find(ch, h, k, kc)) !== null)) return q;
      }
      dir = tieBreakOrder(k, pk);
    }
    const xp = p;
    if ((p = dir <= 0 ? p.tl : p.tr) === null) {
      const xpn = xp.nx;
      const x = map.newNode(h, k, v);
      x.tree = true; x.tp = x.tl = x.tr = null; x.red = false;
      x.nx = xpn;
      if (dir <= 0) xp.tl = x; else xp.tr = x;
      xp.nx = x;
      x.tp = x.prv = xp;
      if (xpn !== null) xpn.prv = x;
      moveRootToFront(tab, balanceInsertion(rt, x));
      return null;
    }
  }
}

/** TreeNode.removeTreeNode (node `p` is being removed from its bin) */
export function removeTreeNode(p, tab, movable) {
  const n = tab.length;
  if (n === 0) return;
  const index = (n - 1) & p.h;
  let first = tab[index], rt = first, rl;
  const succ = p.nx, pred = p.prv;
  if (pred === null) tab[index] = first = succ; else pred.nx = succ;
  if (succ !== null) succ.prv = pred;
  if (first === null) return;
  if (rt.tp !== null) rt = root(rt);
  if (rt === null || (movable && (rt.tr === null || (rl = rt.tl) === null || rl.tl === null))) {
    tab[index] = untreeify(first);
    return;
  }
  const pl = p.tl, pr = p.tr;
  let replacement;
  if (pl !== null && pr !== null) {
    let s = pr, sl;
    while ((sl = s.tl) !== null) s = sl;
    const c = s.red; s.red = p.red; p.red = c;
    const sr = s.tr;
    const pp = p.tp;
    if (s === pr) { p.tp = s; s.tr = p; }
    else {
      const sp = s.tp;
      if ((p.tp = sp) !== null) { if (s === sp.tl) sp.tl = p; else sp.tr = p; }
      if ((s.tr = pr) !== null) pr.tp = s;
    }
    p.tl = null;
    if ((p.tr = sr) !== null) sr.tp = p;
    if ((s.tl = pl) !== null) pl.tp = s;
    if ((s.tp = pp) === null) rt = s;
    else if (p === pp.tl) pp.tl = s;
    else pp.tr = s;
    replacement = sr !== null ? sr : p;
  } else if (pl !== null) replacement = pl;
  else if (pr !== null) replacement = pr;
  else replacement = p;
  if (replacement !== p) {
    const pp = replacement.tp = p.tp;
    if (pp === null) (rt = replacement).red = false;
    else if (p === pp.tl) pp.tl = replacement;
    else pp.tr = replacement;
    p.tl = p.tr = p.tp = null;
  }
  const r = p.red ? rt : balanceDeletion(rt, replacement);
  if (replacement === p) {
    const pp = p.tp;
    p.tp = null;
    if (pp !== null) { if (p === pp.tl) pp.tl = null; else if (p === pp.tr) pp.tr = null; }
  }
  if (movable) moveRootToFront(tab, r);
}

/** TreeNode.split on resize: bin at `index` of the old table goes to newTab[index] and newTab[index + bit] */
export function splitTree(b, newTab, index, bit) {
  let loHead = null, loTail = null, hiHead = null, hiTail = null, lc = 0, hc = 0;
  for (let e = b, next; e !== null; e = next) {
    next = e.nx;
    e.nx = null;
    if ((e.h & bit) === 0) { if ((e.prv = loTail) === null) loHead = e; else loTail.nx = e; loTail = e; ++lc; }
    else { if ((e.prv = hiTail) === null) hiHead = e; else hiTail.nx = e; hiTail = e; ++hc; }
  }
  if (loHead !== null) {
    if (lc <= UNTREEIFY_THRESHOLD) newTab[index] = untreeify(loHead);
    else { newTab[index] = loHead; if (hiHead !== null) treeify(loHead, newTab); }
  }
  if (hiHead !== null) {
    if (hc <= UNTREEIFY_THRESHOLD) newTab[index + bit] = untreeify(hiHead);
    else { newTab[index + bit] = hiHead; if (loHead !== null) treeify(hiHead, newTab); }
  }
}
