// Builds the IDE into dist/ and copies it into the iOS and Android apps.
//   node build.mjs            build + copy
//   node build.mjs --no-copy  build only (tests)
import * as esbuild from "esbuild";
import fs from "fs";
import path from "path";

const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.join(here, "dist");
const root = path.resolve(here, "..");
const PYODIDE_FILES = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const common = { bundle: true, minify: true, target: ["es2020", "safari15", "chrome90"], legalComments: "none", logLevel: "warning" };
await esbuild.build({ ...common, entryPoints: [path.join(here, "src/ide/ide.js")], outfile: path.join(dist, "ide.js"), format: "iife" });
await esbuild.build({ ...common, entryPoints: [path.join(here, "src/engine/worker.js")], outfile: path.join(dist, "engine-worker.js"), format: "iife",
  loader: { ".py": "text" } });
for (const f of ["index.html", "ide.css", "brand-mark.svg"]) fs.copyFileSync(path.join(here, "src/ide", f), path.join(dist, f));
fs.mkdirSync(path.join(dist, "pyodide"));
const pyo = path.join(here, "node_modules/pyodide");
for (const f of PYODIDE_FILES) fs.copyFileSync(path.join(pyo, f), path.join(dist, "pyodide", f));
const pyVersion = JSON.parse(fs.readFileSync(path.join(pyo, "package.json"), "utf8")).version;
fs.writeFileSync(path.join(dist, "THIRD_PARTY.txt"), [
  "ComputerCyantist IDE bundles the following open-source software:",
  "",
  `Pyodide ${pyVersion} (CPython compiled to WebAssembly) - Mozilla Public License 2.0 - https://github.com/pyodide/pyodide`,
  "CPython 3.12 - Python Software Foundation License - https://docs.python.org/3/license.html",
  "CodeMirror 6 and Lezer - MIT License - https://codemirror.net",
  "",
].join("\n"));
const size = (p) => fs.statSync(p).size;
let total = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else total += size(p); } };
walk(dist);
console.log(`dist: ide.js ${(size(path.join(dist, "ide.js")) / 1024).toFixed(0)} KB, engine-worker.js ${(size(path.join(dist, "engine-worker.js")) / 1024).toFixed(0)} KB, total ${(total / 1048576).toFixed(1)} MB`);

if (!process.argv.includes("--no-copy")) {
  const targets = [path.join(root, "Offleet/Resources/Web"), path.join(root, "android/app/src/main/assets/web")];
  for (const t of targets) {
    if (!fs.existsSync(path.dirname(t))) continue;
    fs.rmSync(t, { recursive: true, force: true });
    fs.cpSync(dist, t, { recursive: true });
    console.log("copied to", path.relative(root, t));
  }
}
