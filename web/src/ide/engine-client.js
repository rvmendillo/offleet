// Talks to the engine worker. Every call has a watchdog: if the worker stops answering (an infinite loop in
// native code, a crashed Python runtime), it is terminated and a fresh one is started for the next call.

export class EngineClient {
  constructor({ workerUrl, pyodideBase, onStatus = () => {} }) {
    this.workerUrl = workerUrl;
    this.pyodideBase = pyodideBase;
    this.onStatus = onStatus;
    this.seq = 0;
    this.pending = new Map();
    this.worker = null;
    this.inline = null; // fallback: the engine running on the page
    this.mode = null;
    this.pythonReady = false;
    this.restarts = 0;
  }

  async start() {
    if (this.worker || this.inline) return this.mode;
    try {
      const w = new Worker(this.workerUrl);
      this.worker = w;
      w.onmessage = (ev) => this.receive(ev.data);
      w.onerror = (ev) => {
        ev.preventDefault?.();
        if (!this.mode) return; // startup failure is handled by the ping timeout below
        this.crash("The engine stopped unexpectedly.");
      };
      await this.raw("init", { pyodideBase: this.pyodideBase }, 8000);
      this.mode = "worker";
    } catch (e) {
      // Workers unavailable (or blocked): run the engine on the page instead
      if (this.worker) { try { this.worker.terminate(); } catch {} this.worker = null; }
      this.rejectAll("engine restarted");
      await this.startInline();
      this.mode = "inline";
    }
    return this.mode;
  }

  async startInline() {
    if (!globalThis.OffleetEngine) {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = this.workerUrl;
        s.onload = resolve;
        s.onerror = () => reject(new Error("could not load the engine"));
        document.head.appendChild(s);
      });
    }
    this.inline = globalThis.OffleetEngine;
    await this.raw("init", { pyodideBase: this.pyodideBase }, 0);
  }

  receive(m) {
    const p = this.pending.get(m.id);
    if (!p) return;
    if (m.progress !== undefined) {
      p.onProgress?.(m.progress);
      p.arm(p.progressTimeoutMs || p.timeoutMs);
      return;
    }
    this.pending.delete(m.id);
    clearTimeout(p.timer);
    if (m.ok) p.resolve(m.result);
    else {
      const err = Object.assign(new Error(m.error), { fatal: !!m.fatal });
      if (m.fatal) this.crash(null);
      p.reject(err);
    }
  }

  raw(op, args, timeoutMs, opts = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const p = { resolve, reject, onProgress: opts.onProgress, timeoutMs, progressTimeoutMs: opts.progressTimeoutMs, timer: null };
      p.arm = (ms) => {
        clearTimeout(p.timer);
        if (ms && this.worker) p.timer = setTimeout(() => this.timeout(id), ms);
      };
      this.pending.set(id, p);
      p.arm(timeoutMs);
      const msg = { id, op, args };
      if (this.worker) this.worker.postMessage(msg);
      else if (this.inline) {
        // yield to the page first so the UI can paint "Running…"
        setTimeout(() => this.inline.handle(msg, (m) => this.receive(m)), 16);
      } else reject(new Error("engine not started"));
    });
  }

  async call(op, args = {}, opts = {}) {
    await this.start();
    if (op.startsWith("py.") && op !== "py.load" && !this.pythonReady) await this.loadPython();
    return this.raw(op, args, opts.timeoutMs ?? 15000, opts);
  }

  async loadPython() {
    if (this.pythonReady) return;
    if (!this.pyLoading) {
      this.onStatus({ python: "loading" });
      this.pyLoading = this.raw("py.load", {}, 90000)
        .then((r) => { this.pythonReady = true; this.onStatus({ python: "ready", version: r.version }); return r; })
        .catch((e) => { this.onStatus({ python: "failed", error: e.message }); throw e; })
        .finally(() => { this.pyLoading = null; });
    }
    return this.pyLoading;
  }

  timeout(id) {
    const p = this.pending.get(id);
    if (!p) return;
    this.pending.delete(id);
    p.reject(Object.assign(new Error("The program stopped responding and was stopped."), { timeout: true }));
    this.crash(null);
  }

  /** Throw away the worker; the next call starts a fresh one. */
  crash(message) {
    this.restarts++;
    if (this.worker) { try { this.worker.terminate(); } catch {} }
    this.worker = null;
    this.mode = null;
    this.pythonReady = false;
    this.rejectAll(message || "The engine was restarted.");
    this.onStatus({ restarted: true, python: "unloaded" });
  }

  rejectAll(message) {
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(Object.assign(new Error(message), { restarted: true }));
      this.pending.delete(id);
    }
  }
}
