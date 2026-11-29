// EngineClient: worker start, sharing one start between callers, and moving to the page when the worker can't
// load Python (some Android WebViews don't route a worker's requests to the app's asset handler).
import { EngineClient } from "../src/ide/engine-client.js";

let failures = 0;
const check = (name, cond, extra = "") => { if (!cond) { failures++; console.log("FAIL", name, extra); } else console.log("ok  ", name); };

// the page fallback: engine-worker.js loaded as a script registers self.OffleetEngine
let inline = { loads: 0, fail: false };
globalThis.document = {
  createElement: () => ({}),
  head: {
    appendChild(s) {
      globalThis.OffleetEngine = {
        handle(msg, reply) {
          if (msg.op === "py.load") {
            inline.loads++;
            reply(inline.fail ? { id: msg.id, ok: false, error: "inline load failed" } : { id: msg.id, ok: true, result: { version: "3.12.7" } });
          } else reply({ id: msg.id, ok: true, result: { worker: false } });
        },
      };
      setTimeout(() => s.onload(), 0);
    },
  },
};

class FakeWorker {
  constructor() { FakeWorker.created++; this.terminated = false; }
  postMessage(msg) {
    setTimeout(() => {
      if (this.terminated) return;
      let reply = { id: msg.id, ok: true, result: { worker: true } };
      if (msg.op === "py.load") reply = FakeWorker.pythonWorks ? { id: msg.id, ok: true, result: { version: "3.12.7" } }
        : { id: msg.id, ok: false, error: "NetworkError: Failed to execute 'importScripts'" };
      this.onmessage({ data: reply });
    }, 2);
  }
  terminate() { this.terminated = true; }
}
globalThis.Worker = FakeWorker;

function reset(pythonWorks) {
  FakeWorker.created = 0;
  FakeWorker.pythonWorks = pythonWorks;
  inline = { loads: 0, fail: false };
  delete globalThis.OffleetEngine;
}

// 1. a worker that loads Python stays a worker
reset(true);
{
  const statuses = [];
  const c = new EngineClient({ workerUrl: "engine-worker.js", pyodideBase: "pyodide/", onStatus: (s) => statuses.push(s.python) });
  const [a, b] = await Promise.all([c.start(), c.start()]);
  check("concurrent starts share one worker", FakeWorker.created === 1 && a === "worker" && b === "worker", `created=${FakeWorker.created}`);
  await c.loadPython();
  check("python in the worker", c.mode === "worker" && c.pythonReady && inline.loads === 0);
  check("status loading then ready", statuses.join(",") === "loading,ready", statuses.join(","));
}

// 2. a worker that can't load Python moves the engine to the page, transparently
reset(false);
{
  const statuses = [];
  const c = new EngineClient({ workerUrl: "engine-worker.js", pyodideBase: "pyodide/", onStatus: (s) => statuses.push(s.python) });
  c.start();
  const r = await c.loadPython(); // called while the worker is still starting, like the IDE does on open
  check("python loads on the page", c.mode === "inline" && c.pythonReady && inline.loads === 1 && r.version === "3.12.7", `mode=${c.mode}`);
  check("only one worker was tried", FakeWorker.created === 1, `created=${FakeWorker.created}`);
  check("status loading then ready (no failure shown)", statuses.join(",") === "loading,ready", statuses.join(","));
  const again = await c.call("java.run", {});
  check("later calls run on the page", c.mode === "inline" && again.worker === false);
}

// 3. when the page can't load it either, the failure is reported once
reset(false);
{
  const statuses = [];
  const c = new EngineClient({ workerUrl: "engine-worker.js", pyodideBase: "pyodide/", onStatus: (s) => statuses.push(s.python) });
  inline.fail = true;
  let err = null;
  try { await c.loadPython(); } catch (e) { err = e; }
  check("load failure surfaces", err && /inline load failed/.test(err.message), err && err.message);
  check("status loading then failed", statuses.join(",") === "loading,failed", statuses.join(","));
}

// 4. no Worker support at all: straight to the page
reset(true);
{
  const saved = globalThis.Worker;
  globalThis.Worker = class { constructor() { throw new Error("workers disabled"); } };
  const c = new EngineClient({ workerUrl: "engine-worker.js", pyodideBase: "pyodide/" });
  await c.loadPython();
  check("no workers: python on the page", c.mode === "inline" && c.pythonReady);
  globalThis.Worker = saved;
}

console.log(failures ? `engine client cases: ${failures} failed` : "engine client cases: all passed");
process.exit(failures ? 1 : 0);
