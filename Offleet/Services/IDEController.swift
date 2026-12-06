import Foundation
import ObjectiveC
import SwiftUI
import WebKit

/// Serves the bundled IDE (Resources/Web, built from web/) to WKWebView at cc-app://ide/…
/// A custom scheme keeps the page same-origin with its worker, WebAssembly and Python stdlib files.
final class WebAssetHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "cc-app"
    static let indexURL = URL(string: "cc-app://ide/index.html")!

    private let root: URL?
    private var live = Set<ObjectIdentifier>()
    private let lock = NSLock()

    init(root: URL? = Bundle.main.url(forResource: "Web", withExtension: nil)) {
        self.root = root?.standardizedFileURL
    }

    static var isBundled: Bool { Bundle.main.url(forResource: "Web/index.html", withExtension: nil) != nil }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        lock.lock(); live.insert(id); lock.unlock()
        guard let url = task.request.url, let root else {
            finish(task, id, status: 404, data: Data(), type: "text/plain")
            return
        }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        DispatchQueue.global(qos: .userInitiated).async {
            // never serve anything outside the Web folder
            guard file.path.hasPrefix(root.path + "/"),
                  let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
                DispatchQueue.main.async { self.finish(task, id, status: 404, data: Data(), type: "text/plain") }
                return
            }
            DispatchQueue.main.async { self.finish(task, id, status: 200, data: data, type: Self.mime(file.pathExtension)) }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        lock.lock(); live.remove(ObjectIdentifier(task)); lock.unlock()
    }

    private func finish(_ task: WKURLSchemeTask, _ id: ObjectIdentifier, status: Int, data: Data, type: String) {
        lock.lock()
        let active = live.remove(id) != nil
        lock.unlock()
        guard active, let url = task.request.url else { return } // stopped tasks must not be answered
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-cache",
                       "Access-Control-Allow-Origin": "*"]
        if let resp = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) {
            task.didReceive(resp)
        }
        task.didReceive(data)
        task.didFinish()
    }

    static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "svg": return "image/svg+xml"
        case "wasm": return "application/wasm"
        case "zip": return "application/zip"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}

/// WKUserContentController keeps its handlers alive; this breaks the cycle with the controller.
@MainActor
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}

struct IDEResult: Equatable {
    var kind: String
    var language: String
    var status: String
    var passed: Int
    var total: Int
    var ms: Int
}

/// Owns the IDE web view and talks to the page through window.CCIDE (see web/src/ide/ide.js).
@MainActor
final class IDEController: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate {
    let webView: WKWebView
    @Published private(set) var ready = false
    @Published private(set) var running = false
    @Published private(set) var lastResult: IDEResult?
    @Published private(set) var pythonStatus = "unloaded"
    @Published private(set) var language = "java"

    var onResult: ((IDEResult) -> Void)?
    var onRunStart: ((String) -> Void)?
    var onSelfTest: (([String: Any]) -> Void)?

    private var lastOpen: [String: Any]?
    private var problemId = "playground"

    override init() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(WebAssetHandler(), forURLScheme: WebAssetHandler.scheme)
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.suppressesIncrementalRendering = false
        let ucc = WKUserContentController()
        config.userContentController = ucc
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        ucc.add(WeakScriptHandler(self), name: "cc")
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 43 / 255, green: 43 / 255, blue: 43 / 255, alpha: 1)
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif
        webView.removeInputAccessoryView()
        webView.load(URLRequest(url: WebAssetHandler.indexURL))
    }

    // MARK: driving the page

    /// Opens a problem (its raw problems.json entry) or, with nil, the playground.
    func open(problemJSON: Any?, problemId: String?, language: String, mode: String = "practice", chrome: [String: Any] = [:]) {
        self.problemId = problemId ?? "playground"
        self.language = language
        var cfg: [String: Any] = [
            "language": language,
            "mode": problemJSON == nil ? "playground" : mode,
            "settings": IDESettings.load(),
            "code": [
                "java": CodeStore.load(problem: self.problemId, language: "java").map { $0 as Any } ?? NSNull(),
                "python": CodeStore.load(problem: self.problemId, language: "python").map { $0 as Any } ?? NSNull(),
            ],
            "chrome": chrome,
            "ai": AISettings.config,
        ]
        if let problemJSON { cfg["problem"] = problemJSON }
        lastOpen = cfg
        if ready { send(open: cfg) }
    }

    private func send(open cfg: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: cfg), let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.CCIDE && window.CCIDE.open(\(json)); true", completionHandler: nil)
    }

    func run(_ kind: String = "run") { call("CCIDE.run(\(kind == "submit" ? "'submit'" : "'run'"))") }
    func setChrome(_ chrome: [String: Any]) { call("CCIDE.setChrome(\(Self.json(chrome)))") }
    func setReadOnly(_ ro: Bool) { call("CCIDE.setReadOnly(\(ro))") }
    func focus() { call("CCIDE.focus()") }
    func blur() { call("CCIDE.blur()") }
    func preloadPython() { call("CCIDE.preloadPython()") }

    private func call(_ js: String) {
        guard ready else { return }
        webView.evaluateJavaScript("window.CCIDE && \(js); true", completionHandler: nil)
    }

    /// The editor's current language and code.
    func state() async -> (language: String, code: String) {
        guard ready else { return (language, "") }
        let r = try? await webView.callAsyncJavaScript("return window.CCIDE ? window.CCIDE.getState() : null", arguments: [:], contentWorld: .page)
        let d = r as? [String: Any]
        return ((d?["language"] as? String) ?? language, (d?["code"] as? String) ?? "")
    }

    /// Runs every reference solution through the in-app engines (CI self-test). Returns the page's summary.
    func selfTest(problems: [Any]) async -> [String: Any] {
        let deadline = Date().addingTimeInterval(90)
        while !ready {
            if Date() > deadline { return ["error": "the IDE page did not load", "pass": 0, "fail": 1] }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        do {
            let r = try await webView.callAsyncJavaScript("return await window.CCIDE.selfTest(problems)", arguments: ["problems": problems], contentWorld: .page)
            return (r as? [String: Any]) ?? ["error": "no result"]
        } catch {
            return ["error": error.localizedDescription]
        }
    }

    private static func json(_ obj: Any) -> String {
        guard JSONSerialization.isValidJSONObject(obj), let d = try? JSONSerialization.data(withJSONObject: obj) else { return "{}" }
        return String(data: d, encoding: .utf8) ?? "{}"
    }

    // MARK: messages from the page

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "ready":
            ready = true
            if let cfg = lastOpen { send(open: cfg) }
        case "code":
            if let code = body["code"] as? String, let lang = body["language"] as? String {
                CodeStore.save(code, problem: (body["problemId"] as? String) ?? problemId, language: lang)
            }
        case "language":
            if let l = body["language"] as? String { language = l }
        case "settings":
            if let s = body["settings"] as? [String: Any] { IDESettings.save(s) }
        case "local-llm":
            handleLocalLLM(body)
        case "ai-model":
            if let m = body["model"] as? String, AISettings.models.contains(where: { $0.id == m }) { AISettings.model = m }
        case "status":
            if let p = body["python"] as? String { pythonStatus = p }
        case "run-start":
            running = true
            onRunStart?((body["kind"] as? String) ?? "run")
        case "result":
            running = false
            let r = IDEResult(kind: (body["kind"] as? String) ?? "run", language: (body["language"] as? String) ?? language,
                              status: (body["status"] as? String) ?? "", passed: (body["passed"] as? Int) ?? 0,
                              total: (body["total"] as? Int) ?? 0, ms: (body["ms"] as? Int) ?? 0)
            lastResult = r
            onResult?(r)
        case "selftest":
            if body["done"] as? Bool == true { onSelfTest?(body) }
        default:
            break
        }
    }

    // MARK: on-device models (MLX)

    private func reply(_ payload: [String: Any]) {
        webView.evaluateJavaScript("window.CCIDE && window.CCIDE._native(\(Self.json(payload))); true", completionHandler: nil)
    }

    private func handleLocalLLM(_ body: [String: Any]) {
        let req = (body["reqId"] as? Int) ?? 0
        let id = (body["id"] as? String) ?? ""
        let llm = LocalLLM.shared
        switch body["op"] as? String {
        case "status":
            reply(["reqId": req, "done": true, "downloaded": llm.isDownloaded(id)])
        case "delete":
            llm.remove(id)
            reply(["reqId": req, "done": true])
        case "stop":
            llm.stop()
        case "download":
            llm.start { [weak self] in
                do {
                    try await llm.load(id) { p in Task { @MainActor in self?.reply(["reqId": req, "progress": p]) } }
                    self?.reply(["reqId": req, "done": true])
                } catch { self?.reply(["reqId": req, "error": error.localizedDescription]) }
            }
        case "chat":
            let system = (body["system"] as? String) ?? ""
            let prompt = (body["prompt"] as? String) ?? ""
            llm.start { [weak self] in
                do {
                    let text = try await llm.chat(id, system: system, prompt: prompt) { t in self?.reply(["reqId": req, "text": t]) }
                    self?.reply(["reqId": req, "done": true, "text": text])
                } catch { self?.reply(["reqId": req, "error": error.localizedDescription]) }
            }
        default:
            break
        }
    }

    // MARK: navigation

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // iOS reclaimed the page (memory pressure): reload and restore the last problem
        ready = false
        running = false
        webView.load(URLRequest(url: WebAssetHandler.indexURL))
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        // the IDE never navigates away from its own bundle
        let scheme = navigationAction.request.url?.scheme ?? ""
        return scheme == WebAssetHandler.scheme || scheme == "about" ? .allow : .cancel
    }
}

// MARK: - persistence

/// The code you wrote, per problem and language, in Application Support/code.
enum CodeStore {
    private static var dir: URL {
        let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("code", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        return d
    }

    private static func file(_ problem: String, _ language: String) -> URL {
        let safe = problem.replacingOccurrences(of: "/", with: "_")
        return dir.appendingPathComponent("\(safe).\(language == "python" ? "py" : "java")")
    }

    static func load(problem: String, language: String) -> String? {
        try? String(contentsOf: file(problem, language), encoding: .utf8)
    }

    static func save(_ code: String, problem: String, language: String) {
        try? code.write(to: file(problem, language), atomically: true, encoding: .utf8)
    }
}

/// Editor preferences chosen inside the IDE (theme, font size, autocomplete…).
enum IDESettings {
    private static let key = "ide.settings"

    static func load() -> [String: Any] {
        guard let d = UserDefaults.standard.data(forKey: key),
              let obj = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
        return obj
    }

    static func save(_ s: [String: Any]) {
        if let d = try? JSONSerialization.data(withJSONObject: s) { UserDefaults.standard.set(d, forKey: key) }
    }
}

// MARK: - keyboard

extension WKWebView {
    /// Removes the "‹ › Done" bar iOS shows above the keyboard for web content: the IDE has its own symbol bar.
    /// Swaps the content view for a runtime subclass whose inputAccessoryView is nil (no private API is called).
    func removeInputAccessoryView() {
        guard let target = scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }),
              let targetClass = object_getClass(target) else { return }
        let name = "\(NSStringFromClass(targetClass))_CCNoAccessory"
        var subclass: AnyClass? = NSClassFromString(name)
        if subclass == nil, let created = objc_allocateClassPair(targetClass, name, 0) {
            let block: @convention(block) (AnyObject) -> UIView? = { _ in nil }
            let selector = #selector(getter: UIResponder.inputAccessoryView)
            if let method = class_getInstanceMethod(UIResponder.self, selector) {
                class_addMethod(created, selector, imp_implementationWithBlock(block), method_getTypeEncoding(method))
            }
            objc_registerClassPair(created)
            subclass = created
        }
        if let subclass { object_setClass(target, subclass) }
    }
}

/// Hosts the controller's web view in SwiftUI.
struct IDEWebView: UIViewRepresentable {
    let controller: IDEController
    func makeUIView(context: Context) -> WKWebView { controller.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
