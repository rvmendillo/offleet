package com.computercyantist.app.audio

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.SimpleBasePlayer
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionToken
import com.computercyantist.app.CCApplication
import com.computercyantist.app.MainActivity
import com.computercyantist.app.data.Book
import com.computercyantist.app.data.BookPosition
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * Reads an audiobook aloud with the phone's text-to-speech, paragraph by paragraph. Keeps your place, holds audio
 * focus, has a sleep timer, and drives a media session so it keeps playing (with lock-screen controls) when the
 * screen is off.
 */
class AudiobookController(private val context: Context) {
    private val app get() = context.applicationContext as CCApplication
    private val scope = CoroutineScope(Dispatchers.Main)
    private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var focusRequest: AudioFocusRequest? = null
    private var token = 0
    private var sleepJob: Job? = null
    private var controllerFuture: ListenableFuture<MediaController>? = null
    internal var onChange: (() -> Unit)? = null

    private val _book = MutableStateFlow<Book?>(null)
    val book: StateFlow<Book?> = _book.asStateFlow()
    private val _chapter = MutableStateFlow(0)
    val chapter: StateFlow<Int> = _chapter.asStateFlow()
    private val _para = MutableStateFlow(0)
    val para: StateFlow<Int> = _para.asStateFlow()
    private val _playing = MutableStateFlow(false)
    val playing: StateFlow<Boolean> = _playing.asStateFlow()
    private val _rate = MutableStateFlow(1f)
    val rate: StateFlow<Float> = _rate.asStateFlow()
    /** minutes left on the sleep timer, -1 = end of chapter, null = off */
    private val _sleep = MutableStateFlow<Int?>(null)
    val sleep: StateFlow<Int?> = _sleep.asStateFlow()

    fun open(book: Book, chapter: Int? = null, autoplay: Boolean = true) {
        if (_book.value?.id != book.id) {
            stopSpeech()
            _book.value = book
            val saved = app.progress.data.value.books[book.id]
            _chapter.value = (chapter ?: saved?.chapter ?: 0).coerceIn(0, maxOf(book.chapters.size - 1, 0))
            _para.value = if (chapter == null && saved != null) saved.para else 0
        } else if (chapter != null && chapter != _chapter.value) {
            stopSpeech()
            _chapter.value = chapter.coerceIn(0, book.chapters.size - 1)
            _para.value = 0
        }
        connectSession()
        changed()
        if (autoplay) play()
    }

    fun play() {
        val b = _book.value ?: return
        if (!requestFocus()) return
        _playing.value = true
        app.speech.stop("tutorial")
        if (app.speech.owner.value == OWNER && app.speech.paused.value) app.speech.resume() else speakCurrent(b)
        changed()
    }

    fun pause() {
        if (!_playing.value) return
        _playing.value = false
        token++
        if (app.speech.owner.value == OWNER) app.speech.pause()
        save()
        changed()
    }

    fun toggle() = if (_playing.value) pause() else play()

    fun nextParagraph() = jump(_chapter.value, _para.value + 1)
    fun previousParagraph() = jump(_chapter.value, _para.value - 1)
    fun nextChapter() = jump(_chapter.value + 1, 0)
    fun previousChapter() = jump(if (_para.value > 1) _chapter.value else _chapter.value - 1, 0)
    fun goToChapter(i: Int) = jump(i, 0)

    fun setRate(r: Float) {
        _rate.value = r
        if (_playing.value) { _book.value?.let { speakCurrent(it) } }
    }

    fun setSleep(minutes: Int?) {
        sleepJob?.cancel()
        _sleep.value = minutes
        if (minutes != null && minutes > 0) {
            sleepJob = scope.launch {
                var left = minutes
                while (left > 0) { delay(60_000); left--; _sleep.value = left }
                pause()
                _sleep.value = null
            }
        }
    }

    fun close() {
        pause()
        stopSpeech()
        _book.value = null
        abandonFocus()
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controllerFuture = null
        changed()
    }

    private fun jump(chapter: Int, para: Int) {
        val b = _book.value ?: return
        var c = chapter
        var p = para
        if (p < 0) { c -= 1; p = if (c >= 0) b.chapters[c].paras.size - 1 else 0 }
        if (c < 0) { c = 0; p = 0 }
        if (c >= b.chapters.size) { pause(); return }
        if (p >= b.chapters[c].paras.size) { c += 1; p = 0 }
        if (c >= b.chapters.size) { pause(); return }
        token++
        _chapter.value = c
        _para.value = p
        save()
        if (_playing.value) speakCurrent(b) else app.speech.stop(OWNER)
        changed()
    }

    private fun speakCurrent(b: Book) {
        val ch = b.chapters.getOrNull(_chapter.value) ?: return
        val p = ch.paras.getOrNull(_para.value) ?: return
        val my = ++token
        val text = if (_para.value == 0) "${ch.title}. ${p.speech}" else p.speech
        app.speech.speak(text, OWNER, _rate.value) {
            if (!_playing.value || token != my) return@speak
            val endOfChapter = _para.value + 1 >= ch.paras.size
            if (endOfChapter && _sleep.value == -1) { setSleep(null); _para.value = 0; _chapter.value = minOf(_chapter.value + 1, b.chapters.size - 1); pause(); return@speak }
            if (endOfChapter && _chapter.value + 1 >= b.chapters.size) { _playing.value = false; _para.value = 0; save(); changed(); return@speak }
            jump(_chapter.value, _para.value + 1)
        }
    }

    private fun stopSpeech() {
        token++
        app.speech.stop(OWNER)
    }

    private fun save() {
        val b = _book.value ?: return
        app.progress.savePosition(b.id, BookPosition(_chapter.value, _para.value))
    }

    private fun changed() { onChange?.invoke() }

    // MARK: audio focus

    private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
        if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) scope.launch { pause() }
    }

    private fun requestFocus(): Boolean {
        val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
        return if (Build.VERSION.SDK_INT >= 26) {
            val req = focusRequest ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attrs).setOnAudioFocusChangeListener(focusListener).build().also { focusRequest = it }
            audio.requestAudioFocus(req) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        } else {
            @Suppress("DEPRECATION")
            audio.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        }
    }

    private fun abandonFocus() {
        if (Build.VERSION.SDK_INT >= 26) focusRequest?.let { audio.abandonAudioFocusRequest(it) }
        else @Suppress("DEPRECATION") audio.abandonAudioFocus(focusListener)
    }

    /** Binding a controller starts the media session service (notification + lock-screen controls). */
    private fun connectSession() {
        if (controllerFuture != null) return
        val token = SessionToken(context, ComponentName(context, AudiobookService::class.java))
        controllerFuture = MediaController.Builder(context, token).buildAsync()
    }

    companion object { const val OWNER = "audiobook" }
}

/** Mirrors the controller as a Media3 player: chapters are media items, play/pause and skip work from anywhere. */
@OptIn(UnstableApi::class)
class TtsSessionPlayer(looper: Looper, private val ctl: AudiobookController) : SimpleBasePlayer(looper) {
    init {
        ctl.onChange = { invalidateState() }
    }

    override fun getState(): State {
        val b = ctl.book.value
        val commands = Player.Commands.Builder().addAll(
            Player.COMMAND_PLAY_PAUSE, Player.COMMAND_STOP, Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_PREVIOUS,
            Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM, Player.COMMAND_SEEK_TO_MEDIA_ITEM,
            Player.COMMAND_GET_CURRENT_MEDIA_ITEM, Player.COMMAND_GET_TIMELINE, Player.COMMAND_GET_METADATA,
        ).build()
        val builder = State.Builder().setAvailableCommands(commands)
        if (b == null || b.chapters.isEmpty()) {
            return builder.setPlaybackState(Player.STATE_IDLE).setPlayWhenReady(false, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST).build()
        }
        val items = b.chapters.mapIndexed { i, ch ->
            val meta = MediaMetadata.Builder().setTitle(ch.title).setArtist("ComputerCyantist").setAlbumTitle(b.title).setTrackNumber(i + 1).setTotalTrackCount(b.chapters.size).build()
            MediaItemData.Builder("${b.id}#$i").setMediaItem(MediaItem.Builder().setMediaId("${b.id}#$i").setMediaMetadata(meta).build()).build()
        }
        return builder
            .setPlaylist(items)
            .setCurrentMediaItemIndex(ctl.chapter.value.coerceIn(0, items.size - 1))
            .setContentPositionMs(0)
            .setPlaybackState(Player.STATE_READY)
            .setPlayWhenReady(ctl.playing.value, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
            .build()
    }

    override fun handleSetPlayWhenReady(playWhenReady: Boolean): ListenableFuture<*> {
        if (playWhenReady) ctl.play() else ctl.pause()
        return Futures.immediateVoidFuture()
    }

    override fun handleSeek(mediaItemIndex: Int, positionMs: Long, seekCommand: Int): ListenableFuture<*> {
        when (seekCommand) {
            Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM -> ctl.nextChapter()
            Player.COMMAND_SEEK_TO_PREVIOUS, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM -> ctl.previousChapter()
            else -> if (mediaItemIndex >= 0) ctl.goToChapter(mediaItemIndex)
        }
        return Futures.immediateVoidFuture()
    }

    override fun handleStop(): ListenableFuture<*> {
        ctl.pause()
        return Futures.immediateVoidFuture()
    }
}

class AudiobookService : MediaSessionService() {
    private var session: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        val app = application as CCApplication
        val player = TtsSessionPlayer(mainLooper, app.audiobook)
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        session = MediaSession.Builder(this, player).setSessionActivity(open).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        val p = session?.player
        if (p == null || !p.playWhenReady) stopSelf()
    }

    override fun onDestroy() {
        session?.run { player.release(); release() }
        session = null
        super.onDestroy()
    }
}
