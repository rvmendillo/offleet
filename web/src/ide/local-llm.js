// On-device models (optional download): WebLLM runs a small coding model on the GPU through WebGPU, fully offline
// once downloaded. Built as its own bundle (local-llm.js) and loaded only when the user picks an on-device model.
import { CreateMLCEngine, prebuiltAppConfig, hasModelInCache, deleteModelAllInfoInCache } from "@mlc-ai/web-llm";

export const LOCAL_MODELS = [
  { id: "Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 Coder 0.5B (on device, ~0.4 GB)" },
  { id: "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 Coder 1.5B (on device, ~1 GB)" },
  { id: "Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC", label: "Qwen2.5 Coder 3B (on device, ~2 GB)" },
];

function appConfig() {
  // WKWebView custom schemes may not expose the Cache API; IndexedDB works everywhere
  const backend = typeof caches !== "undefined" && window.isSecureContext ? "cache" : "indexeddb";
  return { ...prebuiltAppConfig, cacheBackend: backend };
}

export function supported() {
  if (!("gpu" in navigator)) return "This device's web view has no WebGPU, which on-device models need (iOS 26 or later).";
  return null;
}

let engine = null;
let loadedId = null;

export async function isDownloaded(id) {
  try { return await hasModelInCache(id, appConfig()); } catch { return false; }
}

export async function remove(id) {
  if (loadedId === id && engine) { await engine.unload(); engine = null; loadedId = null; }
  await deleteModelAllInfoInCache(id, appConfig());
}

/** Downloads (first time) and loads a model; onProgress({ progress: 0..1, text }). */
export async function load(id, onProgress) {
  const why = supported();
  if (why) throw new Error(why);
  if (engine && loadedId === id) return;
  if (engine) { await engine.unload(); engine = null; }
  engine = await CreateMLCEngine(id, { appConfig: appConfig(), initProgressCallback: (r) => onProgress && onProgress({ progress: r.progress, text: r.text }) });
  loadedId = id;
}

/** Streams a chat completion; onText(fullTextSoFar). */
export async function chat(id, system, messages, onText, signal) {
  await load(id);
  const stream = await engine.chat.completions.create({
    messages: [{ role: "system", content: system }, ...messages], stream: true, temperature: 0.2, max_tokens: 2048,
  });
  let text = "";
  for await (const chunk of stream) {
    if (signal && signal.aborted) { engine.interruptGenerate(); break; }
    text += (chunk.choices[0] && chunk.choices[0].delta.content) || "";
    onText(text);
  }
  return text;
}

globalThis.CCLocalLLM = { LOCAL_MODELS, supported, isDownloaded, remove, load, chat };
