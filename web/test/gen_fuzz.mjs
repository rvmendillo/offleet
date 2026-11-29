// Generates randomized differential test programs into test/java-gen (deterministic seeds).
import fs from "fs";

const out = new URL("./java-gen/", import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

function program(name, bodies, header = "") {
  // split statements into many small methods (JVM 64KB method limit)
  const methods = [];
  const calls = [];
  for (let i = 0; i < bodies.length; i += 60) {
    methods.push(`    static void part${i / 60}() {\n${bodies.slice(i, i + 60).map((s) => "        " + s).join("\n")}\n    }`);
    calls.push(`        part${i / 60}();`);
  }
  return `import java.util.*;\n\npublic class ${name} {\n${header}\n${methods.join("\n")}\n    public static void main(String[] args) {\n${calls.join("\n")}\n    }\n}\n`;
}

// ------------------------------------------------------------------ arithmetic
const INT_LITS = ["0", "1", "-1", "2", "7", "-13", "31", "46341", "65535", "1000000007", "2147483647", "-2147483648", "Integer.MAX_VALUE", "Integer.MIN_VALUE", "0x7f", "0b1011", "123456789"];
const LONG_LITS = ["0L", "1L", "-1L", "3000000000L", "Long.MAX_VALUE", "Long.MIN_VALUE", "(1L << 40)", "-987654321987L", "0x7fffffffffffL"];
const DBL_LITS = ["0.0", "-0.0", "1.5", "-2.25", "0.1", "1e10", "1e-7", "3.14159", "1e300", "Double.NaN", "Double.POSITIVE_INFINITY", "2.5", "-7.75", "1e16"];
const FLT_LITS = ["0.5f", "1.1f", "-3.75f", "1e20f", "0.1f", "7f"];
const CHR_LITS = ["'a'", "'z'", "'0'", "'A'", "' '", "'\\u00e9'", "((char) 65535)"];
function gInt(d) {
  if (d <= 0) return pick([...INT_LITS, "a", "b", "c", "ch", "sh", "by"]);
  switch (ri(0, 11)) {
    case 0: return `(${gInt(d - 1)} ${pick(["+", "-", "*", "&", "|", "^"])} ${gInt(d - 1)})`;
    case 1: return `(${gInt(d - 1)} ${pick(["/", "%"])} ${gInt(d - 1)})`;
    case 2: return `(${gInt(d - 1)} ${pick(["<<", ">>", ">>>"])} ${gInt(d - 1)})`;
    case 3: return `(${pick(["-", "~", "+"])}(${gInt(d - 1)}))`;
    case 4: return `((int) ${gLong(d - 1)})`;
    case 5: return `((int) ${gDbl(d - 1)})`;
    case 6: return `(${gBool(d - 1)} ? ${gInt(d - 1)} : ${gInt(d - 1)})`;
    case 7: return `(${gChr(d - 1)} ${pick(["+", "-", "*"])} ${gInt(d - 1)})`;
    case 8: return `((short) ${gInt(d - 1)} + (byte) ${gInt(d - 1)})`;
    case 9: return pick([`Math.abs(${gInt(d - 1)})`, `Math.max(${gInt(d - 1)}, ${gInt(d - 1)})`, `Integer.bitCount(${gInt(d - 1)})`, `Integer.reverse(${gInt(d - 1)})`, `Math.floorMod(${gInt(d - 1)}, 7)`, `Integer.numberOfTrailingZeros(${gInt(d - 1)})`, `Integer.signum(${gInt(d - 1)})`, `Character.getNumericValue(${gChr(d - 1)})`]);
    case 10: return `((int) ${gFlt(d - 1)})`;
    default: return gInt(0);
  }
}
function gLong(d) {
  if (d <= 0) return pick([...LONG_LITS, "x", "y"]);
  switch (ri(0, 7)) {
    case 0: return `(${gLong(d - 1)} ${pick(["+", "-", "*", "&", "|", "^"])} ${pick([gLong(d - 1), gInt(d - 1)])})`;
    case 1: return `(${gLong(d - 1)} ${pick(["/", "%"])} ${pick([gLong(d - 1), gInt(d - 1)])})`;
    case 2: return `(${gLong(d - 1)} ${pick(["<<", ">>", ">>>"])} ${pick([gInt(d - 1), gLong(d - 1)])})`;
    case 3: return `((long) ${gDbl(d - 1)})`;
    case 4: return `(${pick(["-", "~"])}(${gLong(d - 1)}))`;
    case 5: return pick([`Math.abs(${gLong(d - 1)})`, `Long.bitCount(${gLong(d - 1)})`, `Math.max(${gLong(d - 1)}, ${gInt(d - 1)})`, `Long.numberOfLeadingZeros(${gLong(d - 1)})`, `Math.floorDiv(${gLong(d - 1)}, 3L)`]);
    case 6: return `((long) ${gInt(d - 1)} * ${gInt(d - 1)})`;
    default: return gLong(0);
  }
}
function gDbl(d) {
  if (d <= 0) return pick([...DBL_LITS, "e", "g"]);
  switch (ri(0, 6)) {
    case 0: return `(${gDbl(d - 1)} ${pick(["+", "-", "*", "/", "%"])} ${pick([gDbl(d - 1), gInt(d - 1), gLong(d - 1)])})`;
    case 1: return pick([`Math.sqrt(${gDbl(d - 1)})`, `Math.floor(${gDbl(d - 1)})`, `Math.ceil(${gDbl(d - 1)})`, `Math.abs(${gDbl(d - 1)})`, `Math.max(${gDbl(d - 1)}, ${gDbl(d - 1)})`, `Math.min(${gDbl(d - 1)}, -0.0)`, `Math.pow(${gDbl(d - 1)}, 2)`, `Math.rint(${gDbl(d - 1)})`]);
    case 2: return `(double) ${gLong(d - 1)}`;
    case 3: return `(${gInt(d - 1)} / ${pick(["2.0", "3.0", "0.0", "-0.0"])})`;
    case 4: return `(${gBool(d - 1)} ? ${gDbl(d - 1)} : ${gInt(d - 1)})`;
    case 5: return `(-(${gDbl(d - 1)}))`;
    default: return gDbl(0);
  }
}
function gFlt(d) {
  if (d <= 0) return pick([...FLT_LITS, "f"]);
  return pick([`(${gFlt(d - 1)} ${pick(["+", "-", "*", "/"])} ${pick([gFlt(d - 1), gInt(d - 1)])})`, `(float) ${gDbl(d - 1)}`, `(float) ${gLong(d - 1)}`]);
}
function gChr(d) {
  if (d <= 0) return pick([...CHR_LITS, "ch"]);
  return pick([`(char) ${gInt(d - 1)}`, `(char) (${gChr(d - 1)} + 1)`, `Character.toUpperCase(${gChr(d - 1)})`, gChr(0)]);
}
function gBool(d) {
  if (d <= 0) return pick(["true", "false", "flag"]);
  switch (ri(0, 4)) {
    case 0: return `(${gInt(d - 1)} ${pick(["<", ">", "<=", ">=", "==", "!="])} ${gInt(d - 1)})`;
    case 1: return `(${gDbl(d - 1)} ${pick(["<", ">", "==", "!="])} ${gDbl(d - 1)})`;
    case 2: return `(${gLong(d - 1)} ${pick(["<", ">=", "=="])} ${gInt(d - 1)})`;
    case 3: return `(${gBool(d - 1)} ${pick(["&&", "||", "&", "|", "^", "==", "!="])} ${gBool(d - 1)})`;
    default: return `!${gBool(d - 1)}`;
  }
}
const stmt = (e) => `try { System.out.println(${e}); } catch (ArithmeticException ex) { System.out.println("AE " + ex.getMessage()); }`;
{
  const body = [];
  const gens = [gInt, gLong, gDbl, gFlt, gChr, gBool];
  for (let i = 0; i < 2400; i++) body.push(stmt(pick(gens)(ri(1, 4))));
  // string concatenation mixes and compound assignments
  for (let i = 0; i < 300; i++) body.push(stmt(`"" + ${pick(gens)(2)} + ${pick(gens)(2)} + ${pick(gens)(1)}`));
  const cops = ["+=", "-=", "*=", "/=", "%=", "<<=", ">>=", ">>>=", "&=", "|=", "^="];
  for (let i = 0; i < 400; i++) {
    const tv = pick(["int", "long", "short", "byte", "char", "double", "float"]);
    const op = pick(cops);
    const okShift = !["double", "float"].includes(tv);
    if (!okShift && /<<|>>|&|\||\^/.test(op)) continue;
    const init = { int: gInt(1), long: gLong(1), short: `(short) ${gInt(1)}`, byte: `(byte) ${gInt(1)}`, char: gChr(1), double: gDbl(1), float: gFlt(1) }[tv];
    const rhsT = okShift && /<<|>>|&|\||\^/.test(op) ? pick([gInt, gLong])(2) : pick([gInt, gLong, gDbl, gChr])(2);
    body.push(`try { ${tv} t = ${init}; t ${op} ${rhsT}; ${pick(["t++; ", "t--; ", "++t; ", ""])}System.out.println(t); } catch (ArithmeticException ex) { System.out.println("AE"); }`);
  }
  const header = `    static int a = 1234567, b = -98765, c = 46341; static long x = 9876543210L, y = -3L; static char ch = 'q'; static short sh = -300; static byte by = 100;\n    static double e = 2.718281828459045, g = -1e-3; static float f = 3.3f; static boolean flag = true;`;
  fs.writeFileSync(out + "F01Arith.java", program("F01Arith", body, header));
}

// ------------------------------------------------------------------ collections under random workloads
{
  const body = [];
  const keyExprs = ["r.nextInt(50)", "r.nextInt(2000) - 1000", "r.nextInt(40) * 64", "r.nextInt(30) * 16 + 1", "r.nextInt(100000)"];
  for (let round = 0; round < 12; round++) {
    const ke = keyExprs[round % keyExprs.length];
    const lines = [];
    lines.push(`{ Random r = new Random(${round * 7919 + 1}); Map<Integer, Integer> m = new HashMap<>(); Set<Integer> s = new HashSet<>(); TreeMap<Integer, Integer> t = new TreeMap<>(); PriorityQueue<Integer> pq = new PriorityQueue<>(); ArrayDeque<Integer> dq = new ArrayDeque<>(); LinkedList<Integer> ll = new LinkedList<>(); List<Integer> al = new ArrayList<>(); LinkedHashMap<Integer, Integer> lru = new LinkedHashMap<>(16, 0.75f, true);`);
    lines.push(`  for (int i = 0; i < 400; i++) { int k = ${ke}; int op = r.nextInt(10);`);
    lines.push(`    if (op < 5) { m.merge(k, 1, Integer::sum); s.add(k); t.put(k, i); pq.offer(k); if (r.nextBoolean()) dq.offerFirst(k); else dq.offerLast(k); ll.add(r.nextInt(ll.size() + 1), k); al.add(k); lru.put(k % 37, i); }`);
    lines.push(`    else if (op < 7) { m.remove(k); s.remove(k); t.remove(t.isEmpty() ? k : t.ceilingKey(k) == null ? k : t.ceilingKey(k)); pq.remove(k); dq.remove(k); ll.remove(Integer.valueOf(k)); al.remove(Integer.valueOf(k)); lru.get(k % 37); }`);
    lines.push(`    else if (op < 8) { pq.poll(); dq.pollLast(); if (!ll.isEmpty()) ll.removeFirst(); if (!al.isEmpty()) al.remove(al.size() / 2); m.computeIfAbsent(k + 1, z -> z * 2); m.computeIfPresent(k, (z, v) -> v > 1 ? null : v + 1); }`);
    lines.push(`    else { m.compute(k, (z, v) -> v == null ? 7 : null); s.removeIf(v -> v % 7 == 3); t.pollFirstEntry(); lru.getOrDefault(k % 37, 0); }`);
    lines.push(`    if (i % 80 == 79) System.out.println(m + "\\n" + s + "\\n" + t.headMap(${round * 10}) + t.descendingMap().firstEntry() + "\\n" + pq + "\\n" + dq + "\\n" + ll + "\\n" + al + "\\n" + lru.keySet()); } }`);
    body.push(lines.join(" "));
  }
  fs.writeFileSync(out + "F02Collections.java", program("F02Collections", body));
}

// ------------------------------------------------------------------ strings
{
  const body = [];
  body.push(`{ Random r = new Random(99); String alpha = "ab, c:d..e  f|gAB1-2";`);
  body.push(`String[] regs = {",", " ", "\\\\s+", "[:.]", "\\\\|", "a", "b+", "\\\\d", "", "(?i)ab", "\\\\.", "x*", ",\\\\s*"};`);
  body.push(`for (int i = 0; i < 300; i++) { StringBuilder sb = new StringBuilder(); int n = r.nextInt(12); for (int j = 0; j < n; j++) sb.append(alpha.charAt(r.nextInt(alpha.length()))); String s = sb.toString(); String re = regs[r.nextInt(regs.length)];`);
  body.push(`  System.out.println("[" + s + "] " + Arrays.toString(s.split(re)) + Arrays.toString(s.split(re, -1)) + Arrays.toString(s.split(re, 2)) + " " + s.replaceAll(re.isEmpty() ? "q" : re, "<$0>") + " " + s.indexOf("b") + s.lastIndexOf('a') + " " + s.toUpperCase() + s.trim().length() + " " + s.compareTo(alpha) + " " + s.hashCode() + " " + (s.isEmpty() ? "" : s.substring(r.nextInt(s.length()))) + " " + new StringBuilder(s).reverse() + " " + s.replace("a", "") + " " + s.contains(", ") + " " + s.matches("[a-z ,]*")); } }`);
  fs.writeFileSync(out + "F03Strings.java", program("F03Strings", body));
}

// ------------------------------------------------------------------ number formatting
{
  const body = [];
  body.push(`Random r = new Random(2024);`);
  body.push(`for (int i = 0; i < 400; i++) { double d = Double.longBitsToDouble(r.nextLong()); if (Double.isNaN(d)) continue; double m = (r.nextDouble() - 0.5) * Math.pow(10, r.nextInt(40) - 20); float f = (float) m; System.out.println(d + " " + m + " " + f + " " + (float) d + " " + String.format("%.3f|%.0f|%e|%10.2f|%.6f", m, m, m, m, (double) f) + " " + Math.round(m) + " " + (long) m + " " + (int) m + " " + Double.compare(m, d)); }`);
  body.push(`for (int i = -330; i <= 310; i += 7) { double p = Math.pow(10, i); System.out.println(p + " " + (p * 3) + " " + (float) p + " " + 1.0 / 3 * p); }`);
  body.push(`double[] specials = {Double.MIN_VALUE, Double.MIN_VALUE * 3, Double.MIN_NORMAL, Double.MAX_VALUE, 1e7, 1e-3, 9.999999999999999e6, 0.001 - 1e-19, 123456789012345680.0, 5e-324 * 1000};`);
  body.push(`for (double s : specials) System.out.println(s + " " + (float) s + " " + String.format("%.4f %e", s, s));`);
  fs.writeFileSync(out + "F04Format.java", program("F04Format", body));
}
console.log("generated fuzz programs in", out);
