package com.computercyantist.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.computercyantist.app.ui.AppRoot
import com.computercyantist.app.ui.DebugLaunch
import com.computercyantist.app.ui.theme.CCTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val app = application as CCApplication
        DebugLaunch.read(this)
        splash.setKeepOnScreenCondition { app.content.content.value == null && app.content.error.value == null }
        setContent {
            val chosen by app.settings.appearance.collectAsState()
            val appearance = if (DebugLaunch.dark) "dark" else chosen
            CompositionLocalProvider(LocalApp provides app) {
                CCTheme(appearance) { AppRoot(this) }
            }
        }
    }
}
