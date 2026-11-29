// Live templates (IntelliJ's abbreviation + Tab), offered in the completion list.
// ${name} is a placeholder, ${} the final cursor position; Tab moves between them.

export const JAVA_TEMPLATES = [
  { label: "sout", detail: "System.out.println()", body: "System.out.println(${});" },
  { label: "souf", detail: "System.out.printf()", body: 'System.out.printf("${}%n", ${args});' },
  { label: "soutv", detail: "print a variable", body: 'System.out.println("${x} = " + ${x});' },
  { label: "psvm", detail: "main method", body: "public static void main(String[] args) {\n\t${}\n}" },
  { label: "fori", detail: "for (int i = 0; i < n; i++)", body: "for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n\t${}\n}" },
  { label: "forr", detail: "reverse for loop", body: "for (int ${i} = ${n} - 1; ${i} >= 0; ${i}--) {\n\t${}\n}" },
  { label: "iter", detail: "for-each loop", body: "for (${int} ${x} : ${nums}) {\n\t${}\n}" },
  { label: "ifn", detail: "if (x == null)", body: "if (${x} == null) {\n\t${}\n}" },
  { label: "inn", detail: "if (x != null)", body: "if (${x} != null) {\n\t${}\n}" },
  { label: "slw", detail: "sliding window (your template)", body: "int ${sum} = 0, left = 0;\nfor (int right = 0; right < ${nums}.length; right++) {\n\t${sum} += ${nums}[right];\n\tfor (; ${condition}; ${sum} -= ${nums}[left], left++) {\n\t\t${}\n\t}\n}" },
  { label: "tp", detail: "two pointers", body: "int l = 0, r = ${nums}.length - 1;\nwhile (l < r) {\n\t${}\n}" },
  { label: "bs", detail: "binary search", body: "int lo = 0, hi = ${n} - 1;\nwhile (lo <= hi) {\n\tint mid = lo + (hi - lo) / 2;\n\tif (${condition}) lo = mid + 1;\n\telse hi = mid - 1;\n}" },
  { label: "hm", detail: "new HashMap", body: "Map<${Integer}, ${Integer}> ${map} = new HashMap<>();" },
  { label: "al", detail: "new ArrayList", body: "List<${Integer}> ${list} = new ArrayList<>();" },
  { label: "pq", detail: "new PriorityQueue (min-heap)", body: "PriorityQueue<${int[]}> ${pq} = new PriorityQueue<>((a, b) -> ${a[0] - b[0]});" },
  { label: "dq", detail: "new ArrayDeque (stack/queue)", body: "Deque<${Integer}> ${stack} = new ArrayDeque<>();" },
  { label: "dfs", detail: "tree DFS helper", body: "private int dfs(TreeNode node) {\n\tif (node == null) return 0;\n\tint left = dfs(node.left), right = dfs(node.right);\n\t${}\n\treturn Math.max(left, right) + 1;\n}" },
];

export const PYTHON_TEMPLATES = [
  { label: "main", detail: 'if __name__ == "__main__":', body: 'if __name__ == "__main__":\n\t${}' },
  { label: "fori", detail: "for i in range(n)", body: "for ${i} in range(${n}):\n\t${}" },
  { label: "fore", detail: "for i, x in enumerate(...)", body: "for ${i}, ${x} in enumerate(${nums}):\n\t${}" },
  { label: "slw", detail: "sliding window", body: "total, left = 0, 0\nfor right, x in enumerate(${nums}):\n\ttotal += x\n\twhile ${condition}:\n\t\t${}\n\t\ttotal -= ${nums}[left]\n\t\tleft += 1" },
  { label: "tp", detail: "two pointers", body: "l, r = 0, len(${nums}) - 1\nwhile l < r:\n\t${}" },
  { label: "bs", detail: "binary search", body: "lo, hi = 0, len(${nums}) - 1\nwhile lo <= hi:\n\tmid = (lo + hi) // 2\n\tif ${condition}:\n\t\tlo = mid + 1\n\telse:\n\t\thi = mid - 1" },
  { label: "dd", detail: "defaultdict", body: "from collections import defaultdict\n${groups} = defaultdict(${list})" },
  { label: "memo", detail: "@cache recursion", body: "from functools import cache\n\n@cache\ndef ${dp}(${i}):\n\t${}" },
  { label: "heap", detail: "heapq min-heap", body: "import heapq\n${heap} = []\nheapq.heappush(${heap}, ${item})" },
  { label: "dfs", detail: "tree DFS helper", body: "def dfs(node):\n\tif not node:\n\t\treturn 0\n\tleft, right = dfs(node.left), dfs(node.right)\n\t${}\n\treturn max(left, right) + 1" },
];
