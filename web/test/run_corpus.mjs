// Runs every reference Java solution from the content corpus through the offline engine.
import fs from "fs";
import { runJava, show } from "../src/java/judge.js";

const corpus = JSON.parse(fs.readFileSync(new URL("./corpus.json", import.meta.url), "utf8"));
const only = process.argv[2];
let pass = 0, fail = 0, cfail = 0;
const t0 = Date.now();
for (const p of corpus) {
  if (only && !p.id.includes(only)) continue;
  for (const a of p.approaches) {
    if (!a.java) continue;
    let r;
    try { r = runJava(a.java, p); }
    catch (e) { console.log(`CRASH ${p.id} ${a.aid}: ${e.stack.split("\n").slice(0, 4).join(" | ")}`); fail++; continue; }
    if (r.compileError) {
      cfail++;
      console.log(`COMPILE ${p.id} ${a.aid}:`);
      for (const d of r.diagnostics.filter((x) => x.severity === "error").slice(0, 3)) console.log(`   line ${d.line}:${d.col} ${d.msg.split("\n").join(" | ")}  >> ${a.java.split("\n")[d.line - 1]?.trim()}`);
      continue;
    }
    const bad = r.results.filter((x) => !x.pass);
    if (bad.length) {
      fail++;
      const b = bad[0];
      console.log(`FAIL ${p.id} ${a.aid}: test ${b.i} ${b.error ? b.error : `expected ${show(b.expected)} got ${show(b.got)}`}`);
    } else pass++;
  }
}
console.log(`pass=${pass} fail=${fail} compileFail=${cfail} (${Date.now() - t0} ms)`);
