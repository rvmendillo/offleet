"""Classic interview problems, batch 2 (original statements and tests)."""
from dsl import problem, approach, viz

problem(
    id="cheapest-flights-k-stops",
    title="Cheapest Trip With Few Stops",
    difficulty="Medium",
    topics=["Graph", "Dynamic Programming", "Bellman-Ford"],
    statement="""
    There are `n` cities `0..n-1`. `flights[i] = [from, to, price]`. Return the cheapest price from `src` to `dst`
    using at most `k` stops in between, or `-1` if no such trip exists.
    """,
    examples=[([4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1], 700, "0 → 1 → 3."),
              ([3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0], 500, None)],
    tests=[([3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 1], 200), ([2, [[1, 0, 5]], 0, 1, 3], -1),
           ([4, [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 10]], 0, 3, 2], 3)],
    constraints=["1 ≤ n ≤ 100", "0 ≤ k < n"],
    hints=["A trip with k stops uses k + 1 flights.", "Relax every flight k + 1 times, from a copy of last round's prices."],
    approaches=[approach(
        name="Bellman-Ford by Rounds", pattern="graph", time="O(k · E)", space="O(n)",
        idea="""
        Round r finds the cheapest price to every city using at most r flights. Each round relaxes every flight, but
        reads prices from a copy of the previous round so one round never chains two flights together.
        """,
        viz=viz(arr="cost", label="cheapest price per city", vars=["r"]),
        py='''
        def cheapest_trip(n, flights, src, dst, k):
            inf = float("inf")
            cost = [inf] * n
            cost[src] = 0
            for r in range(k + 1):
                prev = cost[:]
                for a, b, p in flights:
                    if prev[a] + p < cost[b]:
                        cost[b] = prev[a] + p
                cost = cost  #> After {r + 1} flight(s), the cheapest prices are {[c if c < inf else '∞' for c in cost]}.
            return cost[dst] if cost[dst] < inf else -1
        ''',
        java='''
        class Solution {
            public int cheapestTrip(int n, int[][] flights, int src, int dst, int k) {
                int inf = Integer.MAX_VALUE / 2;
                int[] cost = new int[n];
                Arrays.fill(cost, inf);
                cost[src] = 0;
                for (int r = 0; r <= k; r++) {
                    int[] prev = cost.clone();
                    for (int[] f : flights)
                        if (prev[f[0]] + f[2] < cost[f[1]]) cost[f[1]] = prev[f[0]] + f[2];
                    cost = cost; //>
                }
                return cost[dst] >= inf ? -1 : cost[dst];
            }
        }
        ''',
    )],
)

problem(
    id="connect-points-cheapest",
    title="Cheapest Way to Wire Every Point",
    difficulty="Medium",
    topics=["Graph", "Minimum Spanning Tree"],
    statement="""
    `points[i] = [x, y]`. Wiring two points costs their Manhattan distance `|x1 − x2| + |y1 − y2|`. Return the
    minimum total cost to connect all points so every point can reach every other.
    """,
    examples=[([[[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]], 20, None), ([[[3, 12], [-2, 5], [-4, 1]]], 18, None)],
    tests=[([[[0, 0]]], 0), ([[[0, 0], [1, 1], [1, 0], [-1, 1]]], 4)],
    constraints=["1 ≤ points.length ≤ 1000"],
    hints=["Grow one tree from point 0.", "Always add the outside point that is cheapest to attach."],
    approaches=[approach(
        name="Prim's Algorithm", pattern="graph", time="O(n²)", space="O(n)",
        idea="""
        Start a tree with point 0. Keep, for every point outside the tree, the cheapest wire to any point inside.
        Repeatedly attach the outside point with the cheapest wire and update the others' best wires.
        """,
        viz=viz(arr="best", label="cheapest wire to the tree", ptr={"add": "u"}, vars=["total"]),
        py='''
        def connect_points(points):
            n = len(points)
            inf = float("inf")
            best = [inf] * n
            best[0] = 0
            used = [False] * n
            total = 0
            for _ in range(n):
                u = min((i for i in range(n) if not used[i]), key=lambda i: best[i])
                used[u] = True
                total += best[u]  #> Attach point {u} for {best[u]}; total {total}.
                for v in range(n):
                    if not used[v]:
                        d = abs(points[u][0] - points[v][0]) + abs(points[u][1] - points[v][1])
                        best[v] = min(best[v], d)
            return total
        ''',
        java='''
        class Solution {
            public int connectPoints(int[][] points) {
                int n = points.length, total = 0;
                int[] best = new int[n];
                Arrays.fill(best, Integer.MAX_VALUE);
                best[0] = 0;
                boolean[] used = new boolean[n];
                for (int it = 0; it < n; it++) {
                    int u = -1;
                    for (int i = 0; i < n; i++) if (!used[i] && (u == -1 || best[i] < best[u])) u = i;
                    used[u] = true;
                    total += best[u]; //>
                    for (int v = 0; v < n; v++)
                        if (!used[v]) {
                            int d = Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1]);
                            best[v] = Math.min(best[v], d);
                        }
                }
                return total;
            }
        }
        ''',
    )],
)

problem(
    id="pattern-match-dot-star",
    title="Match With Dot and Star",
    difficulty="Hard",
    topics=["String", "Dynamic Programming"],
    statement="""
    Return whether the whole string `s` matches the whole pattern `p`. In `p`, `.` matches any single letter and
    `*` means zero or more of the character just before it. `p` never starts with `*`.
    """,
    examples=[(["aa", "a"], False, None), (["aa", "a*"], True, None), (["ab", ".*"], True, None)],
    tests=[(["aab", "c*a*b"], True), (["mississippi", "mis*is*p*."], False), (["", "a*b*"], True), (["abc", "a.c"], True)],
    constraints=["0 ≤ s.length ≤ 20", "0 ≤ p.length ≤ 20"],
    hints=["ok[i][j]: does s[i:] match p[j:]?", "With a star you either skip `x*` or use it for one letter and stay."],
    approaches=[approach(
        name="DP From the Ends", pattern="dp", time="O(m · n)", space="O(m · n)",
        idea="""
        ok[i][j] says whether the rest of the string from i matches the rest of the pattern from j. If the next
        pattern piece is `x*`, either skip it (j + 2) or, when the letter matches, consume one letter and keep the
        star (i + 1, j). Otherwise the letters must match and both move on.
        """,
        viz=viz(vars=["i", "j"]),
        py='''
        def is_match(s, p):
            m, n = len(s), len(p)
            ok = [[False] * (n + 1) for _ in range(m + 1)]
            ok[m][n] = True
            for i in range(m, -1, -1):
                for j in range(n - 1, -1, -1):
                    first = i < m and p[j] in (s[i], ".")
                    if j + 1 < n and p[j + 1] == "*":
                        ok[i][j] = ok[i][j + 2] or (first and ok[i + 1][j])
                    else:
                        ok[i][j] = first and ok[i + 1][j + 1]
                i = i  #> Row {i} done: suffix {q(s[i:])} matches pattern suffixes {[j for j in range(n + 1) if ok[i][j]]}.
            return ok[0][0]
        ''',
        java='''
        class Solution {
            public boolean isMatch(String s, String p) {
                int m = s.length(), n = p.length();
                boolean[][] ok = new boolean[m + 1][n + 1];
                ok[m][n] = true;
                for (int i = m; i >= 0; i--) {
                    for (int j = n - 1; j >= 0; j--) {
                        boolean first = i < m && (p.charAt(j) == s.charAt(i) || p.charAt(j) == '.');
                        if (j + 1 < n && p.charAt(j + 1) == '*') ok[i][j] = ok[i][j + 2] || (first && ok[i + 1][j]);
                        else ok[i][j] = first && ok[i + 1][j + 1];
                    }
                    i = i; //>
                }
                return ok[0][0];
            }
        }
        ''',
    )],
)

problem(
    id="burst-balloons",
    title="Most Coins From Bursting Balloons",
    difficulty="Hard",
    topics=["Array", "Dynamic Programming"],
    statement="""
    Balloons in a row hold numbers `nums`. Bursting balloon `i` earns `left · nums[i] · right`, where `left` and
    `right` are its current neighbours (a missing neighbour counts as 1). Burst all of them; return the most coins
    possible.
    """,
    examples=[([[3, 1, 5, 8]], 167, "Burst 1, 5, 3, 8: 15 + 120 + 24 + 8."), ([[1, 5]], 10, None)],
    tests=[([[7]], 7), ([[2, 3]], 9), ([[9, 76, 64, 21]], 116718)],
    constraints=["1 ≤ nums.length ≤ 300"],
    hints=["Think about the balloon burst LAST inside a range.", "Its neighbours at that moment are the range's borders."],
    approaches=[approach(
        name="Interval DP on the Last Burst", pattern="dp", time="O(n³)", space="O(n²)",
        idea="""
        Pad the row with a 1 on each side. best[l][r] is the most coins from bursting everything strictly between
        l and r. If k is the last one burst there, it earns v[l]·v[k]·v[r] plus the best of both sides.
        """,
        viz=viz(vars=["length"]),
        py='''
        def max_coins(nums):
            v = [1] + nums + [1]
            n = len(v)
            best = [[0] * n for _ in range(n)]
            for length in range(2, n):
                for l in range(0, n - length):
                    r = l + length
                    best[l][r] = max(v[l] * v[k] * v[r] + best[l][k] + best[k][r] for k in range(l + 1, r))
                length = length  #> Ranges of length {length} done; whole row so far {best[0][n - 1]}.
            return best[0][n - 1]
        ''',
        java='''
        class Solution {
            public int maxCoins(int[] nums) {
                int n = nums.length + 2;
                int[] v = new int[n];
                v[0] = v[n - 1] = 1;
                for (int i = 0; i < nums.length; i++) v[i + 1] = nums[i];
                int[][] best = new int[n][n];
                for (int length = 2; length < n; length++) {
                    for (int l = 0; l + length < n; l++) {
                        int r = l + length;
                        for (int k = l + 1; k < r; k++)
                            best[l][r] = Math.max(best[l][r], v[l] * v[k] * v[r] + best[l][k] + best[k][r]);
                    }
                    length = length; //>
                }
                return best[0][n - 1];
            }
        }
        ''',
    )],
)

problem(
    id="interleave-strings",
    title="Weave Two Strings Into a Third",
    difficulty="Medium",
    topics=["String", "Dynamic Programming"],
    statement="""
    Return whether `c` can be formed by interleaving `a` and `b`: taking all letters of both, keeping each
    string's own letter order.
    """,
    examples=[(["aab", "axy", "aaxaby"], True, None), (["ab", "cd", "acdb"], True, None), (["ab", "cd", "adbc"], False, None)],
    tests=[(["", "", ""], True), (["a", "", "a"], True), (["abc", "def", "abcdefg"], False), (["aa", "ab", "aaba"], True)],
    constraints=["0 ≤ a.length, b.length ≤ 100"],
    hints=["ok[j]: can the first i letters of a and j of b form the first i + j of c?"],
    approaches=[approach(
        name="DP Over Prefixes", pattern="dp", time="O(m · n)", space="O(n)",
        idea="""
        ok[i][j] is true when the first i letters of a and the first j letters of b can build the first i + j
        letters of c. The last letter came from either a or b, so check both. One row is enough.
        """,
        viz=viz(arr="ok", ptr={"j": "j"}, vars=["i"]),
        py='''
        def can_weave(a, b, c):
            m, n = len(a), len(b)
            if m + n != len(c):
                return False
            ok = [False] * (n + 1)
            for i in range(m + 1):
                for j in range(n + 1):
                    if i == 0 and j == 0:
                        ok[j] = True
                    else:
                        from_a = i > 0 and ok[j] and a[i - 1] == c[i + j - 1]
                        from_b = j > 0 and ok[j - 1] and b[j - 1] == c[i + j - 1]
                        ok[j] = from_a or from_b
                i = i  #> Using {i} letter(s) of a, row is {ok}.
            return ok[n]
        ''',
        java='''
        class Solution {
            public boolean canWeave(String a, String b, String c) {
                int m = a.length(), n = b.length();
                if (m + n != c.length()) return false;
                boolean[] ok = new boolean[n + 1];
                for (int i = 0; i <= m; i++) {
                    for (int j = 0; j <= n; j++) {
                        if (i == 0 && j == 0) ok[j] = true;
                        else {
                            boolean fromA = i > 0 && ok[j] && a.charAt(i - 1) == c.charAt(i + j - 1);
                            boolean fromB = j > 0 && ok[j - 1] && b.charAt(j - 1) == c.charAt(i + j - 1);
                            ok[j] = fromA || fromB;
                        }
                    }
                    i = i; //>
                }
                return ok[n];
            }
        }
        ''',
    )],
)

problem(
    id="distinct-subsequence-count",
    title="Count Ways to Spell a Word Inside Another",
    difficulty="Hard",
    topics=["String", "Dynamic Programming"],
    statement="""
    Return how many different subsequences of `s` spell exactly `t` (choose letters of `s` in order, by position).
    """,
    examples=[(["rabbbit", "rabbit"], 3, None), (["babgbag", "bag"], 5, None)],
    tests=[(["abc", ""], 1), (["", "a"], 0), (["aaa", "aa"], 3), (["abc", "abcd"], 0)],
    constraints=["1 ≤ s.length, t.length ≤ 1000", "the answer fits in 32 bits"],
    hints=["ways[j]: ways to spell the first j letters of t so far.", "Update j from right to left."],
    approaches=[approach(
        name="1-D DP", pattern="dp", time="O(m · n)", space="O(n)",
        idea="""
        ways[j] counts how many ways the letters seen so far spell the first j letters of t. Each new letter of s
        can extend every spelling that needs exactly that letter next, so add ways[j − 1] into ways[j], going right
        to left.
        """,
        viz=viz(arr="ways", vars=["ch"]),
        py='''
        def count_spellings(s, t):
            ways = [1] + [0] * len(t)
            for ch in s:
                for j in range(len(t), 0, -1):
                    if t[j - 1] == ch:
                        ways[j] += ways[j - 1]
                ch = ch  #> After {q(ch)}: ways are {ways}.
            return ways[len(t)]
        ''',
        java='''
        class Solution {
            public int countSpellings(String s, String t) {
                long[] ways = new long[t.length() + 1];
                ways[0] = 1;
                for (char ch : s.toCharArray()) {
                    for (int j = t.length(); j > 0; j--)
                        if (t.charAt(j - 1) == ch) ways[j] += ways[j - 1];
                    ch = ch; //>
                }
                return (int) ways[t.length()];
            }
        }
        ''',
    )],
)

problem(
    id="rising-water-swim",
    title="Swim Out as the Water Rises",
    difficulty="Hard",
    topics=["Graph", "Heap", "Matrix"],
    statement="""
    `grid[r][c]` is the height of each cell in an `n × n` pool. At time `t` the water is at level `t`, and you may
    move between neighbouring cells only if both are at most `t`. Starting at the top-left, return the earliest time
    you can reach the bottom-right.
    """,
    examples=[([[[0, 2], [1, 3]]], 3, None),
              ([[[0, 1, 2, 3, 4], [24, 23, 22, 21, 5], [12, 13, 14, 15, 16], [11, 17, 18, 19, 20], [10, 9, 8, 7, 6]]], 16, None)],
    tests=[([[[0]]], 0), ([[[3, 2], [0, 1]]], 3)],
    constraints=["1 ≤ n ≤ 50", "heights are a permutation of 0..n²−1"],
    hints=["The answer is the smallest possible 'highest cell' along a path.", "Always expand the lowest reachable cell."],
    approaches=[approach(
        name="Lowest-First Search", pattern="heap", time="O(n² log n)", space="O(n²)",
        idea="""
        Use a min-heap of reachable cells ordered by height. Repeatedly take the lowest one; the time needed is the
        highest cell taken so far. When the target comes out of the heap, that's the answer.
        """,
        viz=viz(grid=("grid", {"at": ("r", "c")}), vars=["t"]),
        py='''
        import heapq

        def swim_time(grid):
            n = len(grid)
            heap = [(grid[0][0], 0, 0)]
            seen = {(0, 0)}
            t = 0
            while heap:
                h, r, c = heapq.heappop(heap)
                t = max(t, h)  #> Step onto height {h}; water must reach {t}.
                if r == n - 1 and c == n - 1:
                    return t
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < n and 0 <= nc < n and (nr, nc) not in seen:
                        seen.add((nr, nc))
                        heapq.heappush(heap, (grid[nr][nc], nr, nc))
            return t
        ''',
        java='''
        class Solution {
            public int swimTime(int[][] grid) {
                int n = grid.length, t = 0;
                PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
                boolean[][] seen = new boolean[n][n];
                heap.add(new int[]{grid[0][0], 0, 0});
                seen[0][0] = true;
                int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
                while (!heap.isEmpty()) {
                    int[] cur = heap.poll();
                    t = Math.max(t, cur[0]); //>
                    if (cur[1] == n - 1 && cur[2] == n - 1) return t;
                    for (int[] d : dirs) {
                        int nr = cur[1] + d[0], nc = cur[2] + d[1];
                        if (nr >= 0 && nc >= 0 && nr < n && nc < n && !seen[nr][nc]) {
                            seen[nr][nc] = true;
                            heap.add(new int[]{grid[nr][nc], nr, nc});
                        }
                    }
                }
                return t;
            }
        }
        ''',
    )],
)

problem(
    id="no-twin-neighbours",
    title="Rearrange So No Letter Touches Its Twin",
    difficulty="Medium",
    topics=["String", "Greedy", "Counting"],
    statement="""
    Rearrange the letters of `s` so that no two equal letters are next to each other. Return `true` if it's
    possible and `false` otherwise.
    """,
    examples=[(["aab"], True, "\"aba\""), (["aaab"], False, None)],
    tests=[(["a"], True), (["aabb"], True), (["aaabbc"], True), (["aaaabc"], False)],
    constraints=["1 ≤ s.length ≤ 500"],
    hints=["Only the most frequent letter can cause trouble.", "It needs a different letter between each copy."],
    approaches=[approach(
        name="Count the Most Frequent Letter", pattern="greedy", time="O(n)", space="O(1)",
        idea="""
        Place the most frequent letter in every other slot. That works exactly when it appears at most half the
        length, rounded up, times; all other letters fill the gaps.
        """,
        viz=viz(vars=["top", "limit"]),
        py='''
        def can_rearrange(s):
            counts = {}
            for ch in s:
                counts[ch] = counts.get(ch, 0) + 1  #> {q(ch)} seen {counts[ch]} time(s).
            top = max(counts.values())
            limit = (len(s) + 1) // 2  #> The most frequent letter appears {top} times; at most {limit} fit.
            return top <= limit
        ''',
        java='''
        class Solution {
            public boolean canRearrange(String s) {
                int[] counts = new int[26];
                int top = 0;
                for (char ch : s.toCharArray()) top = Math.max(top, ++counts[ch - 'a']);
                int limit = (s.length() + 1) / 2; //>
                return top <= limit;
            }
        }
        ''',
    )],
)

problem(
    id="straight-hands",
    title="Split Cards Into Straights",
    difficulty="Medium",
    topics=["Array", "Greedy", "Hash Map"],
    statement="""
    Return whether the cards in `hand` can be split into groups of exactly `size` cards, each group being
    consecutive values (like 4, 5, 6).
    """,
    examples=[([[1, 2, 3, 6, 2, 3, 4, 7, 8], 3], True, "[1,2,3], [2,3,4], [6,7,8]"), ([[1, 2, 3, 4, 5], 4], False, None)],
    tests=[([[5], 1], True), ([[1, 1, 2, 2, 3, 3], 3], True), ([[1, 2, 4], 3], False)],
    constraints=["1 ≤ hand.length ≤ 10^4"],
    hints=["The smallest card must start a group.", "Use counts and always start from the smallest remaining card."],
    approaches=[approach(
        name="Smallest Card Starts a Group", pattern="greedy", time="O(n log n)", space="O(n)",
        idea="""
        The smallest remaining card can only be the start of a straight. Take it and the next size − 1 values; if any
        is missing, it can't work. Repeat with the new smallest card.
        """,
        viz=viz(maps=[("counts", "dict(sorted(count.items()))")], vars=["start"]),
        py='''
        def straight_hands(hand, size):
            if len(hand) % size:
                return False
            count = {}
            for x in hand:
                count[x] = count.get(x, 0) + 1
            for start in sorted(count):
                need = count[start]
                if need == 0:
                    continue
                for v in range(start, start + size):
                    if count.get(v, 0) < need:
                        return False
                    count[v] -= need  #> {need} straight(s) starting at {start} use value {v}.
            return True
        ''',
        java='''
        class Solution {
            public boolean straightHands(int[] hand, int size) {
                if (hand.length % size != 0) return false;
                TreeMap<Integer, Integer> count = new TreeMap<>();
                for (int x : hand) count.put(x, count.getOrDefault(x, 0) + 1);
                for (int start : new ArrayList<>(count.keySet())) {
                    int need = count.get(start);
                    if (need == 0) continue;
                    for (int v = start; v < start + size; v++) {
                        int have = count.getOrDefault(v, 0);
                        if (have < need) return false;
                        count.put(v, have - need); //>
                    }
                }
                return true;
            }
        }
        ''',
    )],
)

problem(
    id="wildcard-brackets",
    title="Brackets With Wildcards",
    difficulty="Medium",
    topics=["String", "Greedy"],
    statement="""
    `s` contains `(`, `)` and `*`. Each `*` may act as `(`, `)` or nothing. Return whether some choice makes the
    brackets correctly matched.
    """,
    examples=[(["(*)"], True, None), (["(*))"], True, None), ([")("], False, None)],
    tests=[([""], True), (["*"], True), (["(("], False), (["((*)"], True), (["(()*)(*"], True)],
    constraints=["1 ≤ s.length ≤ 100"],
    hints=["Track the lowest and highest possible count of open brackets."],
    approaches=[approach(
        name="Range of Open Counts", pattern="greedy", time="O(n)", space="O(1)",
        idea="""
        Track the smallest and largest number of unmatched `(` possible so far. `(` raises both, `)` lowers both,
        `*` lowers the smallest and raises the largest. If the largest drops below 0 it's hopeless; the smallest
        never goes below 0. At the end, 0 must be possible.
        """,
        viz=viz(vars=["lo", "hi"]),
        py='''
        def wildcard_valid(s):
            lo = hi = 0
            for ch in s:
                lo += 1 if ch == "(" else -1
                hi += -1 if ch == ")" else 1
                if hi < 0:
                    return False
                lo = max(lo, 0)  #> After {q(ch)}: between {lo} and {hi} open brackets.
            return lo == 0
        ''',
        java='''
        class Solution {
            public boolean wildcardValid(String s) {
                int lo = 0, hi = 0;
                for (char ch : s.toCharArray()) {
                    lo += ch == '(' ? 1 : -1;
                    hi += ch == ')' ? -1 : 1;
                    if (hi < 0) return false;
                    lo = Math.max(lo, 0); //>
                }
                return lo == 0;
            }
        }
        ''',
    )],
)

problem(
    id="mini-max-sum",
    title="Smallest and Largest Four-Card Sums",
    difficulty="Easy",
    topics=["Array", "Math"],
    statement="""
    Given exactly five positive integers, return `[smallest, largest]`: the smallest and the largest sum you can
    make by adding exactly four of them.
    """,
    examples=[([[1, 2, 3, 4, 5]], [10, 14], None), ([[7, 7, 7, 7, 7]], [28, 28], None)],
    tests=[([[256741038, 623958417, 467905213, 714532089, 938071625]], [2063136757, 2744467344])],
    constraints=["exactly five values", "1 ≤ value ≤ 10^9 (sums can exceed 32 bits)"],
    hints=["Leave out the largest for the smallest sum, the smallest for the largest."],
    approaches=[approach(
        name="Total Minus One", pattern="math", time="O(n)", space="O(1)",
        idea="""
        Add all five. The smallest four-sum leaves out the biggest value, and the largest leaves out the smallest.
        Use 64-bit numbers: the sums can pass two billion.
        """,
        viz=viz(arr="nums", vars=["total"]),
        py='''
        def mini_max(nums):
            total = sum(nums)  #> All five add up to {total}.
            lo = min(nums)  #> Leaving out the smallest, {lo}, gives the largest sum {total - lo}.
            hi = max(nums)  #> Leaving out the largest, {hi}, gives the smallest sum {total - hi}.
            return [total - hi, total - lo]
        ''',
        java='''
        class Solution {
            public long[] miniMax(int[] nums) {
                long total = 0;
                int lo = Integer.MAX_VALUE, hi = Integer.MIN_VALUE;
                for (int x : nums) { total += x; lo = Math.min(lo, x); hi = Math.max(hi, x); }
                return new long[]{total - hi, total - lo}; //>
            }
        }
        ''',
    )],
)

problem(
    id="tallest-candles",
    title="How Many Tallest Candles?",
    difficulty="Easy",
    topics=["Array"],
    statement="""
    `heights` are candle heights on a cake. Only the tallest candles can be blown out. Return how many there are.
    """,
    examples=[([[3, 2, 1, 3]], 2, None), ([[4]], 1, None)],
    tests=[([[1, 1, 1]], 3), ([[2, 9, 9, 1, 9]], 3)],
    constraints=["1 ≤ heights.length ≤ 10^5"],
    hints=["Track the tallest so far and how often you've seen it."],
    approaches=[approach(
        name="One Pass", pattern="greedy", time="O(n)", space="O(1)",
        idea="""
        Keep the tallest height seen and its count. A taller candle resets the count to 1; an equal one adds 1.
        """,
        viz=viz(arr="heights", ptr={"i": "i"}, vars=["tallest", "count"]),
        py='''
        def tallest_count(heights):
            tallest, count = 0, 0
            for i, h in enumerate(heights):
                if h > tallest:
                    tallest, count = h, 1
                elif h == tallest:
                    count += 1
                i = i  #> Tallest {tallest}, seen {count} time(s).
            return count
        ''',
        java='''
        class Solution {
            public int tallestCount(int[] heights) {
                int tallest = 0, count = 0;
                for (int i = 0; i < heights.length; i++) {
                    int h = heights[i];
                    if (h > tallest) { tallest = h; count = 1; }
                    else if (h == tallest) count++;
                    i = i; //>
                }
                return count;
            }
        }
        ''',
    )],
)

problem(
    id="compare-ratings",
    title="Score Two Reviewers Category by Category",
    difficulty="Easy",
    topics=["Array"],
    statement="""
    Two reviewers rate the same three categories in `a` and `b`. In each category, whoever gave the higher score
    earns a point (no point on a tie). Return `[pointsA, pointsB]`.
    """,
    examples=[([[5, 6, 7], [3, 6, 10]], [1, 1], None), ([[17, 28, 30], [99, 16, 8]], [2, 1], None)],
    tests=[([[1, 1, 1], [1, 1, 1]], [0, 0]), ([[9, 9, 9], [1, 2, 3]], [3, 0])],
    constraints=["a.length == b.length == 3"],
    hints=["Compare position by position."],
    approaches=[approach(
        name="Position by Position", pattern="two-pointers", time="O(n)", space="O(1)",
        idea="""
        Walk both lists together and give a point to whichever score is higher at each position.
        """,
        viz=viz(arrays=[("a", {"i": "i"}), ("b", {"i": "i"})], vars=["pa", "pb"]),
        py='''
        def compare_ratings(a, b):
            pa = pb = 0
            for i in range(len(a)):
                if a[i] > b[i]:
                    pa += 1
                elif b[i] > a[i]:
                    pb += 1
                i = i  #> Category {i}: {a[i]} vs {b[i]}, score {pa}–{pb}.
            return [pa, pb]
        ''',
        java='''
        class Solution {
            public int[] compareRatings(int[] a, int[] b) {
                int pa = 0, pb = 0;
                for (int i = 0; i < a.length; i++) {
                    if (a[i] > b[i]) pa++;
                    else if (b[i] > a[i]) pb++;
                    i = i; //>
                }
                return new int[]{pa, pb};
            }
        }
        ''',
    )],
)
