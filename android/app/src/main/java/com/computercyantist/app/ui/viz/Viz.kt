package com.computercyantist.app.ui.viz

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.ArrowDropUp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.computercyantist.app.data.ArrayViz
import com.computercyantist.app.data.BitsRow
import com.computercyantist.app.data.GraphViz
import com.computercyantist.app.data.GridViz
import com.computercyantist.app.data.IntervalRow
import com.computercyantist.app.data.KV
import com.computercyantist.app.data.LinkedViz
import com.computercyantist.app.data.MapViz
import com.computercyantist.app.data.OutViz
import com.computercyantist.app.data.StackViz
import com.computercyantist.app.data.TreeViz
import com.computercyantist.app.data.VizState
import com.computercyantist.app.ui.theme.Brand
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

object VizPalette {
    fun pointer(label: String): Color {
        val l = label.lowercase()
        if (l in setOf("l", "left", "lo", "slow", "i", "prev", "start", "a", "read")) return Color(0xFF22D3EE)
        if (l in setOf("r", "right", "hi", "fast", "j", "cur", "end", "b", "write")) return Brand.Amber
        if (l in setOf("mid", "m", "k", "next", "node", "at", "you")) return Brand.Mint
        val colors = listOf(Color(0xFFF472B6), Color(0xFFA78BFA), Color(0xFFFB923C), Color(0xFF60A5FA))
        var h = 0
        for (ch in l) h = (h * 31 + ch.code) and 0xFFFF
        return colors[h % colors.size]
    }

    val cell = Color.White.copy(alpha = 0.08f)
    val cellStroke = Color.White.copy(alpha = 0.16f)
    val label = Color.White.copy(alpha = 0.62f)
}

/** Renames labels for the language on screen (frames are traced from the Python solution). */
val LocalVizNames = staticCompositionLocalOf<Map<String, String>> { emptyMap() }

@Composable
private fun name(label: String): String = LocalVizNames.current[label] ?: label

@Composable
private fun VizTitle(text: String) = Text(text, color = VizPalette.label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)

/**
 * Lays content out at natural height and scales it down (to `minScale`) when it is taller than the space available,
 * so a frame never hides part of its picture under the presenter; anything taller still scrolls.
 */
@Composable
fun ShrinkToFit(modifier: Modifier = Modifier, minScale: Float = 0.62f, content: @Composable () -> Unit) {
    val scroll = rememberScrollState()
    SubcomposeLayout(modifier.clipToBounds()) { constraints ->
        val loose = constraints.copy(minWidth = 0, minHeight = 0, maxHeight = Constraints.Infinity)
        val natural = subcompose("measure") { Box { content() } }.first().measure(loose)
        val avail = constraints.maxHeight
        val scale = if (avail != Constraints.Infinity && natural.height > avail && avail > 0) max(minScale, avail.toFloat() / natural.height) else 1f
        val shown = subcompose("show") {
            Box(Modifier.verticalScroll(scroll)) {
                Box(Modifier.scaledFromTopLeft(scale)) { content() }
            }
        }.first().measure(constraints.copy(minWidth = 0, minHeight = 0))
        layout(constraints.maxWidth, if (avail == Constraints.Infinity) shown.height else avail) { shown.place(0, 0) }
    }
}

/** Reports the scaled size to the parent and draws scaled from the top-left corner. */
private fun Modifier.scaledFromTopLeft(scale: Float): Modifier = this.layout { measurable, constraints ->
    val p = measurable.measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity))
    layout((p.width * scale).roundToInt(), (p.height * scale).roundToInt()) {
        p.placeWithLayer(0, 0) { scaleX = scale; scaleY = scale; transformOrigin = TransformOrigin(0f, 0f) }
    }
}

/** Everything present in a frame's state. */
@Composable
fun VizStage(state: VizState, names: Map<String, String>, modifier: Modifier = Modifier) {
    CompositionLocalProvider(LocalVizNames provides names) {
        BoxWithConstraints(modifier) {
            val width = maxWidth - 8.dp
            ShrinkToFit {
                Column(Modifier.fillMaxWidth().padding(4.dp).animateContentSize(spring(dampingRatio = 0.82f)), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    state.arrays?.forEach { ArrayVizView(it, width) }
                    state.grid?.let { GridVizView(it, false, width) }
                    state.table?.let { GridVizView(it, true, width) }
                    state.linked?.let { LinkedVizView(it) }
                    state.tree?.let { TreeVizView(it, width) }
                    state.graph?.let { val w = min(width.value, 300f).dp; GraphVizView(it, w, max(150f, w.value * 0.72f).dp) }
                    state.intervals?.takeIf { it.isNotEmpty() }?.let { IntervalsVizView(it, width) }
                    state.bits?.takeIf { it.isNotEmpty() }?.let { BitsVizView(it) }
                    state.stacks?.forEach { StackVizView(it) }
                    state.maps?.forEach { MapVizView(it) }
                    state.out?.let { OutVizView(it) }
                    state.vars?.takeIf { it.isNotEmpty() }?.let { VarsVizView(it) }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ array with pointers and window

@Composable
fun ArrayVizView(a: ArrayViz, width: Dp) {
    val n = max(a.v.size, 1)
    val gap = 4.dp
    val cell = (((width - 8.dp) / n) - gap).coerceIn(26.dp, 46.dp)
    val step = cell + gap
    val rows = remember(a.p) {
        val used = HashMap<Int, Int>()
        (a.p ?: emptyList()).map { p -> val r = used[p.i] ?: 0; used[p.i] = r + 1; Triple(p.l, p.i, r) }
    }
    val rowCount = (rows.maxOfOrNull { it.third } ?: -1) + 1
    val top = 14.dp
    val height = top + cell + 8.dp + 22.dp * rowCount
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle(name(a.n))
        Box(Modifier.horizontalScroll(rememberScrollState())) {
            Box(Modifier.width(max(step.value * n + 8, 40f).dp).height(height).padding(horizontal = 2.dp)) {
                val w = a.w
                if (w != null && w.size == 2 && w[1] >= w[0]) {
                    val x by animateDpAsState(step * w[0] - 2.dp, spring(dampingRatio = 0.82f), label = "wx")
                    val ww by animateDpAsState(step * (w[1] - w[0] + 1) + 4.dp, spring(dampingRatio = 0.82f), label = "ww")
                    Box(Modifier.offset { IntOffset(x.roundToPx(), (top - 4.dp).roundToPx()) }.size(ww, cell + 8.dp)
                        .background(Brand.Amber.copy(alpha = 0.16f), RoundedCornerShape(10.dp)).border(2.dp, Brand.Amber, RoundedCornerShape(10.dp)))
                }
                a.v.forEachIndexed { i, value ->
                    Text("$i", color = VizPalette.label, fontSize = 9.sp, fontFamily = FontFamily.Monospace, textAlign = TextAlign.Center,
                        modifier = Modifier.offset(step * i, 0.dp).width(cell))
                    val marked = a.m?.contains(i) == true
                    val inWindow = w != null && w.size == 2 && i >= w[0] && i <= w[1]
                    val ptr = a.p?.firstOrNull { it.i == i }
                    val fill = when { marked -> Brand.Mint.copy(alpha = 0.55f); inWindow -> Brand.Amber.copy(alpha = 0.22f); else -> VizPalette.cell }
                    Box(
                        Modifier.offset(step * i, top).size(cell).background(fill, RoundedCornerShape(8.dp))
                            .border(if (ptr == null) 1.dp else 2.5.dp, ptr?.let { VizPalette.pointer(it.l) } ?: VizPalette.cellStroke, RoundedCornerShape(8.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(value, color = Color.White, fontWeight = FontWeight.Bold, fontSize = if (cell > 34.dp) 16.sp else 13.sp, maxLines = 1, softWrap = false)
                    }
                }
                rows.forEach { (label, index, row) ->
                    val chipW = max(cell.value, 40f).dp
                    val center = (step * index + step / 2 - gap / 2).coerceIn(cell * 0.3f, step * n - cell * 0.3f)
                    val x by animateDpAsState(center - chipW / 2, spring(dampingRatio = 0.8f), label = "p$label")
                    Column(Modifier.offset { IntOffset(x.roundToPx(), (top + cell + 4.dp + 22.dp * row).roundToPx()) }.width(chipW), horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Filled.ArrowDropUp, null, tint = VizPalette.pointer(label), modifier = Modifier.size(14.dp))
                        Text(name(label), color = VizPalette.pointer(label), fontSize = 11.sp, fontWeight = FontWeight.Black, maxLines = 1, modifier = Modifier.offset(y = (-4).dp))
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ variables, maps, stacks, output

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun VarsVizView(vars: List<KV>) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle("variables")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            vars.forEach { v ->
                Row(Modifier.background(Color.White.copy(alpha = 0.08f), CircleShape).border(1.dp, Color.White.copy(alpha = 0.12f), CircleShape).padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text(name(v.k), color = VizPalette.label, fontFamily = FontFamily.Monospace, fontSize = 13.sp, maxLines = 1)
                    Text(v.v, color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontSize = 13.sp, maxLines = 1)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MapVizView(m: MapViz) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle(name(m.n))
        if (m.e.isEmpty()) Text("empty", color = VizPalette.label, fontSize = 12.sp, fontStyle = FontStyle.Italic)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            m.e.forEach { e ->
                Row(Modifier.background(Color(0xFFA78BFA).copy(alpha = 0.22f), RoundedCornerShape(8.dp)).padding(horizontal = 9.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(e.k, color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                    if (e.v.isNotEmpty()) {
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = VizPalette.label, modifier = Modifier.size(11.dp))
                        Text(e.v, color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun StackVizView(s: StackViz) {
    val isStack = s.t == "stack"
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle(name(s.n) + if (isStack) "  (top on the right)" else "  (front on the left)")
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            if (s.v.isEmpty()) Text("empty", color = VizPalette.label, fontSize = 12.sp, fontStyle = FontStyle.Italic)
            s.v.forEachIndexed { i, v ->
                val hot = i == (if (isStack) s.v.size - 1 else 0)
                val base = if (isStack) Color(0xFFF59E0B) else Color(0xFF22D3EE)
                Box(Modifier.heightIn(min = 30.dp).widthIn(min = 30.dp).background(base.copy(alpha = if (hot) 0.55f else 0.22f), RoundedCornerShape(6.dp)).padding(horizontal = 4.dp),
                    contentAlignment = Alignment.Center) {
                    Text(v, color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontSize = 13.sp, maxLines = 1)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OutVizView(o: OutViz) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle(name(o.n))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            if (o.v.isEmpty()) Text("[ ]", color = VizPalette.label, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
            o.v.forEach { v ->
                Text(v, color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontSize = 13.sp,
                    modifier = Modifier.background(Brand.Mint.copy(alpha = 0.3f), RoundedCornerShape(6.dp)).padding(horizontal = 8.dp, vertical = 5.dp))
            }
        }
    }
}

// ------------------------------------------------------------------ grid / DP table

@Composable
fun GridVizView(g: GridViz, isTable: Boolean, width: Dp) {
    val cols = max(g.v.maxOfOrNull { it.size } ?: 1, 1)
    val size = (((width - (if (isTable) 22.dp else 0.dp)) / cols) - 2.dp).coerceIn(18.dp, 38.dp)
    val marks = remember(g.m) { (g.m ?: emptyList()).map { "${it[0]},${it[1]}" }.toSet() }
    val showIndex = isTable && g.v.size > 1
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle(name(g.n))
        Column(Modifier.horizontalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (showIndex) {
                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                    Box(Modifier.width(18.dp))
                    for (c in 0 until cols) Text("$c", color = VizPalette.label, fontSize = 8.sp, fontFamily = FontFamily.Monospace, textAlign = TextAlign.Center, modifier = Modifier.width(size))
                }
            }
            g.v.forEachIndexed { r, row ->
                Row(horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (showIndex) Text("$r", color = VizPalette.label, fontSize = 8.sp, fontFamily = FontFamily.Monospace, textAlign = TextAlign.Center, modifier = Modifier.width(18.dp))
                    row.forEachIndexed { c, v ->
                        val ptr = g.p?.firstOrNull { it.r == r && it.c == c }
                        val fill = when {
                            "$r,$c" in marks -> Brand.Mint.copy(alpha = 0.55f)
                            isTable -> VizPalette.cell
                            v == "1" || v == "L" -> Color(0xFF16A34A).copy(alpha = 0.55f)
                            v == "0" || v == "W" -> Color(0xFF0EA5E9).copy(alpha = 0.28f)
                            v in setOf("#", "2", "X", "v", "V") -> Color(0xFFA78BFA).copy(alpha = 0.5f)
                            v == "O" -> Brand.Amber.copy(alpha = 0.35f)
                            else -> VizPalette.cell
                        }
                        Box(Modifier.size(size).background(fill, RoundedCornerShape(5.dp))
                            .border(if (ptr != null) 2.5.dp else 0.dp, ptr?.let { VizPalette.pointer(it.l) } ?: Color.Transparent, RoundedCornerShape(5.dp)),
                            contentAlignment = Alignment.Center) {
                            Text(v, color = Color.White, fontWeight = FontWeight.Bold, fontSize = if (size > 28.dp) 13.sp else 10.sp, maxLines = 1, softWrap = false)
                        }
                    }
                }
            }
        }
        val ps = g.p
        if (!ps.isNullOrEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ps.forEach { p ->
                    Text(if (g.v.size == 1) "◎ ${name(p.l)} = ${p.c}" else "◎ ${name(p.l)} (${p.r}, ${p.c})", color = VizPalette.pointer(p.l), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

// ------------------------------------------------------------------ linked list

@Composable
fun LinkedVizView(l: LinkedViz) {
    val node = 38f
    val hgap = 30f
    val vgap = 52f
    val top = 26f
    val byId = remember(l) { l.nodes.associateBy { it.id } }
    fun center(col: Int, row: Int) = Offset(col * (node + hgap) + node / 2 + 8, top + row * (node + vgap) + node / 2)
    val maxCol = l.nodes.maxOfOrNull { it.col } ?: 0
    val maxRow = l.nodes.maxOfOrNull { it.row } ?: 0
    val w = (maxCol + 1) * (node + hgap) + 16
    val h = top + (maxRow + 1) * (node + vgap)
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle("linked list")
        Box(Modifier.horizontalScroll(rememberScrollState())) {
            Box(Modifier.size(w.dp, h.dp)) {
                Canvas(Modifier.size(w.dp, h.dp)) {
                    val k = density
                    for (n in l.nodes) {
                        if (n.nx < 0) continue
                        val t = byId[n.nx] ?: continue
                        val a = center(n.col, n.row) * k
                        val b = center(t.col, t.row) * k
                        val color = Color.White.copy(alpha = if (n.dim) 0.2f else 0.7f)
                        val r = (node / 2 + 2) * k
                        val sameRow = kotlin.math.abs(a.y - b.y) < 1
                        val forward = sameRow && b.x > a.x && b.x - a.x < (node + hgap + 1) * k
                        val path = Path()
                        val end: Offset
                        val tangent: Offset
                        if (forward || !sameRow) {
                            val d = b - a
                            val len = max(sqrt(d.x * d.x + d.y * d.y), 0.001f)
                            val start = a + d * (r / len)
                            end = b - d * (r / len)
                            path.moveTo(start.x, start.y); path.lineTo(end.x, end.y)
                            tangent = d / len
                        } else {
                            val start = Offset(a.x, a.y - r)
                            end = Offset(b.x, b.y - r)
                            val ctrl = Offset((a.x + b.x) / 2, a.y - r - 22 * k - kotlin.math.abs(b.x - a.x) * 0.08f)
                            path.moveTo(start.x, start.y); path.quadraticTo(ctrl.x, ctrl.y, end.x, end.y)
                            val d = end - ctrl
                            val len = max(sqrt(d.x * d.x + d.y * d.y), 0.001f)
                            tangent = d / len
                        }
                        drawPath(path, color, style = Stroke(2 * k))
                        val s = 7 * k
                        val head = Path().apply {
                            moveTo(end.x, end.y)
                            lineTo(end.x - tangent.x * s - tangent.y * s * 0.6f, end.y - tangent.y * s + tangent.x * s * 0.6f)
                            lineTo(end.x - tangent.x * s + tangent.y * s * 0.6f, end.y - tangent.y * s - tangent.x * s * 0.6f)
                            close()
                        }
                        drawPath(head, color)
                    }
                }
                for (n in l.nodes) {
                    val c = center(n.col, n.row)
                    val ptr = l.p?.firstOrNull { it.id == n.id }
                    Box(Modifier.offset((c.x - node / 2).dp, (c.y - node / 2).dp).size(node.dp).alpha(if (n.dim) 0.3f else 1f)
                        .background(Color(0xFF38BDF8).copy(alpha = 0.35f), CircleShape)
                        .border(if (ptr == null) 1.dp else 3.dp, ptr?.let { VizPalette.pointer(it.l) } ?: Color.White.copy(alpha = 0.25f), CircleShape),
                        contentAlignment = Alignment.Center) {
                        Text(n.v, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp, maxLines = 1)
                    }
                }
                val stack = HashMap<Int, Int>()
                l.p?.forEach { p ->
                    val n = byId[p.id] ?: return@forEach
                    val k = stack[p.id] ?: 0
                    stack[p.id] = k + 1
                    val c = center(n.col, n.row)
                    Text(name(p.l), color = VizPalette.pointer(p.l), fontSize = 10.sp, fontWeight = FontWeight.Black, maxLines = 1,
                        textAlign = TextAlign.Center, modifier = Modifier.width(60.dp).offset((c.x - 30).dp, (c.y - node / 2 - 16 - k * 12).dp))
                }
            }
        }
    }
}

private operator fun Offset.times(k: Float) = Offset(x * k, y * k)

// ------------------------------------------------------------------ tree

@Composable
fun TreeVizView(t: TreeViz, width: Dp) {
    val count = max(t.nodes.size, 1)
    val hstep = ((width.value - 10) / count).coerceIn(26f, 46f)
    val vstep = 54f
    val r = min(17f, hstep * 0.42f)
    val depth = (t.nodes.maxOfOrNull { it.y } ?: 0) + 1
    val pos = remember(t, hstep) { t.nodes.associate { it.id to Offset((it.x + 0.5f) * hstep + 4, it.y * vstep + r + 16) } }
    val w = count * hstep + 8
    val h = depth * vstep + 10
    val marks = (t.m ?: emptyList()).toSet()
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle("tree")
        if (t.nodes.isEmpty()) Text("empty tree", color = VizPalette.label, fontSize = 12.sp, fontStyle = FontStyle.Italic)
        Box(Modifier.horizontalScroll(rememberScrollState())) {
            Box(Modifier.size(w.dp, h.dp)) {
                Canvas(Modifier.size(w.dp, h.dp)) {
                    for (n in t.nodes) {
                        val a = pos[n.id] ?: continue
                        for (c in listOf(n.l, n.r)) {
                            if (c < 0) continue
                            val b = pos[c] ?: continue
                            drawLine(Color.White.copy(alpha = 0.35f), a * density, b * density, strokeWidth = 2 * density)
                        }
                    }
                }
                for (n in t.nodes) {
                    val p = pos[n.id] ?: continue
                    val ptr = t.p?.firstOrNull { it.id == n.id }
                    Box(Modifier.offset((p.x - r).dp, (p.y - r).dp).size((r * 2).dp)
                        .background(if (n.id in marks) Brand.Mint.copy(alpha = 0.6f) else Color(0xFF4ADE80).copy(alpha = 0.22f), CircleShape)
                        .border(if (ptr == null) 1.dp else 3.dp, ptr?.let { VizPalette.pointer(it.l) } ?: Color.White.copy(alpha = 0.3f), CircleShape),
                        contentAlignment = Alignment.Center) {
                        Text(n.v, color = Color.White, fontWeight = FontWeight.Bold, fontSize = if (r > 14) 14.sp else 11.sp, maxLines = 1)
                    }
                    if (ptr != null) {
                        Text(name(ptr.l), color = VizPalette.pointer(ptr.l), fontSize = 9.sp, fontWeight = FontWeight.Black, maxLines = 1, textAlign = TextAlign.Center,
                            modifier = Modifier.width(60.dp).offset((p.x - 30).dp, (p.y - r - 13).dp))
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ graph

@Composable
fun GraphVizView(g: GraphViz, width: Dp, height: Dp) {
    val n = max(g.nodes.size, 1)
    val rx = width.value / 2 - 26
    val ry = height.value / 2 - 22
    val c = Offset(width.value / 2, height.value / 2)
    val pos = remember(g, width, height) {
        g.nodes.mapIndexed { i, k ->
            val ang = i.toDouble() / n * 2 * Math.PI - Math.PI / 2
            k to Offset(c.x + rx * cos(ang).toFloat(), c.y + ry * sin(ang).toFloat())
        }.toMap()
    }
    val visited = (g.vis ?: emptyList()).toSet()
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        VizTitle("graph")
        Box(Modifier.size(width, height)) {
            Canvas(Modifier.size(width, height)) {
                for (e in g.edges) {
                    val a = (pos[e.a] ?: continue) * density
                    val b = (pos[e.b] ?: continue) * density
                    val d = b - a
                    val len = max(sqrt(d.x * d.x + d.y * d.y), 0.001f)
                    val end = b - d * (18 * density / len)
                    drawLine(Color.White.copy(alpha = 0.35f), a, if (g.dir) end else b, strokeWidth = 2 * density)
                    if (g.dir) {
                        val tx = d.x / len
                        val ty = d.y / len
                        val s8 = 8 * density
                        val s5 = 5 * density
                        drawPath(Path().apply {
                            moveTo(end.x, end.y)
                            lineTo(end.x - tx * s8 - ty * s5, end.y - ty * s8 + tx * s5)
                            lineTo(end.x - tx * s8 + ty * s5, end.y - ty * s8 - tx * s5)
                            close()
                        }, Color.White.copy(alpha = 0.55f))
                    }
                }
            }
            for (k in g.nodes.toSortedSet()) {
                val p = pos[k] ?: c
                val ptr = g.p?.firstOrNull { it.k == k }
                Box(Modifier.offset((p.x - 16).dp, (p.y - 16).dp).size(32.dp)
                    .background(if (k in visited) Color(0xFF818CF8).copy(alpha = 0.75f) else Color.White.copy(alpha = 0.1f), CircleShape)
                    .border(if (ptr == null) 1.dp else 3.dp, ptr?.let { VizPalette.pointer(it.l) } ?: Color.White.copy(alpha = 0.3f), CircleShape),
                    contentAlignment = Alignment.Center) {
                    Text(k, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1)
                }
            }
        }
    }
}

// ------------------------------------------------------------------ intervals & bits

@Composable
fun IntervalsVizView(rows: List<IntervalRow>, width: Dp) {
    val all = rows.flatMap { it.v }
    val lo = all.minOfOrNull { it.firstOrNull() ?: 0.0 } ?: 0.0
    val hi = all.maxOfOrNull { it.lastOrNull() ?: 1.0 } ?: 1.0
    val span = max(hi - lo, 1.0)
    val usable = width.value - 16
    fun fmt(d: Double) = if (d == Math.rint(d)) d.toLong().toString() else String.format(java.util.Locale.US, "%.1f", d)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        rows.forEachIndexed { ri, row ->
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                VizTitle(name(row.n))
                Box(Modifier.size(usable.dp, 30.dp)) {
                    Box(Modifier.offset(y = 10.dp).size(usable.dp, 1.dp).background(Color.White.copy(alpha = 0.1f)))
                    row.v.forEachIndexed { i, iv ->
                        val s = iv.firstOrNull() ?: 0.0
                        val e = iv.lastOrNull() ?: 0.0
                        val x = ((s - lo) / span * usable).toFloat()
                        val w = max(((e - s) / span * usable).toFloat(), 6f)
                        Box(Modifier.offset(x.dp, (3 + (i % 2) * 2).dp).size(w.dp, 14.dp)
                            .background((if (ri == 0) Color(0xFF2DD4BF) else Brand.Amber).copy(alpha = 0.75f), CircleShape))
                        Text("${fmt(s)}–${fmt(e)}", color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold, maxLines = 1,
                            modifier = Modifier.offset(x.dp, (18 + (i % 2) * 2).dp))
                    }
                }
            }
        }
    }
}

@Composable
fun BitsVizView(rows: List<BitsRow>) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        VizTitle("bits")
        rows.forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${name(row.k)} = ${row.v}", color = VizPalette.label, fontFamily = FontFamily.Monospace, fontSize = 12.sp, modifier = Modifier.width(90.dp), maxLines = 1)
                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                    row.b.forEach { ch ->
                        Box(Modifier.size(18.dp, 22.dp).background(if (ch == '1') Color(0xFF818CF8).copy(alpha = 0.7f) else Color.White.copy(alpha = 0.07f), RoundedCornerShape(4.dp)),
                            contentAlignment = Alignment.Center) {
                            Text(ch.toString(), color = Color.White, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}
