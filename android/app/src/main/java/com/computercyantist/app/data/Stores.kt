package com.computercyantist.app.data

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File
import java.time.LocalDate
import java.util.UUID

val AppJson = Json { ignoreUnknownKeys = true; explicitNulls = false }

// ------------------------------------------------------------------ content

class LoadedContent(
    val patterns: List<PatternInfo>,
    val problems: List<Problem>,
    val subjects: List<Subject>,
    val books: List<Book>,
    val tracks: List<Track>,
    val paths: List<CareerPath>,
    /** problems.json entries as raw JSON (the IDE gets them verbatim, judge spec included) */
    val rawProblems: Map<String, JsonObject>,
)

/** The bundled content (assets/content), loaded once off the main thread. */
class ContentRepository(private val context: Context) {
    private val _content = MutableStateFlow<LoadedContent?>(null)
    val content: StateFlow<LoadedContent?> = _content.asStateFlow()
    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()
    private val tutorialCache = HashMap<String, Map<String, List<Frame>>>()

    private fun read(name: String): String = context.assets.open("content/$name").bufferedReader().use { it.readText() }

    suspend fun load() {
        if (_content.value != null) return
        try {
            val c = withContext(Dispatchers.IO) {
                val problemsText = read("problems.json")
                val p = AppJson.decodeFromString(ProblemsFile.serializer(), problemsText)
                val raw = AppJson.parseToJsonElement(problemsText).jsonObject["problems"]!!.jsonArray
                    .associate { e -> e.jsonObject["id"]!!.jsonPrimitive.content to e.jsonObject }
                LoadedContent(
                    patterns = p.patterns,
                    problems = p.problems,
                    subjects = AppJson.decodeFromString(ReviewerFile.serializer(), read("reviewer.json")).subjects,
                    books = AppJson.decodeFromString(BooksFile.serializer(), read("books.json")).books,
                    tracks = AppJson.decodeFromString(TracksFile.serializer(), read("tracks.json")).tracks,
                    paths = AppJson.decodeFromString(PathsFile.serializer(), read("paths.json")).paths,
                    rawProblems = raw,
                )
            }
            _content.value = c
        } catch (e: Exception) {
            _error.value = e.message ?: e.toString()
        }
    }

    fun tutorial(problemId: String): Map<String, List<Frame>> {
        tutorialCache[problemId]?.let { return it }
        val t = try {
            val text = read("tutorials/$problemId.json")
            val obj = AppJson.parseToJsonElement(text).jsonObject
            obj.mapValues { (_, v) -> AppJson.decodeFromJsonElement(kotlinx.serialization.builtins.ListSerializer(Frame.serializer()), v) }
        } catch (e: Exception) {
            emptyMap()
        }
        tutorialCache[problemId] = t
        return t
    }

    /** Every raw problem (the IDE self-test runs all of them). */
    fun allProblemsJson(): JsonArray = JsonArray(content.value?.rawProblems?.values?.toList() ?: emptyList())
}

fun LoadedContent.problem(id: String): Problem? = problems.firstOrNull { it.id == id }
fun LoadedContent.pattern(id: String): PatternInfo? = patterns.firstOrNull { it.id == id }
fun LoadedContent.subject(id: String): Subject? = subjects.firstOrNull { it.id == id }
fun LoadedContent.book(id: String): Book? = books.firstOrNull { it.id == id }
fun LoadedContent.track(id: String): Track? = tracks.firstOrNull { it.id == id }
fun LoadedContent.careerPath(id: String): CareerPath? = paths.firstOrNull { it.id == id }
fun LoadedContent.bite(id: String): Pair<Subject, Bite>? {
    for (s in subjects) for (b in s.allBites) if (b.id == id) return s to b
    return null
}
val LoadedContent.algorithmProblems: List<Problem> get() = problems.filter { it.isAlgorithm }
val LoadedContent.biteCount: Int get() = subjects.sumOf { it.allBites.size }

/** A deterministic bite of the day. */
fun LoadedContent.biteOfTheDay(): Pair<Subject, Bite>? {
    val all = subjects.flatMap { s -> s.allBites.map { s to it } }
    if (all.isEmpty()) return null
    val day = LocalDate.now().toEpochDay().toInt()
    return all[Math.floorMod(day, all.size)]
}

/** Problems for a mock-interview focus: "any", "pattern:sliding-window" or "cat:ai-engineering". */
fun LoadedContent.problemsFor(focus: String, difficulty: String): List<Problem> = problems.filter { p ->
    if (!p.isAlgorithm) return@filter false
    if (difficulty != "Any" && p.diff != difficulty) return@filter false
    when {
        focus.startsWith("pattern:") -> focus.removePrefix("pattern:") in p.patterns
        focus.startsWith("cat:") -> p.cat == focus.removePrefix("cat:")
        else -> true
    }
}

// ------------------------------------------------------------------ progress

@Serializable data class BookPosition(val chapter: Int, val para: Int)
@Serializable data class SRSItem(val interval: Int, val ease: Double, val due: String, val reps: Int)
@Serializable data class MockAttempt(val id: String, val problemId: String, val date: String, val seconds: Int, val rating: Int, val hints: Int)

@Serializable
data class ProgressData(
    val solved: Set<String> = emptySet(),
    val bookmarked: Set<String> = emptySet(),
    val watched: Set<String> = emptySet(),
    val learned: Set<String> = emptySet(),
    val quiz: Map<String, Boolean> = emptyMap(),
    val notes: Map<String, String> = emptyMap(),
    val lastProblem: String? = null,
    val lastBook: String? = null,
    val books: Map<String, BookPosition> = emptyMap(),
    val activeDays: List<String> = emptyList(),
    val activity: Map<String, Int> = emptyMap(),
    val srs: Map<String, SRSItem> = emptyMap(),
    val mocks: List<MockAttempt> = emptyList(),
)

/** Your progress, saved as JSON in the app's private files (same format as the iOS app). */
class ProgressStore(context: Context) {
    private val file = File(context.filesDir, "progress.json")
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var saveJob: Job? = null
    private val _data = MutableStateFlow(load())
    val data: StateFlow<ProgressData> = _data.asStateFlow()

    private fun load(): ProgressData = try {
        if (file.exists()) AppJson.decodeFromString(ProgressData.serializer(), file.readText()) else ProgressData()
    } catch (e: Exception) {
        ProgressData()
    }

    private fun mutate(change: (ProgressData) -> ProgressData) {
        val today = today()
        var d = change(_data.value)
        if (d.activeDays.lastOrNull() != today) d = d.copy(activeDays = d.activeDays + today)
        d = d.copy(activity = d.activity + (today to (d.activity[today] ?: 0) + 1))
        _data.value = d
        saveJob?.cancel()
        val snapshot = d
        saveJob = scope.launch {
            delay(400)
            val tmp = File(file.parentFile, "progress.json.tmp")
            tmp.writeText(AppJson.encodeToString(ProgressData.serializer(), snapshot))
            tmp.renameTo(file)
        }
    }

    fun isSolved(id: String) = id in _data.value.solved
    fun isBookmarked(id: String) = id in _data.value.bookmarked
    fun isLearned(id: String) = id in _data.value.learned

    fun toggleSolved(id: String) = mutate { d ->
        val solved = if (id in d.solved) d.solved - id else d.solved + id
        var srs = d.srs
        if (id in solved && srs["p:$id"] == null) srs = srs + ("p:$id" to SRSItem(1, 2.3, day(1), 0))
        d.copy(solved = solved, srs = srs)
    }

    /** Solving a problem in the editor (every test passes) marks it solved; it never un-marks. */
    fun markSolved(id: String) { if (!isSolved(id)) toggleSolved(id) }
    fun toggleBookmark(id: String) = mutate { it.copy(bookmarked = if (id in it.bookmarked) it.bookmarked - id else it.bookmarked + id) }
    fun markWatched(key: String) = mutate { it.copy(watched = it.watched + key) }
    fun setLearned(id: String, on: Boolean) = mutate { d ->
        if (on) {
            var srs = d.srs
            if (srs["b:$id"] == null) srs = srs + ("b:$id" to SRSItem(1, 2.3, day(1), 0))
            d.copy(learned = d.learned + id, srs = srs)
        } else d.copy(learned = d.learned - id)
    }

    /** Keys ("p:<problem>" or "b:<bite>") due today or overdue, oldest first. */
    fun dueKeys(d: ProgressData = _data.value): List<String> {
        val today = today()
        return d.srs.filter { it.value.due <= today }.entries.sortedBy { it.value.due }.map { it.key }
    }

    /** grade: 0 again, 1 hard, 2 good, 3 easy (SM-2 style). */
    fun review(key: String, grade: Int) = mutate { d ->
        var item = d.srs[key] ?: SRSItem(1, 2.3, day(0), 0)
        item = when (grade) {
            0 -> item.copy(interval = 1, ease = maxOf(1.3, item.ease - 0.2))
            1 -> item.copy(interval = maxOf(1, Math.round(item.interval * 1.2).toInt()), ease = maxOf(1.3, item.ease - 0.15))
            2 -> item.copy(interval = maxOf(2, Math.round(item.interval * item.ease).toInt()))
            else -> item.copy(interval = maxOf(3, Math.round(item.interval * item.ease * 1.3).toInt()), ease = item.ease + 0.15)
        }
        item = item.copy(reps = item.reps + 1, due = day(item.interval))
        d.copy(srs = d.srs + (key to item))
    }

    fun recordMock(problemId: String, seconds: Int, rating: Int, hints: Int) {
        val attempt = MockAttempt(UUID.randomUUID().toString(), problemId, today(), seconds, rating, hints)
        mutate { it.copy(mocks = listOf(attempt) + it.mocks) }
        review("p:$problemId", rating)
    }

    fun recordQuiz(id: String, correct: Boolean) = mutate { it.copy(quiz = it.quiz + (id to correct)) }
    fun setNote(id: String, text: String) = mutate { it.copy(notes = it.notes + (id to text)) }
    fun opened(problem: String) = mutate { it.copy(lastProblem = problem) }
    fun savePosition(book: String, pos: BookPosition) = mutate { it.copy(books = it.books + (book to pos), lastBook = book) }
    fun resetAll() { _data.value = ProgressData(); mutate { it } }

    /** Consecutive active days ending today (or yesterday). */
    fun streak(d: ProgressData = _data.value): Int {
        val days = d.activeDays.toSet()
        var day = LocalDate.now()
        if (day.toString() !in days) day = day.minusDays(1)
        var n = 0
        while (day.toString() in days) { n++; day = day.minusDays(1) }
        return n
    }

    companion object {
        fun today(): String = LocalDate.now().toString()
        fun day(offset: Int): String = LocalDate.now().plusDays(offset.toLong()).toString()
    }
}

// ------------------------------------------------------------------ settings

/** User preferences (SharedPreferences), observable as StateFlows. */
class AppSettings(context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("settings", Context.MODE_PRIVATE)

    private fun str(key: String, def: String) = MutableStateFlow(prefs.getString(key, def) ?: def)
    val presenterId = str("presenter", "mira")
    val voiceName = str("voice", "")
    val speechRate = MutableStateFlow(prefs.getFloat("rate", 1f))
    val language = str("language", "python")
    val captions = MutableStateFlow(prefs.getBoolean("captions", true))
    val appearance = str("appearance", "system")
    val hasOnboarded = MutableStateFlow(prefs.getBoolean("onboarded", false))
    val ideSettings = str("ideSettings", "{}")

    fun setPresenter(v: String) { presenterId.value = v; prefs.edit { putString("presenter", v) } }
    fun setVoice(v: String) { voiceName.value = v; prefs.edit { putString("voice", v) } }
    fun setRate(v: Float) { speechRate.value = v; prefs.edit { putFloat("rate", v) } }
    fun setLanguage(v: String) { language.value = v; prefs.edit { putString("language", v) } }
    fun setCaptions(v: Boolean) { captions.value = v; prefs.edit { putBoolean("captions", v) } }
    fun setAppearance(v: String) { appearance.value = v; prefs.edit { putString("appearance", v) } }
    fun setOnboarded(v: Boolean) { hasOnboarded.value = v; prefs.edit { putBoolean("onboarded", v) } }
    fun setIdeSettings(json: String) { ideSettings.value = json; prefs.edit { putString("ideSettings", json) } }
}

/** Code you wrote in the editor, per problem and language. */
class CodeStore(context: Context) {
    private val dir = File(context.filesDir, "code").apply { mkdirs() }
    private fun file(problem: String, lang: String) = File(dir, problem.replace('/', '_') + if (lang == "python") ".py" else ".java")
    fun load(problem: String, lang: String): String? = file(problem, lang).takeIf { it.exists() }?.readText()
    fun save(problem: String, lang: String, code: String) { file(problem, lang).writeText(code) }
}
