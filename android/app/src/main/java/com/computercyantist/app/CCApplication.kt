package com.computercyantist.app

import android.app.Application
import androidx.compose.runtime.staticCompositionLocalOf
import com.computercyantist.app.ads.AdsManager
import com.computercyantist.app.audio.AudiobookController
import com.computercyantist.app.data.AppSettings
import com.computercyantist.app.data.CodeStore
import com.computercyantist.app.data.ContentRepository
import com.computercyantist.app.data.ProgressStore
import com.computercyantist.app.speech.SpeechEngine

/** App-wide services, created once. */
class CCApplication : Application() {
    lateinit var settings: AppSettings
        private set
    lateinit var content: ContentRepository
        private set
    lateinit var progress: ProgressStore
        private set
    lateinit var speech: SpeechEngine
        private set
    lateinit var codes: CodeStore
        private set
    lateinit var ads: AdsManager
        private set
    lateinit var audiobook: AudiobookController
        private set

    override fun onCreate() {
        super.onCreate()
        settings = AppSettings(this)
        content = ContentRepository(this)
        progress = ProgressStore(this)
        speech = SpeechEngine(this, settings)
        codes = CodeStore(this)
        ads = AdsManager(this)
        audiobook = AudiobookController(this)
    }
}

val LocalApp = staticCompositionLocalOf<CCApplication> { error("CCApplication not provided") }
