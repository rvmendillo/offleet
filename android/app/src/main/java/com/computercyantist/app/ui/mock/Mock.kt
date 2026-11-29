package com.computercyantist.app.ui.mock

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckBox
import androidx.compose.material.icons.filled.CheckBoxOutlineBlank
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.Problem
import com.computercyantist.app.data.pattern
import com.computercyantist.app.data.problem
import com.computercyantist.app.data.problemsFor
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.Routes
import com.computercyantist.app.ui.common.CCCard
import com.computercyantist.app.ui.common.CodeTheme
import com.computercyantist.app.ui.common.DetailScaffold
import com.computercyantist.app.ui.common.DifficultyPill
import com.computercyantist.app.ui.common.MarkdownBlock
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import kotlinx.coroutines.delay

private val steps = listOf(
    "Clarify inputs, outputs and edge cases out loud",
    "Describe a brute-force idea and its complexity",
    "Spot the pattern and optimise (window? pointers? map?)",
    "Write clean code with good names",
    "Dry-run a small example and an edge case",
    "State the final time and space complexity",
)

private fun ratingLabel(r: Int) = when (r) { 3 -> "Nailed it"; 2 -> "Solved with effort"; 1 -> "Needed hints"; else -> "Didn't get there" }
private fun ratingColor(r: Int) = when (r) { 3 -> Brand.Mint; 2 -> Color(0xFF22D3EE); 1 -> Brand.Amber; else -> Color(0xFFEF4444) }
private fun clock(s: Int) = "%d:%02d".format(s / 60, s % 60)

/** A timed mock interview: a random problem, a checklist, progressive hints, a scratchpad and honest self-grading. */
@Composable
fun MockInterviewScreen(nav: NavHostController, initialFocus: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    var phase by rememberSaveable { mutableStateOf("setup") }
    var focus by rememberSaveable { mutableStateOf(initialFocus) }
    var difficulty by rememberSaveable { mutableStateOf("Any") }
    var minutes by rememberSaveable { mutableIntStateOf(25) }
    var problemId by rememberSaveable { mutableStateOf<String?>(null) }
    var startedAt by rememberSaveable { mutableLongStateOf(0L) }
    var used by rememberSaveable { mutableIntStateOf(0) }
    var hints by rememberSaveable { mutableIntStateOf(0) }
    var checks by remember { mutableStateOf(setOf<Int>()) }
    var notes by rememberSaveable { mutableStateOf("") }
    var rated by rememberSaveable { mutableStateOf(false) }
    var focusMenu by remember { mutableStateOf(false) }
    val focusOptions = buildList {
        add("any" to "Any topic"); add("pattern:sliding-window" to "Sliding Window"); add("pattern:two-pointers" to "Two Pointers")
        add("cat:ai-engineering" to "AI Engineering"); add("cat:system-design" to "Senior Design")
        content.patterns.filter { it.id !in setOf("sliding-window", "two-pointers", "spring-boot", "angular") }.forEach { add("pattern:${it.id}" to it.name) }
    }
    val problem: Problem? = problemId?.let { content.problem(it) }

    DetailScaffold("Mock interview", onBack = { nav.popBackStack() }) { padding ->
        Column(Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            when (phase) {
                "setup" -> {
                    CCCard {
                        Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                            PresenterView(presenter, 64.dp, owner = "none")
                            Text("${presenter.name} picks a problem and starts the clock. Think out loud, follow the checklist, then grade yourself honestly.",
                                fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    CCCard {
                        Box {
                            Row(Modifier.fillMaxWidth().clickable { focusMenu = true }.padding(vertical = 8.dp)) {
                                Text("Focus", Modifier.weight(1f))
                                Text(focusOptions.firstOrNull { it.first == focus }?.second ?: "Any topic", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                            }
                            DropdownMenu(expanded = focusMenu, onDismissRequest = { focusMenu = false }) {
                                focusOptions.forEach { (id, title) -> DropdownMenuItem(text = { Text(title) }, onClick = { focus = id; focusMenu = false }) }
                            }
                        }
                        Text("Difficulty", fontSize = 14.sp)
                        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                            listOf("Any", "Easy", "Medium", "Hard").forEachIndexed { i, d ->
                                SegmentedButton(difficulty == d, { difficulty = d }, SegmentedButtonDefaults.itemShape(i, 4)) { Text(d) }
                            }
                        }
                        Text("Time", fontSize = 14.sp)
                        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                            listOf(15, 25, 35, 45).forEachIndexed { i, m ->
                                SegmentedButton(minutes == m, { minutes = m }, SegmentedButtonDefaults.itemShape(i, 4)) { Text("$m min") }
                            }
                        }
                        val pool = content.problemsFor(focus, difficulty)
                        Button(onClick = {
                            val unsolved = pool.filter { it.id !in progress.solved }
                            problemId = (unsolved.ifEmpty { pool }).randomOrNull()?.id
                            startedAt = System.currentTimeMillis(); hints = 0; checks = emptySet(); notes = ""; rated = false
                            phase = "running"
                        }, enabled = pool.isNotEmpty(), modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Filled.Timer, null, Modifier.size(18.dp)); Text(" Start interview (${pool.size} problems in pool)")
                        }
                    }
                    if (progress.mocks.isNotEmpty()) {
                        Text("Recent attempts", fontWeight = FontWeight.Bold)
                        progress.mocks.take(10).forEach { m ->
                            content.problem(m.problemId)?.let { p ->
                                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.problem(p.id)) }.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) {
                                        Text(p.title, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                        Text("${m.date} · ${m.seconds / 60} min · ${m.hints} hints", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    Text(ratingLabel(m.rating), color = ratingColor(m.rating), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
                "running" -> {
                    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
                    LaunchedEffect(Unit) { while (true) { delay(1000); now = System.currentTimeMillis() } }
                    val elapsed = ((now - startedAt) / 1000).toInt()
                    val remaining = minutes * 60 - elapsed
                    CCCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Timer, null, tint = if (remaining < 300) Color(0xFFEF4444) else MaterialTheme.colorScheme.onSurface)
                            Text(" " + clock(kotlin.math.abs(remaining)) + if (remaining < 0) " over" else "", fontSize = 32.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Monospace,
                                color = if (remaining < 300) Color(0xFFEF4444) else MaterialTheme.colorScheme.onSurface, modifier = Modifier.weight(1f))
                            Button(onClick = { used = elapsed; phase = "finished" }) { Text("Finish") }
                        }
                    }
                    if (problem != null) {
                        CCCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(problem.title, fontSize = 22.sp, fontWeight = FontWeight.Black, modifier = Modifier.weight(1f))
                                DifficultyPill(problem.diff)
                            }
                            MarkdownBlock(problem.statement, 15)
                            problem.examples.take(2).forEach { ex ->
                                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(8.dp)) {
                                    Text("In: ${ex.input}", fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                                    Text("Out: ${ex.out}", fontFamily = FontFamily.Monospace, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            OutlinedButton(onClick = { nav.navigate(Routes.ide(problem.id, app.settings.language.value)) }) { Text("Open in the editor") }
                        }
                        CCCard {
                            Text("Interview flow", fontWeight = FontWeight.Bold)
                            steps.forEachIndexed { i, step ->
                                Row(Modifier.fillMaxWidth().clickable { checks = if (i in checks) checks - i else checks + i }.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Icon(if (i in checks) Icons.Filled.CheckBox else Icons.Filled.CheckBoxOutlineBlank, null, tint = if (i in checks) Brand.Mint else MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text(step, fontSize = 14.sp)
                                }
                            }
                        }
                        val all = problem.hints + listOf("Pattern: " + problem.patterns.mapNotNull { content.pattern(it)?.name }.joinToString(", "))
                        CCCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.Lightbulb, null, tint = Brand.Amber)
                                Text(" Hints used: $hints/${all.size}", fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                OutlinedButton(onClick = { hints = minOf(hints + 1, all.size) }, enabled = hints < all.size) { Text("Reveal") }
                            }
                            all.take(hints).forEach { Text("• $it", fontSize = 14.sp) }
                        }
                        CCCard {
                            Text("Scratchpad", fontWeight = FontWeight.Bold)
                            OutlinedTextField(notes, { notes = it }, Modifier.fillMaxWidth().heightIn(min = 180.dp),
                                textStyle = androidx.compose.ui.text.TextStyle(fontFamily = FontFamily.Monospace, fontSize = 14.sp, color = CodeTheme.plain),
                                colors = TextFieldDefaults.colors(focusedContainerColor = CodeTheme.background, unfocusedContainerColor = CodeTheme.background),
                                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, autoCorrectEnabled = false))
                        }
                    }
                }
                else -> {
                    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        PresenterView(presenter, 110.dp, owner = "none")
                        Text("Time used ${clock(used)}", fontSize = 26.sp, fontWeight = FontWeight.Black)
                        Text("${checks.size}/${steps.size} flow steps · $hints hints", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (!rated) {
                            Text("How did it go?", fontWeight = FontWeight.Bold)
                            listOf(3, 2, 1, 0).forEach { r ->
                                Text(ratingLabel(r), color = ratingColor(r), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center,
                                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(ratingColor(r).copy(alpha = 0.18f)).clickable {
                                        problem?.let { p ->
                                            app.progress.recordMock(p.id, used, r, hints)
                                            if (r >= 2) app.progress.markSolved(p.id)
                                        }
                                        rated = true
                                    }.padding(vertical = 12.dp))
                            }
                        } else {
                            Text("Saved. It'll come back in your review queue.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                problem?.let { p -> OutlinedButton(onClick = { nav.navigate(Routes.problem(p.id)) }) { Text("See solutions") } }
                                Button(onClick = { phase = "setup" }) { Text("Another one") }
                            }
                        }
                        Spacer(Modifier.size(8.dp))
                    }
                }
            }
        }
    }
}
