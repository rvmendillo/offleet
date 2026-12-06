import Foundation
import Security

/// The AI assistant's settings: the user's own Claude API key (in the Keychain, never in the app bundle or
/// UserDefaults) and the chosen model. The editor gets both when it opens.
enum AISettings {
    static let models: [(id: String, label: String)] = [
        ("claude-opus-5-5", "Claude Opus 5.5 (best for code)"),
        ("claude-sonnet-5-5", "Claude Sonnet 5.5 (faster)"),
        ("claude-haiku-5-5", "Claude Haiku 5.5 (fastest)"),
        // optional on-device models: downloaded from inside the editor, then they run offline
        ("local:Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", "On device: Qwen2.5 Coder 1.5B (~1 GB)"),
        ("local:Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC", "On device: Qwen2.5 Coder 0.5B (~0.4 GB)"),
        ("local:Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC", "On device: Qwen2.5 Coder 3B (~2 GB)"),
    ]
    private static let service = "com.computercyantist.app.ai"
    private static let account = "anthropic-api-key"
    private static let modelKey = "ai.model"

    static var model: String {
        get { UserDefaults.standard.string(forKey: modelKey) ?? models[0].id }
        set { UserDefaults.standard.set(newValue, forKey: modelKey) }
    }

    static var apiKey: String {
        get {
            var query = baseQuery
            query[kSecReturnData as String] = true
            query[kSecMatchLimit as String] = kSecMatchLimitOne
            var item: CFTypeRef?
            guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
                  let data = item as? Data, let key = String(data: data, encoding: .utf8) else { return "" }
            return key
        }
        set {
            SecItemDelete(baseQuery as CFDictionary)
            let trimmed = newValue.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return }
            var add = baseQuery
            add[kSecValueData as String] = Data(trimmed.utf8)
            add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            SecItemAdd(add as CFDictionary, nil)
        }
    }

    static var config: [String: Any] { ["key": apiKey, "model": model] }

    private static var baseQuery: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
    }
}
