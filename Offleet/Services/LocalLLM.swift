import Foundation
#if !targetEnvironment(simulator)
import HuggingFace
import MLXHuggingFace
import MLXLLM
import MLXLMCommon
import Tokenizers
#endif

/// Optional on-device coding models, run natively on the GPU with Apple's MLX (Metal). Downloaded from Hugging Face
/// on request, then they work offline. The editor (web) asks for them through IDEController's "local-llm" messages.
@MainActor
final class LocalLLM {
    static let shared = LocalLLM()

    /// Editor model id ("local:…") → Hugging Face repo with MLX 4-bit weights.
    static let repos: [String: String] = [
        "local:Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC": "mlx-community/Qwen2.5-Coder-0.5B-Instruct-4bit",
        "local:Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC": "mlx-community/Qwen2.5-Coder-1.5B-Instruct-4bit",
        "local:Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC": "mlx-community/Qwen2.5-Coder-3B-Instruct-4bit",
    ]

    #if !targetEnvironment(simulator)
    private var container: ModelContainer?
    private var loadedId: String?
    private var task: Task<Void, Never>?
    private let downloadedKey = "localllm.downloaded"

    func isDownloaded(_ id: String) -> Bool {
        (UserDefaults.standard.stringArray(forKey: downloadedKey) ?? []).contains(id)
    }

    private func markDownloaded(_ id: String, _ on: Bool) {
        var set = Set(UserDefaults.standard.stringArray(forKey: downloadedKey) ?? [])
        if on { set.insert(id) } else { set.remove(id) }
        UserDefaults.standard.set(Array(set), forKey: downloadedKey)
    }

    private func configuration(_ id: String) throws -> ModelConfiguration {
        guard let repo = Self.repos[id] else { throw NSError(domain: "LocalLLM", code: 1, userInfo: [NSLocalizedDescriptionKey: "Unknown on-device model"]) }
        return ModelConfiguration(id: repo, extraEOSTokens: ["<|im_end|>"])
    }

    /// Downloads (first time) and loads a model; progress is 0…1.
    func load(_ id: String, progress: @escaping @Sendable (Double) -> Void) async throws {
        if loadedId == id, container != nil { return }
        container = nil
        loadedId = nil
        let config = try configuration(id)
        let loaded = try await #huggingFaceLoadModelContainer(configuration: config, progressHandler: { p in
            progress(p.fractionCompleted)
        })
        container = loaded
        loadedId = id
        markDownloaded(id, true)
    }

    /// Streams a reply; onText receives the full text so far.
    func chat(_ id: String, system: String, prompt: String, onText: @escaping (String) -> Void) async throws -> String {
        try await load(id) { _ in }
        guard let container else { return "" }
        let session = ChatSession(container, instructions: system)
        var text = ""
        for try await chunk in session.streamResponse(to: prompt) {
            if Task.isCancelled { break }
            text += chunk
            onText(text)
        }
        return text
    }

    #else
    // MLX needs a real device GPU: the simulator build only reports it as unavailable
    private var loadedId: String?
    private var task: Task<Void, Never>?
    private let downloadedKey = "localllm.downloaded"
    func isDownloaded(_ id: String) -> Bool { false }
    func load(_ id: String, progress: @escaping @Sendable (Double) -> Void) async throws {
        throw NSError(domain: "LocalLLM", code: 2, userInfo: [NSLocalizedDescriptionKey: "On-device models run on a real iPhone or iPad, not the simulator."])
    }
    func chat(_ id: String, system: String, prompt: String, onText: @escaping (String) -> Void) async throws -> String {
        try await load(id) { _ in }
        return ""
    }
    private func markDownloaded(_ id: String, _ on: Bool) {}
    private var container: Any?
    #endif

    func remove(_ id: String) {
        if loadedId == id { container = nil; loadedId = nil }
        markDownloaded(id, false)
        // weights live in the Hugging Face cache under Caches; drop this repo's folder
        if let repo = Self.repos[id], let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first {
            let folder = "models--" + repo.replacingOccurrences(of: "/", with: "--")
            if let e = FileManager.default.enumerator(at: caches, includingPropertiesForKeys: nil) {
                for case let url as URL in e where url.lastPathComponent == folder {
                    try? FileManager.default.removeItem(at: url)
                }
            }
        }
    }

    func start(_ work: @escaping @MainActor () async -> Void) {
        task?.cancel()
        task = Task { await work() }
    }

    func stop() { task?.cancel() }
}
