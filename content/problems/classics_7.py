"""Classic interview problems, batch 7: linked lists and strings (original statements and tests).
ListNode has val and next; lists are given as Python lists."""
from dsl import problem, approach, viz

problem(
    id="remove-list-elements",
    title="Remove Linked List Elements",
    difficulty="Easy",
    topics=["Linked List"],
    statement="""
    Remove every node whose value equals `val` from the linked list and return the new head.
    """,
    examples=[([[1, 2, 6, 3, 4, 5, 6], 6], [1, 2, 3, 4, 5], None), ([[7, 7, 7], 7], [], None)],
    tests=[([[], 1], []), ([[1, 2], 1], [2]), ([[1, 2, 2, 1], 2], [1, 1])],
    constraints=["0 ≤ nodes ≤ 10^4"],
    hints=["A dummy node in front makes removing the head the same as any other node."],
    approaches=[approach(
        name="Dummy Head", pattern="linked-list", time="O(n)", space="O(1)",
        idea="""
        Put a dummy node before the head. Walk with a pointer to the node before the current one; when the next node
        has the value, skip it by relinking, otherwise move on.
        """,
        viz=viz(linked=("dummy.next", {"prev": "prev"})),
        py='''
        def remove_elements(head, val):
            dummy = ListNode(0, head)
            prev = dummy
            while prev.next:
                if prev.next.val == val:
                    prev.next = prev.next.next  #> Skip a node holding {val}.
                else:
                    prev = prev.next
            return dummy.next
        ''',
        java='''
        class Solution {
            public ListNode removeElements(ListNode head, int val) {
                ListNode dummy = new ListNode(0, head), prev = dummy;
                while (prev.next != null) {
                    if (prev.next.val == val) prev.next = prev.next.next; //>
                    else prev = prev.next;
                }
                return dummy.next;
            }
        }
        ''',
    )],
)

problem(
    id="sort-list",
    title="Sort List",
    difficulty="Medium",
    topics=["Linked List", "Merge Sort"],
    statement="""
    Sort the linked list in ascending order in O(n log n) time and return the new head.
    """,
    examples=[([[4, 2, 1, 3]], [1, 2, 3, 4], None), ([[-1, 5, 3, 4, 0]], [-1, 0, 3, 4, 5], None)],
    tests=[([[]], []), ([[1]], [1]), ([[2, 2, 1]], [1, 2, 2])],
    constraints=["0 ≤ nodes ≤ 5 · 10^4"],
    hints=["Split at the middle with slow and fast pointers.", "Sort both halves, then merge them."],
    approaches=[approach(
        name="Merge Sort", pattern="fast-slow", time="O(n log n)", space="O(log n)",
        idea="""
        Find the middle with slow and fast pointers and cut the list in two. Sort each half the same way, then merge
        the two sorted halves by repeatedly taking the smaller front node.
        """,
        viz=viz(linked=("head", {})),
        py='''
        def sort_list(head):
            if not head or not head.next:
                return head
            slow, fast = head, head.next
            while fast and fast.next:
                slow, fast = slow.next, fast.next.next
            right = slow.next
            slow.next = None
            a, b = sort_list(head), sort_list(right)
            dummy = tail = ListNode(0)
            while a and b:
                if a.val <= b.val:
                    tail.next, a = a, a.next
                else:
                    tail.next, b = b, b.next
                tail = tail.next
            tail.next = a or b
            return dummy.next  #> Merged a sorted run starting at {ret.val}.
        ''',
        java='''
        class Solution {
            public ListNode sortList(ListNode head) {
                if (head == null || head.next == null) return head;
                ListNode slow = head, fast = head.next;
                while (fast != null && fast.next != null) { slow = slow.next; fast = fast.next.next; }
                ListNode right = slow.next;
                slow.next = null;
                ListNode a = sortList(head), b = sortList(right), dummy = new ListNode(0), tail = dummy;
                while (a != null && b != null) {
                    if (a.val <= b.val) { tail.next = a; a = a.next; } else { tail.next = b; b = b.next; }
                    tail = tail.next;
                }
                tail.next = a != null ? a : b;
                return dummy.next; //>
            }
        }
        ''',
    )],
)

problem(
    id="partition-list",
    title="Partition List",
    difficulty="Medium",
    topics=["Linked List", "Two Pointers"],
    statement="""
    Rearrange the list so every node with value less than `x` comes before every node with value ≥ `x`, keeping
    the original order within each group. Return the head.
    """,
    examples=[([[1, 4, 3, 2, 5, 2], 3], [1, 2, 2, 4, 3, 5], None), ([[2, 1], 2], [1, 2], None)],
    tests=[([[], 0], []), ([[5, 4, 3], 1], [5, 4, 3]), ([[1, 2, 3], 9], [1, 2, 3])],
    constraints=["0 ≤ nodes ≤ 200"],
    hints=["Build two lists, small and big, then join them."],
    approaches=[approach(
        name="Two Lists", pattern="two-pointers", time="O(n)", space="O(1)",
        idea="""
        Walk once, appending each node to the end of a 'small' list or a 'big' list. Join small's tail to big's head
        and end big with None.
        """,
        viz=viz(linked=("ARGS['head']", {"node": "node"})),
        py='''
        def partition(head, x):
            small = s = ListNode(0)
            big = b = ListNode(0)
            node = head
            while node:
                if node.val < x:
                    s.next = node
                    s = node  #> {node.val} < {x}: goes to the small list.
                else:
                    b.next = node
                    b = node  #> {node.val} ≥ {x}: goes to the big list.
                node = node.next
            b.next = None
            s.next = big.next
            return small.next
        ''',
        java='''
        class Solution {
            public ListNode partition(ListNode head, int x) {
                ListNode small = new ListNode(0), big = new ListNode(0), s = small, b = big;
                for (ListNode node = head; node != null; node = node.next) {
                    if (node.val < x) { s.next = node; s = node; } //>
                    else { b.next = node; b = node; } //>
                }
                b.next = null;
                s.next = big.next;
                return small.next;
            }
        }
        ''',
    )],
)

problem(
    id="reverse-list-ii",
    title="Reverse Linked List II",
    difficulty="Medium",
    topics=["Linked List"],
    statement="""
    Reverse the nodes from position `left` to position `right` (1-based, inclusive) in one pass and return the
    head.
    """,
    examples=[([[1, 2, 3, 4, 5], 2, 4], [1, 4, 3, 2, 5], None), ([[5], 1, 1], [5], None)],
    tests=[([[3, 5], 1, 2], [5, 3]), ([[1, 2, 3], 1, 3], [3, 2, 1]), ([[1, 2, 3, 4], 3, 4], [1, 2, 4, 3])],
    constraints=["1 ≤ left ≤ right ≤ n ≤ 500"],
    hints=["Stop at the node before the range.", "Repeatedly move the node after the range's first node to the front."],
    approaches=[approach(
        name="Front Insertion", pattern="linked-list", time="O(n)", space="O(1)",
        idea="""
        Walk to the node just before position left. Then, right − left times, take the node after the range's first
        node and move it to the front of the range.
        """,
        viz=viz(linked=("dummy.next", {"before": "before", "first": "first"})),
        py='''
        def reverse_between(head, left, right):
            dummy = ListNode(0, head)
            before = dummy
            for _ in range(left - 1):
                before = before.next
            first = before.next
            for _ in range(right - left):
                moved = first.next
                first.next = moved.next
                moved.next = before.next
                before.next = moved  #> Move {moved.val} to the front of the range.
            return dummy.next
        ''',
        java='''
        class Solution {
            public ListNode reverseBetween(ListNode head, int left, int right) {
                ListNode dummy = new ListNode(0, head), before = dummy;
                for (int i = 1; i < left; i++) before = before.next;
                ListNode first = before.next;
                for (int i = 0; i < right - left; i++) {
                    ListNode moved = first.next;
                    first.next = moved.next;
                    moved.next = before.next;
                    before.next = moved; //>
                }
                return dummy.next;
            }
        }
        ''',
    )],
)

problem(
    id="roman-to-integer",
    title="Roman to Integer",
    difficulty="Easy",
    topics=["String", "Math"],
    statement="""
    Convert a Roman numeral (I 1, V 5, X 10, L 50, C 100, D 500, M 1000, with subtractive pairs like IV and CM) to
    an integer.
    """,
    examples=[(["III"], 3, None), (["LVIII"], 58, None), (["MCMXCIV"], 1994, None)],
    tests=[(["IV"], 4), (["IX"], 9), (["MMMCMXCIX"], 3999), (["XL"], 40)],
    constraints=["1 ≤ value ≤ 3999"],
    hints=["A symbol smaller than the one after it is subtracted."],
    approaches=[approach(
        name="Look One Ahead", pattern="math", time="O(n)", space="O(1)",
        idea="""
        Add each symbol's value, except subtract it when the next symbol is bigger (IV, IX, XL, ...).
        """,
        viz=viz(vars=["i", "total"]),
        py='''
        def roman_to_int(s):
            v = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}
            total = 0
            for i, ch in enumerate(s):
                if i + 1 < len(s) and v[ch] < v[s[i + 1]]:
                    total -= v[ch]
                else:
                    total += v[ch]
                i = i  #> After {q(ch)}: {total}.
            return total
        ''',
        java='''
        class Solution {
            public int romanToInt(String s) {
                Map<Character, Integer> v = Map.of('I', 1, 'V', 5, 'X', 10, 'L', 50, 'C', 100, 'D', 500, 'M', 1000);
                int total = 0;
                for (int i = 0; i < s.length(); i++) {
                    int cur = v.get(s.charAt(i));
                    if (i + 1 < s.length() && cur < v.get(s.charAt(i + 1))) total -= cur; else total += cur;
                    i = i; //>
                }
                return total;
            }
        }
        ''',
    )],
)

problem(
    id="integer-to-roman",
    title="Integer to Roman",
    difficulty="Medium",
    topics=["String", "Math", "Greedy"],
    statement="""
    Convert an integer from 1 to 3999 to a Roman numeral, using subtractive pairs (IV, IX, XL, XC, CD, CM).
    """,
    examples=[([3749], "MMMDCCXLIX", None), ([58], "LVIII", None), ([1994], "MCMXCIV", None)],
    tests=[([4], "IV"), ([9], "IX"), ([3999], "MMMCMXCIX"), ([1], "I")],
    constraints=["1 ≤ num ≤ 3999"],
    hints=["Greedy: take the largest symbol (including pairs) that still fits."],
    approaches=[approach(
        name="Greedy Symbols", pattern="greedy", time="O(1)", space="O(1)",
        idea="""
        List the 13 symbols and pairs from largest to smallest. Take each one as many times as it fits.
        """,
        viz=viz(vars=["num", "out"]),
        py='''
        def int_to_roman(num):
            table = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"), (50, "L"),
                     (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
            out = ""
            for value, sym in table:
                while num >= value:
                    num -= value
                    out += sym  #> Take {sym}: {q(out)}, {num} left.
            return out
        ''',
        java='''
        class Solution {
            public String intToRoman(int num) {
                int[] values = {1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1};
                String[] syms = {"M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"};
                StringBuilder out = new StringBuilder();
                for (int i = 0; i < values.length; i++)
                    while (num >= values[i]) { num -= values[i]; out.append(syms[i]); } //>
                return out.toString();
            }
        }
        ''',
    )],
)

problem(
    id="string-to-integer",
    title="String to Integer (atoi)",
    difficulty="Medium",
    topics=["String"],
    statement="""
    Parse `s` into a 32-bit signed integer: skip leading spaces, read an optional `+` or `-`, then digits until a
    non-digit. Clamp to [−2³¹, 2³¹ − 1]. Return 0 if there are no digits.
    """,
    examples=[(["42"], 42, None), (["   -042"], -42, None), (["1337c0d3"], 1337, None), (["words 987"], 0, None)],
    tests=[(["-91283472332"], -2147483648), (["2147483648"], 2147483647), (["+-12"], 0), ([""], 0), (["  +7"], 7)],
    constraints=["0 ≤ s.length ≤ 200"],
    hints=["Clamp as you go so the number never overflows."],
    approaches=[approach(
        name="One Pass With Clamping", pattern="two-pointers", time="O(n)", space="O(1)",
        idea="""
        Move a pointer past spaces, then an optional sign, then digits. Stop early once the value passes the 32-bit
        limit and return the clamped bound.
        """,
        viz=viz(vars=["i", "sign", "num"]),
        py='''
        def my_atoi(s):
            i, n = 0, len(s)
            while i < n and s[i] == " ":
                i += 1
            sign = 1
            if i < n and s[i] in "+-":
                sign = -1 if s[i] == "-" else 1
                i += 1
            num = 0
            limit = 2 ** 31 - 1 if sign > 0 else 2 ** 31
            while i < n and s[i].isdigit():
                num = num * 10 + int(s[i])  #> Digit {s[i]}: {num}.
                if num >= limit:
                    return sign * limit
                i += 1
            return sign * num
        ''',
        java='''
        class Solution {
            public int myAtoi(String s) {
                int i = 0, n = s.length(), sign = 1;
                while (i < n && s.charAt(i) == ' ') i++;
                if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) { sign = s.charAt(i) == '-' ? -1 : 1; i++; }
                long num = 0, limit = sign > 0 ? Integer.MAX_VALUE : 2147483648L;
                while (i < n && Character.isDigit(s.charAt(i))) {
                    num = num * 10 + (s.charAt(i) - '0'); //>
                    if (num >= limit) return (int) (sign * limit);
                    i++;
                }
                return (int) (sign * num);
            }
        }
        ''',
    )],
)

problem(
    id="count-and-say",
    title="Count and Say",
    difficulty="Medium",
    topics=["String"],
    statement="""
    Term 1 is `"1"`. Each next term reads the previous one aloud in runs: `"21"` is "one 2, one 1", so the next term
    is `"1211"`. Return term `n`.
    """,
    examples=[([1], "1", None), ([4], "1211", "1 → 11 → 21 → 1211")],
    tests=[([2], "11"), ([5], "111221"), ([6], "312211")],
    constraints=["1 ≤ n ≤ 30"],
    hints=["Group equal neighbouring digits and write count then digit."],
    approaches=[approach(
        name="Run-Length Encoding", pattern="two-pointers", time="O(total length)", space="O(length)",
        idea="""
        Build each term from the previous one: scan runs of equal digits and write the run's length followed by the
        digit.
        """,
        viz=viz(vars=["term"]),
        demo=[5],
        py='''
        def count_and_say(n):
            term = "1"
            for _ in range(n - 1):
                out, i = [], 0
                while i < len(term):
                    j = i
                    while j < len(term) and term[j] == term[i]:
                        j += 1
                    out.append(str(j - i) + term[i])
                    i = j
                term = "".join(out)  #> Next term: {q(term)}.
            return term
        ''',
        java='''
        class Solution {
            public String countAndSay(int n) {
                String term = "1";
                for (int k = 1; k < n; k++) {
                    StringBuilder out = new StringBuilder();
                    for (int i = 0; i < term.length(); ) {
                        int j = i;
                        while (j < term.length() && term.charAt(j) == term.charAt(i)) j++;
                        out.append(j - i).append(term.charAt(i));
                        i = j;
                    }
                    term = out.toString(); //>
                }
                return term;
            }
        }
        ''',
    )],
)
