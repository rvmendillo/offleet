package com.computercyantist.app.ui.theme

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** ComputerCyantist palette: navy and cyan from the ComputerCyantist logo. Keep in sync with scripts/brand. */
object Brand {
    val Navy = Color(0xFF061842)
    val NavyDeep = Color(0xFF030F2B)
    val NavyLight = Color(0xFF133A73)
    val Cyan = Color(0xFF7EDAE2)
    val TealDeep = Color(0xFF0A7A8C)
    val TealSolid = Color(0xFF0E8C9B)
    val BlueSolid = Color(0xFF2D5BC4)
    val Amber = Color(0xFFFBBF24)
    val Mint = Color(0xFF34D399)
    val Rose = Color(0xFFFB7185)
    val Orange = Color(0xFFF97316)
    val Ink = NavyDeep
    val Stage = Navy

    val gradient = Brush.linearGradient(listOf(Navy, NavyLight, TealDeep))
    val warm = Brush.linearGradient(listOf(Amber, Orange))

    fun difficultyColor(d: String) = when (d) {
        "Easy" -> Color(0xFF22C55E)
        "Medium" -> Color(0xFFF59E0B)
        else -> Color(0xFFEF4444)
    }

    fun categoryTitle(c: String) = when (c) {
        "spring-boot" -> "Spring Boot"
        "angular" -> "Angular"
        "ai-engineering" -> "AI Engineering"
        "system-design" -> "Senior Design"
        else -> "Algorithms"
    }

    fun languageTitle(l: String) = when (l) {
        "python" -> "Python"
        "java" -> "Java"
        "typescript" -> "TypeScript"
        "html" -> "HTML"
        "yaml" -> "YAML"
        "properties" -> "Properties"
        "json" -> "JSON"
        else -> l.replaceFirstChar { it.uppercase() }
    }
}

fun hexColor(hex: String, fallback: Color = Brand.TealDeep): Color = try {
    val s = hex.removePrefix("#")
    if (s.length == 6) Color(0xFF000000 or s.toLong(16)) else fallback
} catch (e: NumberFormatException) {
    fallback
}

private val LightColors = lightColorScheme(
    primary = Brand.TealDeep, onPrimary = Color.White, primaryContainer = Color(0xFFCFF1F4), onPrimaryContainer = Brand.Navy,
    secondary = Color(0xFF1E4FB8), onSecondary = Color.White, secondaryContainer = Color(0xFFDCE6FF), onSecondaryContainer = Brand.Navy,
    tertiary = Brand.Navy, background = Color(0xFFF2F5FA), onBackground = Color(0xFF0B1A3B), surface = Color.White, onSurface = Color(0xFF0B1A3B),
    surfaceVariant = Color(0xFFE6ECF4), onSurfaceVariant = Color(0xFF55657E), surfaceContainer = Color(0xFFF7F9FC),
    surfaceContainerHigh = Color(0xFFEEF2F8), outline = Color(0xFFC6D0DE),
)

private val DarkColors = darkColorScheme(
    primary = Brand.Cyan, onPrimary = Brand.Navy, primaryContainer = Color(0xFF0E3F55), onPrimaryContainer = Color(0xFFCFF1F4),
    secondary = Color(0xFF8EB1FF), onSecondary = Brand.Navy, secondaryContainer = Color(0xFF1D3466), onSecondaryContainer = Color(0xFFDCE6FF),
    tertiary = Brand.Cyan, background = Color(0xFF030F2B), onBackground = Color(0xFFE7EEF8), surface = Color(0xFF0A1838), onSurface = Color(0xFFE7EEF8),
    surfaceVariant = Color(0xFF13264D), onSurfaceVariant = Color(0xFF9DB0CC), surfaceContainer = Color(0xFF0D1C40),
    surfaceContainerHigh = Color(0xFF132650), outline = Color(0xFF2A3F69),
)

@Composable
fun CCTheme(appearance: String, content: @Composable () -> Unit) {
    val dark = when (appearance) { "light" -> false; "dark" -> true; else -> isSystemInDarkTheme() }
    // status and navigation bar icons follow the app's theme (it can differ from the system's) and turn light
    // on dark full-screen surfaces
    val lightIcons = !dark && com.computercyantist.app.ui.common.SystemBarsState.darkScreens.intValue == 0
    val view = androidx.compose.ui.platform.LocalView.current
    val activity = androidx.activity.compose.LocalActivity.current
    if (!view.isInEditMode && activity != null) {
        androidx.compose.runtime.SideEffect {
            androidx.core.view.WindowCompat.getInsetsController(activity.window, view).apply {
                isAppearanceLightStatusBars = lightIcons
                isAppearanceLightNavigationBars = lightIcons
            }
        }
    }
    MaterialTheme(colorScheme = if (dark) DarkColors else LightColors, content = content)
}

val ColorScheme.isDark: Boolean get() = background.luminanceApprox() < 0.5f
private fun Color.luminanceApprox(): Float = 0.2126f * red + 0.7152f * green + 0.0722f * blue

// ------------------------------------------------------------------ logo

/** Draws the mark into its own layer (traces are cut out of the brain, showing whatever is behind it). */
fun DrawScope.drawBrandMark(topLeft: Offset, side: Float, color: Color) {
    val k = side / 100f
    val g = BrandMarkGeometry
    drawIntoCanvas { it.saveLayer(Rect(topLeft, Size(side, side)), Paint()) }
    for (mirrored in listOf(false, true)) {
        val left = topLeft.x + if (mirrored) (50f + g.GAP) * k else 0f
        clipRect(left = left, top = topLeft.y, right = left + (50f - g.GAP) * k, bottom = topLeft.y + side) {
            for (l in g.lobes) {
                val cx = if (mirrored) 100f - l.x else l.x
                drawCircle(color, radius = l.r * k, center = Offset(topLeft.x + cx * k, topLeft.y + l.y * k))
            }
        }
    }
    val path = Path()
    for (t in g.traces) {
        for (mirrored in listOf(false, true)) {
            val pts = t.map { Offset(topLeft.x + (if (mirrored) 100f - it.x else it.x) * k, topLeft.y + it.y * k) }
            path.moveTo(pts[0].x, pts[0].y)
            for (p in pts.drop(1)) path.lineTo(p.x, p.y)
            drawCircle(Color.Black, radius = g.PAD * k, center = pts.last(), blendMode = BlendMode.Clear)
        }
    }
    drawPath(path, Color.Black, style = Stroke(width = g.STROKE * k, cap = StrokeCap.Butt, join = StrokeJoin.Round), blendMode = BlendMode.Clear)
    drawIntoCanvas { it.restore() }
}

/** The ComputerCyantist mark: a brain whose hemispheres are wired with circuit traces. */
@Composable
fun LogoMark(size: Dp, modifier: Modifier = Modifier, color: Color = Brand.Cyan) {
    Canvas(modifier.size(size)) { drawBrandMark(Offset.Zero, this.size.width, color) }
}

/** App-icon style tile: navy with a soft glow behind the mark. */
@Composable
fun LogoTile(size: Dp, modifier: Modifier = Modifier) {
    Box(
        modifier
            .size(size)
            .shadow(size * 0.12f, RoundedCornerShape(size * 0.24f))
            .clip(RoundedCornerShape(size * 0.24f))
            .background(Brush.radialGradient(listOf(Brand.NavyLight, Brand.Navy))),
        contentAlignment = Alignment.Center,
    ) {
        LogoMark(size * 0.66f)
    }
}

/** One-line "ComputerCyantist" wordmark. */
@Composable
fun Wordmark(modifier: Modifier = Modifier, fontSize: Int = 26) {
    val text = buildAnnotatedString {
        withStyle(SpanStyle(color = MaterialTheme.colorScheme.onBackground)) { append("Computer") }
        withStyle(SpanStyle(color = MaterialTheme.colorScheme.primary)) { append("Cyantist") }
    }
    Text(text, modifier.semantics { contentDescription = "ComputerCyantist" }, fontSize = fontSize.sp, fontWeight = FontWeight.Black, maxLines = 1)
}

/** The logo's stacked lockup: "computer" over a letter-spaced "CYANTIST", for dark surfaces. */
@Composable
fun BrandLockup(modifier: Modifier = Modifier, fontSize: Int = 42) {
    Column(modifier.semantics(mergeDescendants = true) { contentDescription = "ComputerCyantist" }, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text("computer", color = Color.White, fontSize = fontSize.sp, fontWeight = FontWeight.Bold)
        Text("CYANTIST", color = Brand.Cyan, fontSize = (fontSize * 0.27f).sp, fontWeight = FontWeight.SemiBold, letterSpacing = (fontSize * 0.13f).sp)
    }
}
