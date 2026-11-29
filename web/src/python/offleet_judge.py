"""Offleet's in-app Python judge. It runs inside Pyodide (CPython 3.12 compiled to WebAssembly).

It mirrors content/tools/runtime.py and the verify_python step of content/tools/build.py, so the app accepts
exactly the answers the content build verified. Every entry point takes and returns JSON strings, which keeps the
JavaScript side free of Python object proxies.
"""
from __future__ import annotations

import ast
import builtins
import copy
import io
import json
import linecache
import math
import sys
import time
import traceback
import types
from collections import deque

USER_FILE = "solution.py"
STDOUT_LIMIT = 64 * 1024


# ---------------------------------------------------------------- data types (same as runtime.py)
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

    def __repr__(self):
        return f"ListNode({self.val})"


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

    def __repr__(self):
        return f"TreeNode({self.val})"


class Node:
    """Graph node used by clone-graph style problems."""

    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []

    def __repr__(self):
        return f"Node({self.val})"


def build_list(values, cycle_pos=-1):
    nodes = [ListNode(v) for v in values]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if cycle_pos is not None and cycle_pos >= 0 and nodes:
        nodes[-1].next = nodes[cycle_pos]
    return nodes[0] if nodes else None


def list_to_py(node, limit=10000):
    out, seen = [], set()
    while node is not None and id(node) not in seen and len(out) < limit:
        seen.add(id(node))
        out.append(node.val)
        node = node.next
    return out


def build_tree(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    q, i = deque([root]), 1
    while q and i < len(values):
        node = q.popleft()
        if i < len(values) and values[i] is not None:
            node.left = TreeNode(values[i])
            q.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = TreeNode(values[i])
            q.append(node.right)
        i += 1
    return root


def tree_to_py(root):
    if root is None:
        return []
    out, q = [], deque([root])
    while q:
        n = q.popleft()
        if n is None:
            out.append(None)
            continue
        out.append(n.val)
        q.append(n.left)
        q.append(n.right)
    while out and out[-1] is None:
        out.pop()
    return out


def build_graph(adj):
    if not adj:
        return None
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, nbrs in enumerate(adj):
        nodes[i].neighbors = [nodes[j - 1] for j in nbrs]
    return nodes[0]


def graph_to_py(node):
    if node is None:
        return []
    seen, order, q = {node.val: node}, [], deque([node])
    while q:
        n = q.popleft()
        order.append(n)
        for nb in n.neighbors:
            if nb.val not in seen:
                seen[nb.val] = nb
                q.append(nb)
    order.sort(key=lambda n: n.val)
    return [[nb.val for nb in n.neighbors] for n in order]


def convert_arg(value, jtype):
    t = (jtype or "").replace(" ", "")
    if t == "ListNode":
        return build_list(value)
    if t == "TreeNode":
        return build_tree(value)
    if t == "Node":
        return build_graph(value)
    if t in ("ListNode[]", "List<ListNode>"):
        return [build_list(v) for v in value]
    return value


def build_args(args, jtypes, cycle=False):
    if cycle:
        return [build_list(args[0], cycle_pos=args[1])]
    jtypes = list(jtypes or [])
    jtypes += [""] * (len(args) - len(jtypes))
    return [convert_arg(copy.deepcopy(x), jt) for x, jt in zip(args, jtypes)]


def normalize(value):
    if isinstance(value, ListNode):
        return list_to_py(value)
    if isinstance(value, TreeNode):
        return tree_to_py(value)
    if isinstance(value, Node):
        return graph_to_py(value)
    if isinstance(value, bool) or value is None:
        return value
    if isinstance(value, float):
        if math.isinf(value) or math.isnan(value):
            return str(value)
        return round(value, 5)
    if isinstance(value, (int, str)):
        return value
    if isinstance(value, (list, tuple, deque)):
        return [normalize(v) for v in value]
    if isinstance(value, (set, frozenset)):
        return sorted((normalize(v) for v in value), key=_key)
    if isinstance(value, dict):
        return {str(k): normalize(v) for k, v in value.items()}
    return value


def _key(v):
    return json.dumps(v, sort_keys=True, default=repr)


def _deep_sort(v):
    if isinstance(v, list):
        return sorted((_deep_sort(x) for x in v), key=_key)
    return v


def compare(out, expected, mode):
    if mode in ("exact", "arg0", "ret"):
        return _eq(out, expected)
    if mode == "unordered":
        return isinstance(out, list) and sorted(out, key=_key) == sorted(expected, key=_key)
    if mode == "deep-unordered":
        return isinstance(out, list) and _deep_sort(out) == _deep_sort(expected)
    if mode == "inner-sorted":
        return (isinstance(out, list) and all(isinstance(x, list) for x in out)
                and [sorted(x, key=_key) for x in out] == [sorted(x, key=_key) for x in expected])
    if mode == "float":
        return isinstance(out, (int, float)) and not isinstance(out, bool) and abs(out - expected) < 1e-4
    raise ValueError(f"unknown compare mode {mode}")


def _eq(a, b):
    if isinstance(a, float) or isinstance(b, float):
        try:
            return abs(float(a) - float(b)) < 1e-4
        except (TypeError, ValueError):
            return False
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_eq(x, y) for x, y in zip(a, b))
    return a == b


def select_output(mode, ret, args):
    if mode == "arg0":
        return normalize(args[0])
    if mode == "arg0-prefix":
        return normalize(args[0])[:ret]
    return normalize(ret)


# ---------------------------------------------------------------- time budget
class TimeLimitExceeded(BaseException):
    """Raised inside user code when its time runs out. It derives from BaseException so `except Exception`
    in a solution can't swallow it."""


class _Budget:
    """Interrupts user code that runs past its deadline.

    Python 3.12's sys.monitoring calls us on every jump (each loop iteration) and every function start, but only
    for the user's own code objects, so library code runs at full speed.
    """

    def __init__(self):
        self.mon = getattr(sys, "monitoring", None)
        self.tool = None
        self.codes = []
        self.state = [0, 0.0, False]  # event counter, deadline, expired
        if self.mon is None:
            return
        for tool in (4, 3):
            try:
                self.mon.use_tool_id(tool, "offleet-budget")
            except ValueError:
                continue
            self.tool = tool
            break
        if self.tool is None:
            return
        st, perf = self.state, time.perf_counter

        def tick(*_args):
            n = st[0] = st[0] + 1
            if n & 1023 == 0 and perf() > st[1]:
                st[2] = True
            if st[2]:
                raise TimeLimitExceeded()

        ev = self.mon.events
        self.mon.register_callback(self.tool, ev.JUMP, tick)
        self.mon.register_callback(self.tool, ev.PY_START, tick)
        self.events = ev.JUMP | ev.PY_START

    def watch(self, code):
        self.codes = []
        stack = [code]
        while stack:
            c = stack.pop()
            self.codes.append(c)
            stack.extend(k for k in c.co_consts if isinstance(k, types.CodeType))

    def start(self, seconds):
        st = self.state
        st[0], st[1], st[2] = 0, time.perf_counter() + seconds, False
        if self.tool is not None:
            for c in self.codes:
                self.mon.set_local_events(self.tool, c, self.events)

    def stop(self):
        if self.tool is not None:
            for c in self.codes:
                self.mon.set_local_events(self.tool, c, 0)
        self.state[2] = False


_budget = _Budget()


# ---------------------------------------------------------------- stdout capture
class _Capture(io.TextIOBase):
    def __init__(self, limit=STDOUT_LIMIT):
        self.parts, self.size, self.limit, self.truncated = [], 0, limit, False

    def writable(self):
        return True

    def write(self, s):
        if not isinstance(s, str):
            raise TypeError(f"write() argument must be str, not {type(s).__name__}")
        if self.size < self.limit:
            room = self.limit - self.size
            self.parts.append(s[:room])
            self.size += min(len(s), room)
            if len(s) > room:
                self.truncated = True
        else:
            self.truncated = True
        return len(s)

    def flush(self):
        pass

    def text(self):
        out = "".join(self.parts)
        return out + "\n... output truncated" if self.truncated else out


class _Redirect:
    def __init__(self, stdin_text=""):
        self.cap = _Capture()
        self.stdin = io.StringIO(stdin_text)

    def __enter__(self):
        self.saved = sys.stdout, sys.stderr, sys.stdin
        sys.stdout = sys.stderr = self.cap
        sys.stdin = self.stdin
        return self.cap

    def __exit__(self, *exc):
        sys.stdout, sys.stderr, sys.stdin = self.saved
        return False


# ---------------------------------------------------------------- errors
def _user_frames(stack):
    return traceback.StackSummary.from_list([f for f in stack if f.filename == USER_FILE])


def _filter_tbe(tbe, seen=None):
    seen = seen if seen is not None else set()
    if tbe is None or id(tbe) in seen:
        return
    seen.add(id(tbe))
    tbe.stack = _user_frames(tbe.stack)
    _filter_tbe(tbe.__cause__, seen)
    _filter_tbe(tbe.__context__, seen)


def _error(e, kind="exception"):
    """{kind, text, line, exClass} for an exception raised by user code."""
    if isinstance(e, TimeLimitExceeded):
        tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == USER_FILE]
        line = tb[-1].lineno if tb else 0
        return {"kind": "tle", "text": "Time Limit Exceeded" + (f" (running line {line})" if line else ""), "line": line}
    tbe = traceback.TracebackException.from_exception(e, capture_locals=False)
    _filter_tbe(tbe)
    frames = list(tbe.stack)
    text = "".join(tbe.format()).rstrip("\n")
    if not frames:
        text = "".join(tbe.format_exception_only()).rstrip("\n")
    line = frames[-1].lineno if frames else 0
    if isinstance(e, RecursionError):
        kind = "recursion"
    return {"kind": kind, "text": text, "line": line or 0, "exClass": type(e).__name__}


def _syntax_diag(e):
    line = e.lineno or 1
    col = e.offset or 1
    end_line = getattr(e, "end_lineno", None) or line
    end_col = getattr(e, "end_offset", None) or col + 1
    if end_line == line and end_col <= col:
        end_col = col + 1
    msg = f"{type(e).__name__}: {e.msg}"
    return {"line": line, "col": col, "endLine": end_line, "endCol": end_col, "msg": msg, "severity": "error"}


def _load(src):
    """Compile and run the user's module. Returns (namespace, None) or (None, failure dict)."""
    linecache.cache[USER_FILE] = (len(src), None, src.splitlines(True), USER_FILE)
    try:
        code = compile(src, USER_FILE, "exec", dont_inherit=True)
    except (SyntaxError, ValueError) as e:
        if isinstance(e, SyntaxError):
            return None, {"compileError": True, "diagnostics": [_syntax_diag(e)]}
        return None, {"compileError": True, "diagnostics": [{"line": 1, "col": 1, "msg": f"ValueError: {e}", "severity": "error"}]}
    ns = {"ListNode": ListNode, "TreeNode": TreeNode, "Node": Node, "__name__": "offleet_solution",
          "__builtins__": builtins}
    _budget.watch(code)
    return ns, code


def _exec_module(ns, code, seconds, stdin_text=""):
    with _Redirect(stdin_text) as cap:
        _budget.start(seconds)
        try:
            exec(code, ns)
            err = None
        except BaseException as e:  # noqa: BLE001 - user code may raise anything, even SystemExit
            err = _error(e) if not isinstance(e, KeyboardInterrupt) else {"kind": "tle", "text": "Interrupted", "line": 0}
        finally:
            _budget.stop()
    return err, cap.text()


def _camel(name):
    head, *rest = name.split("_")
    return head + "".join(w[:1].upper() + w[1:] for w in rest)


def _resolve_entry(ns, entry, pnames):
    """Find the function to call: the reference name (or its camelCase form), a `class Solution` method, or the
    only top-level function."""
    names = [n for n in dict.fromkeys([entry, _camel(entry or "")]) if n]
    for n in names:
        fn = ns.get(n)
        if isinstance(fn, types.FunctionType):
            return fn, None
    sol = ns.get("Solution")
    if isinstance(sol, type):
        meths = [n for n, v in vars(sol).items() if not n.startswith("_") and callable(v)]
        pick = next((n for n in names if n in meths), None) or (meths[0] if len(meths) == 1 else None)
        if pick:
            try:
                inst = sol()
            except BaseException as e:  # noqa: BLE001
                return None, _error(e)
            return getattr(inst, pick), None
    funcs = [v for k, v in ns.items() if isinstance(v, types.FunctionType) and not k.startswith("_")
             and v.__code__.co_filename == USER_FILE]
    if len(funcs) == 1:
        return funcs[0], None
    sig = f"{entry}({', '.join(pnames or [])})" if entry else "your function"
    return None, {"kind": "harness", "text": f"Define a function named {sig} (or a class Solution with that method).", "line": 0}


def _jsonable(v):
    try:
        json.dumps(v)
        return v
    except (TypeError, ValueError):
        return json.loads(json.dumps(v, default=repr))


# ---------------------------------------------------------------- entry points
class _HarnessError(Exception):
    pass


def run_tests(src, spec_json, opts_json="{}", on_result=None):
    """spec: {design, entry, pnames, jtypes, jret, check, out, cycle, tests: [[args, expected?], ...]}
    on_result (optional) is called with each test's result as JSON as soon as it finishes."""
    spec, opts = json.loads(spec_json), json.loads(opts_json or "{}")
    seconds = float(opts.get("timeLimitMs", 4000)) / 1000.0
    ns, code = _load(src)
    if ns is None:
        return json.dumps({"ok": False, **code})
    tests = spec.get("tests") or []
    err, out = _exec_module(ns, code, seconds)
    if err:
        return json.dumps({"ok": False, "compileError": False, "diagnostics": [],
                           "results": [{"i": i, "pass": False, "error": err["text"], "kind": err["kind"],
                                        "line": err.get("line", 0), "stdout": out, "ms": 0,
                                        "expected": t[1] if len(t) > 1 else None} for i, t in enumerate(tests)]})
    results = []
    entry_fn, entry_err = (None, None)
    if not spec.get("design"):
        entry_fn, entry_err = _resolve_entry(ns, spec.get("entry"), spec.get("pnames"))
    for i, t in enumerate(tests):
        args = t[0]
        has_expected = len(t) > 1
        expected = t[1] if has_expected else None
        r = {"i": i, "expected": expected}
        cap = None
        t0 = time.perf_counter()
        try:
            with _Redirect() as cap:
                if spec.get("design"):
                    ops, oargs = copy.deepcopy(args)
                    cls = ns.get(ops[0])
                    if not isinstance(cls, type):
                        raise _HarnessError(f"Define a class named {ops[0]}.")
                    outs = [None]
                    _budget.start(seconds)
                    try:
                        obj = cls(*oargs[0])
                        for op, av in zip(ops[1:], oargs[1:]):
                            meth = getattr(obj, op, None)
                            if meth is None:
                                raise _HarnessError(f"class {ops[0]} has no method {op}.")
                            outs.append(normalize(meth(*av)))
                    finally:
                        _budget.stop()
                    got = outs
                    passed = compare(outs, expected, "exact") if has_expected else None
                else:
                    if entry_err:
                        raise _HarnessError(entry_err["text"])
                    conv = build_args(args, spec.get("jtypes"), spec.get("cycle", False))
                    _budget.start(seconds)
                    try:
                        ret = entry_fn(*conv)
                    finally:
                        _budget.stop()
                    got = select_output(spec.get("out", "ret"), ret, conv)
                    if got is None and spec.get("jret") in ("ListNode", "TreeNode", "Node"):
                        got = []
                    passed = compare(got, expected, spec.get("check", "exact")) if has_expected else None
            r["got"] = _jsonable(got)
            r["pass"] = passed
        except _HarnessError as e:
            r["pass"], r["error"], r["kind"], r["line"] = False, str(e), "harness", 0
        except BaseException as e:  # noqa: BLE001
            if isinstance(e, KeyboardInterrupt):
                info = {"kind": "tle", "text": "Interrupted", "line": 0}
            else:
                info = _error(e)
            r["pass"], r["error"], r["kind"], r["line"] = False, info["text"], info["kind"], info.get("line", 0)
        r["ms"] = round((time.perf_counter() - t0) * 1000)
        r["stdout"] = cap.text() if cap else ""
        results.append(r)
        if on_result is not None:
            on_result(json.dumps(r))
        if r.get("kind") == "tle" and opts.get("stopOnTle", True):
            # like an online judge: one test over the time limit ends the run
            for j in range(i + 1, len(tests)):
                sk = {"i": j, "expected": tests[j][1] if len(tests[j]) > 1 else None, "pass": False, "kind": "skipped",
                      "error": "Not run: an earlier test exceeded the time limit", "ms": 0, "stdout": ""}
                results.append(sk)
                if on_result is not None:
                    on_result(json.dumps(sk))
            break
    return json.dumps({"ok": all(x["pass"] is not False for x in results), "compileError": False,
                       "diagnostics": [], "results": results})


def run_main(src, opts_json="{}"):
    """Run a script top to bottom (the IDE's playground). Returns {compileError, diagnostics, stdout, exception, line}."""
    opts = json.loads(opts_json or "{}")
    seconds = float(opts.get("timeLimitMs", 10000)) / 1000.0
    ns, code = _load(src)
    if ns is None:
        return json.dumps(code)
    ns["__name__"] = "__main__"
    err, out = _exec_module(ns, code, seconds, opts.get("stdin", ""))
    res = {"compileError": False, "diagnostics": [], "stdout": out, "exception": None, "line": 0}
    if err and not (err.get("exClass") == "SystemExit"):
        res["exception"], res["line"], res["kind"] = err["text"], err.get("line", 0), err["kind"]
    return json.dumps(res)


def check(src):
    """Syntax check for the editor's live diagnostics."""
    try:
        compile(src, USER_FILE, "exec", dont_inherit=True, flags=ast.PyCF_ONLY_AST)
        return json.dumps([])
    except SyntaxError as e:
        return json.dumps([_syntax_diag(e)])
    except ValueError as e:
        return json.dumps([{"line": 1, "col": 1, "msg": f"ValueError: {e}", "severity": "error"}])
