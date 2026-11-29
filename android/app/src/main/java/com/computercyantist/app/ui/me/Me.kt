package com.computercyantist.app.ui.me

import android.content.Intent
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Feedback
import androidx.compose.material.icons.filled.Policy
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.net.toUri
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.BuildConfig
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.ProgressStore
import com.computercyantist.app.data.biteCount
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.common.CCCard
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.LogoTile
import com.computercyantist.app.ui.theme.Wordmark
import java.time.LocalDate

@Composable
fun MeScreen(nav: NavHostController) {
    val app = LocalApp.current
    val activity = LocalActivity.current
    val context = LocalContext.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val presenterId by app.settings.presenterId.collectAsState()
    val rate by app.settings.speechRate.collectAsState()
    val captions by app.settings.captions.collectAsState()
    val language by app.settings.language.collectAsState()
    val appearance by app.settings.appearance.collectAsState()
    val voiceName by app.settings.voiceName.collectAsState()
    val privacyRequired by app.ads.privacyOptionsRequired.collectAsState()
    var voiceMenu by remember { mutableStateOf(false) }
    var confirmReset by remember { mutableStateOf(false) }
    val presenter = Presenter.find(presenterId)

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text("Me", fontSize = 32.sp, fontWeight = FontWeight.Black)
        CCCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                LogoTile(56.dp)
                Column {
                    Wordmark(fontSize = 22)
                    Text("${progress.solved.size} solved · ${app.progress.streak(progress)}-day streak · ${progress.learned.size} bites", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Heatmap(progress.activity)
        }
        Text("YOUR TUTOR", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        CCCard {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Presenter.all.forEach { p ->
                    Column(Modifier.width(78.dp).clickable { app.settings.setPresenter(p.id); app.speech.speak("Hi, I'm ${p.name}! I'll explain every solution out loud, step by step.", "preview") },
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        PresenterView(p, 64.dp, owner = "preview", modifier = Modifier.border(3.dp, if (p.id == presenterId) MaterialTheme.colorScheme.primary else Color.Transparent, CircleShape))
                        Text(p.name, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text(p.tagline, fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            HorizontalDivider()
            Box {
                SettingRow("Voice", voiceName.ifEmpty { "Automatic" }) { voiceMenu = true }
                DropdownMenu(expanded = voiceMenu, onDismissRequest = { voiceMenu = false }) {
                    DropdownMenuItem(text = { Text("Automatic") }, onClick = { app.settings.setVoice(""); voiceMenu = false }, trailingIcon = { if (voiceName.isEmpty()) Icon(Icons.Filled.Check, null) })
                    app.speech.voices().filter { !it.isNetworkConnectionRequired }.take(40).forEach { v ->
                        DropdownMenuItem(text = { Text("${v.name} (${v.locale.displayCountry.ifEmpty { v.locale.toLanguageTag() }})") }, onClick = { app.settings.setVoice(v.name); voiceMenu = false },
                            trailingIcon = { if (voiceName == v.name) Icon(Icons.Filled.Check, null) })
                    }
                }
            }
            Text("Speaking speed: ${"%.2f".format(rate)}×", fontSize = 14.sp)
            Slider(rate, { app.settings.setRate(it) }, valueRange = 0.6f..1.6f)
            Row(verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = { app.speech.speak("This is how ${presenter.name} sounds at this speed.", "preview") }) {
                    Icon(Icons.Filled.PlayArrow, null, Modifier.size(18.dp)); Text(" Preview voice")
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Show captions", Modifier.weight(1f))
                Switch(captions, { app.settings.setCaptions(it) })
            }
            if (!app.speech.available.collectAsState().value) {
                Text("Text-to-speech isn't available. Install or enable a speech engine in Android Settings › Accessibility › Text-to-speech.", fontSize = 12.sp, color = MaterialTheme.colorScheme.error)
            }
        }
        Text("PREFERENCES", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        CCCard {
            Text("Default code language", fontSize = 14.sp)
            Segmented(listOf("python" to "Python", "java" to "Java"), language) { app.settings.setLanguage(it) }
            Text("Appearance", fontSize = 14.sp)
            Segmented(listOf("system" to "System", "light" to "Light", "dark" to "Dark"), appearance) { app.settings.setAppearance(it) }
        }
        Text("LIBRARY", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        CCCard {
            Row { Text("Problems", Modifier.weight(1f)); Text("${content.problems.size}", fontWeight = FontWeight.Bold) }
            Row { Text("Reviewer bites", Modifier.weight(1f)); Text("${content.biteCount}", fontWeight = FontWeight.Bold) }
            Row { Text("Audiobooks", Modifier.weight(1f)); Text("${content.books.size}", fontWeight = FontWeight.Bold) }
            Row { Text("Mock interviews", Modifier.weight(1f)); Text("${progress.mocks.size}", fontWeight = FontWeight.Bold) }
        }
        CCCard {
            if (privacyRequired && activity != null) SettingRow("Privacy choices", "Change how ads use your data", Icons.Filled.PrivacyTip) { app.ads.showPrivacyOptions(activity) }
            SettingRow("Send feedback", "Tell us what to fix or add", Icons.Filled.Feedback) {
                val email = BuildConfig.FEEDBACK_EMAIL
                val intent = if (email.isNotEmpty()) {
                    Intent(Intent.ACTION_SENDTO, "mailto:".toUri()).putExtra(Intent.EXTRA_EMAIL, arrayOf(email))
                        .putExtra(Intent.EXTRA_SUBJECT, "ComputerCyantist ${BuildConfig.VERSION_NAME} feedback")
                        .putExtra(Intent.EXTRA_TEXT, "\n\n— Android ${android.os.Build.VERSION.RELEASE} (API ${android.os.Build.VERSION.SDK_INT}), ${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}")
                } else {
                    Intent(Intent.ACTION_VIEW, "https://play.google.com/store/apps/details?id=${context.packageName}".toUri())
                }
                runCatching { context.startActivity(intent) }
            }
            SettingRow("Privacy policy", "What the app and its ads collect", Icons.Filled.Policy) {
                runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, BuildConfig.PRIVACY_URL.toUri())) }
            }
            TextButton(onClick = { confirmReset = true }) { Text("Reset all progress", color = MaterialTheme.colorScheme.error) }
        }
        Text("ComputerCyantist ${BuildConfig.VERSION_NAME}. Original problems, explanations and illustrations. Not affiliated with any coding-interview website. Python runs on Pyodide (CPython, MPL 2.0 / PSF); the editor is CodeMirror (MIT).",
            fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(8.dp))
    }
    if (confirmReset) {
        AlertDialog(onDismissRequest = { confirmReset = false }, title = { Text("Reset all progress?") },
            text = { Text("Solved problems, bites, notes, reviews and positions will be cleared. This can't be undone.") },
            confirmButton = { TextButton(onClick = { app.progress.resetAll(); confirmReset = false }) { Text("Reset", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { confirmReset = false }) { Text("Cancel") } })
    }
}

@Composable
private fun SettingRow(title: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector? = null, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable(onClick = onClick).padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        if (icon != null) Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
        Text(title, Modifier.weight(1f))
        Text(value, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun Segmented(options: List<Pair<String, String>>, selected: String, onSelect: (String) -> Unit) {
    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
        options.forEachIndexed { i, (id, label) ->
            SegmentedButton(selected = id == selected, onClick = { onSelect(id) }, shape = SegmentedButtonDefaults.itemShape(i, options.size)) { Text(label) }
        }
    }
}

/** The last 15 weeks of activity, GitHub-style. */
@Composable
private fun Heatmap(activity: Map<String, Int>) {
    val today = LocalDate.now()
    val weeks = 15
    val start = today.minusDays((weeks * 7 - 1).toLong())
    val max = maxOf(activity.values.maxOrNull() ?: 1, 1)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        for (w in 0 until weeks) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                for (d in 0 until 7) {
                    val day = start.plusDays((w * 7 + d).toLong())
                    val n = activity[day.toString()] ?: 0
                    val alpha = if (n == 0) 0.08f else 0.25f + 0.75f * n / max
                    Box(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(2.dp)).background(Brand.TealSolid.copy(alpha = if (day.isAfter(today)) 0f else alpha)))
                }
            }
        }
    }
    Text("Last 15 weeks · today ${ProgressStore.today()}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
}
