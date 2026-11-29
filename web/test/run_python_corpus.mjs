// Runs every reference Python solution from the content corpus through the in-app Python judge (Pyodide).
import fs from "fs";
import path from "path";
import { startPython } from "../src/python/pyhost.js";
import { show } from "../src/judge/compare.js";

const pyodideDir = process.env.PYODIDE_DIR || path.resolve(new URL("../node_modules/pyodide/", import.meta.url).pathname);
const { loadPyodide } = await import(path.join(pyodideDir, "pyodide.mjs"));
const judgeSrc = fs.readFileSync(new URL("../src/python/offleet_judge.py", import.meta.url), "utf8");
const corpus = JSON.parse(fs.readFileSync(new URL("./corpus.json", import.meta.url), "utf8"));
const only = process.argv[2];

const t0 = Date.now();
const py = await startPython(loadPyodide, judgeSrc, { indexURL: pyodideDir + "/" });
console.log(`python ${py.version} ready in ${Date.now() - t0} ms`);

export function entryOf(src, design) {
  const m = (design ? /^class\s+(\w+)/m : /^def\s+(\w+)/m).exec(src);
  return m ? m[1] : null;
}
export function paramsOf(src) {
  const m = /^def\s+\w+\(([^)]*)\)/m.exec(src);
  return m ? m[1].split(",").map((s) => s.trim().split(/[:=]/)[0].trim()).filter((s) => s && s !== "self") : [];
}

let pass = 0, fail = 0, cfail = 0, slow = [];
const t1 = Date.now();
for (const p of corpus) {
  if (only && !p.id.includes(only)) continue;
  for (const a of p.approaches) {
    if (!a.py) continue;
    const spec = { ...p, entry: entryOf(a.py, p.design), pnames: paramsOf(a.py) };
    const s0 = Date.now();
    const r = py.runTests(a.py, spec, { timeLimitMs: 4000 });
    const ms = Date.now() - s0;
    if (ms > 500) slow.push(`${p.id}/${a.aid}:${ms}ms`);
    if (r.compileError) { cfail++; console.log(`COMPILE ${p.id} ${a.aid}: ${JSON.stringify(r.diagnostics)}`); continue; }
    const bad = r.results.filter((x) => x.pass !== true);
    if (bad.length) {
      fail++;
      const b = bad[0];
      console.log(`FAIL ${p.id} ${a.aid}: test ${b.i} ${b.error ? b.error : `expected ${show(b.expected)} got ${show(b.got)}`}`);
    } else pass++;
  }
}
console.log(`python pass=${pass} fail=${fail} compileFail=${cfail} (${Date.now() - t1} ms)${slow.length ? " slow: " + slow.join(" ") : ""}`);
if (fail || cfail) process.exitCode = 1;
