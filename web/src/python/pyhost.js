// Hosts the Python judge inside a Pyodide instance. Used by the engine worker and by the Node tests.
// `load` is Pyodide's loadPyodide; `judgeSource` is the text of offleet_judge.py.

export async function startPython(load, judgeSource, options = {}) {
  const py = await load({ ...options, stdout: () => {}, stderr: () => {} });
  py.FS.writeFile("/home/pyodide/offleet_judge.py", judgeSource);
  py.runPython("import sys\nsys.path.insert(0, '/home/pyodide')\nimport offleet_judge");
  const judge = py.pyimport("offleet_judge");
  const call = (name, ...args) => {
    const fn = judge[name];
    try { return JSON.parse(fn(...args)); } finally { fn.destroy(); }
  };
  return {
    pyodide: py,
    version: py.runPython("import sys; sys.version.split()[0]"),
    runTests: (src, spec, opts = {}, onResult = null) => call("run_tests", src, JSON.stringify(spec), JSON.stringify(opts), onResult ? (j) => onResult(JSON.parse(j)) : null),
    runMain: (src, opts = {}) => call("run_main", src, JSON.stringify(opts)),
    check: (src) => call("check", src),
  };
}
