package com.computercyantist.app.ui.interview

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.computercyantist.app.data.Problem
import com.computercyantist.app.ui.ide.IdeResult
import java.util.regex.Pattern

/**
 * A spoken mock interview: the interviewer reads the problem, answers clarifying questions, listens to your
 * approach, watches you code in the IDE, asks for the complexity and grades the session like a real loop.
 * Same rules as the iOS app (Offleet/Views/InterviewSimView.swift). `speak` voices the interviewer's lines.
 */
class InterviewSession(val problem: Problem, val interviewerName: String, private val speak: (String) -> Unit) {
    enum class Stage(val title: String) {
        INTRO("Introduction"), CLARIFY("Clarify"), APPROACH("Approach"), CODE("Code"), COMPLEXITY("Complexity"), DONE("Feedback")
    }

    data class Message(val id: Int, val fromInterviewer: Boolean, val text: String)

    data class Score(
        val communication: Int = 1,
        val problemSolving: Int = 1,
        val coding: Int = 1,
        val complexity: Int = 1,
        val notes: List<String> = emptyList(),
    ) {
        val average: Double get() = (communication + problemSolving + coding + complexity) / 4.0
        val verdict: String
            get() = when {
                average >= 3.5 -> "Strong hire"
                average >= 2.75 -> "Hire"
                average >= 2 -> "Lean no hire"
                else -> "No hire"
            }
        /** 0 again … 3 easy, for the spaced-repetition review. */
        val rating: Int
            get() = when {
                average >= 3.5 -> 3
                average >= 2.75 -> 2
                average >= 2 -> 1
                else -> 0
            }
    }

    var stage by mutableStateOf(Stage.INTRO)
        private set
    val messages = mutableStateListOf<Message>()
    var hintsUsed by mutableIntStateOf(0)
        private set
    var score by mutableStateOf(Score())
        private set
    var voiceOn by mutableStateOf(true)
    val startedAt: Long = System.currentTimeMillis()

    private var nextId = 0
    private var questions = 0
    private var approachWords = 0
    private var thinkAloudWords = 0
    private var approachRecognized = false
    private var nudged = false
    private var bestPassed = 0
    private var bestTotal = 0
    private var bestAccepted = false
    private var compileErrors = 0
    private var timeRight = false
    private var spaceRight = false
    private var answeredComplexity = false

    val minutesTarget: Int get() = when (problem.diff) { "Easy" -> 20; "Medium" -> 30; else -> 40 }

    // ------------------------------------------------------------------ flow

    fun begin() {
        if (messages.isNotEmpty()) return
        say("Hi, I'm $interviewerName, thanks for joining. Today's problem is ${problem.title}. ${speakable(problem.statement)} " +
            "Take a moment to read it on screen. Do you have any clarifying questions before we start?")
        stage = Stage.CLARIFY
    }

    /** Something the candidate said (transcribed speech or typed text). */
    fun candidateSaid(raw: String) {
        val text = raw.trim()
        if (text.isEmpty()) return
        messages.add(Message(nextId++, false, text))
        val lower = text.lowercase()
        when (stage) {
            Stage.INTRO, Stage.CLARIFY -> {
                if (wantsToMoveOn(lower) && !lower.contains("?")) {
                    toApproach()
                } else {
                    questions += 1
                    say(answer(lower) + " Anything else, or shall we talk about your approach?")
                }
            }
            Stage.APPROACH -> {
                approachWords += words(lower)
                evaluateApproach(lower)
            }
            Stage.CODE -> {
                thinkAloudWords += words(lower)
                if (wantsToMoveOn(lower) || lower.contains("done") || lower.contains("finished")) {
                    toComplexity()
                } else if (lower.contains("hint") || lower.contains("stuck")) {
                    giveHint()
                } else {
                    say(listOf("Mm-hm, keep going.", "Sounds reasonable.", "Okay, I'm following.", "Good, talk me through the next part.")[thinkAloudWords % 4])
                }
            }
            Stage.COMPLEXITY -> judgeComplexity(lower)
            Stage.DONE -> {}
        }
    }

    fun next() {
        when (stage) {
            Stage.INTRO, Stage.CLARIFY -> toApproach()
            Stage.APPROACH -> {
                if (!approachRecognized && !nudged) say("No problem, let's start coding and figure it out as we go.")
                toCode()
            }
            Stage.CODE -> toComplexity()
            Stage.COMPLEXITY -> finish()
            Stage.DONE -> {}
        }
    }

    fun giveHint() {
        if (hintsUsed >= problem.hints.size) {
            say("I don't have more hints. Try a small example by hand and look for the repeated work.")
            return
        }
        val h = problem.hints[hintsUsed]
        hintsUsed += 1
        say("Here's a nudge: ${speakable(h)}")
    }

    /** The IDE reports a run or submit. */
    fun runFinished(r: IdeResult) {
        if (stage != Stage.CODE) return
        if (r.status == "Compile Error") {
            compileErrors += 1
            say("Looks like it doesn't compile yet. Check the highlighted line.")
            return
        }
        if (r.passed > bestPassed || (r.kind == "submit" && r.status == "Accepted")) {
            bestPassed = r.passed
            bestTotal = r.total
            bestAccepted = r.kind == "submit" && r.status == "Accepted"
        }
        when {
            r.kind == "submit" && r.status == "Accepted" -> {
                say("All ${r.total} tests pass. Nice work.")
                toComplexity()
            }
            r.status == "Accepted" -> say("The examples pass. Are there edge cases you'd test before submitting?")
            r.status == "Time Limit Exceeded" -> say("That's timing out. Is there a loop that never ends, or work we could avoid repeating?")
            r.status == "Runtime Error" -> say("It crashed on one of the inputs. What happens at the boundaries?")
            else -> say("${r.passed} of ${r.total} pass. Walk me through the failing input step by step.")
        }
    }

    private fun toApproach() {
        stage = Stage.APPROACH
        say(if (questions == 0) "Okay. Before you code, how would you approach it? Talk me through the idea and its complexity."
            else "Great questions. So, how would you approach it? Walk me through your idea.")
    }

    private fun toCode() {
        stage = Stage.CODE
        say("Go ahead and code it in the editor. Think out loud, I'm listening. Tap Run to try the examples and Submit when you're ready.")
    }

    private fun toComplexity() {
        if (stage == Stage.COMPLEXITY || stage == Stage.DONE) return
        stage = Stage.COMPLEXITY
        say("What's the time and space complexity of your solution?")
    }

    private fun finish() {
        if (stage == Stage.DONE) return
        stage = Stage.DONE
        computeScore()
        say("Thanks, that's time. ${score.notes.firstOrNull().orEmpty()} Overall I'd say: ${score.verdict}.")
    }

    // ------------------------------------------------------------------ answers

    private fun answer(q: String): String {
        val cons = problem.constraints
        fun constraint(words: List<String>): String? = cons.firstOrNull { c -> words.any { c.lowercase().contains(it) } }
        val ex = problem.examples.firstOrNull()
        if (listOf("empty", "zero", "null", "nothing", "no element").any { q.contains(it) }) {
            constraint(listOf("length", "size", "≤", "<=", "at least", "1 ≤", "0 ≤"))?.let { return "Good question. ${speakable(it)}." }
            return "Good question. Handle it gracefully; an empty input should give the natural empty answer."
        }
        if (listOf("negative", "range", "large", "big", "overflow", "constraint", "how many", "size", "length", "limit", "bound").any { q.contains(it) }) {
            if (cons.isNotEmpty()) return "Sure. " + cons.take(3).joinToString(". ") { speakable(it) } + "."
            return "Assume sizes that fit comfortably in memory, so aim for linear or n log n time."
        }
        if (listOf("duplicate", "unique", "distinct", "repeat").any { q.contains(it) }) {
            val s = problem.statement.lowercase()
            constraint(listOf("distinct", "unique", "duplicate"))?.let { return speakable(it) + "." }
            if (s.contains("distinct") || s.contains("unique")) return "Yes, the statement says the values are distinct."
            return "Duplicates can appear unless the statement says otherwise."
        }
        if (listOf("sorted", "order").any { q.contains(it) }) {
            return if (problem.statement.lowercase().contains("sorted")) "Yes, the input is sorted, as the statement says. That's worth using."
            else "Don't assume any particular order."
        }
        if (listOf("example", "walk", "sample", "input look").any { q.contains(it) } && ex != null) {
            return "Sure. For ${speakable(ex.input)}, the answer is ${speakable(ex.out)}. ${ex.why?.let { speakable(it) } ?: ""}"
        }
        if (listOf("return", "output", "answer", "result").any { q.contains(it) } && ex != null) {
            return "You return the result directly. For the first example that's ${speakable(ex.out)}."
        }
        if (listOf("valid", "always", "guarantee", "exist").any { q.contains(it) }) {
            return "You can assume the input is valid and matches the constraints."
        }
        cons.firstOrNull()?.let { return "Good question. The key constraint is: ${speakable(it)}." }
        return "Good question. Assume the input follows the statement."
    }

    private fun evaluateApproach(text: String) {
        val hits = problem.patterns.filter { id -> (patternWords[id] ?: emptyList()).any { text.contains(it) } }
        val brute = bruteWords.any { text.contains(it) }
        if (hits.isNotEmpty()) {
            approachRecognized = true
            val name = hits.firstOrNull()?.let { patternName(it) } ?: "that"
            say("That works: $name is a good fit here. " +
                (if (mentionsComplexity(text)) "" else "What complexity would that give us? Actually, let's see it in code first. ") + "Go ahead.")
            toCode()
        } else if (brute && !nudged) {
            nudged = true
            say("That would work as a starting point. Can we do better than checking everything? " +
                (problem.hints.firstOrNull()?.let { "Think about this: ${speakable(it)}" } ?: ""))
            if (problem.hints.isNotEmpty()) hintsUsed = maxOf(hintsUsed, 1)
        } else if (!nudged) {
            nudged = true
            val h = problem.hints.firstOrNull()
            if (h != null) {
                hintsUsed = maxOf(hintsUsed, 1)
                say("Let me give you a nudge. ${speakable(h)} How would you use that?")
            } else {
                say("Think about which data structure makes the repeated lookups cheap. How would you use it?")
            }
        } else {
            say("Okay, let's code it and refine as we go.")
            toCode()
        }
    }

    private fun judgeComplexity(text: String) {
        answeredComplexity = true
        val (time, space) = parseComplexity(text)
        val options = problem.approaches.map { Triple(canonical(it.time), canonical(it.space), it) }
        val timeMatches = options.filter { time != null && it.first == time }
        timeRight = timeMatches.isNotEmpty()
        val pool = if (timeRight) timeMatches else options
        spaceRight = space != null && pool.any { it.second == space }
        val ref = pool.firstOrNull()?.third
        if (ref == null) { finish(); return }
        when {
            timeRight && spaceRight -> say("Exactly: ${speakable(ref.time)} time and ${speakable(ref.space)} space.")
            timeRight -> say("Time is right, ${speakable(ref.time)}. For space I'd say ${speakable(ref.space)}.")
            time == null && space == null -> say("I didn't catch a complexity there. This solution runs in ${speakable(ref.time)} time with ${speakable(ref.space)} space.")
            else -> say("Close. The solution runs in ${speakable(ref.time)} time with ${speakable(ref.space)} space.")
        }
        finish()
    }

    private fun computeScore() {
        val notes = mutableListOf<String>()
        val communication = 1 + (if (questions > 0) 1 else 0) + (if (approachWords >= 15) 1 else 0) + (if (thinkAloudWords >= 10) 1 else 0)
        if (questions == 0) notes.add("Ask at least one clarifying question before you dive in.")
        if (thinkAloudWords < 10) notes.add("Keep talking while you code so the interviewer can follow.")
        val problemSolving = if (approachRecognized) (if (hintsUsed == 0) 4 else if (hintsUsed == 1) 3 else 2) else (if (hintsUsed > 0) 2 else 1)
        if (!approachRecognized) notes.add("Name the pattern you're using; interviewers listen for it.")
        val coding = when {
            bestAccepted -> 4
            bestTotal > 0 && bestPassed == bestTotal -> 3
            bestPassed > 0 -> 2
            else -> 1
        }
        if (!bestAccepted) notes.add("Get to a passing submit; run the examples early and often.")
        val complexity = if (timeRight && spaceRight) 4 else if (timeRight) 3 else if (spaceRight) 2 else 1
        if (!(timeRight && spaceRight)) notes.add("State both time and space complexity, with a one-line reason.")
        if (notes.isEmpty()) notes.add("Clear communication, a clean solution and the right complexity.")
        score = Score(communication, problemSolving, coding, complexity, notes)
    }

    private fun say(text: String) {
        messages.add(Message(nextId++, true, text))
        if (voiceOn) speak(text)
    }

    // ------------------------------------------------------------------ language helpers

    companion object {
        val patternWords: Map<String, List<String>> = mapOf(
            "two-pointers" to listOf("two pointer", "2 pointer", "two-pointer", "left and right", "left pointer", "right pointer", "both ends", "opposite end", "pointers"),
            "sliding-window" to listOf("sliding window", "window", "expand", "shrink"),
            "fast-slow" to listOf("fast and slow", "slow and fast", "fast pointer", "slow pointer", "tortoise", "hare", "floyd"),
            "hash-map" to listOf("hash", "map", "dictionary", "set", "lookup", "seen", "frequency", "counter", "count"),
            "prefix-sum" to listOf("prefix", "running sum", "cumulative", "running total"),
            "binary-search" to listOf("binary search", "binary", "mid", "middle", "halve", "half"),
            "stack" to listOf("stack", "push", "pop"),
            "monotonic-stack" to listOf("monotonic", "stack", "next greater", "next smaller"),
            "heap" to listOf("heap", "priority queue", "min heap", "max heap", "top k"),
            "intervals" to listOf("sort by start", "interval", "merge", "overlap"),
            "linked-list" to listOf("dummy", "pointer", "reverse", "linked"),
            "tree" to listOf("recursion", "recursive", "dfs", "depth first", "subtree", "bfs", "level order", "traversal"),
            "graph" to listOf("bfs", "dfs", "breadth", "depth", "visited", "queue", "graph", "topological", "neighbor"),
            "backtracking" to listOf("backtrack", "recursion", "recursive", "choose", "permutation", "subset", "combination"),
            "dp" to listOf("dynamic programming", "dp", "memo", "tabulation", "subproblem", "recurrence", "cache"),
            "greedy" to listOf("greedy", "sort", "best choice", "locally"),
            "bits" to listOf("xor", "bit", "mask", "shift"),
            "math" to listOf("math", "formula", "modulo", "gcd", "digit"),
            "trie" to listOf("trie", "prefix tree"),
            "union-find" to listOf("union find", "union-find", "disjoint", "union"),
            "matrix" to listOf("matrix", "grid", "row", "column", "layer"),
            "sorting" to listOf("sort"),
            "design" to listOf("class", "map", "list", "queue", "linked list"),
        )
        val bruteWords = listOf("brute force", "brute-force", "nested loop", "every pair", "all pairs", "two loops", "check every", "check all", "quadratic", "n squared")

        fun patternName(id: String): String = mapOf(
            "two-pointers" to "two pointers", "sliding-window" to "a sliding window", "fast-slow" to "fast and slow pointers",
            "hash-map" to "a hash map", "prefix-sum" to "prefix sums", "binary-search" to "binary search", "stack" to "a stack",
            "monotonic-stack" to "a monotonic stack", "heap" to "a heap", "intervals" to "sorting the intervals", "linked-list" to "pointer rewiring",
            "tree" to "a tree traversal", "graph" to "a graph search", "backtracking" to "backtracking", "dp" to "dynamic programming",
            "greedy" to "a greedy choice", "bits" to "bit manipulation", "math" to "the math", "trie" to "a trie", "union-find" to "union-find",
            "matrix" to "walking the grid", "sorting" to "sorting", "design" to "that design",
        )[id] ?: id

        fun words(s: String): Int = s.split(' ', '\n').count { it.isNotEmpty() }

        fun wantsToMoveOn(s: String): Boolean =
            listOf("no question", "no more", "that's all", "thats all", "i'm ready", "im ready", "let's start", "lets start", "move on",
                "let's move", "go ahead", "no, ", "nope", "all good", "i'm good", "im good", "i am done", "i'm done", "im done").any { s.contains(it) } ||
                s == "no" || s == "no." || s == "nope."

        fun mentionsComplexity(s: String): Boolean {
            val (t, sp) = parseComplexity(s)
            return t != null || sp != null
        }

        /** Text that reads well aloud: no markdown, symbols spelled out. */
        fun speakable(s: String): String {
            // "5 * 10^4" is multiplication; other asterisks are markdown emphasis
            var t = s.replace(" * ", " times ").replace("`", "").replace("**", "").replace("*", "")
            t = t.replace("≤", " at most ").replace("≥", " at least ").replace("<=", " at most ").replace(">=", " at least ")
                .replace("²", " squared").replace("·", " times ")
            t = t.replace("O(1)", "O of 1").replace("O(n)", "O of n").replace("O(n log n)", "O of n log n").replace("O(log n)", "O of log n")
            while (t.contains("  ")) t = t.replace("  ", " ")
            return t.trim()
        }

        /** "O(n log n)" / "n log n" / "linear" -> a canonical string like "nlogn"; null if none. */
        fun canonical(s: String?): String? {
            var t = s?.lowercase() ?: return null
            t = t.replace("²", "^2").replace("·", "*").replace("×", "*")
            for (w in listOf(" extra", " per call", " per operation", " amortised", " amortized", " build", " query", "big ", "time", "space")) t = t.replace(w, "")
            val comma = t.indexOf(',')
            if (comma >= 0) t = t.substring(0, comma)
            val words = listOf("constant" to "1", "linear" to "n", "quadratic" to "n^2", "n squared" to "n^2", "logarithmic" to "logn",
                "o of " to "o(", "oh of " to "o(", "times" to "*", "plus" to "+")
            for ((a, b) in words) t = t.replace(a, b)
            t = t.replace("o(", "").replace("(", "").replace(")", "")
            t = t.filter { !it.isWhitespace() }
            if (t.isEmpty()) return null
            val heard = mapOf("one" to "1", "n2" to "n^2", "login" to "logn", "nlogin" to "nlogn", "end" to "n", "and" to "n", "logend" to "logn", "nlogend" to "nlogn")
            heard[t]?.let { t = it }
            // order-independent products and sums: m*n == n*m, n+m == m+n
            if (t.contains("+")) return t.split('+').filter { it.isNotEmpty() }.sorted().joinToString("+")
            if (t.contains("*")) return t.split('*').filter { it.isNotEmpty() }.sorted().joinToString("*")
            return t
        }

        private val TOKEN: Pattern = Pattern.compile(
            "(?:big\\s+)?(?:o|oh)\\s*(?:of\\s*|\\()\\s*([a-z0-9 ^²·*+]+?)\\s*(?:\\)|(?=\\s+(?:time|space|and|with|for|because|since|extra|memory))|[,.;]|$)" +
                "|\\b(constant|linear|quadratic|logarithmic|n log n|log n|n squared)\\b",
        )
        private val BEFORE: Pattern = Pattern.compile("(time|space|memory)(?:\\s+complexity)?(?:\\s+(?:is|would be|will be|should be|of))?\\s*[:=]?\\s*$")
        private val AFTER: Pattern = Pattern.compile("^\\s*(?:extra\\s+)?(?:in\\s+)?(time|space|memory)")

        private class Tok(val value: String, val start: Int, val end: Int, var kind: String? = null)

        /**
         * Pulls a time and a space complexity out of a spoken answer ("O(n) time and constant space",
         * "space is O(1) and time is O(n log n)", "linear time, constant space").
         */
        fun parseComplexity(text: String): Pair<String?, String?> {
            val s = text.lowercase()
            val toks = mutableListOf<Tok>()
            val m = TOKEN.matcher(s)
            while (m.find()) {
                val g = m.group(1) ?: m.group(2) ?: continue
                val c = canonical(g) ?: continue
                toks.add(Tok(c, m.start(), m.end()))
            }
            // label each mention by the word right before it ("time is O(n)") or right after it ("O(n) time");
            // a word used as a token's trailing label can't also lead the next one
            var consumed = 0
            for (i in toks.indices) {
                val prev = maxOf(if (i > 0) toks[i - 1].end else 0, consumed)
                val next = if (i + 1 < toks.size) toks[i + 1].start else s.length
                var word: String? = null
                if (prev <= toks[i].start) {
                    val b = BEFORE.matcher(s).region(prev, toks[i].start)
                    if (b.find()) word = b.group(1)
                }
                if (word == null && toks[i].end <= next) {
                    val a = AFTER.matcher(s).region(toks[i].end, next)
                    if (a.lookingAt()) {
                        word = a.group(1)
                        consumed = a.end()
                    }
                }
                toks[i].kind = word?.let { if (it == "time") "time" else "space" }
            }
            var time = toks.firstOrNull { it.kind == "time" }?.value
            var space = toks.firstOrNull { it.kind == "space" }?.value
            val rest = toks.filter { it.kind == null }.map { it.value }.toMutableList()
            if (time == null && rest.isNotEmpty()) time = rest.removeAt(0)
            if (space == null && rest.isNotEmpty()) space = rest.removeAt(0)
            return time to space
        }
    }
}
