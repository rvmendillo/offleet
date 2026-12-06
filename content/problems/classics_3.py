"""Classic interview problems, batch 3 (original statements and tests)."""
from dsl import problem, approach, viz

problem(
    id="median-two-sorted",
    title="Median of Two Sorted Lists",
    difficulty="Hard",
    topics=["Array", "Binary Search"],
    statement="""
    Given two sorted lists `a` and `b`, return the median of all their values combined (the average of the two
    middle values when the total count is even). Aim for logarithmic time.
    """,
    examples=[([[1, 3], [2]], 2.0, None), ([[1, 2], [3, 4]], 2.5, None)],
    tests=[([[], [5]], 5.0), ([[1, 5, 9], [2, 3, 4, 10]], 4.0), ([[2], []], 2.0), ([[1, 2, 3], [4, 5, 6]], 3.5)],
    check="float",
    constraints=["0 ≤ a.length, b.length ≤ 1000", "a.length + b.length ≥ 1"],
    hints=["Binary search how many values the left half takes from the shorter list.", "The cut is right when both left maxima ≤ both right minima."],
    approaches=[approach(
        name="Binary Search the Cut", pattern="binary-search", time="O(log min(m, n))", space="O(1)",
        idea="""
        Cut both lists so the left parts together hold half the values. Binary search how many come from the shorter
        list. The cut is correct when each left side's largest value is at most the other right side's smallest.
        """,
        viz=viz(vars=["lo", "hi", "i", "j"]),
        py='''
        def median_two(a, b):
            if len(a) > len(b):
                a, b = b, a
            m, n = len(a), len(b)
            half = (m + n + 1) // 2
            lo, hi = 0, m
            inf = float("inf")
            while lo <= hi:
                i = (lo + hi) // 2
                j = half - i  #> Try {i} value(s) from the shorter list and {j} from the other.
                al = a[i - 1] if i > 0 else -inf
                ar = a[i] if i < m else inf
                bl = b[j - 1] if j > 0 else -inf
                br = b[j] if j < n else inf
                if al <= br and bl <= ar:
                    if (m + n) % 2:
                        return float(max(al, bl))
                    return (max(al, bl) + min(ar, br)) / 2
                if al > br:
                    hi = i - 1
                else:
                    lo = i + 1
            return 0.0
        ''',
        java='''
        class Solution {
            public double medianTwo(int[] a, int[] b) {
                if (a.length > b.length) { int[] t = a; a = b; b = t; }
                int m = a.length, n = b.length, half = (m + n + 1) / 2, lo = 0, hi = m;
                while (lo <= hi) {
                    int i = (lo + hi) / 2, j = half - i; //>
                    long al = i > 0 ? a[i - 1] : Long.MIN_VALUE, ar = i < m ? a[i] : Long.MAX_VALUE;
                    long bl = j > 0 ? b[j - 1] : Long.MIN_VALUE, br = j < n ? b[j] : Long.MAX_VALUE;
                    if (al <= br && bl <= ar) {
                        if ((m + n) % 2 == 1) return Math.max(al, bl);
                        return (Math.max(al, bl) + Math.min(ar, br)) / 2.0;
                    }
                    if (al > br) hi = i - 1; else lo = i + 1;
                }
                return 0.0;
            }
        }
        ''',
    )],
)

problem(
    id="word-grid-many",
    title="Find Many Words in a Letter Grid",
    difficulty="Hard",
    topics=["Trie", "Backtracking", "Matrix"],
    statement="""
    Return every word from `words` that can be traced in the letter `board` by moving between horizontally or
    vertically adjacent cells, never reusing a cell within one word. Any order.
    """,
    examples=[([[["o", "a", "a", "n"], ["e", "t", "a", "e"], ["i", "h", "k", "r"], ["i", "f", "l", "v"]], ["oath", "pea", "eat", "rain"]], ["eat", "oath"], None),
              ([[["a", "b"], ["c", "d"]], ["abcb"]], [], None)],
    tests=[([[["a"]], ["a", "b"]], ["a"]), ([[["a", "b"], ["c", "d"]], ["ab", "cd", "ac", "bd", "ad"]], ["ab", "ac", "bd", "cd"])],
    check="unordered",
    constraints=["1 ≤ m, n ≤ 12", "1 ≤ words.length ≤ 3 · 10^4"],
    hints=["Put all words in a prefix tree.", "One DFS per cell follows the tree, so dead prefixes stop early."],
    approaches=[approach(
        name="Prefix Tree + DFS", pattern="trie", time="O(m · n · 4^L)", space="O(total letters)",
        idea="""
        Load every word into a prefix tree. From each cell, walk the board and the tree together; stop as soon as
        the letters so far aren't a prefix of any word. When a node ends a word, record it once.
        """,
        viz=viz(grid=("board", {"at": ("r", "c")}), vars=["found"]),
        py='''
        def find_words(board, words):
            root = {}
            for w in words:
                node = root
                for ch in w:
                    node = node.setdefault(ch, {})
                node["$"] = w
            m, n = len(board), len(board[0])
            found = []

            def dfs(r, c, node):
                ch = board[r][c]
                nxt = node.get(ch)
                if nxt is None:
                    return
                if "$" in nxt:
                    found.append(nxt.pop("$"))  #> Spelled {q(found[-1])} ending at row {r}, column {c}.
                board[r][c] = "#"
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < m and 0 <= nc < n and board[nr][nc] != "#":
                        dfs(nr, nc, nxt)
                board[r][c] = ch

            for r in range(m):
                for c in range(n):
                    dfs(r, c, root)
            return found
        ''',
        java='''
        class Solution {
            static class Node { Node[] next = new Node[26]; String word; }

            public List<String> findWords(char[][] board, String[] words) {
                Node root = new Node();
                for (String w : words) {
                    Node node = root;
                    for (char ch : w.toCharArray()) {
                        if (node.next[ch - 'a'] == null) node.next[ch - 'a'] = new Node();
                        node = node.next[ch - 'a'];
                    }
                    node.word = w;
                }
                List<String> found = new ArrayList<>();
                for (int r = 0; r < board.length; r++)
                    for (int c = 0; c < board[0].length; c++) dfs(board, r, c, root, found);
                return found;
            }

            private void dfs(char[][] b, int r, int c, Node node, List<String> found) {
                char ch = b[r][c];
                if (ch == '#' || node.next[ch - 'a'] == null) return;
                Node nxt = node.next[ch - 'a'];
                if (nxt.word != null) { found.add(nxt.word); nxt.word = null; } //>
                b[r][c] = '#';
                if (r + 1 < b.length) dfs(b, r + 1, c, nxt, found);
                if (r > 0) dfs(b, r - 1, c, nxt, found);
                if (c + 1 < b[0].length) dfs(b, r, c + 1, nxt, found);
                if (c > 0) dfs(b, r, c - 1, nxt, found);
                b[r][c] = ch;
            }
        }
        ''',
    )],
)

problem(
    id="trip-itinerary",
    title="Rebuild a Trip From Its Tickets",
    difficulty="Hard",
    topics=["Graph", "Eulerian Path", "DFS"],
    statement="""
    Each ticket `[from, to]` is one flight. Use every ticket exactly once, starting from `"JFK"`. If several
    itineraries work, return the one that is alphabetically smallest when read as a list of airports. A valid
    itinerary always exists.
    """,
    examples=[([[["MUC", "LHR"], ["JFK", "MUC"], ["SFO", "SJC"], ["LHR", "SFO"]]], ["JFK", "MUC", "LHR", "SFO", "SJC"], None),
              ([[["JFK", "SFO"], ["JFK", "ATL"], ["SFO", "ATL"], ["ATL", "JFK"], ["ATL", "SFO"]]], ["JFK", "ATL", "JFK", "SFO", "ATL", "SFO"], None)],
    tests=[([[["JFK", "KUL"], ["JFK", "NRT"], ["NRT", "JFK"]]], ["JFK", "NRT", "JFK", "KUL"]), ([[["JFK", "A"]]], ["JFK", "A"])],
    constraints=["1 ≤ tickets.length ≤ 300"],
    hints=["Visit destinations in alphabetical order.", "Add an airport to the route only when it has no tickets left (Hierholzer)."],
    approaches=[approach(
        name="Hierholzer's Walk", pattern="graph", time="O(E log E)", space="O(E)",
        idea="""
        Sort each airport's destinations. Walk greedily, always taking the smallest unused ticket. When you get stuck
        at an airport, it must be last among what remains, so prepend it to the route and step back.
        """,
        viz=viz(stacks=[("stack", "stack")], out=("route", "route[::-1]")),
        py='''
        def itinerary(tickets):
            out = {}
            for a, b in sorted(tickets, reverse=True):
                out.setdefault(a, []).append(b)
            stack, route = ["JFK"], []
            while stack:
                top = stack[-1]
                if out.get(top):
                    stack.append(out[top].pop())  #> Fly from {top} to {stack[-1]}.
                else:
                    route.append(stack.pop())  #> {route[-1]} has no tickets left: it goes at the end of the remaining route.
            return route[::-1]
        ''',
        java='''
        class Solution {
            public List<String> itinerary(List<List<String>> tickets) {
                Map<String, PriorityQueue<String>> out = new HashMap<>();
                for (List<String> t : tickets) out.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));
                LinkedList<String> route = new LinkedList<>();
                Deque<String> stack = new ArrayDeque<>();
                stack.push("JFK");
                while (!stack.isEmpty()) {
                    PriorityQueue<String> q = out.get(stack.peek());
                    if (q != null && !q.isEmpty()) stack.push(q.poll()); //>
                    else route.addFirst(stack.pop()); //>
                }
                return route;
            }
        }
        ''',
    )],
)

problem(
    id="basic-calculator",
    title="Evaluate Plus, Minus and Parentheses",
    difficulty="Hard",
    topics=["String", "Stack", "Math"],
    statement="""
    Evaluate the expression `s` containing non-negative integers, `+`, `-`, parentheses and spaces. `-` may also
    be a unary minus before a number or a parenthesis. Don't use a built-in evaluator.
    """,
    examples=[(["1 + 1"], 2, None), (["(1+(4+5+2)-3)+(6+8)"], 23, None), (["-(2 + 3)"], -5, None)],
    tests=[([" 2-1 + 2 "], 3), (["10-(2-(3-4))"], 7), (["42"], 42), (["1-(-2)"], 3)],
    constraints=["1 ≤ s.length ≤ 3 · 10^5", "the result fits in 32 bits"],
    hints=["Keep a running total and the current sign.", "On '(' push the total and sign; on ')' pop and combine."],
    approaches=[approach(
        name="Sign Stack", pattern="stack", time="O(n)", space="O(n)",
        idea="""
        Read left to right, keeping a running `total` and the `sign` for the next number. At `(`, push the current
        total and sign, then start fresh. At `)`, finish the inner total and fold it into the saved one.
        """,
        viz=viz(stacks=[("saved", "stack")], vars=["total", "sign", "num"]),
        demo=["(1+(4+5+2)-3)+(6+8)"],
        py='''
        def calculate(s):
            total, sign, num, stack = 0, 1, 0, []
            for ch in s:
                if ch.isdigit():
                    num = num * 10 + int(ch)
                elif ch in "+-":
                    total += sign * num
                    num, sign = 0, (1 if ch == "+" else -1)  #> Running total {total}; next sign {'+' if sign > 0 else '−'}.
                elif ch == "(":
                    stack.append((total, sign))
                    total, sign = 0, 1
                elif ch == ")":
                    total += sign * num
                    num = 0
                    prev, s2 = stack.pop()
                    total = prev + s2 * total  #> Close the bracket: total is now {total}.
            return total + sign * num
        ''',
        java='''
        class Solution {
            public int calculate(String s) {
                int total = 0, sign = 1, num = 0;
                Deque<int[]> stack = new ArrayDeque<>();
                for (char ch : s.toCharArray()) {
                    if (Character.isDigit(ch)) num = num * 10 + (ch - '0');
                    else if (ch == '+' || ch == '-') {
                        total += sign * num;
                        num = 0; sign = ch == '+' ? 1 : -1; //>
                    } else if (ch == '(') {
                        stack.push(new int[]{total, sign});
                        total = 0; sign = 1;
                    } else if (ch == ')') {
                        total += sign * num;
                        num = 0;
                        int[] prev = stack.pop();
                        total = prev[0] + prev[1] * total; //>
                    }
                }
                return total + sign * num;
            }
        }
        ''',
    )],
)

problem(
    id="largest-square-ones",
    title="Largest Square of Ones",
    difficulty="Medium",
    topics=["Matrix", "Dynamic Programming"],
    statement="""
    `grid` holds 0s and 1s. Return the area of the largest square made entirely of 1s.
    """,
    examples=[([[[1, 0, 1, 0, 0], [1, 0, 1, 1, 1], [1, 1, 1, 1, 1], [1, 0, 0, 1, 0]]], 4, None), ([[[0]]], 0, None)],
    tests=[([[[1]]], 1), ([[[1, 1], [1, 1]]], 4), ([[[0, 1], [1, 0]]], 1)],
    constraints=["1 ≤ m, n ≤ 300"],
    hints=["side[r][c]: largest square whose bottom-right corner is (r, c).", "It's 1 + the smallest of top, left and top-left."],
    approaches=[approach(
        name="Bottom-Right Corner DP", pattern="dp", time="O(m · n)", space="O(m · n)",
        idea="""
        For each 1, the largest square ending there is one bigger than the smallest square ending at its top, left and
        top-left neighbours. Track the biggest side seen.
        """,
        viz=viz(grid=("side", {"at": ("r", "c")}), vars=["best"]),
        py='''
        def largest_square(grid):
            m, n = len(grid), len(grid[0])
            side = [[0] * n for _ in range(m)]
            best = 0
            for r in range(m):
                for c in range(n):
                    if grid[r][c]:
                        side[r][c] = 1 if r == 0 or c == 0 else 1 + min(side[r - 1][c], side[r][c - 1], side[r - 1][c - 1])
                        best = max(best, side[r][c])  #> A square of side {side[r][c]} ends at ({r}, {c}); best side {best}.
            return best * best
        ''',
        java='''
        class Solution {
            public int largestSquare(int[][] grid) {
                int m = grid.length, n = grid[0].length, best = 0;
                int[][] side = new int[m][n];
                for (int r = 0; r < m; r++)
                    for (int c = 0; c < n; c++)
                        if (grid[r][c] == 1) {
                            side[r][c] = r == 0 || c == 0 ? 1 : 1 + Math.min(side[r - 1][c], Math.min(side[r][c - 1], side[r - 1][c - 1]));
                            best = Math.max(best, side[r][c]); //>
                        }
                return best * best;
            }
        }
        ''',
    )],
)

problem(
    id="longest-climb-grid",
    title="Longest Climb in a Grid",
    difficulty="Hard",
    topics=["Matrix", "DFS", "Memoization"],
    statement="""
    From any cell you may step up, down, left or right to a strictly larger value. Return the length (in cells)
    of the longest such climb in `grid`.
    """,
    examples=[([[[9, 9, 4], [6, 6, 8], [2, 1, 1]]], 4, "1 → 2 → 6 → 9"), ([[[3, 4, 5], [3, 2, 6], [2, 2, 1]]], 4, None)],
    tests=[([[[1]]], 1), ([[[1, 2], [4, 3]]], 4), ([[[7, 7], [7, 7]]], 1)],
    constraints=["1 ≤ m, n ≤ 200"],
    hints=["The climb from a cell never changes: cache it.", "Strictly increasing means no cycles."],
    approaches=[approach(
        name="DFS With Memo", pattern="dp", time="O(m · n)", space="O(m · n)",
        idea="""
        The longest climb starting at a cell is 1 plus the longest climb from any larger neighbour. Values strictly
        increase, so there are no loops, and each cell's answer is computed once and remembered.
        """,
        viz=viz(grid=("memo", {}), vars=["best"]),
        py='''
        def longest_climb(grid):
            m, n = len(grid), len(grid[0])
            memo = [[0] * n for _ in range(m)]

            def climb(r, c):
                if memo[r][c]:
                    return memo[r][c]
                longest = 1
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < m and 0 <= nc < n and grid[nr][nc] > grid[r][c]:
                        longest = max(longest, 1 + climb(nr, nc))
                memo[r][c] = longest  #> From ({r}, {c}) the longest climb is {longest}.
                return longest

            best = 0
            for r in range(m):
                for c in range(n):
                    best = max(best, climb(r, c))
            return best
        ''',
        java='''
        class Solution {
            private int[][] memo, g;

            public int longestClimb(int[][] grid) {
                g = grid;
                memo = new int[grid.length][grid[0].length];
                int best = 0;
                for (int r = 0; r < grid.length; r++)
                    for (int c = 0; c < grid[0].length; c++) best = Math.max(best, climb(r, c));
                return best;
            }

            private int climb(int r, int c) {
                if (memo[r][c] != 0) return memo[r][c];
                int longest = 1;
                int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
                for (int[] d : dirs) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr >= 0 && nc >= 0 && nr < g.length && nc < g[0].length && g[nr][nc] > g[r][c])
                        longest = Math.max(longest, 1 + climb(nr, nc));
                }
                memo[r][c] = longest; //>
                return longest;
            }
        }
        ''',
    )],
)

problem(
    id="signs-to-target",
    title="Plus or Minus Signs to Hit a Target",
    difficulty="Medium",
    topics=["Array", "Dynamic Programming"],
    statement="""
    Put a `+` or `-` in front of every number in `nums`. Return how many sign choices make the expression equal
    `target`.
    """,
    examples=[([[1, 1, 1, 1, 1], 3], 5, None), ([[1], 1], 1, None)],
    tests=[([[1], 2], 0), ([[0, 0], 0], 4), ([[2, 3, 5], 0], 2)],
    constraints=["1 ≤ nums.length ≤ 20", "0 ≤ nums[i] ≤ 1000"],
    hints=["Track how many ways reach each running sum.", "A map from sum to count is enough."],
    approaches=[approach(
        name="Count Ways per Sum", pattern="dp", time="O(n · S)", space="O(S)",
        idea="""
        Keep a map from every reachable running sum to the number of ways to reach it. Each number splits every
        sum into sum + x and sum − x. At the end, read the count for target.
        """,
        viz=viz(maps=[("ways", "dict(sorted(ways.items()))")], vars=["x"]),
        py='''
        def sign_ways(nums, target):
            ways = {0: 1}
            for x in nums:
                nxt = {}
                for total, cnt in ways.items():
                    nxt[total + x] = nxt.get(total + x, 0) + cnt
                    nxt[total - x] = nxt.get(total - x, 0) + cnt
                ways = nxt  #> After ±{x}: {len(ways)} different sums.
            return ways.get(target, 0)
        ''',
        java='''
        class Solution {
            public int signWays(int[] nums, int target) {
                Map<Integer, Integer> ways = new HashMap<>();
                ways.put(0, 1);
                for (int x : nums) {
                    Map<Integer, Integer> nxt = new HashMap<>();
                    for (Map.Entry<Integer, Integer> e : ways.entrySet()) {
                        nxt.merge(e.getKey() + x, e.getValue(), Integer::sum);
                        nxt.merge(e.getKey() - x, e.getValue(), Integer::sum);
                    }
                    ways = nxt; //>
                }
                return ways.getOrDefault(target, 0);
            }
        }
        ''',
    )],
)

problem(
    id="grid-paths-blocked",
    title="Paths Across a Grid With Walls",
    difficulty="Medium",
    topics=["Matrix", "Dynamic Programming"],
    statement="""
    A robot starts at the top-left of `grid` and moves only right or down to the bottom-right. Cells with `1` are
    walls. Return the number of distinct paths.
    """,
    examples=[([[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], 2, None), ([[[0, 1], [0, 0]]], 1, None)],
    tests=[([[[1]]], 0), ([[[0]]], 1), ([[[0, 0], [1, 1], [0, 0]]], 0)],
    constraints=["1 ≤ m, n ≤ 100", "the answer fits in 32 bits"],
    hints=["Paths into a cell = paths from above + paths from the left.", "A wall has 0 paths."],
    approaches=[approach(
        name="One Row DP", pattern="dp", time="O(m · n)", space="O(n)",
        idea="""
        Keep one row of path counts. Each cell adds the count from the cell to its left to the count already there
        (from above). Walls reset to 0.
        """,
        viz=viz(arr="row", vars=["r"]),
        py='''
        def paths_with_walls(grid):
            n = len(grid[0])
            row = [0] * n
            row[0] = 1
            for r in range(len(grid)):
                for c in range(n):
                    if grid[r][c]:
                        row[c] = 0
                    elif c > 0:
                        row[c] += row[c - 1]
                r = r  #> After row {r}: {row}.
            return row[n - 1]
        ''',
        java='''
        class Solution {
            public int pathsWithWalls(int[][] grid) {
                int n = grid[0].length;
                int[] row = new int[n];
                row[0] = 1;
                for (int r = 0; r < grid.length; r++) {
                    for (int c = 0; c < n; c++) {
                        if (grid[r][c] == 1) row[c] = 0;
                        else if (c > 0) row[c] += row[c - 1];
                    }
                    r = r; //>
                }
                return row[n - 1];
            }
        }
        ''',
    )],
)

problem(
    id="cheapest-grid-path",
    title="Cheapest Path Across a Grid",
    difficulty="Medium",
    topics=["Matrix", "Dynamic Programming"],
    statement="""
    Each cell of `grid` has a non-negative cost. Moving only right or down from the top-left to the bottom-right,
    return the smallest total cost of the cells you visit.
    """,
    examples=[([[[1, 3, 1], [1, 5, 1], [4, 2, 1]]], 7, "1 → 3 → 1 → 1 → 1"), ([[[1, 2, 3], [4, 5, 6]]], 12, None)],
    tests=[([[[5]]], 5), ([[[1, 2], [1, 1]]], 3)],
    constraints=["1 ≤ m, n ≤ 200"],
    hints=["Cost to reach a cell = its cost + the cheaper of above and left."],
    approaches=[approach(
        name="One Row DP", pattern="dp", time="O(m · n)", space="O(n)",
        idea="""
        Keep the cheapest cost to reach each cell of the current row. A cell's cost is its own value plus the cheaper
        of the cell above (already in the row) and the cell to its left.
        """,
        viz=viz(arr="row", vars=["r"]),
        py='''
        def cheapest_path(grid):
            n = len(grid[0])
            inf = float("inf")
            row = [inf] * n
            row[0] = 0
            for r in range(len(grid)):
                for c in range(n):
                    left = row[c - 1] if c > 0 else inf
                    row[c] = grid[r][c] + min(row[c], left)
                r = r  #> Cheapest costs through row {r}: {row}.
            return row[n - 1]
        ''',
        java='''
        class Solution {
            public int cheapestPath(int[][] grid) {
                int n = grid[0].length, inf = Integer.MAX_VALUE / 2;
                int[] row = new int[n];
                Arrays.fill(row, inf);
                row[0] = 0;
                for (int r = 0; r < grid.length; r++) {
                    for (int c = 0; c < n; c++) {
                        int left = c > 0 ? row[c - 1] : inf;
                        row[c] = grid[r][c] + Math.min(row[c], left);
                    }
                    r = r; //>
                }
                return row[n - 1];
            }
        }
        ''',
    )],
)

problem(
    id="alien-alphabet",
    title="Recover an Alien Alphabet",
    difficulty="Hard",
    topics=["Graph", "Topological Sort", "String"],
    statement="""
    `words` is a dictionary sorted by an unknown alphabet over lowercase letters. Return the letters that appear,
    in that alphabet's order. Return `""` if the order is contradictory (or a word comes before its own prefix).
    In this version the order is always fully determined when it exists.
    """,
    examples=[([["wrt", "wrf", "er", "ett", "rftt"]], "wertf", None), ([["z", "x", "z"]], "", "z before x before z: a cycle.")],
    tests=[([["z", "x"]], "zx"), ([["abc", "ab"]], ""), ([["cab", "cb", "ab"]], "cab")],
    constraints=["1 ≤ words.length ≤ 100"],
    hints=["Adjacent words give one rule: their first different letters.", "Topologically sort the letters."],
    approaches=[approach(
        name="Rules + Topological Sort", pattern="graph", time="O(total letters)", space="O(1)",
        idea="""
        Compare each pair of neighbouring words: the first position where they differ says one letter comes before
        another. Then repeatedly take letters with no remaining earlier letters (Kahn's algorithm). If some letters
        are never freed, the rules contradict each other.
        """,
        viz=viz(maps=[("before count", "dict(sorted(indeg.items()))")], out=("order", "order")),
        py='''
        def alien_order(words):
            letters = sorted({ch for w in words for ch in w})
            after = {ch: set() for ch in letters}
            indeg = {ch: 0 for ch in letters}
            for a, b in zip(words, words[1:]):
                for x, y in zip(a, b):
                    if x != y:
                        if y not in after[x]:
                            after[x].add(y)
                            indeg[y] += 1
                        break
                else:
                    if len(a) > len(b):
                        return ""
            ready = [ch for ch in letters if indeg[ch] == 0]
            order = []
            while ready:
                ch = ready.pop(0)
                order.append(ch)  #> {q(ch)} has no earlier letters left: it's next.
                for y in sorted(after[ch]):
                    indeg[y] -= 1
                    if indeg[y] == 0:
                        ready.append(y)
            return "".join(order) if len(order) == len(letters) else ""
        ''',
        java='''
        class Solution {
            public String alienOrder(String[] words) {
                Map<Character, Set<Character>> after = new TreeMap<>();
                Map<Character, Integer> indeg = new TreeMap<>();
                for (String w : words) for (char ch : w.toCharArray()) { after.putIfAbsent(ch, new TreeSet<>()); indeg.putIfAbsent(ch, 0); }
                for (int i = 0; i + 1 < words.length; i++) {
                    String a = words[i], b = words[i + 1];
                    int k = 0;
                    while (k < a.length() && k < b.length() && a.charAt(k) == b.charAt(k)) k++;
                    if (k < a.length() && k < b.length()) {
                        char x = a.charAt(k), y = b.charAt(k);
                        if (after.get(x).add(y)) indeg.put(y, indeg.get(y) + 1);
                    } else if (a.length() > b.length()) return "";
                }
                Deque<Character> ready = new ArrayDeque<>();
                for (Map.Entry<Character, Integer> e : indeg.entrySet()) if (e.getValue() == 0) ready.add(e.getKey());
                StringBuilder order = new StringBuilder();
                while (!ready.isEmpty()) {
                    char ch = ready.poll();
                    order.append(ch); //>
                    for (char y : after.get(ch)) {
                        indeg.put(y, indeg.get(y) - 1);
                        if (indeg.get(y) == 0) ready.add(y);
                    }
                }
                return order.length() == indeg.size() ? order.toString() : "";
            }
        }
        ''',
    )],
)
