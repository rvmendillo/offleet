// End-to-end test of the built IDE (dist/) in headless Chromium: editing, running, judging, completion,
// templates, Python, crash recovery, playground, and the self-test over every reference solution.
//   node build.mjs --no-copy && node test/ide_e2e.cjs [--shots DIR] [--skip-selftest]
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const PROBLEMS = path.join(ROOT, "..", "Offleet", "Resources", "Content", "problems.json");
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json",
  ".wasm": "application/wasm", ".zip": "application/zip", ".txt": "text/plain" };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split("?")[0]);
      const file = url === "/problems.json" ? PROBLEMS : path.join(DIST, url === "/" ? "index.html" : url);
      if (!file.startsWith(DIST) && file !== PROBLEMS) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); return res.end("not found"); }
        res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
        res.end(data);
      });
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

let passed = 0;
async function step(name, fn) {
  const t0 = Date.now();
  try { await fn(); passed++; console.log(`ok   ${name} (${Date.now() - t0} ms)`); }
  catch (e) { console.log(`FAIL ${name}: ${e.message.split("\n").slice(0, 6).join(" | ")}`); throw e; }
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 15"], deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  const status = () => page.locator(".status .st").first().textContent();
  const waitIdle = () => page.waitForFunction(() => window.CCIDE && !window.CCIDE._debug.S.running, null, { timeout: 120000 });
  const setCode = (code) => page.evaluate((c) => window.CCIDE.setCode(c), code);
  const doc = () => page.evaluate(() => window.CCIDE.getState().code);
  const shot = async (name) => { if (shotsDir) { fs.mkdirSync(shotsDir, { recursive: true }); await page.screenshot({ path: path.join(shotsDir, name + ".png") }); } };

  await step("loads with starter code", async () => {
    await page.goto(`${base}/index.html?demo=pair-sum-sorted&lang=java`);
    await page.waitForFunction(() => window.CCIDE && window.CCIDE._debug.S.problem, null, { timeout: 20000 });
    const code = await doc();
    assert.match(code, /class Solution \{\n {4}public int\[\] pairSum\(int\[\] nums, int target\) \{/);
    assert.equal(await page.locator(".seg-btn.on").textContent(), "Java");
    await shot("01-starter");
  });

  const JAVA_OK = "class Solution {\n    public int[] pairSum(int[] nums, int target) {\n        int l = 0, r = nums.length - 1;\n        while (l < r) {\n            int s = nums[l] + nums[r];\n            if (s == target) return new int[]{l, r};\n            if (s < target) l++; else r--;\n        }\n        return new int[0];\n    }\n}\n";

  await step("run examples: accepted", async () => {
    await setCode(JAVA_OK);
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
    assert.ok(await page.locator(".chip-btn.ok").count() >= 2);
    await shot("02-run-accepted");
  });

  await step("submit all tests: accepted", async () => {
    await page.click("#submit-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
    const meta = await page.locator(".status .meta").first().textContent();
    const total = await page.evaluate(() => window.CCIDE._debug.S.spec.tests.length);
    assert.equal(meta, `${total}/${total} passed`);
    const msgs = await page.evaluate(() => window.__ccMessages.filter((m) => m.type === "result"));
    assert.equal(msgs[msgs.length - 1].status, "Accepted");
  });

  await step("wrong answer shows output vs expected", async () => {
    await setCode(JAVA_OK.replace("return new int[]{l, r};", "return new int[]{r, l};"));
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Wrong Answer");
    assert.equal(await page.locator(".kv-title", { hasText: "Expected" }).count(), 1);
    await shot("03-wrong-answer");
  });

  await step("compile error lists lines and marks the editor", async () => {
    await setCode(JAVA_OK.replace("int s = nums[l] + nums[r];", "int s = nums[l] + nums[r]"));
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await page.locator(".status").first().textContent(), "Compile Error");
    assert.match(await page.locator(".diag").first().textContent(), /Line 5/);
    await page.waitForSelector(".cm-lintRange-error", { timeout: 5000 });
    await shot("04-compile-error");
  });

  await step("runtime exception", async () => {
    await setCode(JAVA_OK.replace("int s = nums[l] + nums[r];", "int s = nums[l] + nums[r + 1];"));
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Runtime Error");
    assert.match(await page.locator("pre.err").first().textContent(), /ArrayIndexOutOfBoundsException/);
  });

  await step("infinite loop: time limit exceeded, engine keeps working", async () => {
    await setCode(JAVA_OK.replace("if (s < target) l++; else r--;", ""));
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Time Limit Exceeded");
    await setCode(JAVA_OK);
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
  });

  await step("custom case gets expected output from the reference", async () => {
    await page.click(".tab:has-text('Testcase')");
    await page.click(".chip-btn.add");
    const fields = page.locator("textarea.field");
    await fields.nth(0).fill("[1,3,4,6,9]");
    await fields.nth(1).fill("10");
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
    const r = await page.evaluate(() => window.CCIDE._debug.S.result.results.slice(-1)[0]);
    assert.deepEqual(r.got, [0, 4]);
    assert.deepEqual(r.expected, [0, 4]);
  });

  await step("java completion is type-aware", async () => {
    await setCode("class Solution {\n    public int[] pairSum(int[] nums, int target) {\n        Map<String, Integer> seen = new HashMap<>();\n        \n    }\n}\n");
    await page.evaluate(() => { const v = window.CCIDE._debug.editor.view; const line = v.state.doc.line(4); v.dispatch({ selection: { anchor: line.to } }); v.focus(); });
    await page.keyboard.type("seen.getO", { delay: 30 });
    await page.waitForSelector(".cm-tooltip-autocomplete li", { timeout: 8000 });
    const labels = await page.locator(".cm-tooltip-autocomplete li .cm-completionLabel").allTextContents();
    assert.ok(labels.includes("getOrDefault"), labels.join(","));
    const detail = await page.locator(".cm-tooltip-autocomplete li[aria-selected] .cm-completionDetail").textContent();
    assert.equal(detail, "(Object key, Integer def)");
    await shot("05-completion");
    await page.waitForTimeout(120);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
    assert.match(await doc(), /seen\.getOrDefault\(\)/);
  });

  await step("signature help while typing arguments", async () => {
    await page.waitForSelector(".cc-signature:not([hidden])", { timeout: 5000 });
    assert.match(await page.locator(".cc-signature").textContent(), /getOrDefault\(Object key, Integer def\)/);
    await page.keyboard.type('"a", ', { delay: 30 });
    await page.waitForFunction(() => document.querySelector(".cc-sig-active") && document.querySelector(".cc-sig-active").textContent === "Integer def", null, { timeout: 5000 });
  });

  await step("live template sout + Tab", async () => {
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("sout", { delay: 40 });
    await page.waitForSelector(".cm-tooltip-autocomplete li", { timeout: 8000 });
    const first = await page.locator(".cm-tooltip-autocomplete li[aria-selected] .cm-completionLabel").textContent();
    assert.equal(first, "sout");
    await page.waitForTimeout(120); // CodeMirror ignores accept keys right after the popup opens
    await page.keyboard.press("Tab");
    await page.waitForTimeout(100);
    assert.match(await doc(), /System\.out\.println\(\);/);
  });

  await step("symbol bar types like the keyboard", async () => {
    await setCode("");
    await page.evaluate(() => window.CCIDE.focus());
    await page.click('.sym[aria-label="("]');
    assert.equal(await doc(), "()");
    await page.click('.sym[aria-label=")"]');
    assert.equal(await doc(), "()");
  });

  await step("switch to python, python starter + accepted", async () => {
    await page.click(".seg-btn:has-text('Python')");
    assert.match(await doc(), /^def pair_sum\(nums, target\):\n {4}pass\n$/);
    await setCode("def pair_sum(nums, target):\n    l, r = 0, len(nums) - 1\n    while l < r:\n        s = nums[l] + nums[r]\n        if s == target:\n            return [l, r]\n        if s < target:\n            l += 1\n        else:\n            r -= 1\n    return []\n");
    await page.click("#submit-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
    await shot("06-python-accepted");
  });

  await step("python traceback points at the user's line", async () => {
    await setCode("def pair_sum(nums, target):\n    return [nums[99], 0]\n");
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Runtime Error");
    const err = await page.locator("pre.err").first().textContent();
    assert.match(err, /line 2, in pair_sum/);
    assert.match(err, /IndexError/);
  });

  await step("python infinite loop and deep @cache recursion recover", async () => {
    await setCode("def pair_sum(nums, target):\n    while True:\n        pass\n");
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await status(), "Time Limit Exceeded");
    await setCode("import sys\nfrom functools import cache\nsys.setrecursionlimit(10**6)\n@cache\ndef f(n):\n    return 0 if n == 0 else 1 + f(n - 1)\ndef pair_sum(nums, target):\n    return [f(200000), 0]\n");
    await page.click("#run-btn");
    await waitIdle();
    const st = await status();
    assert.ok(["Runtime Error", "Time Limit Exceeded"].includes(st), st);
    await setCode("def pair_sum(nums, target):\n    return [0, len(nums) - 1] if len(nums) > 2 else [0, 1]\n");
    await page.click("#run-btn");
    await waitIdle();
    assert.ok(["Accepted", "Wrong Answer"].includes(await status()));
  });

  await step("python completion", async () => {
    await setCode("from collections import deque\ndef pair_sum(nums, target):\n    q = deque()\n    \n");
    await page.evaluate(() => { const v = window.CCIDE._debug.editor.view; const line = v.state.doc.line(4); v.dispatch({ selection: { anchor: line.to } }); v.focus(); });
    await page.keyboard.type("q.app", { delay: 30 });
    await page.waitForSelector(".cm-tooltip-autocomplete li", { timeout: 8000 });
    const labels = await page.locator(".cm-tooltip-autocomplete li .cm-completionLabel").allTextContents();
    assert.deepEqual(labels.slice(0, 2).sort(), ["append", "appendleft"]);
    await page.keyboard.press("Escape");
  });

  await step("design problem (Java and Python)", async () => {
    await page.goto(`${base}/index.html?demo=lru-cache&lang=java`);
    await page.waitForFunction(() => window.CCIDE && window.CCIDE._debug.S.problem, null, { timeout: 20000 });
    const ref = await page.evaluate(() => window.CCIDE._debug.S.problem.approaches[0].code.find((c) => c.lang === "java").src);
    await setCode(ref);
    await page.click("#submit-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
    await page.click(".seg-btn:has-text('Python')");
    const pref = await page.evaluate(() => window.CCIDE._debug.S.problem.approaches[0].code.find((c) => c.lang === "python").src);
    await setCode(pref);
    await page.click("#submit-btn");
    await waitIdle();
    assert.equal(await status(), "Accepted");
  });

  await step("playground: java main and python stdin", async () => {
    await page.goto(`${base}/index.html?demo=playground&lang=java`);
    await page.waitForFunction(() => window.CCIDE && window.CCIDE._debug.S.mode === "playground", null, { timeout: 20000 });
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await page.locator("pre.stdout").textContent(), "Hello, ComputerCyantist!\n");
    await page.click(".seg-btn:has-text('Python')");
    await setCode("name = input()\nprint('hi', name)\n");
    await page.fill(".console textarea", "Ada\n");
    await page.click("#run-btn");
    await waitIdle();
    assert.equal(await page.locator("pre.stdout").textContent(), "hi Ada\n");
    await shot("07-playground");
  });

  await step("light theme + font size settings", async () => {
    await page.evaluate(() => window.CCIDE.setSettings({ theme: "light", fontSize: 17 }));
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
    const fs = await page.evaluate(() => getComputedStyle(document.querySelector(".cm-editor")).fontSize);
    assert.equal(fs, "17px");
    await shot("08-light");
  });

  if (!args.includes("--skip-selftest")) {
    await step("self-test: every reference solution through the bundled engines", async () => {
      await page.goto(`${base}/index.html`);
      await page.waitForFunction(() => window.CCIDE, null, { timeout: 20000 });
      const problems = JSON.parse(fs.readFileSync(PROBLEMS, "utf8")).problems;
      const r = await page.evaluate((ps) => window.CCIDE.selfTest(ps), problems);
      console.log(`     self-test: pass=${r.pass} fail=${r.fail} in ${r.ms} ms (mode ${r.mode})`);
      if (r.fail) console.log("     " + r.failures.slice(0, 10).join("\n     "));
      assert.equal(r.fail, 0);
      assert.ok(r.pass >= 400, `only ${r.pass} solutions ran`);
    });
  }

  // the deep-recursion step crashes Pyodide on purpose; it logs that itself before the worker is replaced
  const expected = /favicon|Pyodide has suffered a fatal error|The cause of the fatal error|Maximum call stack size exceeded|fatally failed|Stack \(most recent call first\)/;
  const real = errors.filter((e) => !expected.test(e));
  await step("no page errors", async () => assert.deepEqual(real, []));
  console.log(`ide e2e: ${passed} steps passed`);
  await browser.close();
  srv.close();
})().catch(async (e) => { console.error(e.stack || e); process.exit(1); });
