package com.computercyantist.app.ui.interview

import com.computercyantist.app.data.Approach
import com.computercyantist.app.data.Example
import com.computercyantist.app.data.Problem
import com.computercyantist.app.ui.ide.IdeResult
import com.computercyantist.app.ui.interview.InterviewSession.Companion.canonical
import com.computercyantist.app.ui.interview.InterviewSession.Companion.parseComplexity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class InterviewSessionTest {
    @Test
    fun canonicalForms() {
        val cases = mapOf(
            "O(n)" to "n", "O(1)" to "1", "O(1) extra" to "1", "O(n log n)" to "nlogn", "O(log n)" to "logn",
            "O(n²)" to "n^2", "O(n^2)" to "n^2", "O(m·n)" to "m*n", "O(n * m)" to "m*n", "O(n + k)" to "k+n",
            "O(k) per call" to "k", "O(n) amortized" to "n", "linear" to "n", "constant" to "1", "quadratic" to "n^2",
            "n squared" to "n^2", "O(n) time, O(1) space" to "n", "one" to "1", "login" to "logn", "n log in" to "nlogn",
            "O(26)" to "26", "O(V + E)" to "e+v",
        )
        for ((input, expected) in cases) assertEquals(input, expected, canonical(input))
        assertEquals(null, canonical(""))
        assertEquals(null, canonical(null))
    }

    private fun check(text: String, time: String?, space: String?) =
        assertEquals(text, time to space, parseComplexity(text))

    @Test
    fun spokenComplexities() {
        check("O(n) time and O(1) space", "n", "1")
        check("space is O(1) and time is O(n log n)", "nlogn", "1")
        check("linear time, constant space", "n", "1")
        check("it's O(n log n) because of the sort, and O(n) extra space", "nlogn", "n")
        check("time complexity is O(n squared) and space is constant", "n^2", "1")
        check("O of n time, O of one space", "n", "1")
        check("n log n", "nlogn", null)
        check("we need linear time and linear space", "n", "n")
        check("O(m * n) time and O(1) space", "m*n", "1")
        check("big O of n log n time", "nlogn", null)
        check("constant", "1", null)
        check("O(log n) time, O(1) space", "logn", "1")
        check("the time is O(n) and the space is O(n)", "n", "n")
        check("quadratic", "n^2", null)
        check("O(n^2) time", "n^2", null)
        check("O(n²)", "n^2", null)
        check("O of N", "n", null)
        check("space o(1)", null, "1")
        check("O(1) space and O(n) time", "n", "1")
        check("I think it's linear", "n", null)
        check("no idea", null, null)
    }

    @Test
    fun speakableText() {
        assertEquals("1 at most n at most 10^5", InterviewSession.speakable("1 ≤ n ≤ 10^5"))
        assertEquals("Use a map", InterviewSession.speakable("Use a `map`"))
        assertEquals("O of n log n", InterviewSession.speakable("O(n log n)"))
        assertEquals("0 at most s.length at most 5 times 10^4", InterviewSession.speakable("0 ≤ s.length ≤ 5 * 10^4"))
        assertEquals("Return the bold answer", InterviewSession.speakable("Return the **bold** answer"))
    }

    @Test
    fun moveOnPhrases() {
        assertTrue(InterviewSession.wantsToMoveOn("no questions, let's start"))
        assertTrue(InterviewSession.wantsToMoveOn("no"))
        assertTrue(InterviewSession.wantsToMoveOn("i'm ready"))
        assertFalse(InterviewSession.wantsToMoveOn("can the array be empty"))
    }

    private val problem = Problem(
        id = "longest-substring", n = 3, title = "Longest Substring Without Repeating Characters", diff = "Medium", cat = "algorithms",
        patterns = listOf("sliding-window", "hash-map"),
        statement = "Given a string `s`, return the length of the longest substring without repeating characters.",
        examples = listOf(Example("s = \"abcabcbb\"", "3", "\"abc\" is the longest.")),
        constraints = listOf("0 ≤ s.length ≤ 5 * 10^4"),
        hints = listOf("Keep a window of distinct characters.", "Remember where each character was last seen."),
        approaches = listOf(Approach("a1", "Sliding window", "sliding-window", "O(n)", "O(k)", "Grow the window; jump the left edge past repeats.")),
    )

    @Test
    fun strongInterview() {
        val said = mutableListOf<String>()
        val s = InterviewSession(problem, "Mira") { said.add(it) }
        s.begin()
        assertEquals(InterviewSession.Stage.CLARIFY, s.stage)
        assertTrue(said.last().startsWith("Hi, I'm Mira"))
        s.candidateSaid("Can the string be empty?")
        assertTrue(said.last(), said.last().startsWith("Good question. 0 at most s.length at most 5 times 10^4."))
        s.candidateSaid("No more questions")
        assertEquals(InterviewSession.Stage.APPROACH, s.stage)
        s.candidateSaid("I would use a sliding window with a hash map of the last index of each character, expanding right and jumping left past repeats")
        assertEquals(InterviewSession.Stage.CODE, s.stage)
        assertTrue(said.last(), said.any { it.startsWith("That works: a sliding window is a good fit here.") })
        s.candidateSaid("I keep a map from character to index and move the left pointer when I see a repeat")
        s.runFinished(IdeResult("run", "python", "Wrong Answer", 2, 3, 10))
        assertTrue(said.last(), said.last().startsWith("2 of 3 pass"))
        s.runFinished(IdeResult("submit", "python", "Accepted", 12, 12, 20))
        assertEquals(InterviewSession.Stage.COMPLEXITY, s.stage)
        s.candidateSaid("It's O(n) time and O(k) space for the map")
        assertEquals(InterviewSession.Stage.DONE, s.stage)
        assertEquals(4, s.score.coding)
        assertEquals(4, s.score.complexity)
        assertEquals(4, s.score.problemSolving)
        assertEquals(4, s.score.communication)
        assertEquals("Strong hire", s.score.verdict)
        assertEquals(3, s.score.rating)
        assertTrue(said.last(), said.last().contains("Overall I'd say: Strong hire."))
    }

    @Test
    fun weakInterviewWithHints() {
        val s = InterviewSession(problem, "Theo") {}
        s.voiceOn = false
        s.begin()
        s.next() // no questions
        assertEquals(InterviewSession.Stage.APPROACH, s.stage)
        s.candidateSaid("brute force, check every substring")
        assertEquals(InterviewSession.Stage.APPROACH, s.stage)
        assertEquals(1, s.hintsUsed)
        s.next()
        assertEquals(InterviewSession.Stage.CODE, s.stage)
        s.candidateSaid("I'm stuck, can I get a hint")
        assertEquals(2, s.hintsUsed)
        s.runFinished(IdeResult("run", "java", "Compile Error", 0, 3, 5))
        s.next()
        assertEquals(InterviewSession.Stage.COMPLEXITY, s.stage)
        s.candidateSaid("O(n squared) time")
        assertEquals(InterviewSession.Stage.DONE, s.stage)
        assertEquals(1, s.score.coding)
        assertEquals(1, s.score.complexity)
        assertEquals(2, s.score.problemSolving)
        assertEquals(1, s.score.communication)
        assertEquals("No hire", s.score.verdict)
        assertEquals(0, s.score.rating)
        assertTrue(s.messages.none { it.text.isBlank() })
    }
}
