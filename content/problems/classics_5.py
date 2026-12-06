"""Classic interview problems, batch 5: binary trees (original statements and tests).
TreeNode has val, left, right; trees are given in level order with None for missing children."""
from dsl import problem, approach, viz

T = "ARGS['root']"

problem(
    id="inorder-traversal",
    title="Binary Tree Inorder Traversal",
    difficulty="Easy",
    topics=["Tree", "Stack"],
    statement="""
    Return the values of a binary tree in inorder: left subtree, then the node, then the right subtree. Use a loop
    with an explicit stack rather than recursion.
    """,
    examples=[([[1, None, 2, 3]], [1, 3, 2], None), ([[]], [], None)],
    tests=[([[1]], [1]), ([[4, 2, 6, 1, 3, 5, 7]], [1, 2, 3, 4, 5, 6, 7])],
    constraints=["0 ≤ number of nodes ≤ 100"],
    hints=["Go left as far as you can, pushing nodes.", "Pop, record, then move to the right child."],
    approaches=[approach(
        name="Iterative Stack", pattern="stack", time="O(n)", space="O(h)",
        idea="""
        Push nodes while walking left. When you can't go further, pop the latest node: its left side is done, so
        record it and continue from its right child.
        """,
        viz=viz(tree=(T, {"node": "node"}), out="res"),
        py='''
        def inorder(root):
            res, stack, node = [], [], root
            while node or stack:
                while node:
                    stack.append(node)
                    node = node.left
                node = stack.pop()
                res.append(node.val)  #> Visit {node.val}; inorder so far {res}.
                node = node.right
            return res
        ''',
        java='''
        class Solution {
            public List<Integer> inorder(TreeNode root) {
                List<Integer> res = new ArrayList<>();
                Deque<TreeNode> stack = new ArrayDeque<>();
                TreeNode node = root;
                while (node != null || !stack.isEmpty()) {
                    while (node != null) { stack.push(node); node = node.left; }
                    node = stack.pop();
                    res.add(node.val); //>
                    node = node.right;
                }
                return res;
            }
        }
        ''',
    )],
)

problem(
    id="min-depth",
    title="Minimum Depth of Binary Tree",
    difficulty="Easy",
    topics=["Tree", "BFS"],
    statement="""
    Return the number of nodes on the shortest path from the root down to a leaf (a node with no children). An
    empty tree has depth 0.
    """,
    examples=[([[3, 9, 20, None, None, 15, 7]], 2, None), ([[2, None, 3, None, 4, None, 5, None, 6]], 5, None)],
    tests=[([[]], 0), ([[1]], 1), ([[1, 2]], 2)],
    constraints=["0 ≤ number of nodes ≤ 10^5"],
    hints=["Breadth-first search finds the shallowest leaf first."],
    approaches=[approach(
        name="BFS Level by Level", pattern="tree", time="O(n)", space="O(n)",
        idea="""
        Visit the tree level by level. The first node you meet with no children is the closest leaf, so its level is
        the answer.
        """,
        viz=viz(tree=(T, {"node": "node"}), vars=["depth"]),
        py='''
        from collections import deque

        def min_depth(root):
            if not root:
                return 0
            q, depth = deque([root]), 1
            while q:
                for _ in range(len(q)):
                    node = q.popleft()  #> Look at {node.val} on level {depth}.
                    if not node.left and not node.right:
                        return depth  #> {node.val} is a leaf at depth {depth}: the closest one.
                    q.extend(c for c in (node.left, node.right) if c)
                depth += 1
            return depth
        ''',
        java='''
        class Solution {
            public int minDepth(TreeNode root) {
                if (root == null) return 0;
                Deque<TreeNode> q = new ArrayDeque<>();
                q.add(root);
                for (int depth = 1; ; depth++) {
                    for (int n = q.size(); n > 0; n--) {
                        TreeNode node = q.poll();
                        if (node.left == null && node.right == null) return depth; //>
                        if (node.left != null) q.add(node.left);
                        if (node.right != null) q.add(node.right);
                    }
                }
            }
        }
        ''',
    )],
)

problem(
    id="zigzag-level-order",
    title="Binary Tree Zigzag Level Order Traversal",
    difficulty="Medium",
    topics=["Tree", "BFS"],
    statement="""
    Return the node values level by level, reading the first level left to right, the next right to left, and so
    on, alternating.
    """,
    examples=[([[3, 9, 20, None, None, 15, 7]], [[3], [20, 9], [15, 7]], None), ([[1]], [[1]], None)],
    tests=[([[]], []), ([[1, 2, 3, 4, None, None, 5]], [[1], [3, 2], [4, 5]])],
    constraints=["0 ≤ number of nodes ≤ 2000"],
    hints=["Do a normal level-order pass and reverse every second level."],
    approaches=[approach(
        name="BFS, Reverse Odd Levels", pattern="tree", time="O(n)", space="O(n)",
        idea="""
        Collect each level with a queue as usual. Before saving a level, reverse it if its index is odd.
        """,
        viz=viz(tree=(T, {}), out="res"),
        py='''
        from collections import deque

        def zigzag(root):
            res, q = [], deque([root] if root else [])
            while q:
                level = []
                for _ in range(len(q)):
                    node = q.popleft()
                    level.append(node.val)
                    q.extend(c for c in (node.left, node.right) if c)
                res.append(level[::-1] if len(res) % 2 else level)  #> Level {len(res) - 1}: {res[-1]}.
            return res
        ''',
        java='''
        class Solution {
            public List<List<Integer>> zigzag(TreeNode root) {
                List<List<Integer>> res = new ArrayList<>();
                Deque<TreeNode> q = new ArrayDeque<>();
                if (root != null) q.add(root);
                while (!q.isEmpty()) {
                    List<Integer> level = new ArrayList<>();
                    for (int n = q.size(); n > 0; n--) {
                        TreeNode node = q.poll();
                        level.add(node.val);
                        if (node.left != null) q.add(node.left);
                        if (node.right != null) q.add(node.right);
                    }
                    if (res.size() % 2 == 1) Collections.reverse(level);
                    res.add(level); //>
                }
                return res;
            }
        }
        ''',
    )],
)

problem(
    id="sum-left-leaves",
    title="Sum of Left Leaves",
    difficulty="Easy",
    topics=["Tree", "DFS"],
    statement="""
    Return the sum of every leaf that is the left child of its parent.
    """,
    examples=[([[3, 9, 20, None, None, 15, 7]], 24, "9 + 15"), ([[1]], 0, None)],
    tests=[([[]], 0), ([[1, 2, 3, 4, 5]], 4), ([[1, None, 2]], 0)],
    constraints=["0 ≤ number of nodes ≤ 1000"],
    hints=["Tell each recursive call whether it's a left child."],
    approaches=[approach(
        name="DFS With a Left Flag", pattern="tree", time="O(n)", space="O(h)",
        idea="""
        Walk the tree passing along whether the node is a left child. A leaf that is a left child adds its value.
        """,
        viz=viz(tree=(T, {"node": "node"})),
        py='''
        def sum_left_leaves(root):
            def walk(node, is_left):
                if not node:
                    return 0
                if not node.left and not node.right:
                    return node.val if is_left else 0  #> Leaf {node.val} is a {'left' if is_left else 'right'} child: adds {ret}.
                return walk(node.left, True) + walk(node.right, False)
            return walk(root, False)
        ''',
        java='''
        class Solution {
            public int sumLeftLeaves(TreeNode root) { return walk(root, false); }

            private int walk(TreeNode node, boolean isLeft) {
                if (node == null) return 0;
                if (node.left == null && node.right == null) return isLeft ? node.val : 0; //>
                return walk(node.left, true) + walk(node.right, false);
            }
        }
        ''',
    )],
)

problem(
    id="path-sum-ii",
    title="Path Sum II",
    difficulty="Medium",
    topics=["Tree", "Backtracking"],
    statement="""
    Return every root-to-leaf path whose values add up to `target`, each as the list of values from root to leaf.
    """,
    examples=[([[5, 4, 8, 11, None, 13, 4, 7, 2, None, None, 5, 1], 22], [[5, 4, 11, 2], [5, 8, 4, 5]], None),
              ([[1, 2, 3], 5], [], None)],
    tests=[([[], 0], []), ([[1, 2], 3], [[1, 2]]), ([[-2, None, -3], -5], [[-2, -3]])],
    check="unordered",
    constraints=["0 ≤ number of nodes ≤ 5000"],
    hints=["Carry the current path and the remaining sum down.", "Undo the last step when you return."],
    approaches=[approach(
        name="DFS + Backtracking", pattern="backtracking", time="O(n²)", space="O(h)",
        idea="""
        Walk down, adding each node to the path and subtracting its value from what's left. At a leaf with nothing
        left, save a copy of the path. Remove the node when you go back up.
        """,
        viz=viz(tree=(T, {"node": "node"}), out=("path", "path")),
        py='''
        def path_sum(root, target):
            res, path = [], []

            def walk(node, left):
                if not node:
                    return
                path.append(node.val)
                left -= node.val
                if not node.left and not node.right and left == 0:
                    res.append(path[:])  #> {path} adds up to the target.
                walk(node.left, left)
                walk(node.right, left)
                path.pop()

            walk(root, target)
            return res
        ''',
        java='''
        class Solution {
            public List<List<Integer>> pathSum(TreeNode root, int target) {
                List<List<Integer>> res = new ArrayList<>();
                walk(root, target, new ArrayList<>(), res);
                return res;
            }

            private void walk(TreeNode node, int left, List<Integer> path, List<List<Integer>> res) {
                if (node == null) return;
                path.add(node.val);
                left -= node.val;
                if (node.left == null && node.right == null && left == 0) res.add(new ArrayList<>(path)); //>
                walk(node.left, left, path, res);
                walk(node.right, left, path, res);
                path.remove(path.size() - 1);
            }
        }
        ''',
    )],
)

problem(
    id="subtree-of-another",
    title="Subtree of Another Tree",
    difficulty="Easy",
    topics=["Tree", "DFS"],
    statement="""
    Return whether `sub` appears inside `root` as a whole subtree: some node of `root` together with all its
    descendants has exactly the same shape and values as `sub`.
    """,
    examples=[([[3, 4, 5, 1, 2], [4, 1, 2]], True, None), ([[3, 4, 5, 1, 2, None, None, None, None, 0], [4, 1, 2]], False, None)],
    tests=[([[1, 1], [1]], True), ([[1], [2]], False), ([[1, 2, 3], [1, 2]], False)],
    constraints=["1 ≤ nodes ≤ 2000"],
    hints=["At every node, ask: is the tree starting here identical to sub?"],
    approaches=[approach(
        name="Compare at Every Node", pattern="tree", time="O(m · n)", space="O(h)",
        idea="""
        Two trees are the same when their roots match and both pairs of children are the same. Try that comparison at
        every node of the big tree.
        """,
        viz=viz(tree=(T, {"node": "root"})),
        py='''
        def is_subtree(root, sub):
            def same(a, b):
                if not a or not b:
                    return a is b
                return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)

            if not root:
                return False
            if same(root, sub):  #>^ Does the tree starting at {root.val} match sub?
                return True  #> The tree at {root.val} matches sub exactly.
            return is_subtree(root.left, sub) or is_subtree(root.right, sub)
        ''',
        java='''
        class Solution {
            public boolean isSubtree(TreeNode root, TreeNode sub) {
                if (root == null) return false;
                if (same(root, sub)) return true; //>
                return isSubtree(root.left, sub) || isSubtree(root.right, sub);
            }

            private boolean same(TreeNode a, TreeNode b) {
                if (a == null || b == null) return a == b;
                return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
            }
        }
        ''',
    )],
)

problem(
    id="merge-two-trees",
    title="Merge Two Binary Trees",
    difficulty="Easy",
    topics=["Tree", "DFS"],
    statement="""
    Overlay `a` on `b`: where both trees have a node, the merged node's value is their sum; where only one has a
    node, use it as is. Return the merged tree.
    """,
    examples=[([[1, 3, 2, 5], [2, 1, 3, None, 4, None, 7]], [3, 4, 5, 5, 4, None, 7], None), ([[1], [1, 2]], [2, 2], None)],
    tests=[([[], []], []), ([[], [1]], [1]), ([[1, 2], []], [1, 2])],
    constraints=["0 ≤ nodes in each tree ≤ 2000"],
    hints=["Merge the roots, then merge left with left and right with right."],
    approaches=[approach(
        name="Recursive Overlay", pattern="tree", time="O(min(m, n))", space="O(h)",
        idea="""
        If one tree is missing here, the other one is the answer for this spot. Otherwise add the values and merge the
        children pairwise.
        """,
        viz=viz(tree=("ARGS['a']", {"node": "a"})),
        py='''
        def merge_trees(a, b):
            if not a or not b:
                return a or b
            a.val += b.val  #> Both trees have a node here: the sum is {a.val}.
            a.left = merge_trees(a.left, b.left)
            a.right = merge_trees(a.right, b.right)
            return a
        ''',
        java='''
        class Solution {
            public TreeNode mergeTrees(TreeNode a, TreeNode b) {
                if (a == null || b == null) return a != null ? a : b;
                a.val += b.val; //>
                a.left = mergeTrees(a.left, b.left);
                a.right = mergeTrees(a.right, b.right);
                return a;
            }
        }
        ''',
    )],
)

problem(
    id="bst-insert",
    title="Insert into a Binary Search Tree",
    difficulty="Medium",
    topics=["Tree", "Binary Search Tree"],
    statement="""
    Insert `value` (not already present) into the binary search tree and return its root. Add it as a new leaf
    where a search for it would end.
    """,
    examples=[([[4, 2, 7, 1, 3], 5], [4, 2, 7, 1, 3, 5], None), ([[], 5], [5], None)],
    tests=[([[40, 20, 60, 10, 30, 50, 70], 25], [40, 20, 60, 10, 30, 50, 70, None, None, 25])],
    constraints=["0 ≤ nodes ≤ 10^4"],
    hints=["Go left when the value is smaller, right when bigger, until you find an empty spot."],
    approaches=[approach(
        name="Walk to the Empty Spot", pattern="binary-search", time="O(h)", space="O(1)",
        idea="""
        Follow the search path: smaller goes left, bigger goes right. The first missing child on that path is where
        the new leaf belongs.
        """,
        viz=viz(tree=(T, {"at": "node"})),
        py='''
        def bst_insert(root, value):
            if not root:
                return TreeNode(value)
            node = root
            while True:
                if value < node.val:
                    if not node.left:
                        node.left = TreeNode(value)  #> {value} < {node.val} and the left spot is free: insert here.
                        return root
                    node = node.left  #> Go left to {node.val}.
                else:
                    if not node.right:
                        node.right = TreeNode(value)  #> {value} > {node.val} and the right spot is free: insert here.
                        return root
                    node = node.right  #> Go right to {node.val}.
        ''',
        java='''
        class Solution {
            public TreeNode bstInsert(TreeNode root, int value) {
                if (root == null) return new TreeNode(value);
                TreeNode node = root;
                while (true) {
                    if (value < node.val) {
                        if (node.left == null) { node.left = new TreeNode(value); return root; } //>
                        node = node.left;
                    } else {
                        if (node.right == null) { node.right = new TreeNode(value); return root; } //>
                        node = node.right;
                    }
                }
            }
        }
        ''',
    )],
)
