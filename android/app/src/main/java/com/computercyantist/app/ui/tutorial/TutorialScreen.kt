package com.computercyantist.app.ui.tutorial

import com.computercyantist.app.ui.common.LightSystemBars
import androidx.activity.compose.LocalActivity
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Celebration
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ClosedCaption
import androidx.compose.material.icons.filled.ClosedCaptionOff
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.Approach
import com.computercyantist.app.data.Frame
import com.computercyantist.app.data.PatternInfo
import com.computercyantist.app.data.Problem
import com.computercyantist.app.data.pattern
import com.computercyantist.app.data.problem
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.speech.TutorialPlayer
import com.computercyantist.app.ui.DebugLaunch
import com.computercyantist.app.ui.common.CodeTheme
import com.computercyantist.app.ui.common.PatternBadge
import com.computercyantist.app.ui.common.SyntaxHighlighter
import com.computercyantist.app.ui.common.sfIcon
import com.computercyantist.app.ui.presenter.PresenterBadge
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.LogoTile
import com.computercyantist.app.ui.theme.hexColor
import com.computercyantist.app.ui.viz.ShrinkToFit
import com.computercyantist.app.ui.viz.VizStage
import kotlinx.coroutines.delay

@Composable
fun TutorialScreen(nav: NavHostController, problemId: String, approachId: String) {
    LightSystemBars()
    val app = LocalApp.current
    val activity = LocalActivity.current
    val content = app.content.content.collectAsState().value ?: return
    val problem = content.problem(problemId) ?: return
    val approach = problem.approaches.firstOrNull { it.id == approachId } ?: problem.approaches.firstOrNull()
    val presenterId by app.settings.presenterId.collectAsState()
    val presenter = Presenter.find(presenterId)
    val captions by app.settings.captions.collectAsState()
    val player = remember { TutorialPlayer(app.speech) }
    val index by player.index.collectAsState()
    val playing by player.playing.collectAsState()
    val finished by player.finished.collectAsState()
    val settingsLang by app.settings.language.collectAsState()
    var lang by remember { mutableStateOf(approach?.languages?.let { if (settingsLang in it) settingsLang else it.firstOrNull() } ?: "python") }
    var scrub by remember { mutableFloatStateOf(0f) }
    var scrubbing by remember { mutableStateOf(false) }
    var speed by remember { mutableFloatStateOf(1f) }

    LaunchedEffect(problemId, approachId) {
        app.audiobook.pause()
        player.presenterName = presenter.name
        player.load(app.content.tutorial(problemId)[approach?.id ?: ""] ?: emptyList())
        val f = DebugLaunch.frame
        if (f != null) { player.go(f.coerceIn(0, maxOf(player.frames.size - 1, 0))); return@LaunchedEffect }
        delay(450)
        player.play()
    }
    LaunchedEffect(finished) { if (finished && approach != null) app.progress.markWatched("${problem.id}#${approach.id}") }
    LaunchedEffect(index) { if (!scrubbing) scrub = index.toFloat() }
    DisposableEffect(Unit) { onDispose { player.stop(); activity?.let { app.ads.naturalBreak(it) } } }

    val frame = player.frames.getOrNull(index)
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Brand.Ink, Brand.Stage)))) {
        BoxWithConstraints(Modifier.fillMaxSize().safeDrawingPadding().padding(horizontal = 14.dp)) {
            val boxWidth = maxWidth
            val boxHeight = maxHeight
            val wide = boxWidth > boxHeight * 1.1f
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                TopBar(problem, approach, lang, onLang = { lang = it }, captions, onCaptions = { app.settings.setCaptions(!captions) }, onClose = { player.stop(); nav.popBackStack() })
                if (wide) {
                    Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Stage(frame, problem, approach, content.patterns, presenter, captions, lang, index, Modifier.weight(1f).fillMaxSize())
                        TutorialCode(frame, approach, lang, Modifier.width(boxWidth * 0.42f).fillMaxSize())
                    }
                } else {
                    Stage(frame, problem, approach, content.patterns, presenter, captions, lang, index, Modifier.weight(1f).fillMaxWidth())
                    TutorialCode(frame, approach, lang, Modifier.fillMaxWidth().height(minOf(boxHeight * 0.27f, 240.dp)))
                }
                Controls(player, index, playing, finished, scrub, onScrub = { scrubbing = true; scrub = it }, onScrubEnd = { scrubbing = false; player.go(scrub.toInt()) },
                    speed, onSpeed = { speed = it; player.speed = it })
            }
        }
    }
}

@Composable
private fun TopBar(problem: Problem, approach: Approach?, lang: String, onLang: (String) -> Unit, captions: Boolean, onCaptions: () -> Unit, onClose: () -> Unit) {
    var menu by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        IconButton(onClick = onClose, modifier = Modifier.size(36.dp).background(Color.White.copy(alpha = 0.1f), CircleShape)) {
            Icon(Icons.Filled.Close, "Close tutorial", tint = Color.White)
        }
        Column(Modifier.weight(1f)) {
            Text(problem.title, color = Color.White, fontWeight = FontWeight.Black, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(approach?.name ?: "", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, maxLines = 1)
        }
        if (approach != null && problem.isAlgorithm && approach.languages.size > 1) {
            Box {
                TextButton(onClick = { menu = true }, modifier = Modifier.background(Color.White.copy(alpha = 0.1f), CircleShape)) {
                    Icon(Icons.Filled.Code, null, tint = Color.White, modifier = Modifier.size(16.dp))
                    Text(" " + Brand.languageTitle(lang), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    approach.languages.forEach { l -> DropdownMenuItem(text = { Text(Brand.languageTitle(l)) }, onClick = { onLang(l); menu = false }) }
                }
            }
        }
        IconButton(onClick = onCaptions, modifier = Modifier.size(36.dp).background(Color.White.copy(alpha = 0.1f), CircleShape)) {
            Icon(if (captions) Icons.Filled.ClosedCaption else Icons.Filled.ClosedCaptionOff, "Toggle captions", tint = Color.White)
        }
    }
}

@Composable
private fun Stage(frame: Frame?, problem: Problem, approach: Approach?, patterns: List<PatternInfo>, presenter: Presenter, captions: Boolean, lang: String, index: Int, modifier: Modifier) {
    Box(modifier.clip(RoundedCornerShape(22.dp)).background(Color.White.copy(alpha = 0.04f)).border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(22.dp))) {
        if (frame == null) {
            Text("This problem doesn't have an animated walkthrough yet.", color = Color.White.copy(alpha = 0.7f), modifier = Modifier.align(Alignment.Center).padding(24.dp), textAlign = TextAlign.Center)
        } else {
            // steps morph in place (same key); cards and other frames cross-fade
            AnimatedContent(targetState = (if (frame.isStep) -1 else index) to frame, contentKey = { it.first },
                transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "stage") { (_, shown) ->
                Box(Modifier.fillMaxSize().padding(start = 14.dp, end = 14.dp, top = 14.dp, bottom = 110.dp)) {
                    StageContent(shown, problem, approach, patterns, if (lang == "java") approach?.jn ?: emptyMap() else emptyMap())
                }
            }
        }
        Row(Modifier.align(Alignment.BottomStart).padding(10.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PresenterBadge(presenter, 66.dp, TutorialPlayer.OWNER)
            if (captions && frame != null && (frame.isStep || frame.k in setOf("complexity", "outro"))) {
                Text(frame.cap, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 5, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).background(Color.Black.copy(alpha = 0.55f), RoundedCornerShape(14.dp)).border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 9.dp))
            }
        }
    }
}

@Composable
private fun StageContent(frame: Frame, problem: Problem, approach: Approach?, patterns: List<PatternInfo>, names: Map<String, String>) {
    fun pattern(id: String?) = id?.let { pid -> patterns.firstOrNull { it.id == pid } }
    when (frame.k) {
        "step", "trace", "skip", "done" -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (frame.k == "skip") Label(Icons.Filled.FastForward, "Fast-forward", Brand.Amber)
            if (frame.k == "done") Label(Icons.Filled.Verified, "Answer", Brand.Mint)
            frame.st?.let { VizStage(it, names, Modifier.fillMaxSize()) }
        }
        "title" -> Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically)) {
            LogoTile(64.dp)
            Text(frame.card?.title ?: problem.title, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
            pattern(frame.card?.pattern)?.let { PatternBadge(it) }
            Text(frame.card?.sub ?: "", color = Color.White.copy(alpha = 0.6f), fontSize = 14.sp)
        }
        "problem", "example" -> ShrinkToFit(minScale = 0.6f) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Label(if (frame.k == "problem") Icons.AutoMirrored.Filled.HelpOutline else Icons.Filled.Description, if (frame.k == "problem") "The problem" else "Example", Brand.Cyan)
                (frame.card?.lines ?: listOf(frame.cap)).forEachIndexed { i, line ->
                    Text(line, color = Color.White.copy(alpha = if (i < 2) 0.95f else 0.75f),
                        fontFamily = if (frame.k == "example") FontFamily.Monospace else FontFamily.Default,
                        fontSize = if (frame.k == "example") (if (line.length > 120) 13.sp else 16.sp) else 18.sp,
                        fontWeight = if (frame.k == "example" && i < 2) FontWeight.SemiBold else FontWeight.Medium)
                }
            }
        }
        "idea" -> {
            val p = pattern(frame.card?.pattern)
            val color = hexColor(p?.color ?: "#FBBF24")
            ShrinkToFit {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.size(52.dp).background(color.copy(alpha = 0.18f), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                            Icon(p?.let { sfIcon(it.icon) } ?: Icons.Filled.Lightbulb, null, tint = color, modifier = Modifier.size(28.dp))
                        }
                        Column {
                            Text("Key idea", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            Text(p?.name ?: approach?.name ?: "", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black)
                        }
                    }
                    Text(frame.cap, color = Color.White.copy(alpha = 0.92f), fontSize = 19.sp, fontWeight = FontWeight.Medium, lineHeight = 26.sp)
                }
            }
        }
        "complexity" -> Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp, Alignment.CenterVertically)) {
            Text("Complexity", color = Color.White.copy(alpha = 0.7f), fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Badge("Time", frame.card?.time ?: approach?.time ?: "", Brand.Cyan)
                Badge("Space", frame.card?.space ?: approach?.space ?: "", Brand.Amber)
            }
        }
        "code" -> ShrinkToFit {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val fi = frame.file
                if (approach != null && fi != null && fi in approach.code.indices) Label(Icons.Filled.Description, approach.code[fi].name, Brand.Cyan)
                Text(frame.cap, color = Color.White.copy(alpha = 0.92f), fontSize = 19.sp, fontWeight = FontWeight.Medium, lineHeight = 26.sp)
            }
        }
        else -> Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically)) {
            Icon(Icons.Filled.Celebration, null, tint = Brand.Amber, modifier = Modifier.size(52.dp))
            Text("Your turn!", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Black)
            Text("Open the code below, then try it yourself without peeking.", color = Color.White.copy(alpha = 0.7f), textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun Label(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(icon, null, tint = color, modifier = Modifier.size(18.dp))
        Text(text, color = color, fontWeight = FontWeight.Bold, fontSize = 15.sp)
    }
}

@Composable
private fun Badge(title: String, value: String, color: Color) {
    Column(Modifier.widthIn(max = 150.dp).background(color.copy(alpha = 0.12f), RoundedCornerShape(18.dp)).padding(vertical = 18.dp, horizontal = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        Text(value, color = color, fontSize = 26.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Monospace, maxLines = 1)
    }
}

/** The solution with the current line highlighted and kept in view. */
@Composable
private fun TutorialCode(frame: Frame?, approach: Approach?, lang: String, modifier: Modifier) {
    val file = approach?.let { a -> frame?.file?.takeIf { it in a.code.indices }?.let { a.code[it] } ?: a.code(lang) ?: a.code.firstOrNull() }
    val line = frame?.ln?.let { it["line"] ?: it[file?.lang ?: lang] }
    val vscroll = rememberScrollState()
    val positions = remember(file) { mutableStateMapOf<Int, Int>() }
    val density = LocalDensity.current
    LaunchedEffect(line, file) {
        val y = line?.let { positions[it] } ?: return@LaunchedEffect
        val target = (y - with(density) { 70.dp.roundToPx() }).coerceAtLeast(0)
        vscroll.animateScrollTo(target)
    }
    Box(modifier.clip(RoundedCornerShape(14.dp)).background(CodeTheme.background)) {
        if (file != null) {
            val lines = remember(file) { file.src.split("\n").map { SyntaxHighlighter.line(it, file.lang) } }
            Column(Modifier.verticalScroll(vscroll).horizontalScroll(rememberScrollState()).padding(vertical = 10.dp, horizontal = 8.dp)) {
                lines.forEachIndexed { i, l ->
                    val active = line == i + 1
                    Row(
                        Modifier.onGloballyPositioned { positions[i + 1] = it.positionInParent().y.toInt() }
                            .clip(RoundedCornerShape(5.dp))
                            .background(if (active) CodeTheme.highlight.copy(alpha = 0.16f) else Color.Transparent)
                            .padding(vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(Modifier.width(3.dp).height(16.dp).background(if (active) CodeTheme.highlight else Color.Transparent))
                        Text("${i + 1}", color = if (active) CodeTheme.highlight else CodeTheme.gutter, fontFamily = FontFamily.Monospace, fontSize = 12.sp,
                            modifier = Modifier.width(28.dp).padding(end = 6.dp), textAlign = TextAlign.End)
                        Text(l, fontFamily = FontFamily.Monospace, fontSize = 12.sp, softWrap = false, modifier = Modifier.padding(end = 16.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun Controls(player: TutorialPlayer, index: Int, playing: Boolean, finished: Boolean, scrub: Float, onScrub: (Float) -> Unit, onScrubEnd: () -> Unit, speed: Float, onSpeed: (Float) -> Unit) {
    var menu by remember { mutableStateOf(false) }
    val count = player.frames.size
    Column(Modifier.padding(bottom = 6.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
        if (count > 1) {
            Slider(value = scrub, onValueChange = onScrub, onValueChangeFinished = onScrubEnd, valueRange = 0f..(count - 1).toFloat(), steps = maxOf(0, count - 2),
                colors = SliderDefaults.colors(thumbColor = Brand.Amber, activeTrackColor = Brand.Amber, inactiveTrackColor = Color.White.copy(alpha = 0.2f), activeTickColor = Color.Transparent, inactiveTickColor = Color.Transparent))
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("${index + 1}/${maxOf(count, 1)}", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, modifier = Modifier.width(56.dp))
            Spacer(Modifier.weight(1f))
            IconButton(onClick = { player.previous() }) { Icon(Icons.Filled.SkipPrevious, "Previous step", tint = Color.White) }
            IconButton(onClick = { player.toggle() }, modifier = Modifier.padding(horizontal = 18.dp).size(64.dp).background(Brand.gradient, CircleShape)) {
                Icon(if (finished) Icons.Filled.Replay else if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (playing) "Pause" else "Play", tint = Color.White, modifier = Modifier.size(34.dp))
            }
            IconButton(onClick = { player.next() }) { Icon(Icons.Filled.SkipNext, "Next step", tint = Color.White) }
            Spacer(Modifier.weight(1f))
            Box {
                TextButton(onClick = { menu = true }, modifier = Modifier.width(56.dp).background(Color.White.copy(alpha = 0.1f), CircleShape)) {
                    Text("${fmt(speed)}×", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    listOf(0.75f, 1f, 1.25f, 1.5f).forEach { s -> DropdownMenuItem(text = { Text("${fmt(s)}×") }, onClick = { onSpeed(s); menu = false }) }
                }
            }
        }
    }
}

private fun fmt(f: Float): String = if (f == f.toInt().toFloat()) f.toInt().toString() else f.toString()
