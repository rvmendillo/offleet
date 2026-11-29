package com.computercyantist.app.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Autorenew
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Extension
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.filled.WifiOff
import androidx.compose.material.icons.automirrored.filled.Redo
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.CareerPath
import com.computercyantist.app.data.LoadedContent
import com.computercyantist.app.data.PathItem
import com.computercyantist.app.data.PathStage
import com.computercyantist.app.data.PatternInfo
import com.computercyantist.app.data.Problem
import com.computercyantist.app.data.ProgressData
import com.computercyantist.app.data.Track
import com.computercyantist.app.data.algorithmProblems
import com.computercyantist.app.data.biteCount
import com.computercyantist.app.data.biteOfTheDay
import com.computercyantist.app.data.book
import com.computercyantist.app.data.careerPath
import com.computercyantist.app.data.pattern
import com.computercyantist.app.data.problem
import com.computercyantist.app.data.subject
import com.computercyantist.app.data.track
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.Routes
import com.computercyantist.app.ui.common.CCCard
import com.computercyantist.app.ui.common.DetailScaffold
import com.computercyantist.app.ui.common.DifficultyPill
import com.computercyantist.app.ui.common.MarkdownBlock
import com.computercyantist.app.ui.common.SectionHeader
import com.computercyantist.app.ui.common.sfIcon
import com.computercyantist.app.ui.navigateTab
import com.computercyantist.app.ui.practice.ProblemRow
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.LogoMark
import com.computercyantist.app.ui.theme.LogoTile
import com.computercyantist.app.ui.theme.Wordmark
import com.computercyantist.app.ui.theme.hexColor
import java.time.LocalTime

@Composable
fun HomeScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    val due = app.progress.dueKeys(progress)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
        // hero
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            LogoTile(44.dp)
            Wordmark(fontSize = 26, modifier = Modifier.weight(1f))
            Row(Modifier.background(Brand.Mint.copy(alpha = 0.18f), CircleShape).padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.WifiOff, null, tint = Brand.Mint, modifier = Modifier.size(12.dp))
                Text(" Offline", color = Brand.Mint, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp))
                .background(Brush.linearGradient(listOf(Brand.TealDeep.copy(alpha = 0.16f), Brand.NavyLight.copy(alpha = 0.14f)))).padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                val h = LocalTime.now().hour
                Text(if (h < 12) "Good morning!" else if (h < 18) "Good afternoon!" else "Good evening!", fontSize = 26.sp, fontWeight = FontWeight.Black)
                Text("${presenter.name} is ready to walk you through your next problem.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 14.sp)
                Button(onClick = { nav.navigateTab(Routes.PRACTICE) }) {
                    Icon(Icons.Filled.PlayArrow, null, modifier = Modifier.size(18.dp))
                    Text(" Start practicing", fontWeight = FontWeight.Bold)
                }
            }
            PresenterView(presenter, 96.dp, owner = "none")
        }
        // stats
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Stat("${progress.solved.size}/${content.problems.size}", "solved", Icons.Filled.CheckCircle, Brand.Mint, Modifier.weight(1f))
            Stat("${app.progress.streak(progress)}", "day streak", Icons.Filled.LocalFireDepartment, Brand.Orange, Modifier.weight(1f))
            Stat("${progress.learned.size}/${content.biteCount}", "bites learned", Icons.Filled.Psychology, MaterialTheme.colorScheme.secondary, Modifier.weight(1f))
        }
        progress.lastProblem?.let { content.problem(it) }?.let { p ->
            CCCard(Modifier.clickable { nav.navigate(Routes.problem(p.id)) }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Icon(Icons.AutoMirrored.Filled.Redo, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(30.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Pick up where you left off", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(p.title, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    DifficultyPill(p.diff)
                }
            }
        }
        if (due.isNotEmpty()) {
            CCCard(Modifier.clickable { nav.navigate(Routes.REVIEW) }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Icon(Icons.Filled.Autorenew, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.size(36.dp))
                    Column(Modifier.weight(1f)) {
                        Text("${due.size} reviews due today", fontWeight = FontWeight.SemiBold)
                        Text("Spaced repetition keeps patterns fresh", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        if (content.paths.isNotEmpty()) {
            SectionHeader("Career paths", "Level up to AI engineer or senior engineer")
            LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                items(content.paths) { CareerPathCard(it, content, progress) { nav.navigate(Routes.path(it.id)) } }
            }
        }
        SectionHeader("Study paths", "Sliding Window and Two Pointers first, then everything else")
        val featured = listOf("pat-sliding-window", "pat-two-pointers", "cat-ai-engineering", "cat-system-design", "starter", "pat-spring-boot", "pat-angular").mapNotNull { content.track(it) }
        LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            items(featured) { t -> TrackCard(t, progress) { nav.navigate(Routes.track(t.id)) } }
        }
        // quick actions
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Action("Mock interview", "Timed, with a checklist", Icons.Filled.Timer, Brand.Orange, Modifier.weight(1f)) { nav.navigate(Routes.mock("any")) }
            Action("Review", "${due.size} due today", Icons.Filled.Autorenew, MaterialTheme.colorScheme.secondary, Modifier.weight(1f)) { nav.navigate(Routes.REVIEW) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Action("Pattern quiz", "Spot the right technique", Icons.Filled.Extension, MaterialTheme.colorScheme.primary, Modifier.weight(1f)) { nav.navigate(Routes.PATTERN_QUIZ) }
            Action("Audiobooks", "Learn hands-free", Icons.Filled.Headphones, MaterialTheme.colorScheme.primary, Modifier.weight(1f)) { nav.navigateTab(Routes.LISTEN) }
        }
        content.biteOfTheDay()?.let { (s, b) ->
            CCCard(Modifier.clickable { nav.navigate(Routes.bite(b.id)) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.AutoAwesome, null, tint = Brand.Amber, modifier = Modifier.size(14.dp))
                    Text(" Bite of the day · ${s.title}", color = Brand.Amber, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                Text(b.title, fontWeight = FontWeight.SemiBold)
                Text(b.tldr, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
        }
        SectionHeader("All patterns")
        content.tracks.filter { it.id.startsWith("pat-") }.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { t ->
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.track(t.id)) }.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(sfIcon(t.icon), null, tint = hexColor(t.color), modifier = Modifier.size(22.dp))
                        Column {
                            Text(t.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${t.problems.size} problems", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
private fun Stat(value: String, label: String, icon: ImageVector, color: Color, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface).padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Icon(icon, null, tint = color, modifier = Modifier.size(20.dp))
        Text(value, fontSize = 18.sp, fontWeight = FontWeight.Black, maxLines = 1)
        Text(label, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun Action(title: String, sub: String, icon: ImageVector, color: Color, modifier: Modifier, onClick: () -> Unit) {
    Row(modifier.clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface).clickable(onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Icon(icon, null, tint = color, modifier = Modifier.size(26.dp))
        Column {
            Text(title, fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            Text(sub, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
    }
}

@Composable
fun TrackCard(track: Track, progress: ProgressData, onClick: () -> Unit) {
    val done = track.problems.count { it in progress.solved }
    val color = hexColor(track.color)
    Column(
        Modifier.size(210.dp, 170.dp).clip(RoundedCornerShape(20.dp))
            .background(Brush.linearGradient(listOf(color, color.copy(alpha = 0.6f), Brand.TealDeep.copy(alpha = 0.8f)))).clickable(onClick = onClick).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(sfIcon(track.icon), null, tint = Color.White, modifier = Modifier.size(26.dp))
            Spacer(Modifier.weight(1f))
            Text("$done/${track.problems.size}", color = Color.White.copy(alpha = 0.9f), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.weight(1f))
        Text(track.title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Black, maxLines = 2)
        Text(track.summary, color = Color.White.copy(alpha = 0.85f), fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        LinearProgressIndicator(progress = { if (track.problems.isEmpty()) 0f else done.toFloat() / track.problems.size }, color = Color.White, trackColor = Color.White.copy(alpha = 0.3f), modifier = Modifier.fillMaxWidth())
    }
}

@Composable
fun TrackScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val t = content.track(id) ?: return
    DetailScaffold(t.title, onBack = { nav.popBackStack() }) { padding ->
        LazyColumn(Modifier.padding(padding), contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text(t.summary, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            item { Text("${t.problems.size} problems", fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp)) }
            items(t.problems.mapNotNull { content.problem(it) }) { p -> ProblemRow(p, content) { nav.navigate(Routes.problem(p.id)) } }
        }
    }
}

// ------------------------------------------------------------------ career paths

object PathProgress {
    fun done(item: PathItem, c: LoadedContent, p: ProgressData): Float? = when (item.kind) {
        "problem" -> if (item.id in p.solved) 1f else 0f
        "bite" -> if (item.id in p.learned) 1f else 0f
        "subject" -> c.subject(item.id)?.allBites?.takeIf { it.isNotEmpty() }?.let { b -> b.count { it.id in p.learned }.toFloat() / b.size } ?: 0f
        "track" -> c.track(item.id)?.problems?.takeIf { it.isNotEmpty() }?.let { ps -> ps.count { it in p.solved }.toFloat() / ps.size } ?: 0f
        "book" -> c.book(item.id)?.takeIf { it.chapters.isNotEmpty() }?.let { b -> minOf(1f, (p.books[b.id]?.chapter ?: 0).toFloat() / b.chapters.size) } ?: 0f
        "mock" -> if (p.mocks.isEmpty()) 0f else 1f
        else -> null
    }

    fun stage(s: PathStage, c: LoadedContent, p: ProgressData): Float {
        val v = s.items.mapNotNull { done(it, c, p) }
        return if (v.isEmpty()) 0f else v.sum() / v.size
    }

    fun path(path: CareerPath, c: LoadedContent, p: ProgressData): Float {
        val v = path.stages.map { stage(it, c, p) }
        return if (v.isEmpty()) 0f else v.sum() / v.size
    }
}

@Composable
fun CareerPathCard(path: CareerPath, content: LoadedContent, progress: ProgressData, onClick: () -> Unit) {
    val color = hexColor(path.color)
    val fraction = PathProgress.path(path, content, progress)
    Box(Modifier.size(260.dp, 170.dp).clip(RoundedCornerShape(22.dp))
        .background(Brush.linearGradient(listOf(color, Brand.TealDeep, Brand.Ink.copy(alpha = 0.9f)))).clickable(onClick = onClick)) {
        Column(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(sfIcon(path.icon), null, tint = Color.White, modifier = Modifier.size(26.dp))
                Spacer(Modifier.weight(1f))
                Text("${(fraction * 100).toInt()}%", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
            Spacer(Modifier.weight(1f))
            Text(path.title, color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Black, maxLines = 2)
            Text(path.subtitle, color = Color.White.copy(alpha = 0.85f), fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            LinearProgressIndicator(progress = { fraction }, color = Color.White, trackColor = Color.White.copy(alpha = 0.3f), modifier = Modifier.fillMaxWidth())
        }
        LogoMark(34.dp, Modifier.align(Alignment.BottomEnd).padding(10.dp).alpha(0.25f))
    }
}

@Composable
fun CareerPathScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val path = content.careerPath(id) ?: return
    val color = hexColor(path.color)
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    DetailScaffold("Career path", onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                PresenterView(presenter, 70.dp, owner = "none")
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(path.title, fontSize = 24.sp, fontWeight = FontWeight.Black)
                    Text(path.blurb, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            LinearProgressIndicator(progress = { PathProgress.path(path, content, progress) }, color = color, modifier = Modifier.fillMaxWidth())
            path.stages.forEachIndexed { i, stage ->
                val f = PathProgress.stage(stage, content, progress)
                CCCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.size(30.dp).background(color.copy(alpha = 0.18f), CircleShape), contentAlignment = Alignment.Center) {
                            Text("${i + 1}", color = color, fontWeight = FontWeight.Black)
                        }
                        Column(Modifier.weight(1f)) {
                            Text(stage.title, fontWeight = FontWeight.Bold)
                            Text(stage.blurb, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text("${(f * 100).toInt()}%", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = color)
                    }
                    stage.items.forEach { item -> PathItemRow(item, content, progress, nav) }
                }
            }
        }
    }
}

@Composable
private fun PathItemRow(item: PathItem, c: LoadedContent, p: ProgressData, nav: NavHostController) {
    val app = LocalApp.current
    val done = PathProgress.done(item, c, p)
    val (title, sub, action) = when (item.kind) {
        "problem" -> Triple(c.problem(item.id)?.title ?: item.id, "Problem", { nav.navigate(Routes.problem(item.id)) })
        "bite" -> Triple(item.title ?: c.subjects.flatMap { it.allBites }.firstOrNull { it.id == item.id }?.title ?: item.id, "Bite", { nav.navigate(Routes.bite(item.id)) })
        "subject" -> Triple(c.subject(item.id)?.title ?: item.id, "Reviewer", { nav.navigate(Routes.subject(item.id)) })
        "track" -> Triple(c.track(item.id)?.title ?: item.id, "Study path", { nav.navigate(Routes.track(item.id)) })
        "book" -> Triple(c.book(item.id)?.title ?: item.id, "Audiobook", { c.book(item.id)?.let { app.audiobook.open(it, autoplay = false) }; nav.navigate(Routes.NOW_PLAYING) })
        "mock" -> Triple(item.title ?: "Mock interview", "Practice", { nav.navigate(Routes.mock(item.id.ifEmpty { "any" })) })
        else -> Triple(item.title ?: item.id, "Tip", {})
    }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable(enabled = item.kind != "tip", onClick = action).padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Icon(if ((done ?: 0f) >= 1f) Icons.Filled.CheckCircle else Icons.AutoMirrored.Filled.ArrowForward, null,
            tint = if ((done ?: 0f) >= 1f) Brand.Mint else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 14.sp, fontWeight = FontWeight.Medium)
            Text(sub, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// ------------------------------------------------------------------ pattern quiz

@Composable
fun PatternQuizScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    var problem by remember { mutableStateOf<Problem?>(null) }
    var options by remember { mutableStateOf<List<PatternInfo>>(emptyList()) }
    var picked by remember { mutableStateOf<String?>(null) }
    var score by remember { mutableIntStateOf(0) }
    var total by remember { mutableIntStateOf(0) }
    fun next() {
        picked = null
        val p = content.algorithmProblems.randomOrNull() ?: return
        val right = p.patterns.firstOrNull()?.let { content.pattern(it) } ?: return
        problem = p
        val wrong = content.patterns.filter { it.id !in p.patterns && it.id !in setOf("spring-boot", "angular", "design") }.shuffled().take(3)
        options = (listOf(right) + wrong).shuffled()
    }
    LaunchedEffect(Unit) { if (problem == null) next() }
    DetailScaffold("Pattern quiz", onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Score $score/$total", fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                OutlinedButton(onClick = { next() }) { Text("Skip") }
            }
            val p = problem ?: return@Column
            Text(p.title, fontSize = 22.sp, fontWeight = FontWeight.Black)
            CCCard { MarkdownBlock(p.statement, 14) }
            Text("Which pattern gives the cleanest solution?", fontWeight = FontWeight.Bold)
            options.forEach { o ->
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface)
                    .clickable(enabled = picked == null) { picked = o.id; total++; if (o.id in p.patterns) score++ }.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Icon(sfIcon(o.icon), null, tint = hexColor(o.color), modifier = Modifier.size(24.dp))
                    Text(o.name, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                    if (picked != null && o.id in p.patterns) Icon(Icons.Filled.CheckCircle, "Correct", tint = Brand.Mint)
                    else if (picked == o.id) Icon(Icons.Filled.Cancel, "Wrong", tint = Color(0xFFEF4444))
                }
            }
            if (picked != null) {
                Row {
                    OutlinedButton(onClick = { nav.navigate(Routes.problem(p.id)) }) { Text("Open problem") }
                    Spacer(Modifier.weight(1f))
                    Button(onClick = { next() }, colors = ButtonDefaults.buttonColors()) { Text("Next question") }
                }
            }
        }
    }
}
