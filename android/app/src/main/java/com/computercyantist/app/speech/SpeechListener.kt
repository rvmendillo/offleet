package com.computercyantist.app.speech

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Turns the candidate's speech into text for interview mode. Uses the on-device recognizer when the phone has one
 * (Android 12+), otherwise the system recognizer, asking it to stay offline when it can. Call from the main thread.
 */
class SpeechListener(private val context: Context) {
    private val _transcript = MutableStateFlow("")
    val transcript: StateFlow<String> = _transcript.asStateFlow()
    private val _listening = MutableStateFlow(false)
    val listening: StateFlow<Boolean> = _listening.asStateFlow()
    private val _level = MutableStateFlow(0f)
    val level: StateFlow<Float> = _level.asStateFlow()
    private val _onDevice = MutableStateFlow(false)
    val onDevice: StateFlow<Boolean> = _onDevice.asStateFlow()

    /** The recognizer heard a complete answer (you paused, or tapped stop). */
    var onFinished: ((String) -> Unit)? = null
    /** Listening ended without an answer; the text explains why. */
    var onProblem: ((String) -> Unit)? = null

    private var recognizer: SpeechRecognizer? = null
    private var usingOnDevice = false
    private var triedFallback = false
    private var stopping = false

    fun hasPermission(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun createOnDevice(): SpeechRecognizer =
        if (Build.VERSION.SDK_INT >= 31) SpeechRecognizer.createOnDeviceSpeechRecognizer(context) else SpeechRecognizer.createSpeechRecognizer(context)

    private fun onDeviceAvailable(): Boolean =
        Build.VERSION.SDK_INT >= 31 && try { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) } catch (e: Exception) { false }

    /** Why listening can't start on this device, or null when it can. */
    fun unavailableReason(): String? =
        if (onDeviceAvailable() || SpeechRecognizer.isRecognitionAvailable(context)) null
        else "Speech recognition isn't available on this device. Type your answers instead."

    fun start() {
        cancel()
        _transcript.value = ""
        triedFallback = false
        begin(preferOnDevice = true)
    }

    private fun begin(preferOnDevice: Boolean) {
        val onDevice = preferOnDevice && onDeviceAvailable()
        val r = try {
            if (onDevice) createOnDevice() else SpeechRecognizer.createSpeechRecognizer(context)
        } catch (e: Exception) {
            null
        }
        if (r == null) {
            onProblem?.invoke("Couldn't start speech recognition. Type your answer instead.")
            return
        }
        recognizer = r
        usingOnDevice = onDevice
        _onDevice.value = onDevice
        stopping = false
        r.setRecognitionListener(listener)
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
            // a pause of about two seconds ends the answer (recognizers may round this)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2200L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2200L)
        }
        _listening.value = true
        try {
            r.startListening(intent)
        } catch (e: Exception) {
            release()
            onProblem?.invoke("Couldn't start the microphone. Type your answer instead.")
        }
    }

    /** Stops listening; the final words arrive through onFinished. */
    fun finish() {
        val r = recognizer ?: return
        if (stopping) return
        stopping = true
        try { r.stopListening() } catch (e: Exception) { deliver() }
    }

    /** Stops listening now and returns what was heard so far (onFinished is not called). */
    fun takeNow(): String {
        val heard = _transcript.value.trim()
        cancel()
        return heard
    }

    /** Stops without delivering anything. */
    fun cancel() {
        try { recognizer?.cancel() } catch (_: Exception) {}
        release()
    }

    private fun release() {
        try { recognizer?.destroy() } catch (_: Exception) {}
        recognizer = null
        _listening.value = false
        _level.value = 0f
        stopping = false
    }

    private fun deliver() {
        val heard = _transcript.value.trim()
        release()
        if (heard.isNotEmpty()) onFinished?.invoke(heard)
        else onProblem?.invoke("I didn't catch that. Tap the mic and try again, or type your answer.")
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) { _level.value = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f) }
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() { _level.value = 0f }
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partialResults: Bundle?) {
            partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                ?.takeIf { it.isNotBlank() }?.let { _transcript.value = it }
        }

        override fun onResults(results: Bundle?) {
            results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                ?.takeIf { it.isNotBlank() }?.let { _transcript.value = it }
            deliver()
        }

        override fun onError(error: Int) {
            if (recognizer == null) return
            // the on-device model may be missing for English: fall back to the system recognizer once
            if (usingOnDevice && !triedFallback && error in setOf(ERROR_SERVER_DISCONNECTED, ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE, ERROR_CANNOT_CHECK_SUPPORT) &&
                SpeechRecognizer.isRecognitionAvailable(context)
            ) {
                triedFallback = true
                val heard = _transcript.value
                release()
                _transcript.value = heard
                begin(preferOnDevice = false)
                return
            }
            if (_transcript.value.isNotBlank()) { deliver(); return }
            release()
            onProblem?.invoke(message(error))
        }
    }

    private fun message(error: Int): String = when {
        error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
            "I didn't catch that. Tap the mic and try again, or type your answer."
        error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone access is off. Turn it on in Settings, or type your answers."
        error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || error == ERROR_SERVER_DISCONNECTED ->
            "Speech recognition needs a connection on this device. Type your answer instead."
        error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "The microphone is busy. Try again in a moment, or type your answer."
        error == SpeechRecognizer.ERROR_AUDIO -> "Couldn't record audio. Try again, or type your answer."
        else -> "Speech recognition stopped. Try again, or type your answer."
    }

    private companion object {
        // SpeechRecognizer codes added in Android 12/13, as plain values so older versions can compare them
        const val ERROR_SERVER_DISCONNECTED = 11
        const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
        const val ERROR_LANGUAGE_UNAVAILABLE = 13
        const val ERROR_CANNOT_CHECK_SUPPORT = 14
    }
}
