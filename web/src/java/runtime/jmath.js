// Java-exact implementations of Math functions whose results JS engines may round differently.

// ------------------------------------------------------------------ exact double <-> rational helpers
function decompose(x) {
  // x = mant * 2^exp exactly, mant a BigInt (x finite, non-zero)
  const v = new DataView(new ArrayBuffer(8));
  v.setFloat64(0, x);
  const hi = v.getUint32(0), lo = v.getUint32(4);
  const sign = hi >>> 31 ? -1n : 1n;
  const e = (hi >>> 20) & 0x7ff;
  let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  let exp;
  if (e === 0) exp = -1074;
  else { mant |= 1n << 52n; exp = e - 1075; }
  return { mant: sign * mant, exp };
}
const bitLen = (n) => (n === 0n ? 0 : n.toString(2).length);

/** correctly rounded (half-even) conversion of num/den (positive BigInts) to a double */
function ratioToDouble(num, den) {
  if (num === 0n) return 0;
  // find e such that 2^52 <= num/den * 2^-e < 2^53
  let e = bitLen(num) - bitLen(den) - 53;
  let q, r;
  for (;;) {
    const n2 = e < 0 ? num << BigInt(-e) : num;
    const d2 = e > 0 ? den << BigInt(e) : den;
    q = n2 / d2; r = n2 % d2;
    if (q >= 1n << 53n) { e++; continue; }
    if (q < 1n << 52n) { e--; continue; }
    // round half to even
    const twice = 2n * r;
    if (twice > d2 || (twice === d2 && (q & 1n))) q++;
    if (q === 1n << 53n) { q >>= 1n; e++; }
    break;
  }
  // handle subnormals / overflow
  if (e + 52 > 1023) return Infinity;
  if (e < -1074) {
    // re-round at the subnormal precision
    const shift = BigInt(-1074 - e);
    const n2 = e < 0 ? num << BigInt(-e) : num, d2 = e > 0 ? den << BigInt(e) : den;
    const dd = d2 << shift;
    let qq = n2 / dd;
    const rr = n2 % dd;
    if (2n * rr > dd || (2n * rr === dd && (qq & 1n))) qq++;
    return Number(qq) * Math.pow(2, -1074);
  }
  return Number(q) * Math.pow(2, e);
}

/** Math.pow with exact (correctly rounded) results for integer exponents, like HotSpot's intrinsic */
export function jpow(x, y) {
  if (Number.isInteger(y) && Number.isFinite(x) && x !== 0 && Math.abs(y) <= 2048 && y !== 0) {
    const { mant, exp } = decompose(x);
    const n = Math.abs(y);
    const neg = mant < 0n && n % 2 === 1;
    const m = mant < 0n ? -mant : mant;
    const mp = m ** BigInt(n);
    const ep = exp * n;
    let num, den;
    if (y > 0) { num = ep >= 0 ? mp << BigInt(ep) : mp; den = ep >= 0 ? 1n : 1n << BigInt(-ep); }
    else { num = ep <= 0 ? 1n << BigInt(-ep) : 1n; den = ep <= 0 ? mp : mp << BigInt(ep); }
    // fast exit for huge magnitudes
    if (bitLen(num) - bitLen(den) > 1030) return neg ? -Infinity : Infinity;
    if (bitLen(den) - bitLen(num) > 1080) return neg ? -0 : 0;
    const r = ratioToDouble(num, den);
    return neg ? -r : r;
  }
  return Math.pow(x, y);
}

// ------------------------------------------------------------------ fdlibm e_hypot.c (StrictMath.hypot == Math.hypot)
function hiWord(x) { const v = new DataView(new ArrayBuffer(8)); v.setFloat64(0, x); return v.getInt32(0); }
function loWord(x) { const v = new DataView(new ArrayBuffer(8)); v.setFloat64(0, x); return v.getInt32(4); }
function withHi(x, hi) { const v = new DataView(new ArrayBuffer(8)); v.setFloat64(0, x); v.setInt32(0, hi); return v.getFloat64(0); }
function fromWords(hi, lo) { const v = new DataView(new ArrayBuffer(8)); v.setInt32(0, hi); v.setInt32(4, lo); return v.getFloat64(0); }

export function jhypot(x, y) {
  let a, b, t1, t2, y1, y2, w;
  let j, k, ha, hb;
  ha = hiWord(x) & 0x7fffffff;
  hb = hiWord(y) & 0x7fffffff;
  if (hb > ha) { a = y; b = x; j = ha; ha = hb; hb = j; } else { a = x; b = y; }
  a = withHi(a, ha);
  b = withHi(b, hb);
  if ((ha - hb) > 0x3c00000) return a + b;
  k = 0;
  if (ha > 0x5f300000) {
    if (ha >= 0x7ff00000) {
      w = a + b;
      if (((ha & 0xfffff) | loWord(a)) === 0) w = a;
      if (((hb ^ 0x7ff00000) | loWord(b)) === 0) w = b;
      return w;
    }
    ha -= 0x25800000; hb -= 0x25800000; k += 600;
    a = withHi(a, ha);
    b = withHi(b, hb);
  }
  if (hb < 0x20b00000) {
    if (hb <= 0x000fffff) {
      if ((hb | loWord(b)) === 0) return a;
      t1 = fromWords(0x7fd00000, 0);
      b *= t1; a *= t1; k -= 1022;
    } else {
      ha += 0x25800000; hb += 0x25800000; k -= 600;
      a = withHi(a, ha);
      b = withHi(b, hb);
    }
  }
  w = a - b;
  if (w > b) {
    t1 = fromWords(ha, 0);
    t2 = a - t1;
    w = Math.sqrt(t1 * t1 - (b * (-b) - t2 * (a + t1)));
  } else {
    a = a + a;
    y1 = fromWords(hb, 0);
    y2 = b - y1;
    t1 = fromWords(ha + 0x00100000, 0);
    t2 = a - t1;
    w = Math.sqrt(t1 * y1 - (w * (-w) - (t1 * y2 + t2 * b)));
  }
  if (k !== 0) {
    t1 = fromWords(0x3ff00000 + (k << 20), 0);
    return t1 * w;
  }
  return w;
}
