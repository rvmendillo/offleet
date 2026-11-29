// Java number -> string formatting shared by the compiler (constant folding) and the runtime.
// Double.toString / Float.toString (JDK 19+, Giulietti's algorithm): the shortest decimal with at least 2
// significant digits that rounds to the value; among equally short ones the closest; on a tie the one with an
// even last digit.

/** Double.toString(d) */
export function dstr(d) {
  if (Number.isNaN(d)) return "NaN";
  if (d === Infinity) return "Infinity";
  if (d === -Infinity) return "-Infinity";
  if (d === 0) return Object.is(d, -0) ? "-0.0" : "0.0";
  const a = Math.abs(d);
  // JS's shortest round-trip digits already pick the closest (and even on ties); only the 2-digit minimum differs
  let r = parseExp(a.toExponential());
  if (r.digits.length === 1) r = javaShortest(a, false);
  return fmt(d < 0, a, r);
}

/** Float.toString(f) */
export function fstr(f) {
  f = Math.fround(f);
  if (Number.isNaN(f)) return "NaN";
  if (f === Infinity) return "Infinity";
  if (f === -Infinity) return "-Infinity";
  if (f === 0) return Object.is(f, -0) ? "-0.0" : "0.0";
  const a = Math.abs(f);
  return fmt(f < 0, a, javaShortest(a, true));
}

// ------------------------------------------------------------------ exact shortest decimal (BigInt)
function bitsOf(x, isFloat) {
  // x = M * 2^E exactly, with the format's mantissa/exponent (handles subnormals)
  if (isFloat) {
    const v = new DataView(new ArrayBuffer(4));
    v.setFloat32(0, x);
    const b = v.getUint32(0);
    const e = (b >>> 23) & 0xff, frac = b & 0x7fffff;
    return e === 0 ? { M: BigInt(frac), E: -149, minM: 1n << 23n, normal: false } : { M: BigInt(frac | 0x800000), E: e - 150, minM: 1n << 23n, normal: true };
  }
  const v = new DataView(new ArrayBuffer(8));
  v.setFloat64(0, x);
  const hi = v.getUint32(0), lo = v.getUint32(4);
  const e = (hi >>> 20) & 0x7ff;
  const frac = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  return e === 0 ? { M: frac, E: -1074, minM: 1n << 52n, normal: false } : { M: frac | (1n << 52n), E: e - 1075, minM: 1n << 52n, normal: true };
}

/**
 * Rounding interval of x in units of 2^(E-2): (lo, hi) as scaled integers; ties belong to x iff M is even.
 * value = 4*M; hi = 4*M + 2; lo = 4*M - 2 (or 4*M - 1 at a power-of-two boundary).
 */
function javaShortest(x, isFloat) {
  const { M, E, minM, normal } = bitsOf(x, isFloat);
  const shift = E - 2; // everything below is scaled by 2^-shift
  const val = 4n * M;
  const hi = val + 2n;
  const lo = normal && M === minM && E > (isFloat ? -149 : -1074) ? val - 1n : val - 2n;
  const inclusive = (M & 1n) === 0n;
  // compare decimal D*10^q with interval: D*10^q * 2^-shift vs lo/hi (integers)
  const scaled = (D, q) => {
    // returns [num, den] with value = num/den in units of 2^shift
    let num = D, den = 1n;
    if (q >= 0) num *= 10n ** BigInt(q); else den *= 10n ** BigInt(-q);
    if (shift >= 0) den <<= BigInt(shift); else num <<= BigInt(-shift);
    return [num, den];
  };
  const within = (D, q) => {
    const [n, d] = scaled(D, q);
    const cmpLo = n - lo * d, cmpHi = n - hi * d;
    return (cmpLo > 0n || (inclusive && cmpLo === 0n)) && (cmpHi < 0n || (inclusive && cmpHi === 0n));
  };
  let e10 = Math.floor(Math.log10(x));
  const maxP = isFloat ? 9 : 17;
  for (let p = 2; p <= maxP; p++) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const q = e10 - (p - 1);
      // floor(x / 10^q) exactly
      let num = M, den = 1n;
      if (E >= 0) num <<= BigInt(E); else den <<= BigInt(-E);
      if (q >= 0) den *= 10n ** BigInt(q); else num *= 10n ** BigInt(-q);
      const Dlow = num / den;
      const low = 10n ** BigInt(p - 1), high = 10n ** BigInt(p);
      if (Dlow >= high) { e10++; continue; }
      if (Dlow < low && Dlow + 1n < low) { e10--; continue; }
      const rem = num - Dlow * den;
      const cands = [Dlow, Dlow + 1n].filter((D) => D >= low && D <= high && within(D, q));
      if (!cands.length) break;
      let D;
      if (cands.length === 1) D = cands[0];
      else {
        const twice = 2n * rem;
        D = twice < den ? Dlow : twice > den ? Dlow + 1n : (Dlow % 2n === 0n ? Dlow : Dlow + 1n);
      }
      let digits = D.toString(), exp = q + digits.length - 1;
      digits = digits.replace(/0+$/, "") || "0";
      return { digits, exp };
    }
  }
  return parseExp(x.toExponential());
}

function parseExp(e) {
  const m = /^(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  let digits = m[1] + (m[2] || "");
  digits = digits.replace(/0+$/, "") || "0";
  return { digits, exp: parseInt(m[3], 10) };
}

function fmt(neg, a, { digits, exp }) {
  const sign = neg ? "-" : "";
  // Java: plain notation for 1e-3 <= |v| < 1e7, otherwise computerized scientific notation
  if (a >= 1e-3 && a < 1e7) {
    let intPart, frac;
    if (exp >= 0) {
      if (digits.length <= exp + 1) { intPart = digits + "0".repeat(exp + 1 - digits.length); frac = "0"; }
      else { intPart = digits.slice(0, exp + 1); frac = digits.slice(exp + 1); }
    } else {
      intPart = "0";
      frac = "0".repeat(-exp - 1) + digits;
    }
    return `${sign}${intPart}.${frac}`;
  }
  const mant = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : `${digits[0]}.0`;
  return `${sign}${mant}E${exp}`;
}

/** Long.toString / Integer.toString in a radix (Java semantics, lowercase letters) */
export function radixStr(v, radix) {
  if (radix < 2 || radix > 36) radix = 10;
  return (typeof v === "bigint" ? v : BigInt(v)).toString(radix);
}
