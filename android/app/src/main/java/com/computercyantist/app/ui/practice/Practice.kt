package com.computercyantist.app.ui.practice

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CheckCircleOutline
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.DataObject
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.LightbulbCircle
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.Approach
import com.computercyantist.app.data.LoadedContent
import com.computercyantist.app.data.Problem
import com.computercyantist.app.data.pattern
import com.computercyantist.app.data.problem
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.speech.ScriptReader
import com.computercyantist.app.ui.Routes
import com.computercyantist.app.ui.common.CCCard
import com.computercyantist.app.ui.common.CodeView
import com.computercyantist.app.ui.common.DetailScaffold
import com.computercyantist.app.ui.common.DifficultyPill
import com.computercyantist.app.ui.common.MarkdownBlock
import com.computercyantist.app.ui.common.MarkdownText
import com.computercyantist.app.ui.common.PatternBadge
import com.computercyantist.app.ui.common.SectionHeader
import com.computercyantist.app.ui.common.SelectChip
import com.computercyantist.app.ui.common.sfIcon
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand

private data class CategoryOption(val id: String, val title: String, val icon: String)

private val categories = listOf(
    CategoryOption("all", "All", "square.grid.3x3"), CategoryOption("algorithms", "Algorithms", "function"),
    CategoryOption("ai-engineering", "AI Engineering", "sparkles"), CategoryOption("system-design", "Senior Design", "building.columns"),
    CategoryOption("spring-boot", "Spring Boot", "leaf"), CategoryOption("angular", "Angular", "a.circle"),
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PracticeScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf("all") }
    var difficulty by rememberSaveable { mutableStateOf("All") }
    var pattern by rememberSaveable { mutableStateOf<String?>(null) }
    var bookmarkedOnly by rememberSaveable { mutableStateOf(false) }
    var hideSolved by rememberSaveable { mutableStateOf(false) }
    var filterMenu by remember { mutableStateOf(false) }
    val language by app.settings.language.collectAsState()
    val q = query.trim().lowercase()
    val filtered = content.problems.filter { p ->
        (category == "all" || p.cat == category) &&
            (difficulty == "All" || p.diff == difficulty) &&
            (pattern == null || pattern in p.patterns) &&
            (!bookmarkedOnly || p.id in progress.bookmarked) &&
            (!hideSolved || p.id !in progress.solved) &&
            (q.isEmpty() || p.title.lowercase().contains(q) || p.n.toString() == q || p.topics.any { it.lowercase().contains(q) } ||
                p.patterns.any { pid -> (content.pattern(pid)?.name?.lowercase() ?: pid).contains(q) })
    }
    LazyColumn(Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(bottom = 16.dp)) {
        item {
            Row(Modifier.padding(start = 16.dp, end = 4.dp, top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Practice", fontSize = 32.sp, fontWeight = FontWeight.Black, modifier = Modifier.weight(1f))
                IconButton(onClick = { nav.navigate(Routes.mock(pattern?.let { "pattern:$it" } ?: if (category in setOf("ai-engineering", "system-design")) "cat:$category" else "any")) }) {
                    Icon(Icons.Filled.Timer, "Mock interview")
                }
                IconButton(onClick = { nav.navigate(Routes.playground(language)) }) { Icon(Icons.Filled.DataObject, "Code playground") }
                Box {
                    IconButton(onClick = { filterMenu = true }) { Icon(Icons.Filled.FilterList, "Filters") }
                    DropdownMenu(expanded = filterMenu, onDismissRequest = { filterMenu = false }) {
                        listOf("All", "Easy", "Medium", "Hard").forEach { d ->
                            DropdownMenuItem(text = { Text(if (d == "All") "Any difficulty" else d) }, onClick = { difficulty = d; filterMenu = false },
                                leadingIcon = { if (difficulty == d) Icon(Icons.Filled.Check, null) })
                        }
                        HorizontalDivider()
                        DropdownMenuItem(text = { Text("Bookmarked only") }, onClick = { bookmarkedOnly = !bookmarkedOnly }, trailingIcon = { Switch(bookmarkedOnly, null) })
                        DropdownMenuItem(text = { Text("Hide solved") }, onClick = { hideSolved = !hideSolved }, trailingIcon = { Switch(hideSolved, null) })
                        HorizontalDivider()
                        content.patterns.forEach { p ->
                            DropdownMenuItem(text = { Text(p.name) }, onClick = { pattern = if (pattern == p.id) null else p.id; filterMenu = false },
                                leadingIcon = { Icon(sfIcon(p.icon), null) }, trailingIcon = { if (pattern == p.id) Icon(Icons.Filled.Check, null) })
                        }
                        HorizontalDivider()
                        DropdownMenuItem(text = { Text("Reset filters", color = MaterialTheme.colorScheme.error) }, onClick = {
                            difficulty = "All"; pattern = null; bookmarkedOnly = false; hideSolved = false; category = "all"; filterMenu = false
                        })
                    }
                }
            }
        }
        item {
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth().padding(horizontal = 16.dp), placeholder = { Text("Search titles, topics, patterns") },
                leadingIcon = { Icon(Icons.Filled.Search, null) }, singleLine = true, shape = RoundedCornerShape(14.dp))
        }
        item {
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                categories.forEach { c -> SelectChip(c.title, category == c.id, sfIcon(c.icon)) { category = c.id } }
                listOf("sliding-window", "two-pointers").mapNotNull { content.pattern(it) }.forEach { p ->
                    SelectChip(p.name, pattern == p.id, sfIcon(p.icon)) { pattern = if (pattern == p.id) null else p.id }
                }
            }
        }
        item { Text("${filtered.size} problems", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) }
        items(filtered, key = { it.id }) { p ->
            Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) { ProblemRow(p, content) { nav.navigate(Routes.problem(p.id)) } }
        }
        if (filtered.isEmpty()) item { Text("No problems match.", Modifier.padding(32.dp), color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

@Composable
fun ProblemRow(problem: Problem, content: LoadedContent, onClick: () -> Unit) {
    val app = LocalApp.current
    val progress by app.progress.data.collectAsState()
    val solved = problem.id in progress.solved
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface).clickable(onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(34.dp).background(if (solved) Brand.Mint.copy(alpha = 0.2f) else MaterialTheme.colorScheme.surfaceVariant, CircleShape), contentAlignment = Alignment.Center) {
            if (solved) Icon(Icons.Filled.Check, "Solved", tint = Brand.Mint, modifier = Modifier.size(16.dp))
            else Text("${problem.n}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(problem.title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                if (problem.id in progress.bookmarked) Icon(Icons.Filled.Bookmark, "Bookmarked", tint = Brand.Amber, modifier = Modifier.padding(start = 4.dp).size(14.dp))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                DifficultyPill(problem.diff)
                if (!problem.isAlgorithm) Text(Brand.categoryTitle(problem.cat), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                problem.patterns.take(3).mapNotNull { content.pattern(it) }.forEach { PatternBadge(it, compact = problem.patterns.size > 2) }
            }
        }
    }
}

// ------------------------------------------------------------------ problem detail

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProblemScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val p = content.problem(id) ?: return
    val progress by app.progress.data.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    val settingsLang by app.settings.language.collectAsState()
    var approachIndex by rememberSaveable { mutableIntStateOf(0) }
    var lang by rememberSaveable { mutableStateOf(p.approaches.firstOrNull()?.languages?.let { if (settingsLang in it) settingsLang else it.firstOrNull() } ?: "python") }
    var revealed by remember { mutableStateOf(setOf<Int>()) }
    var notes by remember { mutableStateOf(false) }
    val reader = remember { ScriptReader(app.speech, "idea") }
    val readerPlaying by reader.playing.collectAsState()
    LaunchedEffect(id) { app.progress.opened(id) }
    DisposableEffect(Unit) { onDispose { reader.stop() } }
    if (notes) NotesDialog(p.id, progress.notes[p.id] ?: "", onDismiss = { notes = false })

    DetailScaffold("#${p.n}", onBack = { nav.popBackStack() }, actions = {
        IconButton(onClick = { notes = true }) { Icon(Icons.Filled.EditNote, "My notes") }
        IconButton(onClick = { app.progress.toggleBookmark(p.id) }) { Icon(if (p.id in progress.bookmarked) Icons.Filled.Bookmark else Icons.Filled.BookmarkBorder, "Bookmark") }
        IconButton(onClick = { app.progress.toggleSolved(p.id) }) { Icon(if (p.id in progress.solved) Icons.Filled.CheckCircle else Icons.Filled.CheckCircleOutline, "Mark solved") }
    }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) {
            // header
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(p.title, fontSize = 28.sp, fontWeight = FontWeight.Black, lineHeight = 32.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    DifficultyPill(p.diff)
                    Text(Brand.categoryTitle(p.cat), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (p.id in progress.solved) Text("✓ Solved", color = Brand.Mint, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    p.patterns.mapNotNull { content.pattern(it) }.forEach { PatternBadge(it) }
                }
            }
            // watch the walkthrough
            val a0 = p.approaches.getOrNull(approachIndex) ?: p.approaches.firstOrNull()
            val watched = a0 != null && "${p.id}#${a0.id}" in progress.watched
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Brand.gradient).clickable { a0?.let { nav.navigate(Routes.tutorial(p.id, it.id)) } }.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                PresenterView(presenter, 64.dp, owner = "none")
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(if (watched) "Watch again" else "Watch the animated walkthrough", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Black)
                    Text("${presenter.name} explains ${a0?.name ?: "the solution"} step by step, out loud.", color = Color.White.copy(alpha = 0.85f), fontSize = 12.sp)
                }
                Icon(Icons.Filled.PlayCircle, "Play", tint = Color.White, modifier = Modifier.size(40.dp))
            }
            if (p.isAlgorithm) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.ide(p.id, lang)) }.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.size(40.dp).background(Brand.Cyan.copy(alpha = 0.18f), RoundedCornerShape(11.dp)), contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.Code, null, tint = MaterialTheme.colorScheme.primary)
                        }
                        Column {
                            Text(if (p.id in progress.solved) "Code it again" else "Code it", fontWeight = FontWeight.Bold)
                            Text("Editor with autocomplete · ${p.judgeTestCount} tests", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Column(Modifier.size(84.dp, 64.dp).clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.interview(p.id, lang)) },
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                        Icon(Icons.Filled.RecordVoiceOver, null, tint = MaterialTheme.colorScheme.primary)
                        Text("Interview", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                    }
                }
            }
            CCCard { SectionHeader("Problem"); MarkdownBlock(p.statement) }
            if (p.examples.isNotEmpty()) CCCard {
                SectionHeader("Examples")
                p.examples.forEachIndexed { i, ex ->
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Example ${i + 1}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        ExampleLine("Input", ex.input)
                        ExampleLine("Output", ex.out)
                        ex.why?.let { Text(it, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    }
                }
            }
            if (p.constraints.isNotEmpty()) CCCard {
                SectionHeader("Constraints")
                p.constraints.forEach { c ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(5.dp).background(MaterialTheme.colorScheme.primary, CircleShape))
                        MarkdownText(c, fontSize = 14)
                    }
                }
            }
            if (p.hints.isNotEmpty()) CCCard {
                SectionHeader("Hints", "Tap to reveal one at a time")
                p.hints.forEachIndexed { i, h ->
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceVariant).clickable { revealed = revealed + i }.padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(if (i in revealed) Icons.Filled.Lightbulb else Icons.Filled.LightbulbCircle, null, tint = Brand.Amber)
                        Text(if (i in revealed) h else "Hint ${i + 1}", fontSize = 14.sp, color = if (i in revealed) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            // solutions
            CCCard {
                SectionHeader("Solutions", if (p.approaches.size > 1) "${p.approaches.size} approaches" else null)
                if (p.approaches.size > 1) {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        p.approaches.forEachIndexed { i, a ->
                            SelectChip(a.name, approachIndex == i) {
                                approachIndex = i; reader.stop()
                                if (lang !in a.languages) lang = a.languages.firstOrNull() ?: lang
                            }
                        }
                    }
                }
                p.approaches.getOrNull(approachIndex)?.let { a -> ApproachView(p, a, content, lang, { lang = it }, reader, readerPlaying) }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun ExampleLine(label: String, value: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(52.dp))
        Text(value, fontSize = 14.sp, fontFamily = FontFamily.Monospace)
    }
}

@Composable
private fun ApproachView(p: Problem, a: Approach, content: LoadedContent, lang: String, onLang: (String) -> Unit, reader: ScriptReader, playing: Boolean) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            content.pattern(a.pattern)?.let { PatternBadge(it) }
            Spacer(Modifier.weight(1f))
            if (p.isAlgorithm) {
                Complexity("Time", a.time)
                Complexity("Space", a.space)
            }
        }
        MarkdownBlock(a.idea, 14)
        a.why?.let { Text(it, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        Row(verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = {
                if (playing) reader.pause() else {
                    if (reader.sentences.isEmpty() || reader.index.value >= reader.sentences.size) reader.load(a.idea + (a.why?.let { " $it" } ?: ""))
                    reader.play()
                }
            }) {
                Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, null, modifier = Modifier.size(18.dp))
                Text(if (playing) " Pause" else " Explain the idea")
            }
            Spacer(Modifier.weight(1f))
            if (a.languages.size > 1) {
                a.languages.forEach { l -> SelectChip(Brand.languageTitle(l), lang == l) { onLang(l) }; Spacer(Modifier.width(6.dp)) }
            }
        }
        val files = if (p.isAlgorithm) listOfNotNull(a.code(lang) ?: a.code.firstOrNull()) else a.code
        files.forEach { f -> CodeView(f.src, f.lang, fileName = f.name) }
    }
}

@Composable
private fun Complexity(label: String, value: String) {
    Column(horizontalAlignment = Alignment.End) {
        Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontSize = 13.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.primary)
    }
}

@Composable
private fun NotesDialog(problemId: String, initial: String, onDismiss: () -> Unit) {
    val app = LocalApp.current
    var text by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("My notes") },
        text = {
            OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth().heightIn(min = 160.dp), placeholder = { Text("Your approach, pitfalls, what to remember…") },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences))
        },
        confirmButton = { Button(onClick = { app.progress.setNote(problemId, text); onDismiss() }) { Text("Save") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
