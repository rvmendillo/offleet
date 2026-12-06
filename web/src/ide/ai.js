// AI assistant for the editor: Ask, Plan and Code (prompt-based "vibe coding") modes, quick actions for
// boilerplate, refactoring, explaining and tests, and BMAD Method roles (analyst, PM, architect, dev, QA).
// Runs on Claude with the user's own API key (the app stores it in the Keychain and passes it in);
// the rest of the editor keeps working offline without it.
import Anthropic from "@anthropic-ai/sdk";

export const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (best for code)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (faster)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest)" },
  // optional on-device models (downloaded inside the app, run offline through WebGPU)
  { id: "local:Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", label: "On device: Qwen2.5 Coder 1.5B (~1 GB)", local: true },
  { id: "local:Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC", label: "On device: Qwen2.5 Coder 0.5B (~0.4 GB)", local: true },
  { id: "local:Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC", label: "On device: Qwen2.5 Coder 3B (~2 GB)", local: true },
];

// iOS runs on-device models natively (Apple MLX on Metal); the page talks to it through the app bridge.
const nativeHost = () => typeof window !== "undefined" && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cc;
const pending = new Map();
let reqSeq = 0;
function nativeCall(msg, onEvent) {
  const reqId = ++reqSeq;
  return new Promise((resolve, reject) => {
    pending.set(reqId, { resolve, reject, onEvent });
    window.webkit.messageHandlers.cc.postMessage({ type: "local-llm", reqId, ...msg });
  });
}
/** Called by the app with { reqId, progress | text | done | error }. */
export function nativeReply(m) {
  const p = pending.get(m.reqId);
  if (!p) return;
  if (m.error) { pending.delete(m.reqId); p.reject(new Error(m.error)); return; }
  if (p.onEvent && !m.done) p.onEvent(m);
  if (m.done) { pending.delete(m.reqId); p.resolve(m); }
}
const NATIVE_RUNTIME = {
  supported: () => null,
  isDownloaded: async (id) => (await nativeCall({ op: "status", id: "local:" + id })).downloaded,
  remove: (id) => nativeCall({ op: "delete", id: "local:" + id }),
  load: (id, onProgress) => nativeCall({ op: "download", id: "local:" + id }, (e) => onProgress && e.progress !== undefined && onProgress({ progress: e.progress })),
  async chat(id, system, messages, onText, signal) {
    const prompt = messages.map((m) => (m.role === "user" ? "" : "Previous answer:\n") + (typeof m.content === "string" ? m.content : "")).join("\n\n");
    if (signal) signal.addEventListener("abort", () => window.webkit.messageHandlers.cc.postMessage({ type: "local-llm", op: "stop" }));
    const r = await nativeCall({ op: "chat", id: "local:" + id, system, prompt }, (e) => e.text !== undefined && onText(e.text));
    return r.text || "";
  },
};

let localLib = null;
/** On-device runtime: native MLX inside the iOS app, WebLLM (WebGPU) elsewhere. */
export function localRuntime() {
  if (nativeHost()) return Promise.resolve(NATIVE_RUNTIME);
  if (!localLib) {
    localLib = new Promise((resolve, reject) => {
      if (globalThis.CCLocalLLM) return resolve(globalThis.CCLocalLLM);
      const s = document.createElement("script");
      s.src = "local-llm.js";
      s.onload = () => resolve(globalThis.CCLocalLLM);
      s.onerror = () => { localLib = null; reject(new Error("could not load the on-device runtime")); };
      document.head.appendChild(s);
    });
  }
  return localLib;
}

// Roles from the BMAD Method (github.com/bmad-code-org/BMAD-METHOD, MIT), condensed for a phone-sized chat.
export const ROLES = {
  dev: { label: "Developer", prompt: "Act as the BMAD Developer (Amelia): implement exactly what is asked, test-first in spirit, minimal and correct code, no scope creep." },
  architect: { label: "Architect", prompt: "Act as the BMAD Architect (Winston): weigh trade-offs, pick data structures and complexity deliberately, explain the design before code." },
  analyst: { label: "Analyst", prompt: "Act as the BMAD Analyst (Mary): clarify the problem, list assumptions, edge cases and constraints before any solution." },
  pm: { label: "Product Manager", prompt: "Act as the BMAD Product Manager (John): turn the request into a crisp goal, acceptance criteria and a small, ordered plan." },
  qa: { label: "QA", prompt: "Act as the BMAD Test Architect (Murat): find failure modes, write focused test cases (inputs and expected outputs), check edge cases and complexity." },
};

export const MODES = {
  ask: "Answer the question about the code. Be concise. Use short code snippets only when they help.",
  plan: "Plan mode: do NOT write the final code. Produce a short numbered implementation plan (approach, data structures, complexity, edge cases, steps). The user will approve it before coding.",
  code: "Code mode: return the COMPLETE updated file in one fenced code block in the editor's language, followed by at most three bullet points describing the change. Keep the existing class and method signatures the judge expects.",
};

export const ACTIONS = {
  boilerplate: { mode: "code", label: "Generate boilerplate", prompt: "Fill in idiomatic boilerplate for this file (imports, class/method skeleton with TODOs, a main or helper where it helps). Keep the required signature." },
  refactor: { mode: "code", label: "Refactor", prompt: "Refactor for readability and performance without changing behaviour: better names, smaller functions, remove duplication. Keep the required signature." },
  explain: { mode: "ask", label: "Explain", prompt: "Explain what this code does, its time and space complexity, and any bugs you see." },
  tests: { mode: "ask", label: "Write tests", prompt: "List 6 focused test cases (input → expected output) that cover normal and edge cases for this code." },
  fix: { mode: "code", label: "Fix errors", prompt: "Fix the bugs and compile errors in this code so the tests pass. Keep the required signature." },
};

const SYSTEM = [
  "You are the coding assistant inside ComputerCyantist, an IntelliJ-style mobile IDE for coding-interview practice.",
  "The user writes Java or Python solutions that a judge runs against hidden tests; keep the class and method names the judge calls.",
  "Prefer sliding window and two pointers when they give the optimal solution. Be direct and correct.",
].join(" ");

/** Pulls the last fenced code block out of a reply. */
export function extractCode(text) {
  const blocks = [...text.matchAll(/```[\w+-]*\n([\s\S]*?)```/g)];
  return blocks.length ? blocks[blocks.length - 1][1].replace(/\s+$/, "") + "\n" : null;
}

export class Assistant {
  constructor() {
    this.key = "";
    this.model = MODELS[0].id;
    this.client = null;
    this.history = []; // user/assistant turns of the current conversation
    this.abort = null;
  }

  configure({ key, model } = {}) {
    if (typeof key === "string" && key !== this.key) { this.key = key.trim(); this.client = null; }
    if (model && MODELS.some((m) => m.id === model)) this.model = model;
  }

  get isLocal() { return this.model.startsWith("local:"); }

  get localId() { return this.model.slice("local:".length); }

  get ready() { return this.isLocal || !!this.key; }

  reset() { this.history = []; }

  stop() { if (this.abort) this.abort.abort(); }

  /**
   * Streams a reply. ctx: { mode, role, language, code, selection, problem, prompt }.
   * onText(fullTextSoFar) is called as text arrives; resolves with the final text.
   */
  async send(ctx, onText) {
    if (this.isLocal) return this.sendLocal(ctx, onText);
    if (!this.key) throw new Error("Add your Claude API key in Settings → AI assistant.");
    if (!this.client) this.client = new Anthropic({ apiKey: this.key, dangerouslyAllowBrowser: true });
    const parts = [];
    if (ctx.problem) parts.push(`Problem: ${ctx.problem.title}\n${ctx.problem.statement || ""}`);
    parts.push(`Language: ${ctx.language}`);
    parts.push("Current file:\n```" + ctx.language + "\n" + ctx.code + "\n```");
    if (ctx.selection) parts.push("Selected text (focus on this):\n```" + ctx.language + "\n" + ctx.selection + "\n```");
    parts.push(`Request: ${ctx.prompt}`);
    const user = { role: "user", content: parts.join("\n\n") };
    const system = [SYSTEM, MODES[ctx.mode] || MODES.ask, (ROLES[ctx.role] || ROLES.dev).prompt].join("\n\n");
    this.abort = new AbortController();
    const stream = this.client.beta.messages.stream({
      model: this.model,
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      output_config: { effort: ctx.mode === "ask" ? "medium" : "high" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [...this.history, user],
    }, { signal: this.abort.signal });
    let text = "";
    stream.on("text", (delta) => { text += delta; onText(text); });
    const final = await stream.finalMessage();
    this.abort = null;
    if (final.stop_reason === "refusal") throw new Error("Claude declined this request.");
    this.history.push(user, { role: "assistant", content: final.content });
    if (this.history.length > 12) this.history = this.history.slice(-12);
    return text;
  }

  async sendLocal(ctx, onText) {
    const rt = await localRuntime();
    const parts = [`Language: ${ctx.language}`, "Current file:\n```" + ctx.language + "\n" + ctx.code + "\n```"];
    if (ctx.selection) parts.push("Selected text:\n```" + ctx.language + "\n" + ctx.selection + "\n```");
    if (ctx.problem) parts.unshift(`Problem: ${ctx.problem.title}`);
    parts.push(`Request: ${ctx.prompt}`);
    const user = { role: "user", content: parts.join("\n\n") };
    const system = [SYSTEM, MODES[ctx.mode] || MODES.ask, (ROLES[ctx.role] || ROLES.dev).prompt].join("\n\n");
    this.abort = new AbortController();
    const prior = this.history.filter((m) => typeof m.content === "string").slice(-4);
    const text = await rt.chat(this.localId, system, [...prior, user], onText, this.abort.signal);
    this.abort = null;
    this.history.push(user, { role: "assistant", content: text });
    return text;
  }
}
