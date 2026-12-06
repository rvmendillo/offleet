"""Classic interview problems, batch 4 (original statements and tests)."""
from dsl import problem, approach, viz

problem(
    id="first-occurrence-kmp",
    title="Find the Index of the First Occurrence in a String",
    difficulty="Easy",
    topics=["String", "KMP"],
    statement="""
    Return the index where `needle` first appears inside `haystack`, or `-1` if it doesn't. An empty `needle`
    appears at index 0.
    """,
    examples=[(["sadbutsad", "sad"], 0, None), (["leetcoder", "codex"], -1, None)],
    tests=[(["hello", "ll"], 2), (["aaaaab", "aab"], 3), (["abc", ""], 0), (["a", "a"], 0), (["mississippi", "issip"], 4)],
    constraints=["0 ≤ needle.length ≤ haystack.length ≤ 10^4"],
    hints=["Precompute, for every prefix of the needle, its longest proper prefix that is also a suffix.", "On a mismatch, fall back using that table instead of restarting."],
    approaches=[approach(
        name="KMP", pattern="two-pointers", time="O(n + m)", space="O(m)",
        idea="""
        Build the failure table: fail[i] is the length of the longest proper prefix of needle[:i+1] that is also its
        suffix. Scan the haystack once; on a mismatch, jump the needle pointer back to fail[j − 1] instead of
        re-reading characters.
        """,
        viz=viz(vars=["i", "j"]),
        py='''
        def str_str(haystack, needle):
            if not needle:
                return 0
            fail = [0] * len(needle)
            k = 0
            for i in range(1, len(needle)):
                while k and needle[i] != needle[k]:
                    k = fail[k - 1]
                if needle[i] == needle[k]:
                    k += 1
                fail[i] = k
            j = 0
            for i, ch in enumerate(haystack):
                while j and ch != needle[j]:
                    j = fail[j - 1]
                if ch == needle[j]:
                    j += 1  #> Position {i} matches; {j} letter(s) of the needle in a row.
                if j == len(needle):
                    return i - j + 1
            return -1
        ''',
        java='''
        class Solution {
            public int strStr(String haystack, String needle) {
                if (needle.isEmpty()) return 0;
                int[] fail = new int[needle.length()];
                for (int i = 1, k = 0; i < needle.length(); i++) {
                    while (k > 0 && needle.charAt(i) != needle.charAt(k)) k = fail[k - 1];
                    if (needle.charAt(i) == needle.charAt(k)) k++;
                    fail[i] = k;
                }
                for (int i = 0, j = 0; i < haystack.length(); i++) {
                    while (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = fail[j - 1];
                    if (haystack.charAt(i) == needle.charAt(j)) j++; //>
                    if (j == needle.length()) return i - j + 1;
                }
                return -1;
            }
        }
        ''',
    )],
)

problem(
    id="kth-smallest-sorted-matrix",
    title="Kth Smallest Element in a Sorted Matrix",
    difficulty="Medium",
    topics=["Matrix", "Binary Search"],
    statement="""
    Every row and every column of the `n × n` matrix is sorted ascending. Return the `k`-th smallest value
    (counting duplicates).
    """,
    examples=[([[[1, 5, 9], [10, 11, 13], [12, 13, 15]], 8], 13, None), ([[[-5]], 1], -5, None)],
    tests=[([[[1, 2], [1, 3]], 2], 1), ([[[1, 2], [3, 4]], 3], 3), ([[[1, 3, 5], [6, 7, 12], [11, 14, 14]], 6], 11)],
    constraints=["1 ≤ n ≤ 300", "1 ≤ k ≤ n²"],
    hints=["Binary search on the value, not the position.", "Count values ≤ mid with a staircase walk from the bottom-left."],
    approaches=[approach(
        name="Binary Search on Value", pattern="binary-search", time="O(n log(max − min))", space="O(1)",
        idea="""
        Guess a value mid and count how many entries are ≤ mid by walking from the bottom-left corner (up when too
        big, right when not). If at least k, the answer is ≤ mid; otherwise it's bigger.
        """,
        viz=viz(vars=["lo", "hi", "mid", "count"]),
        py='''
        def kth_smallest(matrix, k):
            n = len(matrix)
            lo, hi = matrix[0][0], matrix[n - 1][n - 1]
            while lo < hi:
                mid = (lo + hi) // 2
                count, r, c = 0, n - 1, 0
                while r >= 0 and c < n:
                    if matrix[r][c] <= mid:
                        count += r + 1
                        c += 1
                    else:
                        r -= 1
                if count >= k:
                    hi = mid
                else:
                    lo = mid + 1
                mid = mid  #> {count} values are ≤ {mid}, so the answer is in [{lo}, {hi}].
            return lo
        ''',
        java='''
        class Solution {
            public int kthSmallest(int[][] matrix, int k) {
                int n = matrix.length, lo = matrix[0][0], hi = matrix[n - 1][n - 1];
                while (lo < hi) {
                    int mid = lo + (hi - lo) / 2, count = 0, r = n - 1, c = 0;
                    while (r >= 0 && c < n) {
                        if (matrix[r][c] <= mid) { count += r + 1; c++; } else r--;
                    }
                    if (count >= k) hi = mid; else lo = mid + 1;
                    mid = mid; //>
                }
                return lo;
            }
        }
        ''',
    )],
)

problem(
    id="longest-palindromic-subsequence",
    title="Longest Palindromic Subsequence",
    difficulty="Medium",
    topics=["String", "Dynamic Programming"],
    statement="""
    Return the length of the longest subsequence of `s` (letters kept in order, not necessarily adjacent) that
    reads the same forwards and backwards.
    """,
    examples=[(["bbbab"], 4, "\"bbbb\""), (["cbbd"], 2, None)],
    tests=[(["a"], 1), (["abcba"], 5), (["abcd"], 1), (["aabaa"], 5)],
    constraints=["1 ≤ s.length ≤ 1000"],
    hints=["It's the longest common subsequence of s and its reverse.", "Or: best[i][j] over substrings, growing from the inside."],
    approaches=[approach(
        name="Interval DP", pattern="dp", time="O(n²)", space="O(n)",
        idea="""
        best[i][j] is the answer for s[i..j]. Equal ends add 2 to the inside; otherwise drop one end. Fill i from
        right to left, keeping one row.
        """,
        viz=viz(arr="row", vars=["i"]),
        py='''
        def longest_pal_subseq(s):
            n = len(s)
            row = [0] * n
            for i in range(n - 1, -1, -1):
                new = [0] * n
                new[i] = 1
                for j in range(i + 1, n):
                    if s[i] == s[j]:
                        new[j] = row[j - 1] + 2
                    else:
                        new[j] = max(row[j], new[j - 1])
                row = new  #> Starting at {i}: best lengths {row}.
            return row[n - 1]
        ''',
        java='''
        class Solution {
            public int longestPalSubseq(String s) {
                int n = s.length();
                int[] row = new int[n];
                for (int i = n - 1; i >= 0; i--) {
                    int[] nw = new int[n];
                    nw[i] = 1;
                    for (int j = i + 1; j < n; j++)
                        nw[j] = s.charAt(i) == s.charAt(j) ? row[j - 1] + 2 : Math.max(row[j], nw[j - 1]);
                    row = nw; //>
                }
                return row[n - 1];
            }
        }
        ''',
    )],
)

problem(
    id="word-pattern",
    title="Word Pattern",
    difficulty="Easy",
    topics=["String", "Hash Map"],
    statement="""
    Return whether the space-separated words in `s` follow `pattern`: each letter maps to exactly one word and each
    word to exactly one letter, in order.
    """,
    examples=[(["abba", "dog cat cat dog"], True, None), (["abba", "dog cat cat fish"], False, None)],
    tests=[(["aaaa", "dog cat cat dog"], False), (["abba", "dog dog dog dog"], False), (["abc", "a b"], False), (["a", "x"], True)],
    constraints=["1 ≤ pattern.length ≤ 300"],
    hints=["Keep two maps, one each way."],
    approaches=[approach(
        name="Two Maps", pattern="hash-map", time="O(n)", space="O(n)",
        idea="""
        Walk letters and words together. A letter already mapped must map to this word, and a word already mapped
        must map back to this letter; otherwise the pattern breaks.
        """,
        viz=viz(maps=[("letter → word", "fwd")], vars=["ch", "w"]),
        py='''
        def word_pattern(pattern, s):
            words = s.split()
            if len(words) != len(pattern):
                return False
            fwd, back = {}, {}
            for ch, w in zip(pattern, words):
                if fwd.get(ch, w) != w or back.get(w, ch) != ch:
                    return False  #> {q(ch)} and {q(w)} break the one-to-one match.
                fwd[ch], back[w] = w, ch  #> {q(ch)} ↔ {q(w)}.
            return True
        ''',
        java='''
        class Solution {
            public boolean wordPattern(String pattern, String s) {
                String[] words = s.split(" ");
                if (words.length != pattern.length()) return false;
                Map<Character, String> fwd = new HashMap<>();
                Map<String, Character> back = new HashMap<>();
                for (int i = 0; i < words.length; i++) {
                    char ch = pattern.charAt(i);
                    String w = words[i];
                    if (!fwd.getOrDefault(ch, w).equals(w) || back.getOrDefault(w, ch) != ch) return false; //>
                    fwd.put(ch, w); back.put(w, ch); //>
                }
                return true;
            }
        }
        ''',
    )],
)

problem(
    id="find-all-duplicates",
    title="Find All Duplicates in an Array",
    difficulty="Medium",
    topics=["Array", "Hash Table"],
    statement="""
    `nums` has length `n` and values in `1..n`; each value appears once or twice. Return every value that appears
    twice, in any order, using O(1) extra space besides the output.
    """,
    examples=[([[4, 3, 2, 7, 8, 2, 3, 1]], [2, 3], None), ([[1, 1, 2]], [1], None)],
    tests=[([[1]], []), ([[2, 2]], [2]), ([[5, 4, 6, 7, 9, 3, 10, 9, 5, 6]], [5, 6, 9])],
    check="unordered",
    constraints=["1 ≤ n ≤ 10^5"],
    hints=["Use the array itself as a visited set.", "Flip the sign at index |x| − 1; already negative means seen."],
    approaches=[approach(
        name="Sign Marking", pattern="hash-map", time="O(n)", space="O(1)",
        idea="""
        Each value x points at index |x| − 1. Flip that slot negative the first time; if it's already negative, x was
        seen before, so it's a duplicate.
        """,
        viz=viz(arr="nums", ptr={"slot": "k"}, out=("twice", "res")),
        py='''
        def find_duplicates(nums):
            res = []
            for x in nums:
                k = abs(x) - 1
                if nums[k] < 0:
                    res.append(abs(x))  #> Slot {k} is already marked: {abs(x)} appears twice.
                else:
                    nums[k] = -nums[k]  #> Mark slot {k} for value {abs(x)}.
            return res
        ''',
        java='''
        class Solution {
            public List<Integer> findDuplicates(int[] nums) {
                List<Integer> res = new ArrayList<>();
                for (int x : nums) {
                    int k = Math.abs(x) - 1;
                    if (nums[k] < 0) res.add(Math.abs(x)); //>
                    else nums[k] = -nums[k]; //>
                }
                return res;
            }
        }
        ''',
    )],
)

problem(
    id="max-circular-subarray",
    title="Maximum Sum Circular Subarray",
    difficulty="Medium",
    topics=["Array", "Kadane"],
    statement="""
    `nums` is circular (the end wraps to the start). Return the largest sum of a non-empty contiguous run, which may
    wrap around but uses each position at most once.
    """,
    examples=[([[1, -2, 3, -2]], 3, None), ([[5, -3, 5]], 10, "Wrap: 5 + 5."), ([[-3, -2, -3]], -2, None)],
    tests=[([[3, -1, 2, -1]], 4), ([[3, -2, 2, -3]], 3), ([[7]], 7)],
    constraints=["1 ≤ n ≤ 3 · 10^4"],
    hints=["A wrapping run is the total minus the smallest middle run.", "If every value is negative, use the plain best."],
    approaches=[approach(
        name="Kadane Twice", pattern="greedy", time="O(n)", space="O(1)",
        idea="""
        Run Kadane for the best run and the worst run at the same time. The best wrapping run equals the total minus
        the worst run. If all values are negative, the worst run is everything, so return the plain best.
        """,
        viz=viz(arr="nums", ptr={"i": "i"}, vars=["best", "worst", "total"]),
        py='''
        def max_circular(nums):
            cur_max = cur_min = total = 0
            best, worst = nums[0], nums[0]
            for i, x in enumerate(nums):
                cur_max = max(x, cur_max + x)
                cur_min = min(x, cur_min + x)
                best, worst = max(best, cur_max), min(worst, cur_min)
                total += x  #> Best run {best}, worst run {worst}, total {total}.
            return best if best < 0 else max(best, total - worst)
        ''',
        java='''
        class Solution {
            public int maxCircular(int[] nums) {
                int curMax = 0, curMin = 0, total = 0, best = nums[0], worst = nums[0];
                for (int i = 0; i < nums.length; i++) {
                    int x = nums[i];
                    curMax = Math.max(x, curMax + x);
                    curMin = Math.min(x, curMin + x);
                    best = Math.max(best, curMax);
                    worst = Math.min(worst, curMin);
                    total += x; //>
                }
                return best < 0 ? best : Math.max(best, total - worst);
            }
        }
        ''',
    )],
)

problem(
    id="car-pooling",
    title="Car Pooling",
    difficulty="Medium",
    topics=["Array", "Prefix Sum"],
    statement="""
    A car with `capacity` seats drives east. `trips[i] = [passengers, from, to]` picks up at `from` and drops off at
    `to`. Return whether every trip fits.
    """,
    examples=[([[[2, 1, 5], [3, 3, 7]], 4], False, None), ([[[2, 1, 5], [3, 3, 7]], 5], True, None)],
    tests=[([[[2, 1, 5], [3, 5, 7]], 3], True), ([[[3, 2, 7], [3, 7, 9], [8, 3, 9]], 11], True), ([[[9, 0, 1]], 8], False)],
    constraints=["1 ≤ trips.length ≤ 1000", "0 ≤ from < to ≤ 1000"],
    hints=["Record +passengers at pickup and −passengers at drop-off.", "Sweep the stops and watch the running load."],
    approaches=[approach(
        name="Difference Array Sweep", pattern="prefix-sum", time="O(n + L)", space="O(L)",
        idea="""
        Add each trip's passengers at its pickup and subtract them at its drop-off. A running sum over the stops gives
        the load; if it ever exceeds capacity, the trips don't fit.
        """,
        viz=viz(vars=["stop", "load"]),
        py='''
        def car_pooling(trips, capacity):
            change = [0] * 1001
            for p, a, b in trips:
                change[a] += p
                change[b] -= p
            load = 0
            for stop in range(1001):
                load += change[stop]
                if change[stop]:
                    stop = stop  #> At stop {stop} the car carries {load}.
                if load > capacity:
                    return False
            return True
        ''',
        java='''
        class Solution {
            public boolean carPooling(int[][] trips, int capacity) {
                int[] change = new int[1001];
                for (int[] t : trips) { change[t[1]] += t[0]; change[t[2]] -= t[0]; }
                int load = 0;
                for (int stop = 0; stop <= 1000; stop++) {
                    load += change[stop];
                    if (change[stop] != 0) stop = stop; //>
                    if (load > capacity) return false;
                }
                return true;
            }
        }
        ''',
    )],
)

problem(
    id="ones-after-deleting-one",
    title="Longest Subarray of 1's After Deleting One Element",
    difficulty="Medium",
    topics=["Array", "Sliding Window"],
    statement="""
    Delete exactly one element from the binary array `nums`, then return the length of the longest run of 1s.
    """,
    examples=[([[1, 1, 0, 1]], 3, None), ([[0, 1, 1, 1, 0, 1, 1, 0, 1]], 5, None), ([[1, 1, 1]], 2, "One element must go.")],
    tests=[([[0]], 0), ([[1, 0, 0, 1]], 1), ([[0, 0, 1, 1]], 2)],
    constraints=["1 ≤ nums.length ≤ 10^5"],
    hints=["Keep a window with at most one zero.", "The answer is the window length minus one."],
    approaches=[approach(
        name="Sliding Window", pattern="sliding-window", time="O(n)", space="O(1)",
        idea="""
        Grow the window to the right; while it holds more than one zero, shrink from the left. The window minus the
        one deleted element is a run of 1s, so its length − 1 is a candidate.
        """,
        viz=viz(arr="nums", win=("left", "right"), ptr={"left": "left", "right": "right"}, vars=["zeros", "best"]),
        py='''
        def longest_after_delete(nums):
            left = zeros = best = 0
            for right in range(len(nums)):
                zeros += nums[right] == 0
                while zeros > 1:
                    zeros -= nums[left] == 0
                    left += 1
                best = max(best, right - left)  #> Window [{left}, {right}] has {zeros} zero(s): {right - left} ones after deleting one.
            return best
        ''',
        java='''
        class Solution {
            public int longestAfterDelete(int[] nums) {
                int left = 0, zeros = 0, best = 0;
                for (int right = 0; right < nums.length; right++) {
                    if (nums[right] == 0) zeros++;
                    for (; zeros > 1; left++) if (nums[left] == 0) zeros--;
                    best = Math.max(best, right - left); //>
                }
                return best;
            }
        }
        ''',
    )],
)

problem(
    id="count-primes",
    title="Count Primes",
    difficulty="Medium",
    topics=["Math", "Sieve"],
    statement="""
    Return how many prime numbers are strictly less than `n`.
    """,
    examples=[([10], 4, "2, 3, 5, 7"), ([0], 0, None)],
    tests=[([1], 0), ([2], 0), ([3], 1), ([100], 25), ([1000], 168)],
    constraints=["0 ≤ n ≤ 5 · 10^6"],
    hints=["Sieve of Eratosthenes.", "Cross out multiples starting at p², only for p up to √n."],
    approaches=[approach(
        name="Sieve of Eratosthenes", pattern="math", time="O(n log log n)", space="O(n)",
        idea="""
        Assume everything from 2 up is prime. For each prime p with p² < n, cross out p², p² + p, ... Smaller multiples
        were already crossed out by smaller primes. Count what's left.
        """,
        viz=viz(vars=["p"]),
        py='''
        def count_primes(n):
            if n < 3:
                return 0
            prime = [True] * n
            prime[0] = prime[1] = False
            p = 2
            while p * p < n:
                if prime[p]:
                    for m in range(p * p, n, p):
                        prime[m] = False
                    p = p  #> Crossed out the multiples of {p}.
                p += 1
            return sum(prime)
        ''',
        java='''
        class Solution {
            public int countPrimes(int n) {
                if (n < 3) return 0;
                boolean[] composite = new boolean[n];
                for (int p = 2; (long) p * p < n; p++)
                    if (!composite[p]) {
                        for (int m = p * p; m < n; m += p) composite[m] = true;
                        p = p; //>
                    }
                int count = 0;
                for (int i = 2; i < n; i++) if (!composite[i]) count++;
                return count;
            }
        }
        ''',
    )],
)

problem(
    id="excel-column-number",
    title="Excel Sheet Column Number",
    difficulty="Easy",
    topics=["Math", "String"],
    statement="""
    Spreadsheet columns are named A, B, ..., Z, AA, AB, ..., ZZ, AAA, ... Return the 1-based number of the column
    `title`.
    """,
    examples=[(["A"], 1, None), (["AB"], 28, None), (["ZY"], 701, None)],
    tests=[(["Z"], 26), (["AA"], 27), (["FXSHRXW"], 2147483647)],
    constraints=["1 ≤ title.length ≤ 7"],
    hints=["It's base 26 with digits 1..26."],
    approaches=[approach(
        name="Base 26", pattern="math", time="O(n)", space="O(1)",
        idea="""
        Read left to right like a number in base 26 where A is 1 and Z is 26: multiply the running value by 26 and
        add the next letter's value.
        """,
        viz=viz(vars=["ch", "num"]),
        demo=["ABCD"],
        py='''
        def column_number(title):
            num = 0
            for ch in title:
                num = num * 26 + (ord(ch) - ord("A") + 1)  #> After {q(ch)}: {num}.
            return num
        ''',
        java='''
        class Solution {
            public int columnNumber(String title) {
                long num = 0;
                for (char ch : title.toCharArray()) num = num * 26 + (ch - 'A' + 1); //>
                return (int) num;
            }
        }
        ''',
    )],
)

problem(
    id="majority-element-ii",
    title="Majority Element II",
    difficulty="Medium",
    topics=["Array", "Boyer-Moore Voting"],
    statement="""
    Return every value that appears more than `n / 3` times in `nums`, in any order, using O(1) extra space.
    """,
    examples=[([[3, 2, 3]], [3], None), ([[1, 2]], [1, 2], None)],
    tests=[([[1]], [1]), ([[1, 1, 1, 3, 3, 2, 2, 2]], [1, 2]), ([[1, 2, 3]], [])],
    check="unordered",
    constraints=["1 ≤ n ≤ 5 · 10^4"],
    hints=["At most two values can pass n / 3.", "Boyer-Moore voting with two candidates, then verify."],
    approaches=[approach(
        name="Two-Candidate Voting", pattern="hash-map", time="O(n)", space="O(1)",
        idea="""
        Keep two candidates with counters. A matching value adds a vote; an empty slot takes the value; otherwise
        both counters drop. Survivors are only candidates, so count them again to confirm.
        """,
        viz=viz(arr="nums", ptr={"i": "i"}, vars=["a", "ca", "b", "cb"]),
        py='''
        def majority_third(nums):
            a, b, ca, cb = None, None, 0, 0
            for i, x in enumerate(nums):
                if x == a:
                    ca += 1
                elif x == b:
                    cb += 1
                elif ca == 0:
                    a, ca = x, 1
                elif cb == 0:
                    b, cb = x, 1
                else:
                    ca, cb = ca - 1, cb - 1
                i = i  #> After {x}: candidates {a} ({ca}) and {b} ({cb}).
            return [v for v in (a, b) if v is not None and nums.count(v) > len(nums) // 3]
        ''',
        java='''
        class Solution {
            public List<Integer> majorityThird(int[] nums) {
                Integer a = null, b = null;
                int ca = 0, cb = 0;
                for (int i = 0; i < nums.length; i++) {
                    int x = nums[i];
                    if (a != null && x == a) ca++;
                    else if (b != null && x == b) cb++;
                    else if (ca == 0) { a = x; ca = 1; }
                    else if (cb == 0) { b = x; cb = 1; }
                    else { ca--; cb--; }
                    i = i; //>
                }
                List<Integer> res = new ArrayList<>();
                for (Integer v : new Integer[]{a, b}) {
                    if (v == null || res.contains(v)) continue;
                    int c = 0;
                    for (int x : nums) if (x == v) c++;
                    if (c > nums.length / 3) res.add(v);
                }
                return res;
            }
        }
        ''',
    )],
)
