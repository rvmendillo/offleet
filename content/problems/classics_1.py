"""Classic interview problems, batch 1 (original statements and tests)."""
from dsl import problem, approach, viz

problem(
    id="shared-prefix",
    title="Shared Start of Every Word",
    difficulty="Easy",
    topics=["String"],
    statement="""
    Given a list of lowercase `words`, return the longest string that every word starts with. Return `""` if
    they share no starting letters.
    """,
    examples=[([["planet", "plane", "plank"]], "plan", None), ([["sun", "moon"]], "", "They differ at the first letter.")],
    tests=[([["solo"]], "solo"), ([["ab", "a"]], "a"), ([["", "abc"]], ""), ([["same", "same"]], "same")],
    constraints=["1 ≤ words.length ≤ 200", "0 ≤ words[i].length ≤ 200"],
    hints=["Compare column by column.", "Stop at the first column where a word ends or a letter differs."],
    approaches=[approach(
        name="Column Scan", pattern="two-pointers", time="O(total letters)", space="O(1)",
        idea="""
        Read the first word letter by letter. For each position, check that every other word has the same letter
        there. The first mismatch, or the first word that runs out, ends the shared start.
        """,
        viz=viz(vars=["i", "ch"]),
        py='''
        def shared_prefix(words):
            first = words[0]
            for i, ch in enumerate(first):
                for w in words[1:]:  #> Does {q(w)} also have {q(ch)} at position {i}?
                    if i == len(w) or w[i] != ch:
                        return first[:i]  #> Position {i} breaks the match, so the shared start is {q(first[:i])}.
            return first  #> Every letter of {q(first)} is shared.
        ''',
        java='''
        class Solution {
            public String sharedPrefix(String[] words) {
                String first = words[0];
                for (int i = 0; i < first.length(); i++) {
                    char ch = first.charAt(i);
                    for (int k = 1; k < words.length; k++)
                        if (i == words[k].length() || words[k].charAt(i) != ch) return first.substring(0, i); //>
                }
                return first; //>
            }
        }
        ''',
    )],
)

problem(
    id="add-one-digits",
    title="Add One to a Digit List",
    difficulty="Easy",
    topics=["Array", "Math"],
    statement="""
    A non-negative number is stored as a list of its decimal `digits`, most significant first, with no leading
    zeros (except the number 0 itself). Return the digits of the number plus one.
    """,
    examples=[([[1, 2, 9]], [1, 3, 0], None), ([[9, 9]], [1, 0, 0], "Every 9 carries.")],
    tests=[([[0]], [1]), ([[4, 3, 2, 1]], [4, 3, 2, 2]), ([[9]], [1, 0])],
    constraints=["1 ≤ digits.length ≤ 100"],
    hints=["Work from the last digit.", "A 9 becomes 0 and carries; anything else just grows by one and stops."],
    approaches=[approach(
        name="Carry From the Right", pattern="math", time="O(n)", space="O(1) extra",
        idea="""
        Start at the last digit. If it's below 9, add one and you're done. A 9 turns into 0 and the carry moves left.
        If every digit was 9, the answer is a 1 followed by zeros.
        """,
        viz=viz(arr="digits", ptr={"i": "i"}),
        py='''
        def add_one(digits):
            for i in range(len(digits) - 1, -1, -1):
                if digits[i] < 9:
                    digits[i] += 1
                    return digits  #> Digit {i} absorbs the carry: done.
                digits[i] = 0  #> A 9 at position {i} becomes 0 and carries left.
            return [1] + digits  #> Every digit carried, so a new leading 1 appears.
        ''',
        java='''
        class Solution {
            public int[] addOne(int[] digits) {
                for (int i = digits.length - 1; i >= 0; i--) {
                    if (digits[i] < 9) { digits[i]++; return digits; } //>
                    digits[i] = 0; //>
                }
                int[] res = new int[digits.length + 1];
                res[0] = 1;
                return res; //>
            }
        }
        ''',
    )],
)

problem(
    id="pascal-row",
    title="One Row of Pascal's Triangle",
    difficulty="Easy",
    topics=["Array", "Dynamic Programming"],
    statement="""
    In Pascal's triangle each number is the sum of the two numbers above it, and every row starts and ends with 1.
    Return row `k` (row 0 is `[1]`).
    """,
    examples=[([3], [1, 3, 3, 1], None), ([0], [1], None)],
    tests=[([1], [1, 1]), ([4], [1, 4, 6, 4, 1]), ([6], [1, 6, 15, 20, 15, 6, 1])],
    constraints=["0 ≤ k ≤ 33"],
    hints=["Build the row in place.", "Update from right to left so you still read the old values."],
    approaches=[approach(
        name="In-Place Row", pattern="dp", time="O(k²)", space="O(k)",
        idea="""
        Keep one row. To move to the next row, append a 1 and then, from right to left, add each value's left
        neighbour into it. Going right to left means you always add values from the previous row.
        """,
        viz=viz(arr="row", ptr={"j": "j"}),
        py='''
        def pascal_row(k):
            row = [1]
            for _ in range(k):
                row.append(1)
                for j in range(len(row) - 2, 0, -1):
                    row[j] += row[j - 1]  #> Position {j} becomes {row[j]}.
            return row
        ''',
        java='''
        class Solution {
            public List<Integer> pascalRow(int k) {
                List<Integer> row = new ArrayList<>();
                row.add(1);
                for (int n = 0; n < k; n++) {
                    row.add(1);
                    for (int j = row.size() - 2; j > 0; j--) row.set(j, row.get(j) + row.get(j - 1)); //>
                }
                return row;
            }
        }
        ''',
    )],
)

problem(
    id="many-trades-profit",
    title="Profit From Many Trades",
    difficulty="Medium",
    topics=["Array", "Greedy"],
    statement="""
    `prices[i]` is a stock's price on day `i`. You may buy and sell as many times as you like, holding at most one
    share at a time (you may sell and buy again on the same day). Return the largest total profit.
    """,
    examples=[([[7, 1, 5, 3, 6, 4]], 7, "Buy at 1, sell at 5; buy at 3, sell at 6."), ([[5, 4, 3]], 0, None)],
    tests=[([[1, 2, 3, 4, 5]], 4), ([[3]], 0), ([[2, 1, 2, 0, 1]], 2)],
    constraints=["1 ≤ prices.length ≤ 3 · 10^4"],
    hints=["A long climb equals the sum of its daily climbs.", "Collect every day-to-day rise."],
    approaches=[approach(
        name="Collect Every Rise", pattern="greedy", time="O(n)", space="O(1)",
        idea="""
        Any profitable stretch can be split into daily steps, so the best total is simply the sum of every rise from
        one day to the next. Falls are skipped because you'd just not hold the share that day.
        """,
        viz=viz(arr="prices", ptr={"day": "i"}, vars=["profit"]),
        py='''
        def max_profit(prices):
            profit = 0
            for i in range(1, len(prices)):
                if prices[i] > prices[i - 1]:
                    profit += prices[i] - prices[i - 1]  #> Day {i} rises by {prices[i] - prices[i - 1]}; profit is {profit}.
            return profit
        ''',
        java='''
        class Solution {
            public int maxProfit(int[] prices) {
                int profit = 0;
                for (int i = 1; i < prices.length; i++)
                    if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1]; //>
                return profit;
            }
        }
        ''',
    )],
)

problem(
    id="sudoku-legal",
    title="Is the Sudoku Board Legal?",
    difficulty="Medium",
    topics=["Array", "Hash Set", "Matrix"],
    statement="""
    A 9 × 9 Sudoku `board` holds digits `"1"`–`"9"` and `"."` for empty cells. Return `true` if no digit repeats
    within any row, any column, or any of the nine 3 × 3 boxes. The board doesn't need to be solvable.
    """,
    examples=[
        ([[["5", "3", ".", ".", "7", ".", ".", ".", "."], ["6", ".", ".", "1", "9", "5", ".", ".", "."],
           [".", "9", "8", ".", ".", ".", ".", "6", "."], ["8", ".", ".", ".", "6", ".", ".", ".", "3"],
           ["4", ".", ".", "8", ".", "3", ".", ".", "1"], ["7", ".", ".", ".", "2", ".", ".", ".", "6"],
           [".", "6", ".", ".", ".", ".", "2", "8", "."], [".", ".", ".", "4", "1", "9", ".", ".", "5"],
           [".", ".", ".", ".", "8", ".", ".", "7", "9"]]], True, None),
        ([[["8", "3", ".", ".", "7", ".", ".", ".", "."], ["6", ".", ".", "1", "9", "5", ".", ".", "."],
           [".", "9", "8", ".", ".", ".", ".", "6", "."], ["8", ".", ".", ".", "6", ".", ".", ".", "3"],
           ["4", ".", ".", "8", ".", "3", ".", ".", "1"], ["7", ".", ".", ".", "2", ".", ".", ".", "6"],
           [".", "6", ".", ".", ".", ".", "2", "8", "."], [".", ".", ".", "4", "1", "9", ".", ".", "5"],
           [".", ".", ".", ".", "8", ".", ".", "7", "9"]]], False, "Two 8s in the first column."),
    ],
    tests=[([[["."] * 9 for _ in range(9)]], True),
           ([[["1", "."] + ["."] * 7, [".", "1"] + ["."] * 7] + [["."] * 9 for _ in range(7)]], False)],
    constraints=["board is 9 × 9"],
    hints=["Give each row, column and box its own set.", "The box of (r, c) is (r / 3) * 3 + c / 3."],
    approaches=[approach(
        name="Sets per Row, Column and Box", pattern="hash-map", time="O(81)", space="O(81)",
        idea="""
        Walk the board once. For every digit, record it in the set of its row, its column and its box. If the digit
        is already in any of those three sets, the board breaks a rule.
        """,
        viz=viz(grid=("board", {"cell": ("r", "c")}), vars=["d", "box"]),
        demo=[[["5", "3", ".", ".", "7", ".", ".", ".", "."], ["6", ".", ".", "1", "9", "5", ".", ".", "."],
               [".", "9", "8", ".", ".", ".", ".", "6", "."], ["8", ".", ".", ".", "6", ".", ".", ".", "3"],
               ["4", ".", ".", "8", ".", "3", ".", ".", "1"], ["7", ".", ".", ".", "2", ".", ".", ".", "6"],
               [".", "6", ".", ".", ".", ".", "2", "8", "."], [".", ".", ".", "4", "1", "9", ".", ".", "5"],
               [".", ".", ".", ".", "8", ".", ".", "7", "9"]]],
        py='''
        def sudoku_legal(board):
            rows = [set() for _ in range(9)]
            cols = [set() for _ in range(9)]
            boxes = [set() for _ in range(9)]
            for r in range(9):
                for c in range(9):
                    d = board[r][c]
                    if d == ".":
                        continue
                    box = (r // 3) * 3 + c // 3
                    if d in rows[r] or d in cols[c] or d in boxes[box]:
                        return False  #> {d} repeats around row {r}, column {c}.
                    rows[r].add(d)  #> {d} at row {r}, column {c} is new for its row, column and box {box}.
                    cols[c].add(d)
                    boxes[box].add(d)
            return True  #> No digit repeats anywhere.
        ''',
        java='''
        class Solution {
            public boolean sudokuLegal(char[][] board) {
                boolean[][] rows = new boolean[9][10], cols = new boolean[9][10], boxes = new boolean[9][10];
                for (int r = 0; r < 9; r++)
                    for (int c = 0; c < 9; c++) {
                        char ch = board[r][c];
                        if (ch == '.') continue;
                        int d = ch - '0', box = (r / 3) * 3 + c / 3;
                        if (rows[r][d] || cols[c][d] || boxes[box][d]) return false; //>
                        rows[r][d] = cols[c][d] = boxes[box][d] = true;
                    }
                return true; //>
            }
        }
        ''',
    )],
)

problem(
    id="friend-circles",
    title="Count the Friend Circles",
    difficulty="Medium",
    topics=["Graph", "Union-Find"],
    statement="""
    `knows` is an `n × n` matrix where `knows[i][j] = 1` means people `i` and `j` are direct friends (the matrix is
    symmetric and `knows[i][i] = 1`). Friends of friends belong to the same circle. Return the number of circles.
    """,
    examples=[([[[1, 1, 0], [1, 1, 0], [0, 0, 1]]], 2, None), ([[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], 3, None)],
    tests=[([[[1]]], 1), ([[[1, 0, 0, 1], [0, 1, 1, 0], [0, 1, 1, 1], [1, 0, 1, 1]]], 1)],
    constraints=["1 ≤ n ≤ 200"],
    hints=["Each friendship merges two groups.", "Start with n groups and subtract one per successful merge."],
    approaches=[approach(
        name="Union-Find", pattern="union-find", time="O(n² · α(n))", space="O(n)",
        idea="""
        Start with everyone in their own circle. For every friendship, merge the two people's circles. Each merge of
        two different circles lowers the count by one.
        """,
        viz=viz(maps=[("parent", "{i: p for i, p in enumerate(parent)}")], vars=["circles"]),
        demo=[[[1, 1, 0, 0, 0], [1, 1, 1, 0, 0], [0, 1, 1, 0, 0], [0, 0, 0, 1, 1], [0, 0, 0, 1, 1]]],
        py='''
        def friend_circles(knows):
            n = len(knows)
            parent = list(range(n))
            circles = n

            def find(x):
                while parent[x] != x:
                    parent[x] = parent[parent[x]]
                    x = parent[x]
                return x

            for i in range(n):
                for j in range(i + 1, n):
                    if knows[i][j]:  #>^ Are {i} and {j} friends? {'Yes' if knows[i][j] else 'No'}.
                        a, b = find(i), find(j)
                        if a != b:
                            parent[a] = b
                            circles -= 1  #> {i} and {j} are friends: merge their circles, {circles} left.
            return circles
        ''',
        java='''
        class Solution {
            private int[] parent;

            public int friendCircles(int[][] knows) {
                int n = knows.length, circles = n;
                parent = new int[n];
                for (int i = 0; i < n; i++) parent[i] = i;
                for (int i = 0; i < n; i++)
                    for (int j = i + 1; j < n; j++)
                        if (knows[i][j] == 1) {
                            int a = find(i), b = find(j);
                            if (a != b) { parent[a] = b; circles--; } //>
                        }
                return circles;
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
    id="subsets-with-repeats",
    title="Every Subset When Values Repeat",
    difficulty="Medium",
    topics=["Array", "Backtracking"],
    statement="""
    `nums` may contain repeated values. Return every distinct subset (as a multiset), in any order, with no
    duplicate subsets. Each subset should list its values in ascending order.
    """,
    examples=[([[1, 2, 2]], [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]], None), ([[0]], [[], [0]], None)],
    tests=[([[2, 1, 2]], [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]]), ([[3, 3, 3]], [[], [3], [3, 3], [3, 3, 3]])],
    check="deep-unordered",
    constraints=["1 ≤ nums.length ≤ 10"],
    hints=["Sort first so equal values sit together.", "At one depth, skip a value equal to the one you just tried."],
    approaches=[approach(
        name="Sort + Backtracking", pattern="backtracking", time="O(n · 2ⁿ)", space="O(n)",
        idea="""
        Sort the values so repeats are neighbours. Build subsets as usual, but at each depth only try the first
        copy of a value: a second copy at the same depth would rebuild subsets you already made.
        """,
        viz=viz(arr="nums", ptr={"start": "start"}, out=("current", "path")),
        py='''
        def subsets_with_repeats(nums):
            nums = sorted(nums)
            res, path = [], []

            def explore(start):
                res.append(path[:])  #> Record {path}.
                for i in range(start, len(nums)):
                    if i > start and nums[i] == nums[i - 1]:
                        continue
                    path.append(nums[i])
                    explore(i + 1)
                    path.pop()

            explore(0)
            return res
        ''',
        java='''
        class Solution {
            public List<List<Integer>> subsetsWithRepeats(int[] nums) {
                Arrays.sort(nums);
                List<List<Integer>> res = new ArrayList<>();
                explore(nums, 0, new ArrayList<>(), res);
                return res;
            }

            private void explore(int[] nums, int start, List<Integer> path, List<List<Integer>> res) {
                res.add(new ArrayList<>(path)); //>
                for (int i = start; i < nums.length; i++) {
                    if (i > start && nums[i] == nums[i - 1]) continue;
                    path.add(nums[i]);
                    explore(nums, i + 1, path, res);
                    path.remove(path.size() - 1);
                }
            }
        }
        ''',
    )],
)

problem(
    id="combos-use-once",
    title="Combinations Using Each Value Once",
    difficulty="Medium",
    topics=["Array", "Backtracking"],
    statement="""
    Given `candidates` (values may repeat) and a `target`, return every distinct combination whose values sum to
    `target`, using each position at most once. List each combination in ascending order.
    """,
    examples=[([[10, 1, 2, 7, 6, 1, 5], 8], [[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]], None),
              ([[2, 5, 2, 1, 2], 5], [[1, 2, 2], [5]], None)],
    tests=[([[3], 2], []), ([[1, 1], 2], [[1, 1]]), ([[4, 2, 2], 4], [[2, 2], [4]])],
    check="deep-unordered",
    constraints=["1 ≤ candidates.length ≤ 100", "1 ≤ target ≤ 30"],
    hints=["Sort, then skip equal values at the same depth.", "Stop early once a value exceeds what's left."],
    approaches=[approach(
        name="Sort + Backtracking", pattern="backtracking", time="O(2ⁿ)", space="O(n)",
        idea="""
        Sort the candidates. Choose values left to right, moving past each chosen position so it's used once. Skip
        a value equal to the previous one at the same depth, and stop as soon as a value is bigger than what remains.
        """,
        viz=viz(arr="cand", ptr={"start": "start"}, vars=["left"], out=("current", "path")),
        py='''
        def combos_use_once(candidates, target):
            cand = sorted(candidates)
            res, path = [], []

            def explore(start, left):
                if left == 0:
                    res.append(path[:])  #> {path} reaches the target.
                    return
                for i in range(start, len(cand)):
                    if i > start and cand[i] == cand[i - 1]:
                        continue
                    if cand[i] > left:
                        break
                    path.append(cand[i])
                    explore(i + 1, left - cand[i])
                    path.pop()

            explore(0, target)
            return res
        ''',
        java='''
        class Solution {
            public List<List<Integer>> combosUseOnce(int[] candidates, int target) {
                int[] cand = candidates.clone();
                Arrays.sort(cand);
                List<List<Integer>> res = new ArrayList<>();
                explore(cand, 0, target, new ArrayList<>(), res);
                return res;
            }

            private void explore(int[] cand, int start, int left, List<Integer> path, List<List<Integer>> res) {
                if (left == 0) { res.add(new ArrayList<>(path)); return; } //>
                for (int i = start; i < cand.length; i++) {
                    if (i > start && cand[i] == cand[i - 1]) continue;
                    if (cand[i] > left) break;
                    path.add(cand[i]);
                    explore(cand, i + 1, left - cand[i], path, res);
                    path.remove(path.size() - 1);
                }
            }
        }
        ''',
    )],
)

problem(
    id="palindrome-splits",
    title="Split Into Palindromes Every Way",
    difficulty="Medium",
    topics=["String", "Backtracking"],
    statement="""
    Return every way to cut string `s` into pieces that each read the same forwards and backwards. Each way is the
    list of pieces in order; the ways may come in any order.
    """,
    examples=[(["aab"], [["a", "a", "b"], ["aa", "b"]], None), (["x"], [["x"]], None)],
    tests=[(["aba"], [["a", "b", "a"], ["aba"]]), (["aa"], [["a", "a"], ["aa"]])],
    check="unordered",
    constraints=["1 ≤ s.length ≤ 16"],
    hints=["Choose the first piece, then split the rest.", "Only continue when the chosen piece is a palindrome."],
    approaches=[approach(
        name="Backtracking", pattern="backtracking", time="O(n · 2ⁿ)", space="O(n)",
        idea="""
        Try every possible first piece. If it's a palindrome, keep it and split the rest of the string the same way.
        When nothing is left, the pieces chosen so far form one answer.
        """,
        viz=viz(vars=["start"], out=("pieces", "path")),
        py='''
        def palindrome_splits(s):
            res, path = [], []

            def explore(start):
                if start == len(s):
                    res.append(path[:])  #> {path} uses the whole string.
                    return
                for end in range(start + 1, len(s) + 1):
                    piece = s[start:end]
                    if piece == piece[::-1]:
                        path.append(piece)
                        explore(end)
                        path.pop()

            explore(0)
            return res
        ''',
        java='''
        class Solution {
            public List<List<String>> palindromeSplits(String s) {
                List<List<String>> res = new ArrayList<>();
                explore(s, 0, new ArrayList<>(), res);
                return res;
            }

            private void explore(String s, int start, List<String> path, List<List<String>> res) {
                if (start == s.length()) { res.add(new ArrayList<>(path)); return; } //>
                for (int end = start + 1; end <= s.length(); end++) {
                    if (isPal(s, start, end - 1)) {
                        path.add(s.substring(start, end));
                        explore(s, end, path, res);
                        path.remove(path.size() - 1);
                    }
                }
            }

            private boolean isPal(String s, int i, int j) {
                while (i < j) if (s.charAt(i++) != s.charAt(j--)) return false;
                return true;
            }
        }
        ''',
    )],
)

problem(
    id="hike-valleys",
    title="Valleys on a Hike",
    difficulty="Easy",
    topics=["String", "Simulation"],
    statement="""
    A hike starts and ends at sea level. `steps` holds one letter per step: `"U"` up one unit, `"D"` down one unit.
    A valley is a stretch below sea level that starts with a step down from sea level and ends with a step back up
    to it. Return the number of valleys walked through.
    """,
    examples=[(["UDDDUDUU"], 1, None), (["DDUUDDUDUUUD"], 2, None)],
    tests=[(["UD"], 0), (["DU"], 1), (["DUDUDU"], 3)],
    constraints=["2 ≤ steps.length ≤ 10^6"],
    hints=["Track the current altitude.", "A valley ends exactly when an up step brings you back to 0."],
    approaches=[approach(
        name="Track the Altitude", pattern="prefix-sum", time="O(n)", space="O(1)",
        idea="""
        Keep a running altitude. Every time an up step lands exactly on sea level, you just climbed out of a valley,
        so count one.
        """,
        viz=viz(vars=["level", "valleys"]),
        py='''
        def count_valleys(steps):
            level = valleys = 0
            for s in steps:
                level += 1 if s == "U" else -1  #> Step {q(s)}: altitude is now {level}.
                if s == "U" and level == 0:
                    valleys += 1  #> Back up to sea level: that's valley number {valleys}.
            return valleys
        ''',
        java='''
        class Solution {
            public int countValleys(String steps) {
                int level = 0, valleys = 0;
                for (char s : steps.toCharArray()) {
                    level += s == 'U' ? 1 : -1;
                    if (s == 'U' && level == 0) valleys++; //>
                }
                return valleys;
            }
        }
        ''',
    )],
)

problem(
    id="sock-pairs",
    title="Matching Pairs of Socks",
    difficulty="Easy",
    topics=["Array", "Hash Map"],
    statement="""
    `colors[i]` is the colour of sock `i`. Two socks of the same colour make a pair. Return how many pairs you can
    make.
    """,
    examples=[([[10, 20, 20, 10, 10, 30, 50, 10, 20]], 3, None), ([[1, 2, 3]], 0, None)],
    tests=[([[4, 4, 4, 4]], 2), ([[7]], 0), ([[1, 1, 2, 2, 2]], 2)],
    constraints=["1 ≤ colors.length ≤ 100"],
    hints=["Remember the colours waiting for a partner."],
    approaches=[approach(
        name="Waiting Set", pattern="hash-map", time="O(n)", space="O(n)",
        idea="""
        Keep the colours that are still waiting for a partner. A sock whose colour is waiting completes a pair and
        removes that colour; otherwise its colour starts waiting.
        """,
        viz=viz(arr="colors", ptr={"sock": "i"}, vars=["pairs"]),
        py='''
        def sock_pairs(colors):
            waiting, pairs = set(), 0
            for i, c in enumerate(colors):
                if c in waiting:
                    waiting.remove(c)
                    pairs += 1  #> Colour {c} completes a pair: {pairs} so far.
                else:
                    waiting.add(c)
            return pairs
        ''',
        java='''
        class Solution {
            public int sockPairs(int[] colors) {
                Set<Integer> waiting = new HashSet<>();
                int pairs = 0;
                for (int c : colors) {
                    if (waiting.remove(c)) pairs++; //>
                    else waiting.add(c);
                }
                return pairs;
            }
        }
        ''',
    )],
)

problem(
    id="diagonal-gap",
    title="Gap Between the Diagonals",
    difficulty="Easy",
    topics=["Array", "Matrix"],
    statement="""
    Given a square matrix `m`, return the absolute difference between the sum of its main diagonal (top-left to
    bottom-right) and the sum of its other diagonal (top-right to bottom-left).
    """,
    examples=[([[[11, 2, 4], [4, 5, 6], [10, 8, -12]]], 15, "4 − (−11) = 15"), ([[[5]]], 0, None)],
    tests=[([[[1, 2], [3, 4]]], 0), ([[[1, 0], [0, 0]]], 1)],
    constraints=["1 ≤ n ≤ 100"],
    hints=["Row i touches the main diagonal at column i and the other at column n − 1 − i."],
    approaches=[approach(
        name="One Pass Over Rows", pattern="matrix", time="O(n)", space="O(1)",
        idea="""
        Each row has one cell on each diagonal: column `i` and column `n − 1 − i`. Add them to two running sums
        and return the absolute difference.
        """,
        viz=viz(grid=("m", {"main": ("i", "i"), "other": ("i", "n - 1 - i")}), vars=["a", "b"]),
        py='''
        def diagonal_gap(m):
            n = len(m)
            a = b = 0
            for i in range(n):
                a += m[i][i]
                b += m[i][n - 1 - i]  #> Row {i}: main sum {a}, other sum {b}.
            return abs(a - b)
        ''',
        java='''
        class Solution {
            public int diagonalGap(int[][] m) {
                int n = m.length, a = 0, b = 0;
                for (int i = 0; i < n; i++) {
                    a += m[i][i];
                    b += m[i][n - 1 - i]; //>
                }
                return Math.abs(a - b);
            }
        }
        ''',
    )],
)

problem(
    id="longest-valid-brackets",
    title="Longest Well-Formed Bracket Run",
    difficulty="Hard",
    topics=["String", "Stack"],
    statement="""
    `s` contains only `"("` and `")"`. Return the length of the longest contiguous part of `s` whose brackets are
    all correctly matched.
    """,
    examples=[(["(()"], 2, None), ([")()())"], 4, "\"()()\" in the middle."), ([""], 0, None)],
    tests=[(["()(())"], 6), (["()(()"], 2), ([")("], 0), (["(()())"], 6)],
    constraints=["0 ≤ s.length ≤ 3 · 10^4"],
    hints=["Push indices of open brackets.", "Keep the index just before the current run at the bottom of the stack."],
    approaches=[approach(
        name="Index Stack", pattern="stack", time="O(n)", space="O(n)",
        idea="""
        Keep a stack of indices whose bottom is the position just before the current valid run (start with −1).
        Push each `(`. For a `)`, pop: if the stack empties, this `)` can't match, so it becomes the new base;
        otherwise the run since the new top is valid.
        """,
        viz=viz(stacks=[("stack", "stack")], vars=["i", "best"]),
        py='''
        def longest_valid(s):
            stack, best = [-1], 0
            for i, ch in enumerate(s):
                if ch == "(":
                    stack.append(i)  #> Open bracket at {i}: push it.
                else:
                    stack.pop()
                    if not stack:
                        stack.append(i)  #> Unmatched close at {i}: it becomes the new base.
                    else:
                        best = max(best, i - stack[-1])  #> A valid run of {i - stack[-1]} ends at {i}; best is {best}.
            return best
        ''',
        java='''
        class Solution {
            public int longestValid(String s) {
                Deque<Integer> stack = new ArrayDeque<>();
                stack.push(-1);
                int best = 0;
                for (int i = 0; i < s.length(); i++) {
                    if (s.charAt(i) == '(') stack.push(i);
                    else {
                        stack.pop();
                        if (stack.isEmpty()) stack.push(i); //>
                        else best = Math.max(best, i - stack.peek()); //>
                    }
                }
                return best;
            }
        }
        ''',
    )],
)

problem(
    id="spiral-fill",
    title="Fill a Square in a Spiral",
    difficulty="Medium",
    topics=["Array", "Matrix", "Simulation"],
    statement="""
    Return an `n × n` matrix filled with `1` to `n²` in clockwise spiral order, starting at the top-left corner.
    """,
    examples=[([3], [[1, 2, 3], [8, 9, 4], [7, 6, 5]], None), ([1], [[1]], None)],
    tests=[([2], [[1, 2], [4, 3]]), ([4], [[1, 2, 3, 4], [12, 13, 14, 5], [11, 16, 15, 6], [10, 9, 8, 7]])],
    constraints=["1 ≤ n ≤ 20"],
    hints=["Keep four borders: top, bottom, left, right.", "Fill one side, then move that border inwards."],
    approaches=[approach(
        name="Shrinking Borders", pattern="matrix", time="O(n²)", space="O(1) extra",
        idea="""
        Keep the four borders of the part not yet filled. Fill the top row left to right, the right column downwards,
        the bottom row right to left and the left column upwards, moving each border inwards after you fill it.
        """,
        viz=viz(grid=("grid", {}), vars=["k"]),
        py='''
        def spiral_fill(n):
            grid = [[0] * n for _ in range(n)]
            top, bottom, left, right, k = 0, n - 1, 0, n - 1, 1
            while top <= bottom and left <= right:
                for c in range(left, right + 1):
                    grid[top][c] = k; k += 1
                top += 1
                for r in range(top, bottom + 1):
                    grid[r][right] = k; k += 1
                right -= 1
                for c in range(right, left - 1, -1):
                    if top <= bottom:
                        grid[bottom][c] = k; k += 1
                bottom -= 1
                for r in range(bottom, top - 1, -1):
                    if left <= right:
                        grid[r][left] = k; k += 1
                left += 1  #> One ring done; next number is {k}.
            return grid
        ''',
        java='''
        class Solution {
            public int[][] spiralFill(int n) {
                int[][] grid = new int[n][n];
                int top = 0, bottom = n - 1, left = 0, right = n - 1, k = 1;
                while (top <= bottom && left <= right) {
                    for (int c = left; c <= right; c++) grid[top][c] = k++;
                    top++;
                    for (int r = top; r <= bottom; r++) grid[r][right] = k++;
                    right--;
                    if (top <= bottom) for (int c = right; c >= left; c--) grid[bottom][c] = k++;
                    bottom--;
                    if (left <= right) for (int r = bottom; r >= top; r--) grid[r][left] = k++;
                    left++; //>
                }
                return grid;
            }
        }
        ''',
    )],
)
