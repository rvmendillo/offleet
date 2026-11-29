package com.computercyantist.app.ui.listen

import com.computercyantist.app.ui.common.LightSystemBars
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.FastRewind
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.computercyantist.app.LocalApp
import com.computercyantist.app.audio.AudiobookController
import com.computercyantist.app.data.book
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.Routes
import com.computercyantist.app.ui.common.DetailScaffold
import com.computercyantist.app.ui.common.sfIcon
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.hexColor

@Composable
fun ListenScreen(nav: NavHostController) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val progress by app.progress.data.collectAsState()
    LazyColumn(Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Text("Listen", fontSize = 32.sp, fontWeight = FontWeight.Black) }
        item { Text("Audiobooks read aloud on your phone, with the screen off if you like.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        items(content.books) { b ->
            val color = hexColor(b.color)
            val pos = progress.books[b.id]
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(MaterialTheme.colorScheme.surface).clickable { nav.navigate(Routes.book(b.id)) }.padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(60.dp).clip(RoundedCornerShape(14.dp)).background(Brush.linearGradient(listOf(color, Brand.Navy))), contentAlignment = Alignment.Center) {
                    Icon(sfIcon(b.icon), null, tint = Color.White, modifier = Modifier.size(28.dp))
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(b.title, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text("${b.chapters.size} chapters · ${b.author}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (pos != null) LinearProgressIndicator(progress = { (pos.chapter.toFloat() / maxOf(b.chapters.size, 1)).coerceIn(0f, 1f) }, color = color, modifier = Modifier.fillMaxWidth())
                }
            }
        }
    }
}

@Composable
fun BookScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val b = content.book(id) ?: return
    val progress by app.progress.data.collectAsState()
    val current by app.audiobook.book.collectAsState()
    val chapter by app.audiobook.chapter.collectAsState()
    val color = hexColor(b.color)
    DetailScaffold(b.title, onBack = { nav.popBackStack() }) { padding ->
        LazyColumn(Modifier.padding(padding), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(color, Brand.Navy))).padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(sfIcon(b.icon), null, tint = Color.White, modifier = Modifier.size(34.dp))
                    Text(b.title, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Black)
                    Text(b.blurb, color = Color.White.copy(alpha = 0.85f), fontSize = 14.sp)
                    TextButton(onClick = { app.audiobook.open(b, autoplay = true); nav.navigate(Routes.NOW_PLAYING) },
                        modifier = Modifier.background(Color.White.copy(alpha = 0.18f), CircleShape)) {
                        Icon(Icons.Filled.PlayArrow, null, tint = Color.White)
                        Text(if (progress.books[b.id] != null) " Resume" else " Play", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
            items(b.chapters.size) { i ->
                val ch = b.chapters[i]
                val now = current?.id == b.id && chapter == i
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (now) color.copy(alpha = 0.15f) else MaterialTheme.colorScheme.surface)
                    .clickable { app.audiobook.open(b, chapter = i, autoplay = true); nav.navigate(Routes.NOW_PLAYING) }.padding(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("${i + 1}", fontWeight = FontWeight.Black, color = color)
                    Text(ch.title, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                    Text("${ch.paras.size} ¶", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

/** Shown above the tab bar while a book is open. */
@Composable
fun MiniPlayerBar(onOpen: () -> Unit) {
    val app = LocalApp.current
    val book by app.audiobook.book.collectAsState()
    val chapter by app.audiobook.chapter.collectAsState()
    val playing by app.audiobook.playing.collectAsState()
    val b = book ?: return
    Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainerHigh).clickable(onClick = onOpen).padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.size(38.dp).clip(RoundedCornerShape(10.dp)).background(Brush.linearGradient(listOf(hexColor(b.color), Brand.Navy))), contentAlignment = Alignment.Center) {
            Icon(sfIcon(b.icon), null, tint = Color.White, modifier = Modifier.size(20.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(b.title, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(b.chapters.getOrNull(chapter)?.title ?: "", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        IconButton(onClick = { app.audiobook.toggle() }) { Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (playing) "Pause" else "Play") }
        IconButton(onClick = { app.audiobook.close() }) { Icon(Icons.Filled.Close, "Close player") }
    }
}

@Composable
fun NowPlayingScreen(nav: NavHostController) {
    LightSystemBars()
    val app = LocalApp.current
    val ctl: AudiobookController = app.audiobook
    val book by ctl.book.collectAsState()
    val chapter by ctl.chapter.collectAsState()
    val para by ctl.para.collectAsState()
    val playing by ctl.playing.collectAsState()
    val rate by ctl.rate.collectAsState()
    val sleep by ctl.sleep.collectAsState()
    val presenter = Presenter.find(app.settings.presenterId.collectAsState().value)
    var rateMenu by remember { mutableStateOf(false) }
    var sleepMenu by remember { mutableStateOf(false) }
    val b = book
    val color = hexColor(b?.color ?: "#0A7A8C")
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(color.copy(alpha = 0.55f), Brand.Ink)))) {
        Column(Modifier.fillMaxSize().safeDrawingPadding().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(Modifier.fillMaxWidth()) {
                IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.KeyboardArrowDown, "Close", tint = Color.White) }
                Spacer(Modifier.weight(1f))
                Box {
                    IconButton(onClick = { sleepMenu = true }) { Icon(Icons.Filled.Bedtime, "Sleep timer", tint = if (sleep != null) Brand.Amber else Color.White) }
                    DropdownMenu(expanded = sleepMenu, onDismissRequest = { sleepMenu = false }) {
                        listOf<Pair<String, Int?>>("Off" to null, "5 minutes" to 5, "15 minutes" to 15, "30 minutes" to 30, "60 minutes" to 60, "End of chapter" to -1).forEach { (label, v) ->
                            DropdownMenuItem(text = { Text(label) }, onClick = { ctl.setSleep(v); sleepMenu = false })
                        }
                    }
                }
            }
            if (b == null) {
                Text("Nothing playing", color = Color.White)
                return@Column
            }
            PresenterView(presenter, 160.dp, owner = AudiobookController.OWNER)
            Text("${chapter + 1}. ${b.chapters.getOrNull(chapter)?.title ?: ""}", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
            Text(b.title + if (sleep != null) "  ·  sleep ${if (sleep == -1) "at chapter end" else "in $sleep min"}" else "", color = Color.White.copy(alpha = 0.7f), fontSize = 14.sp, textAlign = TextAlign.Center)
            Box(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Color.White.copy(alpha = 0.08f)).padding(16.dp)) {
                Text(b.chapters.getOrNull(chapter)?.paras?.getOrNull(para)?.t ?: "", color = Color.White, fontSize = 17.sp, lineHeight = 24.sp,
                    modifier = Modifier.verticalScroll(rememberScrollState()))
            }
            LinearProgressIndicator(progress = { (para + 1f) / maxOf(b.chapters.getOrNull(chapter)?.paras?.size ?: 1, 1) }, color = Brand.Amber, trackColor = Color.White.copy(alpha = 0.2f), modifier = Modifier.fillMaxWidth())
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                IconButton(onClick = { ctl.previousChapter() }) { Icon(Icons.Filled.SkipPrevious, "Previous chapter", tint = Color.White) }
                IconButton(onClick = { ctl.previousParagraph() }) { Icon(Icons.Filled.FastRewind, "Previous paragraph", tint = Color.White) }
                IconButton(onClick = { ctl.toggle() }, modifier = Modifier.size(72.dp).background(Color.White, CircleShape)) {
                    Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (playing) "Pause" else "Play", tint = Brand.Navy, modifier = Modifier.size(40.dp))
                }
                IconButton(onClick = { ctl.nextParagraph() }) { Icon(Icons.Filled.FastForward, "Next paragraph", tint = Color.White) }
                IconButton(onClick = { ctl.nextChapter() }) { Icon(Icons.Filled.SkipNext, "Next chapter", tint = Color.White) }
            }
            Box {
                TextButton(onClick = { rateMenu = true }, modifier = Modifier.background(Color.White.copy(alpha = 0.12f), CircleShape)) {
                    Text("Speed ${if (rate == rate.toInt().toFloat()) rate.toInt().toString() else rate.toString()}×", color = Color.White, fontWeight = FontWeight.Bold)
                }
                DropdownMenu(expanded = rateMenu, onDismissRequest = { rateMenu = false }) {
                    listOf(0.75f, 1f, 1.25f, 1.5f, 1.75f).forEach { r -> DropdownMenuItem(text = { Text("${r}×") }, onClick = { ctl.setRate(r); rateMenu = false }) }
                }
            }
        }
    }
}
