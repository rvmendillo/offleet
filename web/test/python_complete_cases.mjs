// Python completion tests: `|` marks the cursor.
import assert from "assert/strict";
import { pythonComplete } from "../src/ide/python-complete.js";

let n = 0;
const spec = { pnames: ["nums", "s", "root", "head"], jtypes: ["int[]", "String", "TreeNode", "ListNode"] };
const run = (code, sp = spec) => { const pos = code.indexOf("|"); return pythonComplete(code.replace("|", ""), pos, sp); };
const labels = (r) => r.items.filter((i) => i.label.toLowerCase().startsWith(r.prefix.toLowerCase())).sort((a, b) => (b.boost || 0) - (a.boost || 0) || a.label.localeCompare(b.label)).map((i) => i.label);
const t = (name, code, check) => { try { const r = run(code); check(r, r ? labels(r) : []); n++; } catch (e) { console.log("FAILED:", name); throw e; } };

t("list literal", "def f(nums, s, root, head):\n    seen = []\n    seen.ap|", (r, l) => { assert.equal(r.receiver, "list"); assert.equal(l[0], "append"); });
t("param type from spec", "def f(nums, s, root, head):\n    s.sp|", (r, l) => { assert.equal(r.receiver, "str"); assert.deepEqual(l, ["split", "splitlines"]); });
t("tree node", "def f(nums, s, root, head):\n    root.|", (r, l) => assert.deepEqual(l.slice(0, 3).sort(), ["left", "right", "val"]));
t("linked list chain", "def f(nums, s, root, head):\n    head.next.|", (r, l) => assert.ok(l.includes("next") && l.includes("val")));
t("module", "import heapq\ndef f(nums, s, root, head):\n    heapq.heap|", (r, l) => assert.ok(["heappush", "heappop", "heapify"].every((x) => l.includes(x))));
t("from import ctor", "from collections import deque\ndef f(nums, s, root, head):\n    q = deque([root])\n    q.pop|", (r, l) => assert.ok(l.includes("popleft") && l.includes("pop")));
t("Counter", "from collections import Counter\ndef f(nums, s, root, head):\n    c = Counter(s)\n    c.most|", (r, l) => assert.deepEqual(l, ["most_common"]));
t("dict literal", "def f(nums, s, root, head):\n    seen = {}\n    seen.ge|", (r, l) => assert.deepEqual(l, ["get"]));
t("split result is list", "def f(nums, s, root, head):\n    words = s.split()\n    words.so|", (r, l) => assert.deepEqual(l, ["sort"]));
t("self attributes", "class LRU:\n    def __init__(self, cap):\n        self.cap = cap\n        self.data = {}\n    def get(self, k):\n        self.|", (r, l) => assert.ok(l.includes("cap") && l.includes("data") && l.includes("get")));
t("self attr type", "class LRU:\n    def __init__(self, cap):\n        self.data = {}\n    def get(self, k):\n        self.data.ge|", (r, l) => assert.deepEqual(l, ["get"]));
t("locals and params first", "def f(nums, s, root, head):\n    total = 0\n    to|", (r, l) => assert.equal(l[0], "total"));
t("builtins", "def f(nums, s, root, head):\n    so|", (r, l) => assert.ok(l.includes("sorted")));
t("no completion in strings", "def f(nums, s, root, head):\n    x = 'abc.|'", (r) => assert.equal(r, null));
t("no completion in comments", "def f(nums, s, root, head):\n    # nums.|", (r) => assert.equal(r, null));
t("triple-quoted string", 'def f():\n    """doc nums.|\n    """', (r) => assert.equal(r, null));
t("import names", "from collections import |", (r, l) => assert.ok(l.includes("deque") && l.includes("Counter") && l.includes("defaultdict")));
t("import module", "import bis|", (r, l) => assert.deepEqual(l, ["bisect"]));
t("math constants", "import math\nx = math.in|", (r, l) => assert.deepEqual(l, ["inf"]));
t("string literal method", "x = ''.jo|", (r, l) => assert.deepEqual(l, ["join"]));
t("loop over str", "def f(nums, s, root, head):\n    for ch in s:\n        ch.is|", (r, l) => assert.ok(l.includes("isdigit") && l.includes("isalpha")));
t("annotation", "from typing import List\ndef g(arr: List[int]):\n    arr.ex|", (r, l) => assert.deepEqual(l, ["extend"]));
t("unknown receiver gives no junk", "def f(nums, s, root, head):\n    x = mystery()\n    x.|", (r) => assert.equal(r.items.length, 0));
t("def name: none", "def |", (r) => assert.equal(r, null));
t("signature detail", "def f(nums, s, root, head):\n    nums.ins|", (r) => { const it = r.items.find((i) => i.label === "insert"); assert.equal(it.detail, "(index, object)"); assert.equal(it.apply, "call"); });
console.log(`python completion cases: ${n} passed`);
