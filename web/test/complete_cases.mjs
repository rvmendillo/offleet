// Java completion tests: `|` marks the cursor.
import assert from "assert/strict";
import { complete, signatureHelp } from "../src/java/complete.js";

let n = 0;
const run = (code, opts) => {
  const pos = code.indexOf("|");
  return complete(code.replace("|", ""), pos, opts);
};
const labels = (r) => r.items.filter((i) => i.label.toLowerCase().startsWith(r.prefix.toLowerCase())).sort((a, b) => (b.boost || 0) - (a.boost || 0) || a.label.localeCompare(b.label)).map((i) => i.label);
const t = (name, code, check) => {
  try { const r = run(code); check(r, labels(r || { items: [], prefix: "" })); n++; }
  catch (e) { console.log("FAILED:", name); throw e; }
};
const M = (body, extra = "") => `import java.util.*;\nclass Solution {\n${extra}    public int f(int[] nums, String s) {\n${body}\n        return 0;\n    }\n}\n`;

t("map members with generic types", M(`        Map<String, Integer> map = new HashMap<>();\n        map.ge|`), (r, l) => {
  assert.equal(r.kind, "member"); assert.equal(r.receiver, "Map<String, Integer>");
  assert.deepEqual(l.slice(0, 2).sort(), ["get", "getOrDefault"]);
  const get = r.items.find((i) => i.label === "get"); assert.equal(get.detail, "(Object key)"); assert.equal(get.typeText, "Integer");
});
t("array length + clone", M(`        nums.|`), (r, l) => { assert.ok(l.includes("length")); assert.ok(l.includes("clone")); assert.equal(r.items.find((i) => i.label === "clone").typeText, "int[]"); });
t("for header", M(`        for (int i = 0; i < nums.le|`), (r, l) => assert.deepEqual(l, ["length"]));
t("lambda parameter type", M(`        List<Integer> list = new ArrayList<>();\n        list.forEach(x -> x.|`), (r, l) => { assert.equal(r.receiver, "Integer"); assert.ok(l.includes("intValue")); });
t("comparator lambda via diamond", M(`        PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a.|`), (r, l) => { assert.equal(r.receiver, "int[]"); assert.ok(l.includes("length")); });
t("locals first", M(`        int count = 0;\n        co|`), (r, l) => { assert.equal(r.kind, "name"); assert.equal(l[0], "count"); });
t("params visible", M(`        nu|`), (r, l) => assert.equal(l[0], "nums"));
t("later locals not visible", M(`        tot|\n        int total = 5;`), (r, l) => assert.ok(!l.includes("total")));
t("chained builder", M(`        StringBuilder sb = new StringBuilder();\n        String x = sb.append(s.charAt(0)).rev|`), (r, l) => assert.deepEqual(l, ["reverse"]));
t("computeIfAbsent result", M(`        Map<Character, List<Integer>> m = new HashMap<>();\n        m.computeIfAbsent('a', k -> new ArrayList<>()).|`), (r) => assert.equal(r.receiver, "List<Integer>"));
t("new with expected type", M(`        Deque<int[]> st = new Ar|`), (r, l) => { assert.equal(r.kind, "new"); assert.equal(l[0], "ArrayDeque"); });
t("static members", M(`        int m = Math.|`), (r, l) => { assert.ok(l.includes("max") && l.includes("abs") && l.includes("PI")); assert.ok(!r.items.some((i) => i.label === "hashCode")); });
t("expected type ranks matching members", M(`        int n = s.|`), (r, l) => { const len = l.indexOf("length"), sub = l.indexOf("substring"); assert.ok(len < sub, l.join(",")); });
t("stream chain", M(`        int k = Arrays.stream(nums).map(x -> x * 2).|`), (r, l) => { assert.equal(r.receiver, "IntStream"); assert.equal(l[0], "sum"); });
t("Collectors static", M(`        List<String> w = new ArrayList<>();\n        w.stream().map(String::length).collect(Collectors.|`), (r, l) => assert.ok(l.includes("toList") && l.includes("groupingBy")));
t("tree node fields", `class Solution {\n    void dfs(TreeNode node) {\n        node.|\n    }\n}\n`, (r, l) => assert.deepEqual(l.slice(0, 3).sort(), ["left", "right", "val"]));
t("map entry", M(`        for (Map.Entry<String, Integer> e : new HashMap<String, Integer>().entrySet()) {\n            e.|\n        }`), (r, l) => { assert.equal(r.receiver, "Map.Entry<String, Integer>"); assert.deepEqual(l.slice(0, 2).sort(), ["getKey", "getValue"]); });
t("nested type + static methods", M(`        Map.|`), (r, l) => assert.ok(l.includes("Entry") && l.includes("of")));
t("var inference", M(`        var m = new HashMap<String, List<Integer>>();\n        m.get("a").|`), (r) => assert.equal(r.receiver, "List<Integer>"));
t("for-each element", M(`        int[][] pairs = new int[3][2];\n        for (int[] p : pairs) {\n            p.|\n        }`), (r) => assert.equal(r.receiver, "int[]"));
t("nested generic get", M(`        List<List<Integer>> res = new ArrayList<>();\n        res.get(0).|`), (r) => assert.equal(r.receiver, "List<Integer>"));
t("unclosed file", `class Solution {\n    public String f(String s) {\n        String t = s.substring(1).toUpperCase().|\n`, (r, l) => { assert.equal(r.receiver, "String"); assert.ok(l.includes("length")); });
t("static context hides instance members", `class Solution {\n    int field;\n    void inst() {}\n    static int helper() { return 0; }\n    public static void main(String[] a) {\n        |\n    }\n}\n`, (r, l) => { assert.ok(l.includes("helper")); assert.ok(!l.includes("field")); assert.ok(!l.includes("inst")); });
t("instance context shows fields", `class Solution {\n    int field;\n    void inst() {}\n    void g() {\n        fi|\n    }\n}\n`, (r, l) => assert.equal(l[0], "field"));
t("this members include private", `class Solution {\n    private int secret;\n    void g() {\n        this.|\n    }\n}\n`, (r, l) => assert.ok(l.includes("secret") && l.includes("g")));
t("user class members", `class Solution {\n    static class Node { int key; Node next; Node(int k) { key = k; } int twice() { return key * 2; } }\n    void g(Node node) {\n        node.|\n    }\n}\n`, (r, l) => { assert.ok(l.includes("key") && l.includes("next") && l.includes("twice")); });
t("enum constants", `class Solution {\n    enum Color { RED, GREEN }\n    void g() {\n        Color c = Color.|\n    }\n}\n`, (r, l) => { assert.ok(l.includes("RED") && l.includes("GREEN") && l.includes("values")); });
t("super members", `class Solution {\n    static class A { int a() { return 1; } }\n    static class B extends A {\n        int b() { return super.|; }\n    }\n}\n`, (r, l) => assert.ok(l.includes("a")));
t("method ref on type", M(`        List<String> w = new ArrayList<>();\n        w.stream().map(String::|`), (r, l) => { assert.equal(r.kind, "mref"); assert.ok(l.includes("length") && l.includes("valueOf")); });
t("method ref Integer::", M(`        List<String> w = new ArrayList<>();\n        w.stream().map(Integer::|`), (r, l) => assert.ok(l.includes("parseInt")));
t("type position", `class Solution {\n    private Ma| cache;\n}\n`, (r, l) => { assert.ok(l.includes("Map") && l.includes("Math")); });
t("generic type argument", M(`        Map<String, Li|`), (r, l) => { assert.ok(l.includes("List") && l.includes("LinkedList")); });
t("inside string: none", M(`        String q = "map.|";`), (r) => assert.equal(r, null));
t("inside comment: none", M(`        // map.|`), (r) => assert.equal(r, null));
t("declaring a name: none", M(`        int cou|`), (r) => assert.equal(r, null));
t("annotation", `class Solution {\n    @|\n    public String toString() { return ""; }\n}\n`, (r, l) => assert.ok(l.includes("Override")));
t("imports", `import java.util.|\nclass Solution {}\n`, (r, l) => assert.ok(l.includes("HashMap") && l.includes("function")));
t("deque methods", M(`        Deque<Integer> dq = new ArrayDeque<>();\n        dq.pe|`), (r, l) => assert.ok(["peek", "peekFirst", "peekLast"].every((x) => l.includes(x))));
t("in if condition", M(`        Set<Integer> seen = new HashSet<>();\n        if (seen.con|`), (r, l) => assert.equal(l[0], "contains"));
t("inside call args", M(`        List<Integer> list = new ArrayList<>();\n        System.out.println(list.si|`), (r, l) => assert.deepEqual(l, ["size"]));
t("multi-line chain", M(`        List<Integer> list = new ArrayList<>();\n        int x = list.stream()\n            .ma|`), (r, l) => assert.ok(l.includes("map") && l.includes("mapToInt")));
t("System.out", M(`        System.out.pr|`), (r, l) => assert.ok(l.includes("println") && l.includes("printf")));
t("Character statics", M(`        boolean b = Character.is|`), (r, l) => assert.ok(l.includes("isDigit") && l.includes("isLetter")));
t("string methods on literal", M(`        "abc".|`), (r) => assert.equal(r.receiver, "String"));
t("broken code after cursor", M(`        Map<String, Integer> map = new HashMap<>();\n        map.p|\n        int x = (;\n        foo(`), (r, l) => assert.ok(l.includes("put")));
t("words fallback when nothing parses", `class Solution {\n    void g() {\n        int alpha = 1;\n        al|\n    }\n    void h( {\n}\n`, (r, l) => assert.ok(l.includes("alpha")));
t("ternary branch", M(`        List<Integer> list = new ArrayList<>();\n        int x = nums.length > 0 ? list.ge|`), (r, l) => assert.ok(l.includes("get")));
t("switch expression arm", M(`        int k = switch (nums.length) { case 0 -> s.len|`), (r, l) => assert.ok(l.includes("length")));

// signature help
const sig = (code) => { const pos = code.indexOf("|"); return signatureHelp(code.replace("|", ""), pos); };
{
  const h = sig(M(`        int m = Math.max(1, |`));
  assert.equal(h.name, "max"); assert.equal(h.active, 1); assert.ok(h.overloads.length >= 4); assert.ok(h.overloads.some((o) => o.label.startsWith("max(int a, int b)"))); n++;
  const h2 = sig(M(`        Map<String, Integer> map = new HashMap<>();\n        map.getOrDefault("a", |`));
  assert.equal(h2.active, 1); assert.match(h2.overloads[0].label, /getOrDefault\(Object key, Integer def\)/); n++;
  const h3 = sig(M(`        String t = s.substring(|`));
  assert.equal(h3.overloads.length, 2); assert.equal(h3.active, 0); n++;
  assert.equal(sig(M(`        if (nums.length > |`)), null); n++;
}
console.log(`completion cases: ${n} passed`);
