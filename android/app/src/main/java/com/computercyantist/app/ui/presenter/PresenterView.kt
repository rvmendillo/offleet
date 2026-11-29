package com.computercyantist.app.ui.presenter

import android.os.Build
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.computercyantist.app.LocalApp
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.theme.drawBrandMark
import kotlin.math.abs
import kotlin.math.sin

/** An original illustrated tutor that blinks, sways and lip-syncs to the speech engine (port of the iOS view). */
@Composable
fun PresenterView(presenter: Presenter, size: Dp, modifier: Modifier = Modifier, owner: String? = null) {
    val engine = LocalApp.current.speech
    val speaking by engine.speaking.collectAsState()
    val paused by engine.paused.collectAsState()
    val currentOwner by engine.owner.collectAsState()
    val lastWordAt by engine.lastWordAt.collectAsState()
    val time = remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        val start = System.nanoTime()
        while (true) withFrameNanos { time.floatValue = (it - start) / 1e9f }
    }
    Canvas(modifier.size(size).clip(CircleShape).semantics { contentDescription = "${presenter.name}, your tutor" }) {
        val t = time.floatValue
        val mine = owner == null || currentOwner == owner
        val talking = mine && speaking && !paused
        val dt = (System.currentTimeMillis() - lastWordAt) / 1000f
        val mouth = when {
            !talking -> 0f
            Build.VERSION.SDK_INT < 26 -> 0.4f + 0.45f * abs(sin(t * 13f)) // Android 7 reports no word timing
            dt < 0.5f -> (1 - dt / 0.5f) * (0.55f + 0.45f * abs(sin(t * 21f)))
            else -> 0f
        }
        val blink = (t % 4.3f) < 0.13f
        drawAvatar(presenter, this.size.width / 100f, mouth, blink, talking, t)
    }
}

/** Presenter with a name tag. */
@Composable
fun PresenterBadge(presenter: Presenter, size: Dp = 64.dp, owner: String? = null) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        PresenterView(presenter, size, owner = owner, modifier = Modifier.shadow(6.dp, CircleShape).border(2.dp, Color.White.copy(alpha = 0.25f), CircleShape))
        Text(
            presenter.name, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold,
            modifier = Modifier.background(presenter.shirt, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 2.dp),
        )
    }
}

private val curls = listOf(
    Triple(30f, 30f, 20f), Triple(38f, 20f, 20f), Triple(50f, 16f, 22f), Triple(62f, 20f, 20f), Triple(70f, 30f, 20f),
    Triple(27f, 43f, 16f), Triple(73f, 43f, 16f), Triple(26f, 55f, 12f), Triple(74f, 55f, 12f),
)

private fun DrawScope.ellipse(color: Color, cx: Float, cy: Float, w: Float, h: Float, u: Float) =
    drawOval(color, topLeft = Offset((cx - w / 2) * u, (cy - h / 2) * u), size = Size(w * u, h * u))

private fun DrawScope.rect(color: Color, cx: Float, cy: Float, w: Float, h: Float, u: Float, corner: Float = 0f) =
    drawRoundRect(color, topLeft = Offset((cx - w / 2) * u, (cy - h / 2) * u), size = Size(w * u, h * u), cornerRadius = CornerRadius(corner * u))

private fun DrawScope.drawAvatar(p: Presenter, u: Float, mouth: Float, blink: Boolean, talking: Boolean, t: Float) {
    val w = 100 * u
    drawRect(Brush.verticalGradient(listOf(p.shirt.copy(alpha = 0.45f), p.shirt.copy(alpha = 0.12f))), size = Size(w, w))
    ellipse(p.shirt, 50f, 99f, 82f, 46f, u)
    ellipse(Color.White.copy(alpha = 0.12f), 50f, 79f, 30f, 10f, u)
    drawBrandMark(Offset((50f - 5.5f) * u, (90f - 5.5f) * u), 11f * u, com.computercyantist.app.ui.theme.Brand.Cyan)
    rect(p.skin, 50f, 72f, 15f, 16f, u)
    rect(Color.Black.copy(alpha = 0.08f), 50f, 68f, 15f, 5f, u)
    val bob = sin(t * 1.7f) * 0.9f * u
    val tilt = sin(t * (if (talking) 1.3f else 0.6f)) * (if (talking) 3f else 1.4f)
    withTransform({
        translate(top = bob)
        rotate(tilt, pivot = Offset(50f * u, 74f * u))
    }) {
        // hair behind the head
        when (p.style) {
            Presenter.Hair.BOB -> rect(p.hair, 50f, 50f, 64f, 62f, u, corner = 26f)
            Presenter.Hair.CURLY -> curls.forEach { (x, y, d) -> drawCircle(p.hair, radius = d / 2 * u, center = Offset(x * u, y * u)) }
            Presenter.Hair.BUN -> drawCircle(p.hair, radius = 10f * u, center = Offset(50f * u, 13f * u))
            Presenter.Hair.SHORT -> Unit
        }
        drawCircle(p.skin, radius = 5f * u, center = Offset(25.5f * u, 48f * u))
        drawCircle(p.skin, radius = 5f * u, center = Offset(74.5f * u, 48f * u))
        ellipse(p.skin, 50f, 46f, 50f, 56f, u)
        // hair in front
        when (p.style) {
            Presenter.Hair.BOB -> hairCap(p.hair, 50f, 31f, 56f, 34f, 0.08f, u)
            Presenter.Hair.SHORT -> hairCap(p.hair, 50f, 28f, 54f, 26f, -0.04f, u)
            Presenter.Hair.CURLY -> hairCap(p.hair, 50f, 27f, 52f, 24f, 0f, u)
            Presenter.Hair.BUN -> hairCap(p.hair, 50f, 28f, 54f, 26f, 0.02f, u)
        }
        val blush = Color(0xFFFF7A93).copy(alpha = 0.25f)
        drawCircle(blush, radius = 4.5f * u, center = Offset(33f * u, 57f * u))
        drawCircle(blush, radius = 4.5f * u, center = Offset(67f * u, 57f * u))
        val lift = if (talking) abs(sin(t * 2.3f)) * 1.4f else 0f
        rotate(-7f, pivot = Offset(39.5f * u, (37.5f - lift) * u)) { rect(p.hair, 39.5f, 37.5f - lift, 10f, 2.4f, u, corner = 1.2f) }
        rotate(7f, pivot = Offset(60.5f * u, (37.5f - lift) * u)) { rect(p.hair, 60.5f, 37.5f - lift, 10f, 2.4f, u, corner = 1.2f) }
        for (x in listOf(40f, 60f)) {
            val sy = if (blink) 0.12f else 1f
            ellipse(Color(0xFF1E1B2E), x, 46f, 5.6f, 7f * sy, u)
            if (!blink) drawCircle(Color.White, radius = 0.95f * u, center = Offset((x + 1f) * u, (46f - 1.4f) * u))
        }
        if (p.glasses) {
            val frame = Color(0xFF1F2937)
            for (x in listOf(40f, 60f)) {
                drawRoundRect(frame, topLeft = Offset((x - 7.5f) * u, 40f * u), size = Size(15f * u, 12f * u), cornerRadius = CornerRadius(4f * u), style = Stroke(1.6f * u))
            }
            rect(frame, 50f, 45f, 5f, 1.5f, u)
        }
        rect(Color.Black.copy(alpha = 0.10f), 50f, 53f, 3.2f, 6f, u, corner = 1.6f)
        if (mouth > 0.05f) {
            val mw = 11f + 3f * mouth
            val mh = 2.5f + 9f * mouth
            val my = 62f + 2f * mouth
            rect(Color(0xFF5B1A2B), 50f, my, mw, mh, u, corner = 5f)
            val th = 1.2f + 3.2f * mouth
            ellipse(Color(0xFFF28B9B), 50f, my + mh / 2 - th / 2 - 0.6f, 8f, th, u)
        } else {
            val path = Path().apply {
                moveTo((50f - 6.5f) * u, 60f * u)
                quadraticTo(50f * u, 68f * u, (50f + 6.5f) * u, 60f * u)
            }
            drawPath(path, Color(0xFF7A2E3B), style = Stroke(width = 2f * u, cap = StrokeCap.Round))
        }
    }
}

/** The fringe shape (same curves as the iOS HairCap). */
private fun DrawScope.hairCap(color: Color, cx: Float, cy: Float, w0: Float, h0: Float, part: Float, u: Float) {
    val r = Rect(Offset((cx - w0 / 2) * u, (cy - h0 / 2) * u), Size(w0 * u, h0 * u))
    val w = r.width
    val h = r.height
    val path = Path().apply {
        moveTo(r.left, r.top + h * 0.8f)
        cubicTo(r.left, r.top + h * 0.15f, r.left + w * 0.22f, r.top, r.center.x, r.top)
        cubicTo(r.left + w * 0.78f, r.top, r.right, r.top + h * 0.15f, r.right, r.top + h * 0.8f)
        cubicTo(r.right - w * 0.06f, r.top + h * 0.5f, r.left + w * 0.72f, r.top + h * 0.66f, r.left + w * (0.45f + part), r.top + h * 0.46f)
        cubicTo(r.left + w * 0.24f, r.top + h * 0.64f, r.left + w * 0.06f, r.top + h * 0.52f, r.left, r.top + h * 0.8f)
        close()
    }
    drawPath(path, color)
}
