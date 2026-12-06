"""Classic interview problems, batch 6: design, heaps and graphs (original statements and tests)."""
from dsl import problem, approach, viz

problem(
    id="queue-from-stacks",
    title="Implement Queue using Stacks",
    difficulty="Easy",
    topics=["Stack", "Queue", "Design"],
    design=True,
    statement="""
    Build a first-in-first-out `MyQueue` using only two stacks, with `push(x)`, `pop()`, `peek()` and `empty()`.
    Each operation should take amortized O(1). `pop` and `peek` are only called on a non-empty queue.
    """,
    examples=[((["MyQueue", "push", "push", "peek", "pop", "empty"], [[], [1], [2], [], [], []]), [None, None, None, 1, 1, False], None)],
    tests=[((["MyQueue", "push", "pop", "empty", "push", "push", "pop", "peek"], [[], [5], [], [], [6], [7], [], []]), [None, None, 5, True, None, None, 6, 7]), ((["MyQueue", "push", "push", "push", "pop", "pop", "pop", "empty"], [[], [1], [2], [3], [], [], [], []]), [None, None, None, None, 1, 2, 3, True])],
    constraints=["at most 100 calls"],
    hints=["Push onto an 'in' stack.", "Pour 'in' into an 'out' stack only when 'out' is empty."],
    approaches=[approach(
        name="In and Out Stacks", pattern="stack", time="O(1) amortized", space="O(n)",
        idea="""
        New values go onto the in-stack. To read the front, use the out-stack; when it's empty, pour the whole
        in-stack into it, which reverses the order so the oldest value is on top. Each value moves at most once.
        """,
        viz=viz(stacks=[("in", "self.inbox"), ("out", "self.outbox")]),
        py='''
        class MyQueue:
            def __init__(self):
                self.inbox, self.outbox = [], []

            def push(self, x):
                self.inbox.append(x)  #> {x} joins the in-stack.

            def _pour(self):
                if not self.outbox:
                    while self.inbox:
                        self.outbox.append(self.inbox.pop())

            def pop(self):
                self._pour()
                return self.outbox.pop()  #> The oldest value, {ret}, leaves from the out-stack.

            def peek(self):
                self._pour()
                return self.outbox[-1]

            def empty(self):
                return not self.inbox and not self.outbox
        ''',
        java='''
        class MyQueue {
            private final Deque<Integer> in = new ArrayDeque<>(), out = new ArrayDeque<>();

            public void push(int x) { in.push(x); } //>

            private void pour() { if (out.isEmpty()) while (!in.isEmpty()) out.push(in.pop()); }

            public int pop() { pour(); return out.pop(); } //>

            public int peek() { pour(); return out.peek(); }

            public boolean empty() { return in.isEmpty() && out.isEmpty(); }
        }
        ''',
    )],
)

problem(
    id="kth-largest-stream",
    title="Kth Largest Element in a Stream",
    difficulty="Easy",
    topics=["Heap", "Design"],
    design=True,
    statement="""
    `KthLargest(k, nums)` starts with the scores in `nums`. Each `add(val)` adds a score and returns the `k`-th
    largest score so far. At least `k` scores exist whenever `add` returns.
    """,
    examples=[((["KthLargest", "add", "add", "add", "add", "add"], [[3, [4, 5, 8, 2]], [3], [5], [10], [9], [4]]), [None, 4, 5, 5, 8, 8], None)],
    tests=[((["KthLargest", "add", "add"], [[1, []], [-3], [-2]]), [None, -3, -2]), ((["KthLargest", "add", "add", "add"], [[2, [1]], [1], [3], [2]]), [None, 1, 1, 2])],
    constraints=["1 ≤ k ≤ 10^4"],
    hints=["Keep only the k largest values in a min-heap.", "Its top is the answer."],
    approaches=[approach(
        name="Min-Heap of Size k", pattern="heap", time="O(log k) per add", space="O(k)",
        idea="""
        Keep the k largest scores in a min-heap. A new score is pushed, and if the heap grows past k the smallest is
        dropped. The heap's minimum is then exactly the k-th largest.
        """,
        viz=viz(vars=[("heap", "sorted(self.heap)")]),
        py='''
        import heapq

        class KthLargest:
            def __init__(self, k, nums):
                self.k = k
                self.heap = []
                for x in nums:
                    self.add(x)

            def add(self, val):
                heapq.heappush(self.heap, val)
                if len(self.heap) > self.k:
                    heapq.heappop(self.heap)
                return self.heap[0]  #> After adding {val}, the {self.k}-th largest is {ret}.
        ''',
        java='''
        class KthLargest {
            private final PriorityQueue<Integer> heap = new PriorityQueue<>();
            private final int k;

            public KthLargest(int k, int[] nums) {
                this.k = k;
                for (int x : nums) add(x);
            }

            public int add(int val) {
                heap.add(val);
                if (heap.size() > k) heap.poll();
                return heap.peek(); //>
            }
        }
        ''',
    )],
)

problem(
    id="detect-squares",
    title="Detect Squares",
    difficulty="Medium",
    topics=["Hash Map", "Design", "Geometry"],
    design=True,
    statement="""
    `add(point)` stores a point `[x, y]` (duplicates allowed). `count(point)` returns how many ways to pick three
    stored points that form, with the query point, an axis-aligned square of positive area.
    """,
    examples=[((["DetectSquares", "add", "add", "add", "count", "count", "add", "count"],
                [[], [[3, 10]], [[11, 2]], [[3, 2]], [[11, 10]], [[14, 8]], [[11, 2]], [[11, 10]]]),
               [None, None, None, None, 1, 0, None, 2], None)],
    tests=[((["DetectSquares", "add", "add", "add", "count"], [[], [[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]]), [None, None, None, None, 1]), ((["DetectSquares", "count", "add", "add", "add", "add", "count"], [[], [[1, 1]], [[0, 0]], [[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]]), [None, 0, None, None, None, None, 2])],
    constraints=["at most 3000 calls", "0 ≤ x, y ≤ 1000"],
    hints=["Count points by coordinates.", "Each stored point diagonal to the query fixes one square."],
    approaches=[approach(
        name="Count by Diagonal", pattern="hash-map", time="O(n) per count", space="O(n)",
        idea="""
        Keep a count for every point. For a query (x, y), every stored point (px, py) with |px − x| = |py − y| > 0 is
        a diagonal corner; the square also needs (x, py) and (px, y), so multiply their counts.
        """,
        viz=viz(vars=["total"]),
        py='''
        class DetectSquares:
            def __init__(self):
                self.cnt = {}

            def add(self, point):
                key = (point[0], point[1])
                self.cnt[key] = self.cnt.get(key, 0) + 1

            def count(self, point):
                x, y = point
                total = 0
                for (px, py), c in self.cnt.items():
                    if abs(px - x) == abs(py - y) and px != x:
                        total += c * self.cnt.get((x, py), 0) * self.cnt.get((px, y), 0)
                return total  #> {ret} square(s) use ({x}, {y}).
        ''',
        java='''
        class DetectSquares {
            private final Map<Long, Integer> cnt = new HashMap<>();

            private static long key(int x, int y) { return (long) x * 2001 + y; }

            public void add(int[] point) { cnt.merge(key(point[0], point[1]), 1, Integer::sum); }

            public int count(int[] point) {
                int x = point[0], y = point[1], total = 0;
                for (Map.Entry<Long, Integer> e : cnt.entrySet()) {
                    int px = (int) (e.getKey() / 2001), py = (int) (e.getKey() % 2001);
                    if (Math.abs(px - x) == Math.abs(py - y) && px != x)
                        total += e.getValue() * cnt.getOrDefault(key(x, py), 0) * cnt.getOrDefault(key(px, y), 0);
                }
                return total; //>
            }
        }
        ''',
    )],
)

problem(
    id="time-based-store",
    title="Time Based Key-Value Store",
    difficulty="Medium",
    topics=["Hash Map", "Binary Search", "Design"],
    design=True,
    statement="""
    `set(key, value, timestamp)` stores a value at a time; timestamps for a key only increase. `get(key, timestamp)`
    returns the value set at the largest time ≤ `timestamp`, or `""` if none.
    """,
    examples=[((["TimeMap", "set", "get", "get", "set", "get", "get"],
                [[], ["foo", "bar", 1], ["foo", 1], ["foo", 3], ["foo", "bar2", 4], ["foo", 4], ["foo", 5]]),
               [None, None, "bar", "bar", None, "bar2", "bar2"], None)],
    tests=[((["TimeMap", "get", "set", "get", "get"], [[], ["a", 1], ["a", "x", 5], ["a", 4], ["a", 5]]), [None, "", None, "", "x"]), ((["TimeMap", "set", "set", "get", "get", "get"], [[], ["k", "a", 1], ["k", "b", 3], ["k", 2], ["k", 3], ["z", 9]]), [None, None, None, "a", "b", ""])],
    constraints=["at most 2 · 10^5 calls"],
    hints=["Each key keeps its (time, value) pairs in order.", "Binary search for the last time ≤ the query."],
    approaches=[approach(
        name="Per-Key Binary Search", pattern="binary-search", time="O(log n) per get", space="O(n)",
        idea="""
        Append (time, value) pairs per key; they arrive sorted by time. A get binary-searches for the last pair whose
        time is at most the query time.
        """,
        viz=viz(vars=["lo", "hi"]),
        py='''
        class TimeMap:
            def __init__(self):
                self.data = {}

            def set(self, key, value, timestamp):
                self.data.setdefault(key, []).append((timestamp, value))

            def get(self, key, timestamp):
                items = self.data.get(key, [])
                lo, hi = 0, len(items)
                while lo < hi:
                    mid = (lo + hi) // 2
                    if items[mid][0] <= timestamp:
                        lo = mid + 1
                    else:
                        hi = mid
                return items[lo - 1][1] if lo else ""  #> At time {timestamp}, {key} is {q(ret)}.
        ''',
        java='''
        class TimeMap {
            private final Map<String, List<Object[]>> data = new HashMap<>();

            public void set(String key, String value, int timestamp) {
                data.computeIfAbsent(key, k -> new ArrayList<>()).add(new Object[]{timestamp, value});
            }

            public String get(String key, int timestamp) {
                List<Object[]> items = data.getOrDefault(key, new ArrayList<>());
                int lo = 0, hi = items.size();
                while (lo < hi) {
                    int mid = (lo + hi) / 2;
                    if ((Integer) items.get(mid)[0] <= timestamp) lo = mid + 1; else hi = mid;
                }
                return lo > 0 ? (String) items.get(lo - 1)[1] : ""; //>
            }
        }
        ''',
    )],
)

problem(
    id="top-k-frequent-words",
    title="Top K Frequent Words",
    difficulty="Medium",
    topics=["Hash Map", "Heap", "Sorting"],
    statement="""
    Return the `k` most frequent words, most frequent first; break ties alphabetically.
    """,
    examples=[([["i", "love", "code", "i", "love", "coding"], 2], ["i", "love"], None),
              ([["the", "day", "is", "sunny", "the", "the", "the", "sunny", "is", "is"], 4], ["the", "is", "sunny", "day"], None)],
    tests=[([["a"], 1], ["a"]), ([["b", "a", "c", "b", "a"], 3], ["a", "b", "c"])],
    constraints=["1 ≤ words.length ≤ 500"],
    hints=["Count, then sort by (−count, word)."],
    approaches=[approach(
        name="Count + Sort", pattern="hash-map", time="O(n log n)", space="O(n)",
        idea="""
        Count every word, then order the distinct words by descending count and, for equal counts, alphabetically.
        Take the first k.
        """,
        viz=viz(maps=[("counts", "counts")]),
        py='''
        def top_k_words(words, k):
            counts = {}
            for w in words:
                counts[w] = counts.get(w, 0) + 1  #> {q(w)} seen {counts[w]} time(s).
            return sorted(counts, key=lambda w: (-counts[w], w))[:k]
        ''',
        java='''
        class Solution {
            public List<String> topKWords(String[] words, int k) {
                Map<String, Integer> counts = new HashMap<>();
                for (String w : words) counts.merge(w, 1, Integer::sum); //>
                List<String> keys = new ArrayList<>(counts.keySet());
                keys.sort((a, b) -> !counts.get(a).equals(counts.get(b)) ? counts.get(b) - counts.get(a) : a.compareTo(b));
                return keys.subList(0, k);
            }
        }
        ''',
    )],
)

problem(
    id="graph-valid-tree",
    title="Graph Valid Tree",
    difficulty="Medium",
    topics=["Graph", "Union-Find"],
    statement="""
    Nodes are labelled `0..n-1` and `edges` lists undirected edges. Return whether they form a valid tree: connected
    and without cycles.
    """,
    examples=[([5, [[0, 1], [0, 2], [0, 3], [1, 4]]], True, None), ([5, [[0, 1], [1, 2], [2, 3], [1, 3], [1, 4]]], False, None)],
    tests=[([1, []], True), ([2, []], False), ([3, [[0, 1], [1, 2], [2, 0]]], False)],
    constraints=["1 ≤ n ≤ 2000"],
    hints=["A tree has exactly n − 1 edges.", "With n − 1 edges, no cycle means connected."],
    approaches=[approach(
        name="Edge Count + Union-Find", pattern="union-find", time="O(n · α(n))", space="O(n)",
        idea="""
        A tree on n nodes has exactly n − 1 edges. With that many edges, it's a tree exactly when no edge joins two
        nodes that are already connected.
        """,
        viz=viz(maps=[("parent", "{i: p for i, p in enumerate(parent)}")], vars=["a", "b"]),
        py='''
        def valid_tree(n, edges):
            if len(edges) != n - 1:
                return False
            parent = list(range(n))

            def find(x):
                while parent[x] != x:
                    parent[x] = parent[parent[x]]
                    x = parent[x]
                return x

            for a, b in edges:
                ra, rb = find(a), find(b)
                if ra == rb:
                    return False  #> {a} and {b} are already connected: a cycle.
                parent[ra] = rb  #> Join {a} and {b}.
            return True
        ''',
        java='''
        class Solution {
            private int[] parent;

            public boolean validTree(int n, int[][] edges) {
                if (edges.length != n - 1) return false;
                parent = new int[n];
                for (int i = 0; i < n; i++) parent[i] = i;
                for (int[] e : edges) {
                    int ra = find(e[0]), rb = find(e[1]);
                    if (ra == rb) return false; //>
                    parent[ra] = rb; //>
                }
                return true;
            }

            private int find(int x) {
                while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
                return x;
            }
        }
        ''',
    )],
)

problem(
    id="pacific-atlantic",
    title="Pacific Atlantic Water Flow",
    difficulty="Medium",
    topics=["Matrix", "BFS"],
    statement="""
    Rain flows from a cell to a neighbour with equal or lower height. The Pacific touches the top and left edges,
    the Atlantic the bottom and right edges. Return every cell `[r, c]` from which water can reach both oceans, in
    any order.
    """,
    examples=[([[[1, 2, 2, 3, 5], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]]],
                [[0, 4], [1, 3], [1, 4], [2, 2], [3, 0], [3, 1], [4, 0]], None), ([[[1]]], [[0, 0]], None)],
    tests=[([[[1, 1], [1, 1]]], [[0, 0], [0, 1], [1, 0], [1, 1]]), ([[[2, 1], [1, 2]]], [[0, 0], [0, 1], [1, 0], [1, 1]])],
    check="unordered",
    constraints=["1 ≤ m, n ≤ 200"],
    hints=["Search uphill from each ocean's edge.", "Answer = cells reached from both."],
    approaches=[approach(
        name="Two Uphill Searches", pattern="graph", time="O(m · n)", space="O(m · n)",
        idea="""
        Instead of following water down, climb from the oceans: from each ocean's edge cells, move to neighbours that
        are at least as high. Cells reached from both oceans drain to both.
        """,
        viz=viz(vars=["pac_count", "atl_count"]),
        py='''
        from collections import deque

        def pacific_atlantic(heights):
            m, n = len(heights), len(heights[0])

            def climb(starts):
                seen = set(starts)
                q = deque(starts)
                while q:
                    r, c = q.popleft()
                    for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                        if 0 <= nr < m and 0 <= nc < n and (nr, nc) not in seen and heights[nr][nc] >= heights[r][c]:
                            seen.add((nr, nc))
                            q.append((nr, nc))
                return seen

            pac = climb([(0, c) for c in range(n)] + [(r, 0) for r in range(1, m)])
            pac_count = len(pac)  #> {pac_count} cells drain to the Pacific.
            atl = climb([(m - 1, c) for c in range(n)] + [(r, n - 1) for r in range(m - 1)])
            atl_count = len(atl)  #> {atl_count} cells drain to the Atlantic.
            return [[r, c] for r, c in sorted(pac & atl)]
        ''',
        java='''
        class Solution {
            private int m, n;
            private int[][] h;

            public List<List<Integer>> pacificAtlantic(int[][] heights) {
                h = heights; m = h.length; n = h[0].length;
                boolean[][] pac = new boolean[m][n], atl = new boolean[m][n];
                Deque<int[]> qp = new ArrayDeque<>(), qa = new ArrayDeque<>();
                for (int c = 0; c < n; c++) { qp.add(new int[]{0, c}); pac[0][c] = true; qa.add(new int[]{m - 1, c}); atl[m - 1][c] = true; }
                for (int r = 0; r < m; r++) {
                    if (!pac[r][0]) { qp.add(new int[]{r, 0}); pac[r][0] = true; }
                    if (!atl[r][n - 1]) { qa.add(new int[]{r, n - 1}); atl[r][n - 1] = true; }
                }
                climb(qp, pac);
                climb(qa, atl); //>
                List<List<Integer>> res = new ArrayList<>();
                for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) if (pac[r][c] && atl[r][c]) res.add(Arrays.asList(r, c));
                return res;
            }

            private void climb(Deque<int[]> q, boolean[][] seen) {
                int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
                while (!q.isEmpty()) {
                    int[] cur = q.poll();
                    for (int[] d : dirs) {
                        int r = cur[0] + d[0], c = cur[1] + d[1];
                        if (r >= 0 && c >= 0 && r < m && c < n && !seen[r][c] && h[r][c] >= h[cur[0]][cur[1]]) {
                            seen[r][c] = true;
                            q.add(new int[]{r, c});
                        }
                    }
                }
            }
        }
        ''',
    )],
)

problem(
    id="surrounded-regions",
    title="Surrounded Regions",
    difficulty="Medium",
    topics=["Matrix", "DFS"],
    statement="""
    The `board` holds `"X"` and `"O"`. Flip every region of `"O"`s that doesn't touch the border into `"X"`s, in
    place. Regions connect horizontally and vertically.
    """,
    examples=[([[["X", "X", "X", "X"], ["X", "O", "O", "X"], ["X", "X", "O", "X"], ["X", "O", "X", "X"]]],
                [["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "O", "X", "X"]], None),
              ([[["X"]]], [["X"]], None)],
    tests=[([[["O", "O"], ["O", "O"]]], [["O", "O"], ["O", "O"]]), ([[["X", "X", "X"], ["X", "O", "X"], ["X", "X", "X"]]], [["X", "X", "X"], ["X", "X", "X"], ["X", "X", "X"]])],
    out="arg0",
    demo=[[["O", "O", "X"], ["O", "X", "O"], ["X", "O", "X"]]],
    constraints=["1 ≤ m, n ≤ 200"],
    hints=["Only regions touching the border survive.", "Mark them from the border first, then flip the rest."],
    approaches=[approach(
        name="Mark From the Border", pattern="graph", time="O(m · n)", space="O(m · n)",
        idea="""
        Every O connected to the border stays. Flood-fill from border O's and mark them safe. Then every unmarked O is
        surrounded: flip it to X, and turn the safe marks back into O.
        """,
        viz=viz(grid=("board", {})),
        py='''
        def solve(board):
            m, n = len(board), len(board[0])
            stack = [(r, c) for r in range(m) for c in range(n) if (r in (0, m - 1) or c in (0, n - 1)) and board[r][c] == "O"]
            while stack:
                r, c = stack.pop()
                if 0 <= r < m and 0 <= c < n and board[r][c] == "O":
                    board[r][c] = "S"  #> ({r}, {c}) reaches the border: safe.
                    stack += [(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)]
            for r in range(m):
                for c in range(n):
                    board[r][c] = "O" if board[r][c] == "S" else "X"
        ''',
        java='''
        class Solution {
            public void solve(char[][] board) {
                int m = board.length, n = board[0].length;
                Deque<int[]> stack = new ArrayDeque<>();
                for (int r = 0; r < m; r++) for (int c = 0; c < n; c++)
                    if ((r == 0 || r == m - 1 || c == 0 || c == n - 1) && board[r][c] == 'O') stack.push(new int[]{r, c});
                while (!stack.isEmpty()) {
                    int[] p = stack.pop();
                    int r = p[0], c = p[1];
                    if (r < 0 || c < 0 || r >= m || c >= n || board[r][c] != 'O') continue;
                    board[r][c] = 'S'; //>
                    stack.push(new int[]{r + 1, c}); stack.push(new int[]{r - 1, c});
                    stack.push(new int[]{r, c + 1}); stack.push(new int[]{r, c - 1});
                }
                for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) board[r][c] = board[r][c] == 'S' ? 'O' : 'X';
            }
        }
        ''',
    )],
)
