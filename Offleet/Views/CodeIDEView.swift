import SwiftUI

/// Full-screen code editor for a problem (or the playground when `problem` is nil).
struct CodeIDEView: View {
    let problem: Problem?
    var initialLanguage: String? = nil

    @EnvironmentObject private var content: ContentStore
    @EnvironmentObject private var progress: ProgressStore
    @EnvironmentObject private var settings: AppSettings
    @Environment(\.dismiss) private var dismiss
    @StateObject private var ide = IDEController()
    @State private var showStatement = false
    @State private var banner: String?
    @State private var solvedTick = 0

    var body: some View {
        VStack(spacing: 0) {
            header
            if WebAssetHandler.isBundled {
                IDEWebView(controller: ide)
                    .ignoresSafeArea(.container, edges: .bottom)
            } else {
                ContentUnavailableView("Editor not bundled", systemImage: "hammer",
                                       description: Text("Build the IDE first: cd web && npm ci && npm run build"))
            }
        }
        .background(Color(hex: "#0B1A3B").ignoresSafeArea())
        .overlay(alignment: .top) { bannerView }
        .sensoryFeedback(.success, trigger: solvedTick)
        .onAppear(perform: start)
        .sheet(isPresented: $showStatement) {
            if let problem { ProblemStatementSheet(problem: problem) }
        }
        .statusBarHidden(false)
        .preferredColorScheme(.dark)
    }

    private var header: some View {
        HStack(spacing: 12) {
            Button { dismiss() } label: {
                Image(systemName: "xmark").font(.headline).frame(width: 36, height: 36)
                    .background(Circle().fill(Color.white.opacity(0.1)))
            }
            .accessibilityLabel("Close editor")
            VStack(alignment: .leading, spacing: 1) {
                Text(problem.map { "\($0.n). \($0.title)" } ?? "Playground")
                    .font(.subheadline.weight(.bold)).lineLimit(1)
                Text(problem.map { "\($0.diff) · \(Brand.categoryTitle($0.cat))" } ?? "Java & Python scratchpad")
                    .font(.caption).foregroundStyle(.white.opacity(0.6)).lineLimit(1)
            }
            Spacer(minLength: 4)
            if problem != nil {
                Button { showStatement = true } label: {
                    Label("Problem", systemImage: "doc.text").font(.subheadline.weight(.semibold))
                        .padding(.horizontal, 12).padding(.vertical, 8)
                        .background(Capsule().fill(Color.white.opacity(0.1)))
                }
                .accessibilityLabel("Show the problem statement")
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(Color(hex: "#061842"))
    }

    @ViewBuilder private var bannerView: some View {
        if let banner {
            Label(banner, systemImage: "checkmark.seal.fill")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 16).padding(.vertical, 10)
                .background(Capsule().fill(Color(hex: "#15803D")))
                .padding(.top, 60)
                .transition(.move(edge: .top).combined(with: .opacity))
        }
    }

    private func start() {
        let lang = initialLanguage ?? settings.language
        if let problem {
            ide.open(problemJSON: content.problemJSON(problem.id), problemId: problem.id, language: lang)
            progress.opened(problem: problem.id)
        } else {
            ide.open(problemJSON: nil, problemId: nil, language: lang)
        }
        ide.onResult = { r in
            guard let problem, r.kind == "submit", r.status == "Accepted" else { return }
            let first = !progress.isSolved(problem.id)
            progress.markSolved(problem.id)
            solvedTick += 1
            withAnimation(.spring) { banner = first ? "Solved! All \(r.total) tests pass" : "Accepted · \(r.total)/\(r.total) tests" }
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 2_400_000_000)
                withAnimation { banner = nil }
            }
        }
    }
}

/// The statement, examples, constraints and hints, readable while coding.
struct ProblemStatementSheet: View {
    let problem: Problem
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(problem.title).font(.title2.weight(.bold))
                    Text(LocalizedStringKey(problem.statement)).font(.body)
                    ForEach(Array(problem.examples.enumerated()), id: \.offset) { i, ex in
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Example \(i + 1)").font(.subheadline.weight(.bold))
                            Text(ex.input).font(.system(.callout, design: .monospaced))
                            Text("Output: \(ex.out)").font(.system(.callout, design: .monospaced))
                            if let why = ex.why { Text(why).font(.callout).foregroundStyle(.secondary) }
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(RoundedRectangle(cornerRadius: 12).fill(Color(uiColor: .secondarySystemBackground)))
                    }
                    if !problem.constraints.isEmpty {
                        Text("Constraints").font(.subheadline.weight(.bold))
                        ForEach(problem.constraints, id: \.self) { c in
                            Label(c, systemImage: "smallcircle.filled.circle").font(.callout)
                        }
                    }
                    if !problem.hints.isEmpty {
                        Text("Hints").font(.subheadline.weight(.bold))
                        ForEach(Array(problem.hints.enumerated()), id: \.offset) { i, h in
                            DisclosureGroup("Hint \(i + 1)") { Text(h).font(.callout).frame(maxWidth: .infinity, alignment: .leading) }
                        }
                    }
                }
                .padding(18)
            }
            .navigationTitle("#\(problem.n)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}

/// CI: runs every reference solution through the in-app engines and writes Documents/selftest.json.
struct IDESelfTestView: View {
    @EnvironmentObject private var content: ContentStore
    @StateObject private var ide = IDEController()
    @State private var summary = "Running…"

    var body: some View {
        VStack(spacing: 16) {
            Text("IDE self-test").font(.title2.weight(.bold))
            Text(summary).font(.system(.body, design: .monospaced)).multilineTextAlignment(.center)
            IDEWebView(controller: ide).frame(height: 200).opacity(0.3)
        }
        .padding()
        .task {
            while !content.isLoaded { try? await Task.sleep(nanoseconds: 100_000_000) }
            let started = Date()
            let r = await ide.selfTest(problems: content.allProblemsJSON)
            var out = r
            out["wallSeconds"] = Int(Date().timeIntervalSince(started))
            let pass = (r["pass"] as? Int) ?? 0, fail = (r["fail"] as? Int) ?? -1
            summary = "pass \(pass) · fail \(fail)\nmode \((r["mode"] as? String) ?? "?")"
            let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("selftest.json")
            if let d = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted]) { try? d.write(to: url) }
            NSLog("CC-SELFTEST %@", String(data: (try? JSONSerialization.data(withJSONObject: out)) ?? Data(), encoding: .utf8) ?? "")
        }
    }
}
