// Output comparison: a faithful port of content/tools/runtime.py (compare / _eq / _key / _deep_sort).

/** canonical key used to sort lists (stand-in for json.dumps(sort_keys=True)) */
export function key(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number" || typeof v === "bigint") return "n:" + String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(key).join(", ") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ": " + key(v[k])).join(", ") + "}";
}
const byKey = (a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; };

const isNum = (x) => typeof x === "number" || typeof x === "bigint";
const isFloat = (x) => typeof x === "number" && !Number.isInteger(x);

/** Python == (1 == 1.0, True == 1, deep for lists/dicts) */
export function pyEq(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if ((isNum(a) || typeof a === "boolean") && (isNum(b) || typeof b === "boolean")) {
    const x = typeof a === "boolean" ? Number(a) : a, y = typeof b === "boolean" ? Number(b) : b;
    if (typeof x === "bigint" || typeof y === "bigint") {
      try { return BigInt(x) === BigInt(y); } catch { return Number(x) === Number(y); }
    }
    return x === y;
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => pyEq(x, b[i]));
  if (typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in b && pyEq(a[k], b[k]));
  }
  return false;
}

/** runtime.py _eq: floats compare with 1e-4 tolerance, lists element-wise */
export function eq(a, b) {
  if (isFloat(a) || isFloat(b)) {
    if (!isNum(a) && typeof a !== "boolean") return false;
    if (!isNum(b) && typeof b !== "boolean") return false;
    return Math.abs(Number(a) - Number(b)) < 1e-4;
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
  return pyEq(a, b);
}

function deepSort(v) { return Array.isArray(v) ? v.map(deepSort).sort(byKey) : v; }

export function compare(out, expected, mode) {
  switch (mode) {
    case "exact": case "arg0": case "ret": return eq(out, expected);
    case "unordered": return Array.isArray(out) && pyEq(out.slice().sort(byKey), expected.slice().sort(byKey));
    case "deep-unordered": return Array.isArray(out) && pyEq(deepSort(out), deepSort(expected));
    case "inner-sorted":
      return Array.isArray(out) && out.length === expected.length && out.every((x) => Array.isArray(x)) &&
        pyEq(out.map((x) => x.slice().sort(byKey)), expected.map((x) => x.slice().sort(byKey)));
    case "float": return isNum(out) && Math.abs(Number(out) - Number(expected)) < 1e-4;
    default: throw new Error("unknown compare mode " + mode);
  }
}

/** JSON text for display: Python-like formatting */
export function show(v) {
  if (v === undefined) return "undefined";
  if (typeof v === "bigint") return String(v);
  return JSON.stringify(v, (k, x) => (typeof x === "bigint" ? Number(x) : x));
}
