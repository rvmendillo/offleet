package com.computercyantist.app.ui.interview

import com.computercyantist.app.ui.common.LightSystemBars
import android.Manifest
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.Keyboard
import androidx.compose.material.icons.filled.KeyboardHide
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.problem
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.speech.SpeechListener
import com.computercyantist.app.ui.ide.EditorUnavailable
import com.computercyantist.app.ui.ide.IdeWebView
import com.computercyantist.app.ui.ide.rememberIdeController
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import kotlinx.coroutines.delay

private const val OWNER = "interview"

/** The spoken mock interview for one problem: talk (or type) to the interviewer, then code in the IDE. */
@Composable
fun InterviewScreen(nav: NavHostController, problemId: String, lang: String) {
    LightSystemBars()
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val problem = content.problem(problemId) ?: return
    val context = LocalContext.current
    val activity = LocalActivity.current
    val haptics = LocalHapticFeedback.current
    val presenter = remember { Presenter.find(app.settings.presenterId.value) }
    val session = remember { InterviewSession(problem, presenter.name) { app.speech.speak(it, OWNER) } }
    val (ide, support) = rememberIdeController()
    val listener = remember { SpeechListener(context) }
    val listening by listener.listening.collectAsState()
    val heard by listener.transcript.collectAsState()
    val level by listener.level.collectAsState()
    var typing by remember { mutableStateOf(false) }
    var draft by remember { mutableStateOf("") }
    var alert by remember { mutableStateOf<String?>(null) }
    var alertSettings by remember { mutableStateOf(false) }
    var recorded by remember { mutableStateOf(false) }
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val elapsed = ((now - session.startedAt) / 1000).toInt().coerceAtLeast(0)

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) listener.start()
        else {
            alert = "Microphone access is off. Turn it on in Settings, or type your answers."
            alertSettings = true
        }
    }

    fun toggleMic() {
        if (listening) { listener.finish(); return }
        app.speech.stop(OWNER)
        listener.unavailableReason()?.let { alert = it; alertSettings = false; return }
        if (listener.hasPermission()) listener.start() else permission.launch(Manifest.permission.RECORD_AUDIO)
    }

    fun advance() {
        if (listening) session.candidateSaid(listener.takeNow())
        session.next()
    }

    fun sendDraft() {
        val text = draft
        draft = ""
        session.candidateSaid(text)
    }

    DisposableEffect(Unit) {
        listener.onFinished = { session.candidateSaid(it) }
        listener.onProblem = { alert = it; alertSettings = it.startsWith("Microphone access") }
        ide?.open(content.rawProblems[problem.id], problem.id, lang, mode = "interview")
        ide?.onResult = { session.runFinished(it) }
        session.begin()
        onDispose {
            listener.onFinished = null
            listener.onProblem = null
            listener.cancel()
            app.speech.stop(OWNER)
            ide?.close()
            activity?.let { app.ads.naturalBreak(it) }
        }
    }
    LaunchedEffect(Unit) { while (true) { delay(1000); now = System.currentTimeMillis() } }
    LaunchedEffect(session.stage) {
        if (session.stage != InterviewSession.Stage.CODE) ide?.blur()
        if (session.stage == InterviewSession.Stage.DONE && !recorded) {
            recorded = true
            listener.cancel()
            app.progress.recordMock(problem.id, elapsed, session.score.rating, session.hintsUsed)
            if (session.score.coding == 4) app.progress.markSolved(problem.id)
        }
    }
    LaunchedEffect(listening) { if (listening) haptics.performHapticFeedback(HapticFeedbackType.LongPress) }

    Column(Modifier.fillMaxSize().background(Brand.Navy).safeDrawingPadding()) {
        // header
        Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            IconButton(onClick = { nav.popBackStack() }, modifier = Modifier.size(38.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.1f))) {
                Icon(Icons.Filled.Close, "End interview", tint = Color.White)
            }
            Column(Modifier.weight(1f)) {
                Text("Mock interview", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text("${problem.title} · ${problem.diff}", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Text(
                "%d:%02d".format(elapsed / 60, elapsed % 60),
                color = if (elapsed > session.minutesTarget * 60) Brand.Amber else Color.White.copy(alpha = 0.85f),
                fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold, fontSize = 15.sp,
                modifier = Modifier.semantics { contentDescription = "Elapsed time ${elapsed / 60} minutes ${elapsed % 60} seconds" },
            )
            IconButton(onClick = { session.voiceOn = !session.voiceOn; if (!session.voiceOn) app.speech.stop(OWNER) }) {
                Icon(if (session.voiceOn) Icons.AutoMirrored.Filled.VolumeUp else Icons.AutoMirrored.Filled.VolumeOff,
                    if (session.voiceOn) "Mute the interviewer" else "Unmute the interviewer", tint = Color.White)
            }
        }
        // interviewer
        val coding = session.stage == InterviewSession.Stage.CODE
        Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            PresenterView(presenter, if (coding) 44.dp else 64.dp, owner = OWNER)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(presenter.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text(session.stage.title, color = Brand.Cyan, fontWeight = FontWeight.Bold, fontSize = 11.sp,
                        modifier = Modifier.clip(RoundedCornerShape(50)).background(Brand.Cyan.copy(alpha = 0.2f)).padding(horizontal = 7.dp, vertical = 2.dp))
                }
                val last = session.messages.lastOrNull { it.fromInterviewer }
                if (coding && last != null) Text(last.text, color = Color.White.copy(alpha = 0.75f), fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                else StageDots(session.stage)
            }
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                coding -> if (ide != null) IdeWebView(ide, Modifier.fillMaxSize()) else EditorUnavailable(support, Modifier.fillMaxSize())
                session.stage == InterviewSession.Stage.DONE -> Scorecard(session, elapsed) { nav.popBackStack() }
                else -> Transcript(session, if (listening) heard else "")
            }
        }
        if (session.stage != InterviewSession.Stage.DONE) {
            Column(Modifier.fillMaxWidth().background(Color.Black.copy(alpha = 0.25f)).padding(horizontal = 14.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (typing) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            draft, { draft = it }, Modifier.weight(1f).heightIn(max = 140.dp),
                            placeholder = { Text(placeholder(session.stage), color = Color.White.copy(alpha = 0.5f)) },
                            maxLines = 4,
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                            keyboardActions = KeyboardActions(onSend = { if (draft.isNotBlank()) sendDraft() }),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White, unfocusedTextColor = Color.White,
                                focusedContainerColor = Color.White.copy(alpha = 0.1f), unfocusedContainerColor = Color.White.copy(alpha = 0.1f),
                                focusedBorderColor = Brand.Cyan, unfocusedBorderColor = Color.Transparent, cursorColor = Brand.Cyan,
                            ),
                        )
                        IconButton(onClick = { sendDraft() }, enabled = draft.isNotBlank()) {
                            Icon(Icons.AutoMirrored.Filled.Send, "Send answer", tint = if (draft.isNotBlank()) Brand.Cyan else Color.White.copy(alpha = 0.3f))
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally)) {
                    IconButton(onClick = { typing = !typing }, modifier = Modifier.size(46.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.1f))) {
                        Icon(if (typing) Icons.Filled.KeyboardHide else Icons.Filled.Keyboard, if (typing) "Hide keyboard input" else "Type instead of speaking", tint = Color.White)
                    }
                    Pill(Icons.Filled.Lightbulb, "Hint", "Ask for a hint") { session.giveHint() }
                    MicButton(listening, level) { toggleMic() }
                    Pill(Icons.Filled.FastForward, "Next", "Next: ${nextTitle(session.stage)}") { advance() }
                }
            }
        }
    }

    alert?.let { message ->
        AlertDialog(
            onDismissRequest = { alert = null },
            title = { Text("Microphone") },
            text = { Text(message) },
            confirmButton = { TextButton(onClick = { alert = null; typing = true }) { Text("Type instead") } },
            dismissButton = {
                if (alertSettings) TextButton(onClick = {
                    alert = null
                    try {
                        context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)))
                    } catch (_: Exception) {}
                }) { Text("Settings") }
                else TextButton(onClick = { alert = null }) { Text("OK") }
            },
        )
    }
}

private fun placeholder(stage: InterviewSession.Stage) = when (stage) {
    InterviewSession.Stage.INTRO, InterviewSession.Stage.CLARIFY -> "Ask a clarifying question…"
    InterviewSession.Stage.APPROACH -> "Describe your approach…"
    InterviewSession.Stage.CODE -> "Think out loud…"
    InterviewSession.Stage.COMPLEXITY -> "e.g. O(n) time, O(1) space"
    InterviewSession.Stage.DONE -> ""
}

private fun nextTitle(stage: InterviewSession.Stage) = when (stage) {
    InterviewSession.Stage.INTRO, InterviewSession.Stage.CLARIFY -> "Approach"
    InterviewSession.Stage.APPROACH -> "Code"
    InterviewSession.Stage.CODE -> "Done"
    InterviewSession.Stage.COMPLEXITY -> "Finish"
    InterviewSession.Stage.DONE -> ""
}

@Composable
private fun Pill(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, description: String, onClick: () -> Unit) {
    Row(
        Modifier.height(46.dp).clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.1f)).clickable(onClick = onClick)
            .semantics { contentDescription = description }.padding(horizontal = 14.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Icon(icon, null, tint = Color.White, modifier = Modifier.size(18.dp))
        Text(label, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, maxLines = 1)
    }
}

@Composable
private fun MicButton(listening: Boolean, level: Float, onClick: () -> Unit) {
    val ring by animateDpAsState((64 + level * 26).dp, label = "mic level")
    Box(Modifier.size(width = 84.dp, height = 74.dp), contentAlignment = Alignment.Center) {
        if (listening) Box(Modifier.size(ring).border(3.dp, Color.White.copy(alpha = 0.35f), CircleShape))
        Box(
            Modifier.size(64.dp).clip(CircleShape).background(if (listening) Color(0xFFDC2626) else Brand.TealSolid).clickable(onClick = onClick)
                .semantics { contentDescription = if (listening) "Stop and send your answer" else "Answer by voice" },
            contentAlignment = Alignment.Center,
        ) {
            Icon(if (listening) Icons.Filled.Stop else Icons.Filled.Mic, null, tint = Color.White, modifier = Modifier.size(30.dp))
        }
    }
}

@Composable
private fun StageDots(current: InterviewSession.Stage) {
    Row(horizontalArrangement = Arrangement.spacedBy(5.dp), modifier = Modifier.semantics { contentDescription = "Stage: ${current.title}" }) {
        InterviewSession.Stage.entries.filter { it != InterviewSession.Stage.INTRO }.forEach { s ->
            Box(Modifier.width(if (s == current) 22.dp else 10.dp).height(6.dp).clip(RoundedCornerShape(50))
                .background(if (s.ordinal <= current.ordinal) Brand.Cyan else Color.White.copy(alpha = 0.2f)))
        }
    }
}

@Composable
private fun Transcript(session: InterviewSession, live: String) {
    val state = rememberLazyListState()
    val count = session.messages.size + if (live.isNotEmpty()) 1 else 0
    LaunchedEffect(count) { if (count > 0) state.animateScrollToItem(count - 1) }
    LazyColumn(Modifier.fillMaxSize(), state = state, contentPadding = androidx.compose.foundation.layout.PaddingValues(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        items(session.messages, key = { it.id }) { m ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = if (m.fromInterviewer) Arrangement.Start else Arrangement.End) {
                if (!m.fromInterviewer) Spacer(Modifier.width(40.dp))
                Text(m.text, color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f, fill = false)
                    .clip(RoundedCornerShape(16.dp)).background(if (m.fromInterviewer) Color.White.copy(alpha = 0.09f) else Brand.TealSolid)
                    .padding(horizontal = 12.dp, vertical = 9.dp))
                if (m.fromInterviewer) Spacer(Modifier.width(40.dp))
            }
        }
        if (live.isNotEmpty()) {
            item(key = "live") {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    Spacer(Modifier.width(40.dp))
                    Text(live, color = Color.White.copy(alpha = 0.7f), fontStyle = FontStyle.Italic, fontSize = 15.sp, modifier = Modifier.weight(1f, fill = false).padding(10.dp))
                }
            }
        }
    }
}

@Composable
private fun Scorecard(session: InterviewSession, seconds: Int, onDone: () -> Unit) {
    val s = session.score
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(s.verdict, color = if (s.average >= 2.75) Brand.Mint else Brand.Amber, fontSize = 34.sp, fontWeight = FontWeight.Black)
            Text("${seconds / 60} min · ${session.hintsUsed} hint${if (session.hintsUsed == 1) "" else "s"} · target ${session.minutesTarget} min",
                color = Color.White.copy(alpha = 0.7f), fontSize = 14.sp)
        }
        ScoreRow("Communication", s.communication, "Clarifying questions and thinking out loud")
        ScoreRow("Problem solving", s.problemSolving, "Found the right pattern, with few hints")
        ScoreRow("Coding", s.coding, "Working, tested code")
        ScoreRow("Complexity", s.complexity, "Correct time and space analysis")
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.07f)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Feedback", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp)
            s.notes.forEach { n ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = Brand.Cyan, modifier = Modifier.size(18.dp))
                    Text(n, color = Color.White, fontSize = 14.sp)
                }
            }
        }
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Brand.gradient).clickable(onClick = onDone).padding(vertical = 14.dp), contentAlignment = Alignment.Center) {
            Text("Done", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp)
        }
    }
}

@Composable
private fun ScoreRow(title: String, value: Int, detail: String) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.07f)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text(detail, color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.semantics { contentDescription = "$value out of 4" }) {
            (1..4).forEach { i -> Box(Modifier.size(width = 18.dp, height = 10.dp).clip(RoundedCornerShape(3.dp)).background(if (i <= value) Brand.Cyan else Color.White.copy(alpha = 0.15f))) }
        }
    }
}
