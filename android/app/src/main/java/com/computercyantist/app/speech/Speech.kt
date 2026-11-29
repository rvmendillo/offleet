package com.computercyantist.app.speech

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import androidx.compose.ui.graphics.Color
import com.computercyantist.app.data.AppSettings
import com.computercyantist.app.ui.theme.Brand
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.Locale

/** The on-screen tutors. Every voice is the phone's own text-to-speech, so it works offline. */
data class Presenter(
    val id: String,
    val name: String,
    val tagline: String,
    val skin: Color,
    val hair: Color,
    val shirt: Color,
    val style: Hair,
    val glasses: Boolean,
    val pitch: Float,
) {
    enum class Hair { BOB, SHORT, CURLY, BUN }

    companion object {
        val all = listOf(
            Presenter("mira", "Mira", "Calm, clear and patient", Color(0xFFF2C6A0), Color(0xFF3B2416), Brand.TealSolid, Hair.BOB, false, 1.05f),
            Presenter("theo", "Theo", "Upbeat and to the point", Color(0xFFC68B5E), Color(0xFF1B1B1F), Brand.Cyan, Hair.SHORT, true, 0.92f),
            Presenter("ada", "Ada", "Loves math and proofs", Color(0xFF8D5A3B), Color(0xFF111014), Brand.BlueSolid, Hair.CURLY, true, 1.0f),
            Presenter("kai", "Kai", "Explains it like a friend", Color(0xFFE9B98F), Color(0xFF5A3A22), Color(0xFF0F766E), Hair.BUN, false, 0.97f),
        )

        fun find(id: String): Presenter = all.firstOrNull { it.id == id } ?: all[0]
    }
}

/**
 * Wraps TextToSpeech: one utterance at a time, owner tracking (so the audiobook and tutorials don't talk over
 * each other), word timing for lip sync, and pause/resume (TextToSpeech has no pause: we stop and continue from
 * the last spoken word).
 */
class SpeechEngine(private val context: Context, private val settings: AppSettings) {
    private val main = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ready = false
    private var pending: (() -> Unit)? = null

    private val _speaking = MutableStateFlow(false)
    val speaking: StateFlow<Boolean> = _speaking.asStateFlow()
    private val _paused = MutableStateFlow(false)
    val paused: StateFlow<Boolean> = _paused.asStateFlow()
    private val _owner = MutableStateFlow<String?>(null)
    val owner: StateFlow<String?> = _owner.asStateFlow()
    /** Time (ms) the last word started: drives the presenters' mouths. */
    private val _lastWordAt = MutableStateFlow(0L)
    val lastWordAt: StateFlow<Long> = _lastWordAt.asStateFlow()
    private val _available = MutableStateFlow(true)
    val available: StateFlow<Boolean> = _available.asStateFlow()

    private var text = ""
    private var offset = 0          // where `text` starts in the original utterance (after a resume)
    private var spokenUpTo = 0      // last word start, within the original utterance
    private var original = ""
    private var completion: (() -> Unit)? = null
    private var utteranceSeq = 0
    private var currentId: String? = null
    private var rateScale = 1f
    private var pitch = 1f

    init {
        tts = TextToSpeech(context.applicationContext) { status ->
            main.post {
                ready = status == TextToSpeech.SUCCESS
                _available.value = ready
                if (ready) {
                    val t = tts ?: return@post
                    val us = t.setLanguage(Locale.US)
                    if (us == TextToSpeech.LANG_MISSING_DATA || us == TextToSpeech.LANG_NOT_SUPPORTED) t.setLanguage(Locale.ENGLISH)
                    t.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    t.setOnUtteranceProgressListener(listener)
                    pending?.invoke()
                    pending = null
                }
            }
        }
    }

    private val listener = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {
            main.post { if (utteranceId == currentId) { _speaking.value = true; _paused.value = false; _lastWordAt.value = System.currentTimeMillis() } }
        }

        override fun onDone(utteranceId: String?) {
            main.post {
                if (utteranceId != currentId) return@post
                _speaking.value = false
                currentId = null
                val done = completion
                completion = null
                done?.invoke()
            }
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
            main.post { if (utteranceId == currentId) { _speaking.value = false; currentId = null } }
        }

        override fun onError(utteranceId: String?, errorCode: Int) {
            main.post { if (utteranceId == currentId) { _speaking.value = false; currentId = null } }
        }

        override fun onRangeStart(utteranceId: String?, start: Int, end: Int, frame: Int) {
            main.post {
                if (utteranceId != currentId) return@post
                spokenUpTo = offset + start
                _lastWordAt.value = System.currentTimeMillis()
            }
        }
    }

    fun voices(): List<Voice> = try {
        tts?.voices?.filter { it.locale.language == "en" }?.sortedWith(compareBy({ it.isNetworkConnectionRequired }, { -it.quality }, { it.name })) ?: emptyList()
    } catch (e: Exception) {
        emptyList()
    }

    /** Speak `text`; `completion` runs when it finishes naturally (not when stopped). */
    fun speak(text: String, owner: String, rateScale: Float = 1f, completion: (() -> Unit)? = null) {
        val run = {
            stop()
            this.original = text
            this.text = text
            this.offset = 0
            this.spokenUpTo = 0
            this.rateScale = rateScale
            this.completion = completion
            _owner.value = owner
            pitch = Presenter.find(settings.presenterId.value).pitch
            utter()
        }
        if (ready) run() else pending = run
    }

    private fun utter() {
        val t = tts ?: return
        val chosen = settings.voiceName.value
        if (chosen.isNotEmpty()) voices().firstOrNull { it.name == chosen }?.let { t.voice = it }
        t.setPitch(pitch)
        t.setSpeechRate((0.55f + 0.45f * settings.speechRate.value * rateScale).coerceIn(0.3f, 2.5f))
        val id = "u${++utteranceSeq}"
        currentId = id
        _speaking.value = true
        _paused.value = false
        t.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), id)
    }

    fun pause() {
        if (!_speaking.value || _paused.value) return
        currentId = null
        tts?.stop()
        _speaking.value = false
        _paused.value = true
    }

    fun resume() {
        if (!_paused.value) return
        // continue from the last word heard (whole utterance again on Android 7, which reports no word timing)
        val from = if (Build.VERSION.SDK_INT >= 26) spokenUpTo.coerceIn(0, original.length) else 0
        offset = from
        text = original.substring(from)
        if (text.isBlank()) { _paused.value = false; completion?.invoke(); completion = null; return }
        utter()
    }

    fun stop() {
        completion = null
        currentId = null
        tts?.stop()
        _speaking.value = false
        _paused.value = false
    }

    /** Stop only if `owner` controls the engine. */
    fun stop(owner: String) { if (_owner.value == owner) stop() }

    fun isActive(owner: String): Boolean = _owner.value == owner && (_speaking.value || _paused.value)
}

/** Speaks a script sentence by sentence (reviewer bites, approach ideas) with the presenter. */
class ScriptReader(private val engine: SpeechEngine, val owner: String) {
    private val scope = CoroutineScope(Dispatchers.Main)
    private val _playing = MutableStateFlow(false)
    val playing: StateFlow<Boolean> = _playing.asStateFlow()
    private val _index = MutableStateFlow(0)
    val index: StateFlow<Int> = _index.asStateFlow()
    var sentences: List<String> = emptyList()
        private set
    private var token = 0

    fun load(text: String) {
        stop()
        sentences = split(text)
        _index.value = 0
    }

    fun toggle() = if (_playing.value) pause() else play()

    fun play() {
        if (sentences.isEmpty()) return
        if (_index.value >= sentences.size) _index.value = 0
        _playing.value = true
        if (engine.owner.value == owner && engine.paused.value) engine.resume() else speakCurrent()
    }

    fun pause() {
        _playing.value = false
        token++
        if (engine.owner.value == owner) engine.pause()
    }

    fun stop() {
        _playing.value = false
        token++
        engine.stop(owner)
    }

    private fun speakCurrent() {
        val i = _index.value
        if (i !in sentences.indices) { _playing.value = false; return }
        val my = ++token
        engine.speak(sentences[i], owner) {
            if (!_playing.value || token != my) return@speak
            if (i + 1 < sentences.size) { _index.value = i + 1; speakCurrent() } else { _index.value = sentences.size; _playing.value = false }
        }
    }

    companion object {
        fun split(text: String): List<String> {
            val out = mutableListOf<String>()
            val cur = StringBuilder()
            for (i in text.indices) {
                val ch = text[i]
                cur.append(ch)
                if (ch == '.' || ch == '!' || ch == '?') {
                    val next = if (i + 1 < text.length) text[i + 1] else ' '
                    if (next == ' ' || next == '\n') {
                        val t = cur.toString().trim()
                        if (t.isNotEmpty()) out.add(t)
                        cur.clear()
                    }
                }
            }
            cur.toString().trim().let { if (it.isNotEmpty()) out.add(it) }
            val merged = mutableListOf<String>()
            for (s in out) if (merged.isNotEmpty() && s.length < 18) merged[merged.size - 1] = merged.last() + " " + s else merged.add(s)
            return merged
        }
    }
}

/** Drives an animated tutorial: shows a frame, speaks its narration, then moves on by itself. */
class TutorialPlayer(private val engine: SpeechEngine) {
    private val scope = CoroutineScope(Dispatchers.Main)
    var frames: List<com.computercyantist.app.data.Frame> = emptyList()
        private set
    private val _index = MutableStateFlow(0)
    val index: StateFlow<Int> = _index.asStateFlow()
    private val _playing = MutableStateFlow(false)
    val playing: StateFlow<Boolean> = _playing.asStateFlow()
    private val _finished = MutableStateFlow(false)
    val finished: StateFlow<Boolean> = _finished.asStateFlow()
    var speed = 1f
    var presenterName = "Mira"
    private var token = 0
    private var advanceJob: Job? = null

    fun load(f: List<com.computercyantist.app.data.Frame>) {
        stop()
        frames = f
        _index.value = 0
        _finished.value = false
    }

    fun play() {
        if (frames.isEmpty()) return
        if (_finished.value) { _finished.value = false; _index.value = 0 }
        _playing.value = true
        if (engine.owner.value == OWNER && engine.paused.value) engine.resume() else speakCurrent()
    }

    fun pause() {
        _playing.value = false
        token++
        advanceJob?.cancel()
        if (engine.owner.value == OWNER) engine.pause()
    }

    fun toggle() = if (_playing.value) pause() else play()

    fun stop() {
        _playing.value = false
        token++
        advanceJob?.cancel()
        engine.stop(OWNER)
    }

    fun next() = go(_index.value + 1)
    fun previous() = go(_index.value - 1)

    fun go(i: Int) {
        if (i !in frames.indices) return
        token++
        advanceJob?.cancel()
        _index.value = i
        _finished.value = false
        if (_playing.value) speakCurrent() else engine.stop(OWNER)
    }

    private fun speakCurrent() {
        val f = frames.getOrNull(_index.value) ?: return
        val my = ++token
        var text = f.speech
        if (_index.value == 0) text = "Hi, I'm $presenterName! $text"
        engine.speak(text, OWNER, speed) {
            advanceJob = scope.launch {
                delay(350)
                if (!_playing.value || token != my) return@launch
                if (_index.value + 1 < frames.size) { _index.value += 1; speakCurrent() } else { _playing.value = false; _finished.value = true }
            }
        }
    }

    companion object { const val OWNER = "tutorial" }
}
