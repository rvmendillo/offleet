package com.computercyantist.app.ui.learn

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AccountTree
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Quiz
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Style
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.Bite
import com.computercyantist.app.data.Quiz
import com.computercyantist.app.data.Subject
import com.computercyantist.app.data.bite
import com.computercyantist.app.data.biteOfTheDay
import com.computercyantist.app.data.book
import com.computercyantist.app.data.pattern
import com.computercyantist.app.data.problem
import com.computercyantist.app.data.subject
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.speech.ScriptReader
import com.computercyantist.app.ui.Routes
import com.computercyantist.app.ui.common.CCCard
import com.computercyantist.app.ui.common.DetailScaffold
import com.computercyantist.app.ui.common.MarkdownBlock
import com.computercyantist.app.ui.common.MarkdownText
import com.computercyantist.app.ui.common.PatternBadge
import com.computercyantist.app.ui.common.SectionHeader
import com.computercyantist.app.ui.common.sfIcon
import com.computercyantist.app.ui.home.CareerPathCard
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.hexColor

@Composable
fun LearnScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    var query by rememberSaveable { mutableStateOf("") }
    val q = query.trim().lowercase()
    val results = if (q.isEmpty()) emptyList() else content.subjects.flatMap { s -> s.allBites.map { s to it } }
        .filter { (_, b) -> b.title.lowercase().contains(q) || b.tldr.lowercase().contains(q) }
    LazyColumn(Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { Text("Learn", fontSize = 32.sp, fontWeight = FontWeight.Black) }
        item {
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), placeholder = { Text("Search every bite") },
                leadingIcon = { Icon(Icons.Filled.Search, null) }, singleLine = true, shape = RoundedCornerShape(14.dp))
        }
        if (q.isNotEmpty()) {
            items(results.take(60)) { (s, b) ->
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.bite(b.id)) }.padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(sfIcon(s.icon), null, tint = hexColor(s.color))
                    Column {
                        Text(b.title, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Text(b.tldr, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            if (results.isEmpty()) item { Text("No bites match “$query”.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        } else {
            if (content.paths.isNotEmpty()) {
                item { SectionHeader("Career paths", "Roadmaps for your next role") }
                item { LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) { items(content.paths) { CareerPathCard(it, content, progress) { nav.navigate(Routes.path(it.id)) } } } }
            }
            item {
                CCCard {
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        PresenterView(presenter, 74.dp, owner = "none")
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Bite-sized reviewers", fontSize = 22.sp, fontWeight = FontWeight.Black)
                            Text("Condensed lessons that ${presenter.name} explains out loud. Learn one bite at a time.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
            items(content.subjects.chunked(2)) { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    row.forEach { s -> SubjectCard(s, progress.learned, Modifier.weight(1f)) { nav.navigate(Routes.subject(s.id)) } }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
            content.biteOfTheDay()?.let { (s, b) ->
                item {
                    CCCard(Modifier.clickable { nav.navigate(Routes.bite(b.id)) }) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.AutoAwesome, null, tint = Brand.Amber, modifier = Modifier.size(28.dp))
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text("Bite of the day · ${s.title}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(b.title, fontWeight = FontWeight.SemiBold)
                                Text(b.tldr, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SubjectCard(s: Subject, learned: Set<String>, modifier: Modifier, onClick: () -> Unit) {
    val color = hexColor(s.color)
    val bites = s.allBites
    val done = bites.count { it.id in learned }
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(MaterialTheme.colorScheme.surface).clickable(onClick = onClick).padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(Modifier.size(40.dp).background(color.copy(alpha = 0.18f), RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
            Icon(sfIcon(s.icon), null, tint = color)
        }
        Text(s.title, fontWeight = FontWeight.Bold, maxLines = 2, minLines = 2, overflow = TextOverflow.Ellipsis)
        Text("$done/${bites.size} bites", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        LinearProgressIndicator(progress = { if (bites.isEmpty()) 0f else done.toFloat() / bites.size }, color = color, trackColor = color.copy(alpha = 0.18f), modifier = Modifier.fillMaxWidth())
    }
}

@Composable
fun SubjectScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val s = content.subject(id) ?: return
    DetailScaffold(s.title, onBack = { nav.popBackStack() }) { padding ->
        LazyColumn(Modifier.padding(padding), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text(s.blurb, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            item {
                Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(onClick = { nav.navigate(Routes.flashcards(s.id)) }) { Icon(Icons.Filled.Style, null, Modifier.size(18.dp)); Text(" Flashcards") }
                    OutlinedButton(onClick = { nav.navigate(Routes.quiz(s.id)) }) { Icon(Icons.Filled.Quiz, null, Modifier.size(18.dp)); Text(" Quiz") }
                    content.book("rev-${s.id}")?.let { book ->
                        Button(onClick = { app.audiobook.open(book, autoplay = true); nav.navigate(Routes.NOW_PLAYING) }) { Icon(Icons.Filled.Headphones, null, Modifier.size(18.dp)); Text(" Listen") }
                    }
                }
            }
            s.units.forEach { u ->
                item { Text(u.title, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp)) }
                items(u.bites) { b ->
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.bite(b.id)) }.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(if (b.id in progress.learned) Icons.Filled.CheckCircle else Icons.Filled.RadioButtonUnchecked, null,
                            tint = if (b.id in progress.learned) Brand.Mint else MaterialTheme.colorScheme.onSurfaceVariant)
                        Column {
                            Text(b.title, fontWeight = FontWeight.SemiBold)
                            Text(b.tldr, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
                if (u.blurb.isNotEmpty()) item { Text(u.blurb, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
        }
    }
}

@Composable
fun BiteScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    var currentId by rememberSaveable { mutableStateOf(id) }
    val pair = content.bite(currentId) ?: return
    val (s, b) = pair
    val color = hexColor(s.color)
    val all = s.allBites
    val idx = all.indexOfFirst { it.id == b.id }.coerceAtLeast(0)
    val reader = remember { ScriptReader(app.speech, "bite") }
    val playing by reader.playing.collectAsState()
    val sentenceIdx by reader.index.collectAsState()
    var picked by remember(b.id) { mutableStateOf<Int?>(null) }
    LaunchedEffect(b.id) { reader.stop(); reader.load(b.say) }
    DisposableEffect(Unit) { onDispose { reader.stop() } }
    DetailScaffold(s.title, onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            CCCard {
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    PresenterView(presenter, 86.dp, owner = "bite", modifier = Modifier.border(3.dp, color.copy(alpha = 0.6f), CircleShape))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (playing && sentenceIdx in reader.sentences.indices) {
                            Text(reader.sentences[sentenceIdx], fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 4, overflow = TextOverflow.Ellipsis)
                        } else {
                            Text("Let ${presenter.name} explain this bite in under a minute.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Button(onClick = {
                            app.audiobook.pause()
                            if (playing) reader.pause() else {
                                if (reader.sentences.isEmpty() || reader.index.value >= reader.sentences.size) reader.load(b.say)
                                reader.play()
                            }
                        }, colors = ButtonDefaults.buttonColors(containerColor = color)) {
                            Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, null, Modifier.size(18.dp))
                            Text(if (playing) " Pause" else " Explain it to me", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
            Text(b.title, fontSize = 26.sp, fontWeight = FontWeight.Black)
            Text(b.tldr, fontSize = 19.sp, fontWeight = FontWeight.Medium, color = color)
            CCCard {
                b.points.forEach { pt ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.padding(top = 8.dp).size(7.dp).background(color, CircleShape))
                        MarkdownText(pt)
                    }
                }
            }
            b.flow?.takeIf { it.isNotEmpty() }?.let { flows ->
                CCCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.AccountTree, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(" Architecture flow", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    flows.forEach { FlowChain(it, color) }
                }
            }
            b.formula?.let { f ->
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(color.copy(alpha = 0.12f)).padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Functions, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(" Formula", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Text(f, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, fontFamily = FontFamily.Serif)
                }
            }
            b.example?.let { ex ->
                CCCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Lightbulb, null, Modifier.size(14.dp), tint = Brand.Amber)
                        Text(" Example", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Brand.Amber)
                    }
                    MarkdownText(ex)
                }
            }
            b.tip?.let { tip ->
                CCCard {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(Icons.Filled.Psychology, null, tint = MaterialTheme.colorScheme.secondary)
                        Text(tip, fontSize = 14.sp)
                    }
                }
            }
            b.quiz?.let { q -> QuickCheck(q, picked) { i -> if (picked == null) { picked = i; app.progress.recordQuiz(b.id, i == q.a) } } }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val learned = b.id in progress.learned
                Button(onClick = { app.progress.setLearned(b.id, !learned) }, colors = ButtonDefaults.buttonColors(containerColor = if (learned) Brand.Mint else MaterialTheme.colorScheme.primary)) {
                    Icon(if (learned) Icons.Filled.Verified else Icons.Filled.Check, null, Modifier.size(18.dp))
                    Text(if (learned) " Learned" else " Mark as learned")
                }
                Spacer(Modifier.weight(1f))
                OutlinedButton(onClick = { reader.stop(); currentId = all[idx - 1].id }, enabled = idx > 0) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "Previous") }
                OutlinedButton(onClick = { reader.stop(); currentId = all[idx + 1].id }, enabled = idx + 1 < all.size) { Text("Next"); Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null) }
            }
            Text("${idx + 1} of ${all.size} in ${s.title}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun QuickCheck(q: Quiz, picked: Int?, onPick: (Int) -> Unit) {
    CCCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Quiz, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(" Quick check", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(q.q, fontWeight = FontWeight.SemiBold)
        q.opts.forEachIndexed { i, opt -> OptionRow(opt, i, q.a, picked) { onPick(i) } }
        if (picked != null) Text(q.why, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun OptionRow(text: String, i: Int, answer: Int, picked: Int?, onClick: () -> Unit) {
    val fill = when {
        picked == null -> MaterialTheme.colorScheme.surfaceVariant
        i == answer -> Brand.Mint.copy(alpha = 0.22f)
        i == picked -> Color(0xFFEF4444).copy(alpha = 0.18f)
        else -> MaterialTheme.colorScheme.surfaceVariant
    }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(fill).clickable(enabled = picked == null, onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Text(text, Modifier.weight(1f))
        if (picked != null && i == answer) Icon(Icons.Filled.CheckCircle, "Correct", tint = Brand.Mint)
        if (picked == i && i != answer) Icon(Icons.Filled.Cancel, "Wrong", tint = Color(0xFFEF4444))
    }
}

/** "Client → API → Queue" rendered as chips with arrows. */
@Composable
private fun FlowChain(text: String, color: Color) {
    val parts = text.split("→", "->").map { it.trim() }.filter { it.isNotEmpty() }
    Row(Modifier.horizontalScroll(rememberScrollState()), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        parts.forEachIndexed { i, p ->
            Text(p, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.background(color.copy(alpha = 0.14f), RoundedCornerShape(8.dp)).padding(horizontal = 9.dp, vertical = 6.dp))
            if (i < parts.size - 1) Icon(Icons.AutoMirrored.Filled.ArrowForward, null, Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun FlashcardsScreen(nav: NavHostController, subjectId: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val s = content.subject(subjectId)
    val color = hexColor(s?.color ?: "#0A7A8C")
    val cards = remember(subjectId) { (s?.allBites ?: emptyList()).shuffled() }
    var flipped by remember { mutableStateOf(setOf<String>()) }
    val pager = rememberPagerState { cards.size }
    DetailScaffold("Flashcards", onBack = { nav.popBackStack() }) { padding ->
        HorizontalPager(pager, Modifier.padding(padding).fillMaxSize(), contentPadding = PaddingValues(20.dp), pageSpacing = 12.dp) { page ->
            val b = cards[page]
            val isFlipped = b.id in flipped
            Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically), horizontalAlignment = Alignment.CenterHorizontally) {
                Column(
                    Modifier.fillMaxWidth().heightIn(min = 360.dp).clip(RoundedCornerShape(26.dp)).background(MaterialTheme.colorScheme.surface)
                        .border(2.dp, color.copy(alpha = 0.4f), RoundedCornerShape(26.dp)).clickable { flipped = if (isFlipped) flipped - b.id else flipped + b.id }.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically),
                ) {
                    Text(if (isFlipped) "Answer" else "Do you remember…", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(b.title, fontSize = 26.sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
                    if (isFlipped) {
                        Text(b.tldr, fontSize = 19.sp, color = color, textAlign = TextAlign.Center)
                        b.points.take(3).forEach { Text("• $it", fontSize = 14.sp) }
                        b.formula?.let { Text(it, fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold) }
                    } else Text("Tap to flip", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                val learned = b.id in progress.learned
                Button(onClick = { app.progress.setLearned(b.id, true) }, colors = ButtonDefaults.buttonColors(containerColor = if (learned) Brand.Mint else color)) {
                    Icon(Icons.Filled.Check, null, Modifier.size(18.dp)); Text(if (learned) " Learned" else " I know this")
                }
                Text("${page + 1} / ${cards.size}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun QuizScreen(nav: NavHostController, subjectId: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    var questions by remember { mutableStateOf<List<Bite>>(emptyList()) }
    var index by remember { mutableIntStateOf(0) }
    var picked by remember { mutableStateOf<Int?>(null) }
    var score by remember { mutableIntStateOf(0) }
    fun start() {
        questions = (content.subject(subjectId)?.allBites ?: emptyList()).filter { it.quiz != null }.shuffled().take(10)
        index = 0; score = 0; picked = null
    }
    LaunchedEffect(Unit) { if (questions.isEmpty()) start() }
    DetailScaffold("Quiz", onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            when {
                questions.isEmpty() -> Text("No questions for this subject yet.")
                index >= questions.size -> {
                    Icon(if (score * 2 >= questions.size) Icons.Filled.EmojiEvents else Icons.Filled.Refresh, null, tint = Brand.Amber, modifier = Modifier.size(60.dp))
                    Text("$score / ${questions.size}", fontSize = 44.sp, fontWeight = FontWeight.Black)
                    Text(if (score * 2 >= questions.size) "Great work!" else "Review the bites and try again.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Button(onClick = { start() }) { Text("Try another round") }
                }
                else -> {
                    val b = questions[index]
                    val q = b.quiz!!
                    LinearProgressIndicator(progress = { index.toFloat() / questions.size }, modifier = Modifier.fillMaxWidth())
                    Text(b.title, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(q.q, fontSize = 19.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
                    q.opts.forEachIndexed { i, opt ->
                        OptionRow(opt, i, q.a, picked) { if (picked == null) { picked = i; if (i == q.a) score++; app.progress.recordQuiz(b.id, i == q.a) } }
                    }
                    if (picked != null) {
                        Text(q.why, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Button(onClick = { picked = null; index++ }) { Text(if (index + 1 < questions.size) "Next" else "See score") }
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ spaced repetition

@Composable
fun ReviewQueueScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    var queue by remember { mutableStateOf(app.progress.dueKeys()) }
    var revealed by remember { mutableStateOf(false) }
    var reviewed by remember { mutableIntStateOf(0) }
    fun advance() { if (queue.isNotEmpty()) queue = queue.drop(1); reviewed++; revealed = false }
    DetailScaffold("Review", onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).padding(16.dp).fillMaxSize(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            val key = queue.firstOrNull()
            if (key == null) {
                Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
                    Icon(Icons.Filled.Verified, null, tint = Brand.Mint, modifier = Modifier.size(56.dp))
                    Text("All caught up", fontSize = 22.sp, fontWeight = FontWeight.Black)
                    Text(if (reviewed > 0) "You reviewed $reviewed items. Come back tomorrow." else "Solve problems and mark bites as learned. They'll come back here right before you'd forget them.",
                        textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                return@Column
            }
            LinearProgressIndicator(progress = { reviewed.toFloat() / (reviewed + queue.size) }, modifier = Modifier.fillMaxWidth())
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                val id = key.drop(2)
                if (key.startsWith("p:") && content.problem(id) != null) {
                    val p = content.problem(id)!!
                    CCCard {
                        Text("Problem recall", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(p.title, fontSize = 24.sp, fontWeight = FontWeight.Black)
                        MarkdownBlock(p.statement, 14)
                        Text("Which pattern solves it, and what's the key idea?", fontWeight = FontWeight.Bold)
                        val a = p.approaches.firstOrNull()
                        if (revealed && a != null) {
                            content.pattern(a.pattern)?.let { PatternBadge(it) }
                            MarkdownBlock(a.idea, 14)
                            Text("Time ${a.time} · Space ${a.space}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            FilledTonalButton(onClick = { nav.navigate(Routes.problem(p.id)) }) { Text("Open problem") }
                        }
                    }
                } else if (key.startsWith("b:") && content.bite(id) != null) {
                    val (s, b) = content.bite(id)!!
                    CCCard {
                        Text(s.title, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = hexColor(s.color))
                        Text(b.title, fontSize = 24.sp, fontWeight = FontWeight.Black)
                        Text("Explain it in one sentence, then check.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (revealed) {
                            Text(b.tldr, fontSize = 19.sp, fontWeight = FontWeight.SemiBold, color = hexColor(s.color))
                            b.points.forEach { Text("• $it", fontSize = 14.sp) }
                            b.formula?.let { Text(it, fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold) }
                        }
                    }
                } else {
                    LaunchedEffect(key) { advance() }
                }
            }
            if (revealed) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(Triple("Again", 0, Color(0xFFEF4444)), Triple("Hard", 1, Brand.Amber), Triple("Good", 2, Color(0xFF22D3EE)), Triple("Easy", 3, Brand.Mint)).forEach { (label, g, color) ->
                        Text(label, color = color, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center,
                            modifier = Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(color.copy(alpha = 0.2f)).clickable { app.progress.review(key, g); advance() }.padding(vertical = 12.dp))
                    }
                }
            } else {
                Button(onClick = { revealed = true }, modifier = Modifier.fillMaxWidth()) { Text("Show answer", fontWeight = FontWeight.Bold) }
            }
        }
    }
}
