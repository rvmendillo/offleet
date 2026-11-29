// Differential test: every program in test/java (and generated fuzz programs) must print exactly what the real JVM
// prints, and must throw the same uncaught exception. Usage: node test/diff_jvm.mjs [filter]
import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync, spawnSync } from "child_process";
import { runMain } from "../src/java/judge.js";

const dir = new URL("./java/", import.meta.url).pathname;
const gen = new URL("./java-gen/", import.meta.url).pathname;
const filter = process.argv[2];
const files = [];
for (const d of [dir, gen]) if (fs.existsSync(d)) for (const f of fs.readdirSync(d).sort()) if (f.endsWith(".java") && (!filter || f.includes(filter))) files.push(path.join(d, f));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "offleet-jvm-"));
let ok = 0, bad = 0;
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const cls = path.basename(file, ".java");
  const out = path.join(tmp, cls);
  fs.mkdirSync(out, { recursive: true });
  const jc = spawnSync("javac", ["-nowarn", "-encoding", "UTF-8", "-d", out, file], { encoding: "utf8" });
  const expectCompileError = /\/\/ EXPECT: compile error/.test(src);
  const mine = runMain(src);
  if (jc.status !== 0) {
    if (mine.compileError) { ok++; if (!expectCompileError) console.log(`note ${cls}: both reject`); continue; }
    bad++;
    console.log(`DIFF ${cls}: javac rejects but engine accepts:\n${jc.stderr.split("\n").slice(0, 4).join("\n")}`);
    continue;
  }
  if (mine.compileError) {
    bad++;
    console.log(`DIFF ${cls}: engine rejects valid code:`);
    for (const d of mine.diagnostics.filter((x) => x.severity !== "warning").slice(0, 5)) console.log(`   line ${d.line}: ${d.msg.split("\n").join(" | ")}  >> ${src.split("\n")[d.line - 1]?.trim()}`);
    continue;
  }
  const run = spawnSync("java", ["-Xss8m", "-Dstdout.encoding=UTF-8", "-Dfile.encoding=UTF-8", "-cp", out, cls], { encoding: "utf8", maxBuffer: 64 << 20, timeout: 60000 });
  const jout = run.stdout;
  let jexc = (run.stderr.split("\n").find((l) => l.startsWith("Exception in thread")) || null);
  // helpful NullPointerException text depends on javac debug info; compare the class only
  if (jexc) jexc = jexc.replace(/(java\.lang\.NullPointerException): .*$/, "$1");
  let diff = null;
  if (jout !== mine.stdout) {
    const a = jout.split("\n"), b = mine.stdout.split("\n");
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    diff = `line ${i + 1}:\n   jvm:    ${JSON.stringify(a[i])}\n   engine: ${JSON.stringify(b[i])}` + (a[i - 1] !== undefined ? `\n   (prev: ${JSON.stringify(a[i - 1])})` : "");
  } else if ((jexc || null) !== (mine.exception || null)) {
    diff = `exception:\n   jvm:    ${jexc}\n   engine: ${mine.exception}`;
  }
  if (diff) { bad++; console.log(`DIFF ${cls}: ${diff}`); }
  else ok++;
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`differential: ok=${ok} diff=${bad} of ${files.length}`);
process.exitCode = bad ? 1 : 0;
void execFileSync;
