package com.computercyantist.app.ui.common

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.CompareArrows
import androidx.compose.material.icons.automirrored.filled.ListAlt
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.AccountTree
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material.icons.filled.GridOn
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Hub
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.Park
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.SquareFoot
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.SwapVert
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.Tag
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.ViewColumn
import androidx.compose.material.icons.filled.ViewInAr
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.ChangeHistory
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.computercyantist.app.data.PatternInfo
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.hexColor
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Content icons are SF Symbol names (shared with iOS); these are their Material equivalents. */
fun sfIcon(name: String): ImageVector = when (name) {
    "a.circle" -> Icons.Filled.Category
    "arrow.left.and.right" -> Icons.AutoMirrored.Filled.CompareArrows
    "arrow.up.arrow.down" -> Icons.Filled.SwapVert
    "arrow.uturn.backward" -> Icons.AutoMirrored.Filled.Undo
    "bolt" -> Icons.Filled.Bolt
    "book.closed" -> Icons.AutoMirrored.Filled.MenuBook
    "brain", "brain.head.profile" -> Icons.Filled.Psychology
    "building.columns" -> Icons.Filled.AccountBalance
    "calendar" -> Icons.Filled.CalendarMonth
    "chart.bar" -> Icons.Filled.BarChart
    "circle.grid.cross" -> Icons.Filled.Hub
    "cpu" -> Icons.Filled.Memory
    "cube" -> Icons.Filled.ViewInAr
    "flag.checkered" -> Icons.Filled.Flag
    "function", "x.squareroot" -> Icons.Filled.Functions
    "hare" -> Icons.Filled.Speed
    "headphones" -> Icons.Filled.Headphones
    "leaf" -> Icons.Filled.Spa
    "link" -> Icons.Filled.Link
    "list.bullet.rectangle.portrait" -> Icons.AutoMirrored.Filled.ListAlt
    "magnifyingglass", "text.magnifyingglass" -> Icons.Filled.Search
    "number.square" -> Icons.Filled.Tag
    "person.3.sequence.fill" -> Icons.Filled.Groups
    "point.3.connected.trianglepath.dotted" -> Icons.Filled.AccountTree
    "rectangle.split.3x1" -> Icons.Filled.ViewColumn
    "sparkles" -> Icons.Filled.AutoAwesome
    "square.grid.3x3" -> Icons.Filled.GridOn
    "square.stack.3d.up" -> Icons.Filled.Storage
    "sum" -> Icons.Filled.Functions
    "tablecells" -> Icons.Filled.TableChart
    "tree" -> Icons.Filled.Park
    "triangle" -> Icons.Filled.ChangeHistory
    "ruler" -> Icons.Filled.SquareFoot
    else -> Icons.Filled.Description
}

/** A rounded surface card. */
@Composable
fun CCCard(modifier: Modifier = Modifier, padding: Dp = 16.dp, color: Color = MaterialTheme.colorScheme.surface, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(color).padding(padding),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = content,
    )
}

@Composable
fun DifficultyPill(difficulty: String) {
    val c = Brand.difficultyColor(difficulty)
    Text(difficulty, color = c, fontSize = 11.sp, fontWeight = FontWeight.Bold,
        modifier = Modifier.background(c.copy(alpha = 0.16f), CircleShape).padding(horizontal = 8.dp, vertical = 3.dp))
}

@Composable
fun PatternBadge(pattern: PatternInfo, compact: Boolean = false) {
    val c = hexColor(pattern.color)
    Row(
        Modifier.background(c.copy(alpha = 0.18f), CircleShape).padding(horizontal = if (compact) 6.dp else 8.dp, vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(sfIcon(pattern.icon), contentDescription = pattern.name, tint = c, modifier = Modifier.size(if (compact) 11.dp else 13.dp))
        if (!compact) Text(pattern.name, color = c, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
    }
}

@Composable
fun SelectChip(text: String, selected: Boolean, icon: ImageVector? = null, onClick: () -> Unit) {
    val bg = if (selected) Modifier.background(Brand.gradient, CircleShape) else Modifier.background(MaterialTheme.colorScheme.surfaceVariant, CircleShape)
    Row(
        Modifier.clip(CircleShape).then(bg).clickableNoRipple(onClick).padding(horizontal = 12.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        val fg = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
        if (icon != null) Icon(icon, null, tint = fg, modifier = Modifier.size(16.dp))
        Text(text, color = fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
    }
}

@Composable
fun ProgressRing(value: Float, modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.primary, stroke: Dp = 6.dp) {
    Canvas(modifier) {
        val s = stroke.toPx()
        drawArc(color.copy(alpha = 0.18f), 0f, 360f, false, style = Stroke(s), topLeft = Offset(s / 2, s / 2), size = androidx.compose.ui.geometry.Size(size.width - s, size.height - s))
        drawArc(color, -90f, 360f * value.coerceIn(0.001f, 1f), false, style = Stroke(s, cap = StrokeCap.Round), topLeft = Offset(s / 2, s / 2), size = androidx.compose.ui.geometry.Size(size.width - s, size.height - s))
    }
}

@Composable
fun SectionHeader(title: String, subtitle: String? = null) {
    Column(Modifier.fillMaxWidth()) {
        Text(title, fontSize = 20.sp, fontWeight = FontWeight.Black)
        if (subtitle != null) Text(subtitle, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Inline markdown: `code`, **bold**, *italics*. */
fun markdown(s: String, codeColor: Color = Color.Unspecified): AnnotatedString = buildAnnotatedString {
    var i = 0
    while (i < s.length) {
        when {
            s[i] == '`' -> {
                val e = s.indexOf('`', i + 1)
                if (e > i) {
                    withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = Color(0x1F7EDAE2), color = codeColor)) { append(s.substring(i + 1, e)) }
                    i = e + 1
                } else { append(s[i]); i++ }
            }
            s.startsWith("**", i) -> {
                val e = s.indexOf("**", i + 2)
                if (e > i) { withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(s.substring(i + 2, e)) }; i = e + 2 } else { append(s[i]); i++ }
            }
            s[i] == '*' && i + 1 < s.length && s[i + 1] != ' ' -> {
                val e = s.indexOf('*', i + 1)
                if (e > i) { withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(s.substring(i + 1, e)) }; i = e + 1 } else { append(s[i]); i++ }
            }
            else -> { append(s[i]); i++ }
        }
    }
}

@Composable
fun MarkdownText(text: String, modifier: Modifier = Modifier, fontSize: Int = 16, color: Color = Color.Unspecified) {
    Text(markdown(text), modifier, fontSize = fontSize.sp, color = color, lineHeight = (fontSize * 1.4f).sp)
}

/** Paragraph-aware markdown. */
@Composable
fun MarkdownBlock(text: String, fontSize: Int = 16) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        text.split("\n\n").map { it.replace("\n", " ").trim() }.filter { it.isNotEmpty() }.forEach { MarkdownText(it, fontSize = fontSize) }
    }
}

/** Screen with a top app bar and a back arrow. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DetailScaffold(title: String, onBack: () -> Unit, actions: @Composable RowScope.() -> Unit = {}, content: @Composable (androidx.compose.foundation.layout.PaddingValues) -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") } },
                actions = actions,
            )
        },
        containerColor = MaterialTheme.colorScheme.background,
        content = content,
    )
}

// ------------------------------------------------------------------ code

object CodeTheme {
    val background = Color(0xFF0F1428)
    val gutter = Color(0xFF4B5579)
    val plain = Color(0xFFE6E9F5)
    val keyword = Color(0xFFC792EA)
    val string = Color(0xFFC3E88D)
    val comment = Color(0xFF6B7499)
    val number = Color(0xFFF78C6C)
    val type = Color(0xFFFFCB6B)
    val function = Color(0xFF82AAFF)
    val annotation = Color(0xFF89DDFF)
    val highlight = Color(0xFFFBBF24)
}

/** A small per-line tokenizer for Python, Java, TypeScript, HTML and config files (port of the iOS one). */
object SyntaxHighlighter {
    private val keywords = mapOf(
        "python" to setOf("def", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or", "is", "None", "True", "False",
            "class", "self", "import", "from", "as", "lambda", "yield", "break", "continue", "pass", "with", "try", "except",
            "finally", "raise", "global", "nonlocal", "del", "assert", "async", "await"),
        "java" to setOf("public", "private", "protected", "class", "interface", "enum", "record", "static", "final", "void", "int", "long",
            "double", "float", "boolean", "char", "byte", "short", "new", "return", "if", "else", "for", "while", "do", "break",
            "continue", "null", "true", "false", "this", "super", "extends", "implements", "import", "package", "try", "catch",
            "finally", "throw", "throws", "switch", "case", "default", "var", "instanceof", "abstract", "synchronized", "yield"),
        "typescript" to setOf("const", "let", "var", "function", "return", "if", "else", "for", "while", "of", "in", "new", "class", "extends",
            "implements", "interface", "type", "export", "import", "from", "as", "public", "private", "protected", "readonly",
            "constructor", "this", "null", "undefined", "true", "false", "async", "await", "string", "number", "boolean",
            "void", "any", "unknown", "never", "switch", "case", "default", "break", "continue", "try", "catch", "throw",
            "typeof", "keyof", "inject", "signal", "computed", "effect", "input", "output", "model"),
    )

    fun line(line: String, lang: String): AnnotatedString = buildAnnotatedString {
        if (lang == "html") { html(line); return@buildAnnotatedString }
        val kw = keywords[if (lang == "kotlin") "java" else lang] ?: keywords.getValue("java")
        fun emit(s: String, c: Color) = withStyle(SpanStyle(color = c)) { append(s) }
        var i = 0
        val n = line.length
        val hashComments = lang == "python" || lang == "yaml" || lang == "properties"
        while (i < n) {
            val c = line[i]
            val comment = if (hashComments) c == '#' else c == '/' && i + 1 < n && (line[i + 1] == '/' || line[i + 1] == '*')
            if (comment || (c == '*' && line.trimStart().startsWith("*"))) { emit(line.substring(i), CodeTheme.comment); break }
            if (c == '"' || c == '\'' || c == '`') {
                var j = i + 1
                while (j < n && line[j] != c) { if (line[j] == '\\') j++; j++ }
                j = minOf(j + 1, n)
                emit(line.substring(i, j), CodeTheme.string); i = j; continue
            }
            if (c == '@' && lang != "python") {
                var j = i + 1
                while (j < n && (line[j].isLetterOrDigit() || line[j] == '_' || line[j] == '.')) j++
                emit(line.substring(i, j), CodeTheme.annotation); i = j; continue
            }
            if (c.isDigit()) {
                var j = i
                while (j < n && (line[j].isDigit() || line[j] == '.' || line[j] == '_' || line[j] == 'L')) j++
                emit(line.substring(i, j), CodeTheme.number); i = j; continue
            }
            if (c.isLetter() || c == '_' || c == '$') {
                var j = i
                while (j < n && (line[j].isLetterOrDigit() || line[j] == '_' || line[j] == '$')) j++
                val word = line.substring(i, j)
                var k = j
                while (k < n && line[k] == ' ') k++
                val isCall = k < n && line[k] == '('
                val color = when {
                    word in kw -> CodeTheme.keyword
                    lang == "yaml" || lang == "properties" -> if (k < n && (line[k] == ':' || line[k] == '=')) CodeTheme.function else CodeTheme.plain
                    isCall -> CodeTheme.function
                    word[0].isUpperCase() -> CodeTheme.type
                    else -> CodeTheme.plain
                }
                emit(word, color); i = j; continue
            }
            emit(c.toString(), CodeTheme.plain); i++
        }
        if (n == 0) emit(" ", CodeTheme.plain)
    }

    private fun AnnotatedString.Builder.html(line: String) {
        fun emit(s: String, c: Color) = withStyle(SpanStyle(color = c)) { append(s) }
        var i = 0
        var inTag = false
        val n = line.length
        while (i < n) {
            val c = line[i]
            if (line.startsWith("<!--", i)) { emit(line.substring(i), CodeTheme.comment); break }
            if (c == '{' && i + 1 < n && line[i + 1] == '{') {
                var j = i + 2
                while (j + 1 < n && !(line[j] == '}' && line[j + 1] == '}')) j++
                j = minOf(j + 2, n); emit(line.substring(i, j), CodeTheme.function); i = j; continue
            }
            if (c == '@') { var j = i + 1; while (j < n && line[j].isLetter()) j++; emit(line.substring(i, j), CodeTheme.keyword); i = j; continue }
            if (c == '<') {
                var j = i + 1
                if (j < n && line[j] == '/') j++
                while (j < n && (line[j].isLetterOrDigit() || line[j] == '-')) j++
                emit(line.substring(i, j), CodeTheme.keyword); inTag = true; i = j; continue
            }
            if (c == '>' || (c == '/' && i + 1 < n && line[i + 1] == '>')) { emit(c.toString(), CodeTheme.keyword); inTag = c != '>'; i++; continue }
            if (c == '"') { var j = i + 1; while (j < n && line[j] != '"') j++; j = minOf(j + 1, n); emit(line.substring(i, j), CodeTheme.string); i = j; continue }
            if (inTag && (c.isLetter() || c == '[' || c == '(' || c == '*' || c == '#')) {
                var j = i
                while (j < n && line[j] != '=' && line[j] != ' ' && line[j] != '>') j++
                emit(line.substring(i, j), CodeTheme.type); i = j; continue
            }
            emit(c.toString(), CodeTheme.plain); i++
        }
        if (n == 0) emit(" ", CodeTheme.plain)
    }
}

/** Highlighted, horizontally scrollable code with line numbers and an optional active line. */
@Composable
fun CodeView(code: String, lang: String, modifier: Modifier = Modifier, highlight: Int? = null, fontSize: Int = 13, fileName: String? = null, showHeader: Boolean = true) {
    val lines = remember(code, lang) { code.split("\n").map { SyntaxHighlighter.line(it, lang) } }
    val context = LocalContext.current
    var copied by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(CodeTheme.background)) {
        if (showHeader) {
            Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 4.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                listOf(Color(0xFFFF5F57), Color(0xFFFEBC2E), Color(0xFF28C840)).forEach { Box(Modifier.padding(end = 5.dp).size(8.dp).background(it, CircleShape)) }
                Text(fileName ?: Brand.languageTitle(lang), color = CodeTheme.gutter, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp))
                Spacer(Modifier.weight(1f))
                TextButton(onClick = {
                    (context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("code", code))
                    copied = true
                    scope.launch { delay(1400); copied = false }
                }) {
                    Icon(if (copied) Icons.Filled.Check else Icons.Filled.ContentCopy, null, tint = if (copied) Brand.Mint else CodeTheme.plain, modifier = Modifier.size(14.dp))
                    Text(if (copied) " Copied" else " Copy", color = if (copied) Brand.Mint else CodeTheme.plain, fontSize = 12.sp)
                }
            }
        }
        Column(Modifier.horizontalScroll(rememberScrollState()).padding(start = 8.dp, end = 8.dp, bottom = 12.dp, top = if (showHeader) 0.dp else 10.dp)) {
            lines.forEachIndexed { i, l -> CodeLine(i + 1, l, fontSize, highlight == i + 1) }
        }
    }
}

@Composable
fun CodeLine(number: Int, text: AnnotatedString, fontSize: Int, active: Boolean) {
    val bg = if (active) Brush.horizontalGradient(listOf(CodeTheme.highlight.copy(alpha = 0.22f), CodeTheme.highlight.copy(alpha = 0.10f))) else Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
    Row(Modifier.clip(RoundedCornerShape(5.dp)).background(bg).padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(3.dp).size(3.dp, (fontSize + 4).dp).background(if (active) CodeTheme.highlight else Color.Transparent))
        Text(number.toString(), color = if (active) CodeTheme.highlight else CodeTheme.gutter, fontFamily = FontFamily.Monospace, fontSize = fontSize.sp,
            modifier = Modifier.width(28.dp).padding(end = 6.dp), textAlign = androidx.compose.ui.text.style.TextAlign.End)
        Text(text, fontFamily = FontFamily.Monospace, fontSize = fontSize.sp, softWrap = false, modifier = Modifier.padding(end = 16.dp))
    }
}

/** Clickable surface (chips draw their own selection state). */
fun Modifier.clickableNoRipple(onClick: () -> Unit): Modifier = this.clickable(onClick = onClick)

/**
 * Light status and navigation bar icons while a dark full-screen surface is showing (tutorial, editor, interview,
 * player, onboarding), whatever the app theme; the previous style comes back when the screen goes away.
 */
@Composable
fun LightSystemBars() {
    val view = androidx.compose.ui.platform.LocalView.current
    val activity = androidx.activity.compose.LocalActivity.current
    if (view.isInEditMode || activity == null) return
    DisposableEffect(activity) {
        val controller = androidx.core.view.WindowCompat.getInsetsController(activity.window, view)
        val status = controller.isAppearanceLightStatusBars
        val nav = controller.isAppearanceLightNavigationBars
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false
        onDispose {
            controller.isAppearanceLightStatusBars = status
            controller.isAppearanceLightNavigationBars = nav
        }
    }
}
