import SwiftUI

// MARK: - The interviewer

/// A spoken mock interview: the interviewer reads the problem, answers clarifying questions, listens to your
/// approach, watches you code in the IDE, asks for the complexity and grades the session like a real loop.
@MainActor
final class InterviewSession: ObservableObject {
    enum Stage: Int, CaseIterable {
        case intro, clarify, approach, code, complexity, done

        var title: String {
            switch self {
            case .intro: return "Introduction"
            case .clarify: return "Clarify"
            case .approach: return "Approach"
            case .code: return "Code"
            case .complexity: return "Complexity"
            case .done: return "Feedback"
            }
        }
    }

    struct Message: Identifiable, Equatable {
        let id = UUID()
        let fromInterviewer: Bool
        let text: String
    }

    struct Score {
        var communication = 1, problemSolving = 1, coding = 1, complexity = 1
        var notes: [String] = []
        var average: Double { Double(communication + problemSolving + coding + complexity) / 4 }
        var verdict: String {
            switch average {
            case 3.5...: return "Strong hire"
            case 2.75..<3.5: return "Hire"
            case 2..<2.75: return "Lean no hire"
            default: return "No hire"
            }
        }
        /// 0 again … 3 easy, for the spaced-repetition review.
        var rating: Int {
            switch average {
            case 3.5...: return 3
            case 2.75..<3.5: return 2
            case 2..<2.75: return 1
            default: return 0
            }
        }
    }

    let problem: Problem
    let interviewer: Presenter
    @Published private(set) var stage: Stage = .intro
    @Published private(set) var messages: [Message] = []
    @Published private(set) var hintsUsed = 0
    @Published private(set) var score = Score()
    @Published var voiceOn = true
    let startedAt = Date()

    private var questions = 0
    private var approachWords = 0
    private var thinkAloudWords = 0
    private var approachRecognized = false
    private var nudged = false
    private var bestRun: (passed: Int, total: Int, submitted: Bool, accepted: Bool) = (0, 0, false, false)
    private var compileErrors = 0
    private var timeRight = false
    private var spaceRight = false
    private var answeredComplexity = false

    init(problem: Problem, interviewer: Presenter) {
        self.problem = problem
        self.interviewer = interviewer
    }

    var minutesTarget: Int { problem.diff == "Easy" ? 20 : problem.diff == "Medium" ? 30 : 40 }

    // MARK: flow

    func begin() {
        guard messages.isEmpty else { return }
        let first = interviewer.name
        say("Hi, I'm \(first), thanks for joining. Today's problem is \(problem.title). \(Self.speakable(problem.statement)) "
            + "Take a moment to read it on screen. Do you have any clarifying questions before we start?")
        stage = .clarify
    }

    /// Something the candidate said (transcribed speech or typed text).
    func candidateSaid(_ raw: String) {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        messages.append(Message(fromInterviewer: false, text: text))
        let lower = text.lowercased()
        switch stage {
        case .intro, .clarify:
            if Self.wantsToMoveOn(lower) && !lower.contains("?") {
                toApproach()
            } else {
                questions += 1
                say(answer(question: lower) + " Anything else, or shall we talk about your approach?")
            }
        case .approach:
            approachWords += Self.words(lower)
            evaluateApproach(lower)
        case .code:
            thinkAloudWords += Self.words(lower)
            if Self.wantsToMoveOn(lower) || lower.contains("done") || lower.contains("finished") {
                toComplexity()
            } else if lower.contains("hint") || lower.contains("stuck") {
                giveHint()
            } else {
                say(["Mm-hm, keep going.", "Sounds reasonable.", "Okay, I'm following.", "Good, talk me through the next part."][thinkAloudWords % 4])
            }
        case .complexity:
            judgeComplexity(lower)
        case .done:
            break
        }
    }

    func next() {
        switch stage {
        case .intro, .clarify: toApproach()
        case .approach:
            if !approachRecognized && !nudged { say("No problem, let's start coding and figure it out as we go.") }
            toCode()
        case .code: toComplexity()
        case .complexity: finish()
        case .done: break
        }
    }

    func giveHint() {
        guard hintsUsed < problem.hints.count else {
            say("I don't have more hints. Try a small example by hand and look for the repeated work.")
            return
        }
        let h = problem.hints[hintsUsed]
        hintsUsed += 1
        say("Here's a nudge: \(Self.speakable(h))")
    }

    /// The IDE reports a run or submit.
    func runFinished(_ r: IDEResult) {
        guard stage == .code else { return }
        if r.status == "Compile Error" {
            compileErrors += 1
            say("Looks like it doesn't compile yet. Check the highlighted line.")
            return
        }
        if r.passed > bestRun.passed || (r.kind == "submit" && r.status == "Accepted") {
            bestRun = (r.passed, r.total, r.kind == "submit", r.kind == "submit" && r.status == "Accepted")
        }
        switch (r.kind, r.status) {
        case ("submit", "Accepted"):
            say("All \(r.total) tests pass. Nice work.")
            toComplexity()
        case (_, "Accepted"):
            say("The examples pass. Are there edge cases you'd test before submitting?")
        case (_, "Time Limit Exceeded"):
            say("That's timing out. Is there a loop that never ends, or work we could avoid repeating?")
        case (_, "Runtime Error"):
            say("It crashed on one of the inputs. What happens at the boundaries?")
        default:
            say("\(r.passed) of \(r.total) pass. Walk me through the failing input step by step.")
        }
    }

    private func toApproach() {
        stage = .approach
        say(questions == 0
            ? "Okay. Before you code, how would you approach it? Talk me through the idea and its complexity."
            : "Great questions. So, how would you approach it? Walk me through your idea.")
    }

    private func toCode() {
        stage = .code
        say("Go ahead and code it in the editor. Think out loud, I'm listening. Tap Run to try the examples and Submit when you're ready.")
    }

    private func toComplexity() {
        guard stage != .complexity && stage != .done else { return }
        stage = .complexity
        say("What's the time and space complexity of your solution?")
    }

    private func finish() {
        guard stage != .done else { return }
        stage = .done
        computeScore()
        say("Thanks, that's time. \(score.notes.first ?? "") Overall I'd say: \(score.verdict).")
    }

    // MARK: answers

    private func answer(question q: String) -> String {
        let cons = problem.constraints
        func constraint(_ words: [String]) -> String? {
            cons.first { c in words.contains { c.lowercased().contains($0) } }
        }
        if ["empty", "zero", "null", "nothing", "no element"].contains(where: { q.contains($0) }) {
            if let c = constraint(["length", "size", "≤", "<=", "at least", "1 ≤", "0 ≤"]) { return "Good question. \(Self.speakable(c))." }
            return "Good question. Handle it gracefully; an empty input should give the natural empty answer."
        }
        if ["negative", "range", "large", "big", "overflow", "constraint", "how many", "size", "length", "limit", "bound"].contains(where: { q.contains($0) }) {
            if !cons.isEmpty { return "Sure. " + cons.prefix(3).map { Self.speakable($0) }.joined(separator: ". ") + "." }
            return "Assume sizes that fit comfortably in memory, so aim for linear or n log n time."
        }
        if ["duplicate", "unique", "distinct", "repeat"].contains(where: { q.contains($0) }) {
            let s = problem.statement.lowercased()
            if let c = constraint(["distinct", "unique", "duplicate"]) { return Self.speakable(c) + "." }
            if s.contains("distinct") || s.contains("unique") { return "Yes, the statement says the values are distinct." }
            return "Duplicates can appear unless the statement says otherwise."
        }
        if ["sorted", "order"].contains(where: { q.contains($0) }) {
            return problem.statement.lowercased().contains("sorted")
                ? "Yes, the input is sorted, as the statement says. That's worth using."
                : "Don't assume any particular order."
        }
        if ["example", "walk", "sample", "input look"].contains(where: { q.contains($0) }), let ex = problem.examples.first {
            return "Sure. For \(Self.speakable(ex.input)), the answer is \(Self.speakable(ex.out)). \(ex.why.map { Self.speakable($0) } ?? "")"
        }
        if ["return", "output", "answer", "result"].contains(where: { q.contains($0) }), let ex = problem.examples.first {
            return "You return the result directly. For the first example that's \(Self.speakable(ex.out))."
        }
        if ["valid", "always", "guarantee", "exist"].contains(where: { q.contains($0) }) {
            return "You can assume the input is valid and matches the constraints."
        }
        if let c = cons.first { return "Good question. The key constraint is: \(Self.speakable(c))." }
        return "Good question. Assume the input follows the statement."
    }

    private func evaluateApproach(_ text: String) {
        let hits = problem.patterns.filter { id in (Self.patternWords[id] ?? []).contains { text.contains($0) } }
        let brute = Self.bruteWords.contains { text.contains($0) }
        if !hits.isEmpty {
            approachRecognized = true
            let name = hits.first.map { Self.patternName($0) } ?? "that"
            say("That works: \(name) is a good fit here. " + (Self.mentionsComplexity(text) ? "" : "What complexity would that give us? Actually, let's see it in code first. ") + "Go ahead.")
            toCode()
        } else if brute && !nudged {
            nudged = true
            say("That would work as a starting point. Can we do better than checking everything? "
                + (problem.hints.first.map { "Think about this: \(Self.speakable($0))" } ?? ""))
            if !problem.hints.isEmpty { hintsUsed = max(hintsUsed, 1) }
        } else if !nudged {
            nudged = true
            if let h = problem.hints.first {
                hintsUsed = max(hintsUsed, 1)
                say("Let me give you a nudge. \(Self.speakable(h)) How would you use that?")
            } else {
                say("Think about which data structure makes the repeated lookups cheap. How would you use it?")
            }
        } else {
            say("Okay, let's code it and refine as we go.")
            toCode()
        }
    }

    private func judgeComplexity(_ text: String) {
        answeredComplexity = true
        let (time, space) = Self.parseComplexity(text)
        let options = problem.approaches.map { (time: Self.canonical($0.time), space: Self.canonical($0.space), approach: $0) }
        let timeMatches = options.filter { time != nil && $0.time == time }
        timeRight = !timeMatches.isEmpty
        let pool = timeRight ? timeMatches : options
        spaceRight = space != nil && pool.contains { $0.space == space }
        guard let ref = pool.first?.approach else { finish(); return }
        if timeRight && spaceRight {
            say("Exactly: \(Self.speakable(ref.time)) time and \(Self.speakable(ref.space)) space.")
        } else if timeRight {
            say("Time is right, \(Self.speakable(ref.time)). For space I'd say \(Self.speakable(ref.space)).")
        } else if time == nil && space == nil {
            say("I didn't catch a complexity there. This solution runs in \(Self.speakable(ref.time)) time with \(Self.speakable(ref.space)) space.")
        } else {
            say("Close. The solution runs in \(Self.speakable(ref.time)) time with \(Self.speakable(ref.space)) space.")
        }
        finish()
    }

    private func computeScore() {
        var s = Score()
        var notes: [String] = []
        s.communication = 1 + (questions > 0 ? 1 : 0) + (approachWords >= 15 ? 1 : 0) + (thinkAloudWords >= 10 ? 1 : 0)
        if questions == 0 { notes.append("Ask at least one clarifying question before you dive in.") }
        if thinkAloudWords < 10 { notes.append("Keep talking while you code so the interviewer can follow.") }
        if approachRecognized { s.problemSolving = hintsUsed == 0 ? 4 : hintsUsed == 1 ? 3 : 2 }
        else { s.problemSolving = hintsUsed > 0 ? 2 : 1 }
        if !approachRecognized { notes.append("Name the pattern you're using; interviewers listen for it.") }
        if bestRun.accepted { s.coding = 4 }
        else if bestRun.total > 0 && bestRun.passed == bestRun.total { s.coding = 3 }
        else if bestRun.passed > 0 { s.coding = 2 }
        else { s.coding = 1 }
        if !bestRun.accepted { notes.append("Get to a passing submit; run the examples early and often.") }
        s.complexity = timeRight && spaceRight ? 4 : timeRight ? 3 : spaceRight ? 2 : 1
        if !(timeRight && spaceRight) { notes.append("State both time and space complexity, with a one-line reason.") }
        if notes.isEmpty { notes.append("Clear communication, a clean solution and the right complexity.") }
        s.notes = notes
        score = s
    }

    private func say(_ text: String) {
        messages.append(Message(fromInterviewer: true, text: text))
        if voiceOn { SpeechEngine.shared.speak(text, owner: "interview") }
    }

    // MARK: language helpers

    static let patternWords: [String: [String]] = [
        "two-pointers": ["two pointer", "2 pointer", "two-pointer", "left and right", "left pointer", "right pointer", "both ends", "opposite end", "pointers"],
        "sliding-window": ["sliding window", "window", "expand", "shrink"],
        "fast-slow": ["fast and slow", "slow and fast", "fast pointer", "slow pointer", "tortoise", "hare", "floyd"],
        "hash-map": ["hash", "map", "dictionary", "set", "lookup", "seen", "frequency", "counter", "count"],
        "prefix-sum": ["prefix", "running sum", "cumulative", "running total"],
        "binary-search": ["binary search", "binary", "mid", "middle", "halve", "half"],
        "stack": ["stack", "push", "pop"],
        "monotonic-stack": ["monotonic", "stack", "next greater", "next smaller"],
        "heap": ["heap", "priority queue", "min heap", "max heap", "top k"],
        "intervals": ["sort by start", "interval", "merge", "overlap"],
        "linked-list": ["dummy", "pointer", "reverse", "linked"],
        "tree": ["recursion", "recursive", "dfs", "depth first", "subtree", "bfs", "level order", "traversal"],
        "graph": ["bfs", "dfs", "breadth", "depth", "visited", "queue", "graph", "topological", "neighbor"],
        "backtracking": ["backtrack", "recursion", "recursive", "choose", "permutation", "subset", "combination"],
        "dp": ["dynamic programming", "dp", "memo", "tabulation", "subproblem", "recurrence", "cache"],
        "greedy": ["greedy", "sort", "best choice", "locally"],
        "bits": ["xor", "bit", "mask", "shift"],
        "math": ["math", "formula", "modulo", "gcd", "digit"],
        "trie": ["trie", "prefix tree"],
        "union-find": ["union find", "union-find", "disjoint", "union"],
        "matrix": ["matrix", "grid", "row", "column", "layer"],
        "sorting": ["sort"],
        "design": ["class", "map", "list", "queue", "linked list"],
    ]
    static let bruteWords = ["brute force", "brute-force", "nested loop", "every pair", "all pairs", "two loops", "check every", "check all", "quadratic", "n squared"]

    static func patternName(_ id: String) -> String {
        ["two-pointers": "two pointers", "sliding-window": "a sliding window", "fast-slow": "fast and slow pointers",
         "hash-map": "a hash map", "prefix-sum": "prefix sums", "binary-search": "binary search", "stack": "a stack",
         "monotonic-stack": "a monotonic stack", "heap": "a heap", "intervals": "sorting the intervals", "linked-list": "pointer rewiring",
         "tree": "a tree traversal", "graph": "a graph search", "backtracking": "backtracking", "dp": "dynamic programming",
         "greedy": "a greedy choice", "bits": "bit manipulation", "math": "the math", "trie": "a trie", "union-find": "union-find",
         "matrix": "walking the grid", "sorting": "sorting", "design": "that design"][id] ?? id
    }

    static func words(_ s: String) -> Int { s.split(whereSeparator: { $0 == " " || $0 == "\n" }).count }

    static func wantsToMoveOn(_ s: String) -> Bool {
        ["no question", "no more", "that's all", "thats all", "i'm ready", "im ready", "let's start", "lets start", "move on",
         "let's move", "go ahead", "no, ", "nope", "all good", "i'm good", "im good", "i am done", "i'm done", "im done"].contains { s.contains($0) }
            || s == "no" || s == "no." || s == "nope."
    }

    static func mentionsComplexity(_ s: String) -> Bool {
        let (t, sp) = parseComplexity(s)
        return t != nil || sp != nil
    }

    /// Text that reads well aloud: no markdown, symbols spelled out.
    static func speakable(_ s: String) -> String {
        // "5 * 10^4" is multiplication; other asterisks are markdown emphasis
        var t = s.replacingOccurrences(of: " * ", with: " times ").replacingOccurrences(of: "`", with: "")
            .replacingOccurrences(of: "**", with: "").replacingOccurrences(of: "*", with: "")
        t = t.replacingOccurrences(of: "≤", with: " at most ").replacingOccurrences(of: "≥", with: " at least ")
            .replacingOccurrences(of: "<=", with: " at most ").replacingOccurrences(of: ">=", with: " at least ")
            .replacingOccurrences(of: "²", with: " squared").replacingOccurrences(of: "·", with: " times ")
        t = t.replacingOccurrences(of: "O(1)", with: "O of 1").replacingOccurrences(of: "O(n)", with: "O of n")
            .replacingOccurrences(of: "O(n log n)", with: "O of n log n").replacingOccurrences(of: "O(log n)", with: "O of log n")
        while t.contains("  ") { t = t.replacingOccurrences(of: "  ", with: " ") }
        return t.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// "O(n log n)" / "n log n" / "linear" -> a canonical string like "nlogn"; nil if none.
    static func canonical(_ s: String?) -> String? {
        guard var t = s?.lowercased() else { return nil }
        t = t.replacingOccurrences(of: "²", with: "^2").replacingOccurrences(of: "·", with: "*").replacingOccurrences(of: "×", with: "*")
        for w in [" extra", " per call", " per operation", " amortised", " amortized", " build", " query", "big ", "time", "space"] {
            t = t.replacingOccurrences(of: w, with: "")
        }
        if let r = t.range(of: ",") { t = String(t[..<r.lowerBound]) }
        let words: [(String, String)] = [("constant", "1"), ("linear", "n"), ("quadratic", "n^2"), ("n squared", "n^2"),
                                         ("logarithmic", "logn"), ("o of ", "o("), ("oh of ", "o("), ("times", "*"), ("plus", "+")]
        for (a, b) in words { t = t.replacingOccurrences(of: a, with: b) }
        t = t.replacingOccurrences(of: "o(", with: "").replacingOccurrences(of: "(", with: "").replacingOccurrences(of: ")", with: "")
        t = t.filter { !$0.isWhitespace }
        if t.isEmpty { return nil }
        let heard = ["one": "1", "n2": "n^2", "login": "logn", "nlogin": "nlogn", "end": "n", "and": "n", "logend": "logn", "nlogend": "nlogn"]
        if let fixed = heard[t] { t = fixed }
        // order-independent products and sums: m*n == n*m, n+m == m+n
        if t.contains("+") { return t.split(separator: "+").map(String.init).sorted().joined(separator: "+") }
        if t.contains("*") { return t.split(separator: "*").map(String.init).sorted().joined(separator: "*") }
        return t
    }

    /// Pulls a time and a space complexity out of a spoken answer ("O(n) time and constant space",
    /// "space is O(1) and time is O(n log n)", "linear time, constant space").
    static func parseComplexity(_ text: String) -> (String?, String?) {
        let s = text.lowercased()
        let ns = s as NSString
        let tokenPattern = #"(?:big\s+)?(?:o|oh)\s*(?:of\s*|\()\s*([a-z0-9 ^²·*+]+?)\s*(?:\)|(?=\s+(?:time|space|and|with|for|because|since|extra|memory))|[,.;]|$)|\b(constant|linear|quadratic|logarithmic|n log n|log n|n squared)\b"#
        guard let re = try? NSRegularExpression(pattern: tokenPattern),
              let before = try? NSRegularExpression(pattern: #"(time|space|memory)(?:\s+complexity)?(?:\s+(?:is|would be|will be|should be|of))?\s*[:=]?\s*$"#),
              let after = try? NSRegularExpression(pattern: #"^\s*(?:extra\s+)?(?:in\s+)?(time|space|memory)"#) else { return (nil, nil) }
        struct Tok { var value: String; var start: Int; var end: Int; var kind: String? }
        var toks: [Tok] = []
        for m in re.matches(in: s, range: NSRange(location: 0, length: ns.length)) {
            let g = m.range(at: 1).location != NSNotFound ? m.range(at: 1) : m.range(at: 2)
            guard g.location != NSNotFound, let c = canonical(ns.substring(with: g)) else { continue }
            toks.append(Tok(value: c, start: m.range.location, end: m.range.location + m.range.length, kind: nil))
        }
        // label each mention by the word right before it ("time is O(n)") or right after it ("O(n) time");
        // a word used as a token's trailing label can't also lead the next one
        var consumed = 0
        for i in toks.indices {
            let prev = max(i > 0 ? toks[i - 1].end : 0, consumed)
            let next = i + 1 < toks.count ? toks[i + 1].start : ns.length
            var word: String?
            if prev <= toks[i].start,
               let m = before.firstMatch(in: s, range: NSRange(location: prev, length: toks[i].start - prev)) {
                word = ns.substring(with: m.range(at: 1))
            }
            if word == nil, toks[i].end <= next,
               let m = after.firstMatch(in: s, options: [.anchored], range: NSRange(location: toks[i].end, length: next - toks[i].end)) {
                word = ns.substring(with: m.range(at: 1))
                consumed = m.range.location + m.range.length
            }
            toks[i].kind = word.map { $0 == "time" ? "time" : "space" }
        }
        var time = toks.first { $0.kind == "time" }?.value
        var space = toks.first { $0.kind == "space" }?.value
        var rest = toks.filter { $0.kind == nil }.map(\.value)
        if time == nil, !rest.isEmpty { time = rest.removeFirst() }
        if space == nil, !rest.isEmpty { space = rest.removeFirst() }
        return (time, space)
    }
}

// MARK: - Screen

struct InterviewSimView: View {
    let problem: Problem
    let language: String

    @EnvironmentObject private var content: ContentStore
    @EnvironmentObject private var progress: ProgressStore
    @EnvironmentObject private var settings: AppSettings
    @Environment(\.dismiss) private var dismiss
    @StateObject private var session: InterviewSession
    @StateObject private var ide = IDEController()
    @StateObject private var listener = SpeechListener()
    @ObservedObject private var speech = SpeechEngine.shared
    @State private var typing = false
    @State private var draft = ""
    @State private var alert: String?
    @State private var recorded = false
    @State private var now = Date()
    private let clock = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    init(problem: Problem, language: String) {
        self.problem = problem
        self.language = language
        let presenter = Presenter.find(UserDefaults.standard.string(forKey: AppSettings.Keys.presenter) ?? "")
        _session = StateObject(wrappedValue: InterviewSession(problem: problem, interviewer: presenter))
    }

    var body: some View {
        VStack(spacing: 0) {
            header
            interviewerBar
            Group {
                if session.stage == .code {
                    IDEWebView(controller: ide)
                } else if session.stage == .done {
                    ScorecardView(session: session, seconds: elapsed)
                } else {
                    transcript
                }
            }
            .frame(maxHeight: .infinity)
            if session.stage != .done { controls }
        }
        .background(Brand.navy.ignoresSafeArea())
        .preferredColorScheme(.dark)
        .onAppear(perform: start)
        .onDisappear {
            listener.stop()
            SpeechEngine.shared.stop(owner: "interview")
        }
        .onReceive(clock) { now = $0 }
        .onChange(of: session.stage) { _, stage in
            if stage == .done && !recorded {
                recorded = true
                progress.recordMock(problemId: problem.id, seconds: elapsed, rating: session.score.rating, hints: session.hintsUsed)
                if session.score.coding == 4 { progress.markSolved(problem.id) }
            }
        }
        .alert("Microphone", isPresented: Binding(get: { alert != nil }, set: { if !$0 { alert = nil } })) {
            Button("Type instead") { typing = true }
            Button("OK", role: .cancel) {}
        } message: { Text(alert ?? "") }
    }

    private var elapsed: Int { Int(now.timeIntervalSince(session.startedAt)) }

    private var header: some View {
        HStack(spacing: 10) {
            Button { dismiss() } label: {
                Image(systemName: "xmark").font(.headline).frame(width: 34, height: 34).background(Circle().fill(.white.opacity(0.1)))
            }
            .accessibilityLabel("End interview")
            VStack(alignment: .leading, spacing: 1) {
                Text("Mock interview").font(.subheadline.weight(.bold))
                Text("\(problem.title) · \(problem.diff)").font(.caption).foregroundStyle(.white.opacity(0.6)).lineLimit(1)
            }
            Spacer()
            Text(String(format: "%d:%02d", elapsed / 60, elapsed % 60))
                .font(.system(.subheadline, design: .monospaced).weight(.semibold))
                .foregroundStyle(elapsed > session.minutesTarget * 60 ? Brand.amber : .white.opacity(0.85))
                .accessibilityLabel("Elapsed time")
            Button { session.voiceOn.toggle(); if !session.voiceOn { SpeechEngine.shared.stop(owner: "interview") } } label: {
                Image(systemName: session.voiceOn ? "speaker.wave.2.fill" : "speaker.slash.fill").frame(width: 34, height: 34)
            }
            .accessibilityLabel(session.voiceOn ? "Mute the interviewer" : "Unmute the interviewer")
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 12).padding(.vertical, 8)
    }

    private var interviewerBar: some View {
        HStack(alignment: .center, spacing: 12) {
            PresenterView(presenter: session.interviewer, size: session.stage == .code ? 44 : 64, owner: "interview")
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(session.interviewer.name).font(.subheadline.weight(.bold))
                    Text(session.stage.title).font(.caption2.weight(.bold)).padding(.horizontal, 7).padding(.vertical, 2)
                        .background(Capsule().fill(Brand.cyan.opacity(0.2))).foregroundStyle(Brand.cyan)
                }
                if session.stage == .code, let last = session.messages.last(where: \.fromInterviewer) {
                    Text(last.text).font(.caption).foregroundStyle(.white.opacity(0.75)).lineLimit(2)
                } else {
                    StageDots(current: session.stage)
                }
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 14).padding(.bottom, 8)
    }

    private var transcript: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    ForEach(session.messages) { m in
                        HStack {
                            if !m.fromInterviewer { Spacer(minLength: 40) }
                            Text(m.text)
                                .font(.callout)
                                .padding(.horizontal, 12).padding(.vertical, 9)
                                .background(RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .fill(m.fromInterviewer ? Color.white.opacity(0.09) : Brand.tealSolid))
                                .foregroundStyle(.white)
                            if m.fromInterviewer { Spacer(minLength: 40) }
                        }
                        .id(m.id)
                    }
                    if listener.isListening && !listener.transcript.isEmpty {
                        HStack { Spacer(minLength: 40); Text(listener.transcript).font(.callout).italic().foregroundStyle(.white.opacity(0.7)).padding(10) }
                    }
                }
                .padding(14)
            }
            .onChange(of: session.messages.count) { _, _ in
                if let id = session.messages.last?.id { withAnimation { proxy.scrollTo(id, anchor: .bottom) } }
            }
        }
    }

    private var controls: some View {
        VStack(spacing: 10) {
            if typing {
                HStack {
                    TextField(placeholder, text: $draft, axis: .vertical)
                        .lineLimit(1...4)
                        .textFieldStyle(.plain)
                        .padding(10)
                        .background(RoundedRectangle(cornerRadius: 12).fill(.white.opacity(0.1)))
                        .onSubmit(sendDraft)
                    Button(action: sendDraft) { Image(systemName: "arrow.up.circle.fill").font(.title) }
                        .disabled(draft.trimmingCharacters(in: .whitespaces).isEmpty)
                        .accessibilityLabel("Send answer")
                }
            }
            HStack(spacing: 14) {
                Button { typing.toggle() } label: {
                    Image(systemName: typing ? "keyboard.chevron.compact.down" : "keyboard").frame(width: 46, height: 46)
                        .background(Circle().fill(.white.opacity(0.1)))
                }
                .accessibilityLabel(typing ? "Hide keyboard input" : "Type instead of speaking")
                Button { session.giveHint() } label: {
                    Label("Hint", systemImage: "lightbulb").font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                        .padding(.horizontal, 14).frame(height: 46).background(Capsule().fill(.white.opacity(0.1)))
                }
                micButton
                Button { advance() } label: {
                    Label("Next", systemImage: "forward.fill").font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                        .padding(.horizontal, 14).frame(height: 46).background(Capsule().fill(.white.opacity(0.1)))
                }
                .accessibilityLabel("Next: \(nextTitle)")
            }
            .labelStyle(.titleAndIcon)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 14).padding(.top, 10).padding(.bottom, 12)
        .background(Color.black.opacity(0.25))
    }

    private var placeholder: String {
        switch session.stage {
        case .clarify, .intro: return "Ask a clarifying question…"
        case .approach: return "Describe your approach…"
        case .code: return "Think out loud…"
        case .complexity: return "e.g. O(n) time, O(1) space"
        case .done: return ""
        }
    }

    private var nextTitle: String {
        switch session.stage {
        case .intro, .clarify: return "Approach"
        case .approach: return "Code"
        case .code: return "Done"
        case .complexity: return "Finish"
        case .done: return ""
        }
    }

    private var micButton: some View {
        Button(action: toggleMic) {
            ZStack {
                Circle().fill(listener.isListening ? Color.red : Brand.tealSolid).frame(width: 64, height: 64)
                Circle().stroke(Color.white.opacity(0.35), lineWidth: 3).frame(width: 64 + CGFloat(listener.level) * 26, height: 64 + CGFloat(listener.level) * 26)
                    .opacity(listener.isListening ? 1 : 0)
                Image(systemName: listener.isListening ? "stop.fill" : "mic.fill").font(.title2.weight(.bold))
            }
            .frame(width: 80, height: 70)
        }
        .accessibilityLabel(listener.isListening ? "Stop and send your answer" : "Answer by voice")
        .sensoryFeedback(.impact, trigger: listener.isListening)
    }

    // MARK: actions

    private func start() {
        ide.open(problemJSON: content.problemJSON(problem.id), problemId: problem.id, language: language, mode: "interview")
        ide.onResult = { r in session.runFinished(r) }
        listener.onSilence = { sendSpeech() }
        session.begin()
    }

    private func advance() {
        if listener.isListening { sendSpeech() }
        session.next()
    }

    private func toggleMic() {
        if listener.isListening { sendSpeech(); return }
        SpeechEngine.shared.stop(owner: "interview")
        Task { @MainActor in
            guard await listener.prepare() else {
                switch listener.availability {
                case .denied: alert = "Microphone or speech recognition access is off. Turn it on in Settings, or type your answers."
                case .unavailable(let why): alert = why
                default: alert = "Speech recognition isn't available right now."
                }
                return
            }
            do { try listener.start() } catch { alert = "Couldn't start the microphone: \(error.localizedDescription)" }
        }
    }

    private func sendSpeech() {
        let text = listener.stop()
        session.candidateSaid(text)
    }

    private func sendDraft() {
        let text = draft
        draft = ""
        session.candidateSaid(text)
    }
}

private struct StageDots: View {
    let current: InterviewSession.Stage
    var body: some View {
        HStack(spacing: 5) {
            ForEach(InterviewSession.Stage.allCases.filter { $0 != .intro }, id: \.rawValue) { s in
                Capsule().fill(s.rawValue <= current.rawValue ? Brand.cyan : Color.white.opacity(0.2))
                    .frame(width: s == current ? 22 : 10, height: 6)
            }
        }
        .accessibilityLabel("Stage: \(current.title)")
    }
}

private struct ScorecardView: View {
    @ObservedObject var session: InterviewSession
    let seconds: Int
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(session.score.verdict).font(.system(size: 34, weight: .heavy, design: .rounded))
                        .foregroundStyle(session.score.average >= 2.75 ? Brand.mint : Brand.amber)
                    Text("\(seconds / 60) min · \(session.hintsUsed) hint\(session.hintsUsed == 1 ? "" : "s") · target \(session.minutesTarget) min")
                        .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                }
                row("Communication", session.score.communication, "Clarifying questions and thinking out loud")
                row("Problem solving", session.score.problemSolving, "Found the right pattern, with few hints")
                row("Coding", session.score.coding, "Working, tested code")
                row("Complexity", session.score.complexity, "Correct time and space analysis")
                VStack(alignment: .leading, spacing: 8) {
                    Text("Feedback").font(.headline)
                    ForEach(session.score.notes, id: \.self) { n in Label(n, systemImage: "arrow.right.circle").font(.callout) }
                }
                .padding(14)
                .background(RoundedRectangle(cornerRadius: 16).fill(.white.opacity(0.07)))
                Button { dismiss() } label: {
                    Text("Done").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 14)
                        .background(RoundedRectangle(cornerRadius: 14).fill(Brand.gradient))
                }
            }
            .foregroundStyle(.white)
            .padding(18)
        }
    }

    private func row(_ title: String, _ value: Int, _ detail: String) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline)
                Text(detail).font(.caption).foregroundStyle(.white.opacity(0.6))
            }
            Spacer()
            HStack(spacing: 4) {
                ForEach(1...4, id: \.self) { i in
                    RoundedRectangle(cornerRadius: 3).fill(i <= value ? Brand.cyan : Color.white.opacity(0.15)).frame(width: 18, height: 10)
                }
            }
            .accessibilityLabel("\(value) out of 4")
        }
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 16).fill(.white.opacity(0.07)))
    }
}
