// Behaviour tests for the Python judge: errors, time limits, stdout, entry-point resolution.
import fs from "fs";
import path from "path";
import assert from "assert/strict";
import { startPython } from "../src/python/pyhost.js";

const pyodideDir = process.env.PYODIDE_DIR || path.resolve(new URL("../node_modules/pyodide/", import.meta.url).pathname);
const { loadPyodide } = await import(path.join(pyodideDir, "pyodide.mjs"));
const judgeSrc = fs.readFileSync(new URL("../src/python/offleet_judge.py", import.meta.url), "utf8");
const py = await startPython(loadPyodide, judgeSrc, { indexURL: pyodideDir + "/" });

const sum2 = { design: false, entry: "pair_sum", pnames: ["nums", "target"], jtypes: ["int[]", "int"], jret: "int[]", check: "exact", out: "ret", tests: [[[[1, 2, 3, 4], 5], [0, 3]], [[[1, 3], 4], [0, 1]]] };
let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log("FAILED:", name); throw e; } };

t("correct", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    l, r = 0, len(nums) - 1\n    while l < r:\n        s = nums[l] + nums[r]\n        if s == target: return [l, r]\n        if s < target: l += 1\n        else: r -= 1\n    return []\n", sum2);
  assert.equal(r.ok, true); assert.deepEqual(r.results.map((x) => x.pass), [true, true]);
});
t("wrong answer", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    return [0, 0]\n", sum2);
  assert.equal(r.ok, false); assert.deepEqual(r.results[0].got, [0, 0]); assert.equal(r.results[0].pass, false); assert.equal(r.results[0].error, undefined);
});
t("tuple result normalizes to list", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    return (0, len(nums) - 1)\n", sum2);
  assert.equal(r.results[0].pass, true);
});
t("syntax error with position", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    x = (1,\n    return x\n", sum2);
  assert.equal(r.compileError, true); assert.equal(r.diagnostics[0].line, 2); assert.match(r.diagnostics[0].msg, /SyntaxError/);
});
t("indentation error", () => {
  const r = py.runTests("def pair_sum(nums, target):\nreturn 1\n", sum2);
  assert.equal(r.compileError, true); assert.match(r.diagnostics[0].msg, /IndentationError/);
});
t("runtime exception has user traceback only", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    return [nums[10], 0]\n", sum2);
  const x = r.results[0];
  assert.equal(x.kind, "exception"); assert.equal(x.line, 2);
  assert.match(x.error, /IndexError: list index out of range/); assert.match(x.error, /File "solution.py", line 2, in pair_sum/);
  assert.doesNotMatch(x.error, /offleet_judge/);
});
t("infinite loop -> TLE", () => {
  const s0 = Date.now();
  const r = py.runTests("def pair_sum(nums, target):\n    i = 0\n    while True:\n        i += 1\n", { ...sum2, tests: [sum2.tests[0]] }, { timeLimitMs: 300 });
  assert.equal(r.results[0].kind, "tle"); assert.ok(Date.now() - s0 < 2000); assert.equal(r.results[0].line, 4);
});
t("except Exception cannot swallow TLE", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    while True:\n        try:\n            while True: pass\n        except Exception:\n            pass\n", { ...sum2, tests: [sum2.tests[0]] }, { timeLimitMs: 200 });
  assert.equal(r.results[0].kind, "tle");
});
t("bare except still escapes TLE", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    while True:\n        try:\n            while True: pass\n        except:\n            pass\n", { ...sum2, tests: [sum2.tests[0]] }, { timeLimitMs: 200 });
  assert.equal(r.results[0].kind, "tle");
});
t("exponential recursion without loops -> TLE", () => {
  const r = py.runTests("def f(n):\n    return n if n < 2 else f(n-1) + f(n-2)\ndef pair_sum(nums, target):\n    return [f(60), 0]\n", { ...sum2, tests: [sum2.tests[0]] }, { timeLimitMs: 300 });
  assert.equal(r.results[0].kind, "tle");
});
t("next test runs normally after TLE (stopOnTle off)", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    if len(nums) == 4:\n        while True: pass\n    return [0, 1]\n", sum2, { timeLimitMs: 200, stopOnTle: false });
  assert.equal(r.results[0].kind, "tle"); assert.equal(r.results[1].pass, true);
});
t("TLE skips the remaining tests by default", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    while True: pass\n", sum2, { timeLimitMs: 200 });
  assert.equal(r.results.length, 2); assert.equal(r.results[0].kind, "tle"); assert.equal(r.results[1].kind, "skipped");
});
t("recursion error", () => {
  const r = py.runTests("def f(n):\n    return f(n + 1)\ndef pair_sum(nums, target):\n    return f(0)\n", { ...sum2, tests: [sum2.tests[0]] });
  assert.equal(r.results[0].kind, "recursion"); assert.match(r.results[0].error, /RecursionError/); assert.match(r.results[0].error, /Previous line repeated/);
});
t("stdout captured per test", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    print('len', len(nums))\n    return [0, 1]\n", sum2);
  assert.equal(r.results[0].stdout, "len 4\n"); assert.equal(r.results[1].stdout, "len 2\n");
});
t("huge stdout truncated", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    for i in range(100000): print('x' * 10)\n    return [0, 1]\n", { ...sum2, tests: [sum2.tests[1]] });
  assert.ok(r.results[0].stdout.length < 70000); assert.match(r.results[0].stdout, /output truncated/); assert.equal(r.results[0].pass, true);
});
t("class Solution style", () => {
  const r = py.runTests("class Solution:\n    def pairSum(self, nums, target):\n        return [0, len(nums) - 1] if len(nums) == 4 else [0, 1]\n", sum2);
  assert.equal(r.ok, true);
});
t("camelCase function", () => {
  const r = py.runTests("def pairSum(nums, target):\n    return [0, len(nums) - 1] if len(nums) == 4 else [0, 1]\n", sum2);
  assert.equal(r.ok, true);
});
t("renamed single function", () => {
  const r = py.runTests("def solve(nums, target):\n    return [0, len(nums) - 1] if len(nums) == 4 else [0, 1]\n", sum2);
  assert.equal(r.ok, true);
});
t("missing entry", () => {
  const r = py.runTests("def a(x): pass\ndef b(y): pass\n", sum2);
  assert.equal(r.results[0].kind, "harness"); assert.match(r.results[0].error, /pair_sum\(nums, target\)/);
});
t("wrong arity", () => {
  const r = py.runTests("def pair_sum(nums):\n    return []\n", sum2);
  assert.equal(r.results[0].kind, "exception"); assert.match(r.results[0].error, /TypeError/);
});
t("module-level error fails all tests", () => {
  const r = py.runTests("import nosuchmodule\ndef pair_sum(nums, target): return []\n", sum2);
  assert.equal(r.results.length, 2); assert.match(r.results[0].error, /ModuleNotFoundError/); assert.equal(r.results[0].line, 1);
});
t("input mutation does not leak between approaches", () => {
  const spec = { ...sum2, out: "arg0", tests: [[[[3, 1, 2]], [1, 2, 3]]] };
  const r = py.runTests("def pair_sum(nums):\n    nums.sort()\n", spec);
  assert.equal(r.results[0].pass, true);
  assert.deepEqual(spec.tests[0][0][0], [3, 1, 2]);
});
t("custom input without expected", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    return [1, 2]\n", { ...sum2, tests: [[[[5, 6, 7], 13]]] });
  assert.equal(r.results[0].pass, null); assert.deepEqual(r.results[0].got, [1, 2]); assert.equal(r.ok, true);
});
t("design problem", () => {
  const spec = { design: true, tests: [[[["Counter", "inc", "get"], [[5], [], []]], [null, null, 6]]] };
  const r = py.runTests("class Counter:\n    def __init__(self, s):\n        self.v = s\n    def inc(self):\n        self.v += 1\n    def get(self):\n        return self.v\n", spec);
  assert.equal(r.ok, true);
  const r2 = py.runTests("class Other: pass\n", spec);
  assert.equal(r2.results[0].kind, "harness"); assert.match(r2.results[0].error, /class named Counter/);
});
t("linked list in/out + null -> []", () => {
  const spec = { design: false, entry: "rev", pnames: ["head"], jtypes: ["ListNode"], jret: "ListNode", tests: [[[[1, 2, 3]], [3, 2, 1]], [[[]], []]] };
  const r = py.runTests("def rev(head):\n    prev = None\n    while head:\n        head.next, prev, head = prev, head, head.next\n    return prev\n", spec);
  assert.equal(r.ok, true, JSON.stringify(r));
});
t("tree in/out", () => {
  const spec = { design: false, entry: "inv", pnames: ["root"], jtypes: ["TreeNode"], jret: "TreeNode", tests: [[[[4, 2, 7, 1, 3]], [4, 7, 2, null, null, 3, 1]]] };
  const r = py.runTests("def inv(root):\n    if root:\n        root.left, root.right = inv(root.right), inv(root.left)\n    return root\n", spec);
  assert.equal(r.ok, true, JSON.stringify(r));
});
t("float compare + nan/inf", () => {
  const spec = { design: false, entry: "f", pnames: [], jtypes: [], jret: "double", check: "float", tests: [[[], 0.333333]] };
  assert.equal(py.runTests("def f():\n    return 1/3\n", spec).ok, true);
  const r = py.runTests("def f():\n    return float('inf')\n", spec);
  assert.equal(r.results[0].pass, false); assert.equal(r.results[0].got, "inf");
});
t("unordered + inner-sorted", () => {
  const spec = { design: false, entry: "f", jtypes: [], check: "deep-unordered", tests: [[[], [[1, 2], [3]]]] };
  assert.equal(py.runTests("def f():\n    return [[3], [2, 1]]\n", spec).ok, true);
});
t("non-json result is reported, not crashing", () => {
  const r = py.runTests("def pair_sum(nums, target):\n    return object()\n", sum2);
  assert.equal(r.results[0].pass, false); assert.match(String(r.results[0].got), /object/);
});
t("sys.exit inside function", () => {
  const r = py.runTests("import sys\ndef pair_sum(nums, target):\n    sys.exit(3)\n", sum2);
  assert.equal(r.results[0].pass, false); assert.match(r.results[0].error, /SystemExit/);
});
t("run_main stdout, stdin and exception line", () => {
  const r = py.runMain("name = input()\nprint('hi', name)\nx = 1 / 0\n", { stdin: "Ada\n" });
  assert.equal(r.stdout, "hi Ada\n"); assert.match(r.exception, /ZeroDivisionError/); assert.equal(r.line, 3);
  const r2 = py.runMain("print(sum(range(10)))\n");
  assert.equal(r2.stdout, "45\n"); assert.equal(r2.exception, null);
  const r3 = py.runMain("import sys\nprint('a')\nsys.exit(0)\nprint('b')\n");
  assert.equal(r3.stdout, "a\n"); assert.equal(r3.exception, null);
  const r4 = py.runMain("while True: pass\n", { timeLimitMs: 200 });
  assert.equal(r4.kind, "tle");
});
t("check() diagnostics", () => {
  assert.deepEqual(py.check("x = 1\n"), []);
  const d = py.check("def f(:\n  pass\n");
  assert.equal(d.length, 1); assert.equal(d[0].line, 1);
});
t("runtime still healthy after everything", () => {
  assert.equal(py.runTests("def pair_sum(nums, target):\n    return [0, len(nums) - 1] if len(nums) == 4 else [0, 1]\n", sum2).ok, true);
});
console.log(`python cases: ${n} passed`);
