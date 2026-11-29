// Generates src/ide/pydata.json: names, signatures and one-line docs for Python completion, taken from the
// exact CPython that ships in the app (Pyodide). Run after changing the Pyodide version: node tools/gen_pydata.mjs
import fs from "fs";
import path from "path";

const dir = path.resolve(new URL("../node_modules/pyodide/", import.meta.url).pathname);
const { loadPyodide } = await import(path.join(dir, "pyodide.mjs"));
const py = await loadPyodide({ indexURL: dir + "/" });
const out = py.runPython(String.raw`
import builtins, inspect, json, keyword, importlib, types

def sig(obj, name):
    try:
        s = str(inspect.signature(obj))
    except (TypeError, ValueError):
        doc = (getattr(obj, "__doc__", None) or "").strip().split("\n")[0]
        s = doc[len(name):] if doc.startswith(name + "(") else "(...)" if callable(obj) else ""
        if " -> " in s:
            s = s.split(" -> ")[0]
    s = s.replace("(self, ", "(").replace("(self)", "()").replace("(cls, ", "(")
    s = s.replace("(/, ", "(").replace("(/)", "()").replace(", /)", ")").replace(", /,", ",")
    return s if len(s) < 120 else s[:117] + "...)"

def doc1(obj):
    d = (inspect.getdoc(obj) or "").strip().split("\n\n")[0].replace("\n", " ")
    return d[:160]

def kind(obj):
    if isinstance(obj, type):
        return "class"
    if callable(obj):
        return "function"
    if isinstance(obj, types.ModuleType):
        return "module"
    return "constant"

def members(obj, public_only=True):
    res = {}
    for n in dir(obj):
        if public_only and n.startswith("_") and n not in ("__init__",):
            continue
        try:
            v = getattr(obj, n)
        except Exception:
            continue
        k = kind(v)
        if isinstance(obj, type) and callable(v) and not isinstance(v, type):
            k = "method"
        res[n] = {"k": k, "s": sig(v, n) if callable(v) else "", "d": doc1(v) if callable(v) or isinstance(v, type) else ""}
        if k == "constant":
            res[n]["t"] = type(v).__name__
    return res

data = {"keywords": keyword.kwlist + ["self", "cls"], "builtins": {}, "types": {}, "modules": {}}
for n in dir(builtins):
    if n.startswith("_"):
        continue
    v = getattr(builtins, n)
    if isinstance(v, type) and issubclass(v, BaseException) and n not in ("Exception", "ValueError", "KeyError", "IndexError", "TypeError", "StopIteration", "ZeroDivisionError", "RuntimeError", "NotImplementedError", "AssertionError", "RecursionError"):
        continue
    data["builtins"][n] = {"k": kind(v), "s": sig(v, n) if callable(v) else "", "d": doc1(v)}

import collections, heapq
for tname, t in [("str", str), ("list", list), ("dict", dict), ("set", set), ("frozenset", frozenset), ("tuple", tuple),
                 ("int", int), ("float", float), ("bool", bool), ("bytes", bytes),
                 ("deque", collections.deque), ("Counter", collections.Counter), ("defaultdict", collections.defaultdict),
                 ("OrderedDict", collections.OrderedDict)]:
    data["types"][tname] = members(t)

for m in ["collections", "heapq", "bisect", "math", "itertools", "functools", "string", "re", "random", "statistics",
          "operator", "typing", "sys", "copy", "json", "dataclasses", "enum", "fractions", "decimal", "array", "time"]:
    try:
        mod = importlib.import_module(m)
    except Exception:
        continue
    mem = members(mod)
    if m == "typing":
        mem = {k: v for k, v in mem.items() if k[:1].isupper()}
    if m == "sys":
        keep = {"setrecursionlimit", "getrecursionlimit", "maxsize", "stdin", "stdout", "stderr", "argv", "exit", "version", "float_info", "intern", "getsizeof"}
        mem = {k: v for k, v in mem.items() if k in keep}
    data["modules"][m] = mem
json.dumps(data, separators=(",", ":"))
`);
const target = new URL("../src/ide/pydata.json", import.meta.url).pathname;
fs.writeFileSync(target, out + "\n");
console.log("wrote", target, (out.length / 1024).toFixed(0) + " KB");
