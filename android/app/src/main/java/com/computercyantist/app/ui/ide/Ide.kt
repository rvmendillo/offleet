package com.computercyantist.app.ui.ide

import com.computercyantist.app.ui.common.LightSystemBars
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.LocalActivity
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.net.toUri
import androidx.navigation.NavHostController
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.computercyantist.app.BuildConfig
import com.computercyantist.app.CCApplication
import com.computercyantist.app.LocalApp
import com.computercyantist.app.data.AppJson
import com.computercyantist.app.data.Problem
import com.computercyantist.app.data.problem
import com.computercyantist.app.ui.common.MarkdownBlock
import com.computercyantist.app.ui.theme.Brand
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException

// The editor is the same web page the iOS app uses (web/, bundled into assets/web by Gradle).
// It is served from https://appassets.androidplatform.net/web/… so the page, its engine worker,
// the WebAssembly runtime and the Python standard library share one secure origin.

private const val HOST = "appassets.androidplatform.net"
private const val ORIGIN = "https://$HOST"
private const val INDEX = "$ORIGIN/web/index.html"
private const val TAG = "CC-IDE"

/** The editor needs a WebView with ES2020 and WebAssembly (BigInt) support: Chromium 90 or newer. */
private const val MIN_WEBVIEW_MAJOR = 90

data class IdeResult(val kind: String, val language: String, val status: String, val passed: Int, val total: Int, val ms: Int)

/** Serves files from the APK's assets with exact MIME types (WebAssembly must be application/wasm). */
private class AssetHandler(private val context: Context, private val base: String) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse {
        val clean = path.ifEmpty { "index.html" }
        // never serve anything outside the folder
        if (clean.startsWith("/") || clean.split('/').any { it == ".." || it == "." || it.isEmpty() }) return notFound()
        return try {
            val stream = context.assets.open(base + clean)
            val (mime, encoding) = mime(clean)
            WebResourceResponse(mime, encoding, 200, "OK", mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "*"), stream)
        } catch (e: IOException) {
            notFound()
        }
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun mime(name: String): Pair<String, String?> = when (name.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html" to "utf-8"
        "js", "mjs" -> "text/javascript" to "utf-8"
        "css" -> "text/css" to "utf-8"
        "json" -> "application/json" to "utf-8"
        "svg" -> "image/svg+xml" to "utf-8"
        "txt" -> "text/plain" to "utf-8"
        "wasm" -> "application/wasm" to null
        "zip" -> "application/zip" to null
        else -> "application/octet-stream" to null
    }
}

/** Fallback bridge for WebView versions without WebMessageListener; same `CCAndroid.postMessage(json)` shape. */
class IdeBridge internal constructor(private val controller: IdeController) {
    @JavascriptInterface
    fun postMessage(json: String) = controller.receive(json)
}

/** Owns the editor's WebView and talks to the page through window.CCIDE (see web/src/ide/ide.js). */
class IdeController(private val context: Context, private val app: CCApplication) {
    private val main = Handler(Looper.getMainLooper())
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1))
    private val assets = WebViewAssetLoader.Builder()
        .setDomain(HOST)
        .addPathHandler("/web/", AssetHandler(context, "web/"))
        .addPathHandler("/content/", AssetHandler(context, "content/"))
        .build()

    private val _generation = MutableStateFlow(0)
    /** Bumps when the page had to be recreated (the system reclaimed its renderer). */
    val generation: StateFlow<Int> = _generation.asStateFlow()
    private val _ready = MutableStateFlow(false)
    val ready: StateFlow<Boolean> = _ready.asStateFlow()
    private val _running = MutableStateFlow(false)
    val running: StateFlow<Boolean> = _running.asStateFlow()
    private val _lastResult = MutableStateFlow<IdeResult?>(null)
    val lastResult: StateFlow<IdeResult?> = _lastResult.asStateFlow()
    private val _pythonStatus = MutableStateFlow("unloaded")
    val pythonStatus: StateFlow<String> = _pythonStatus.asStateFlow()
    private val _language = MutableStateFlow("java")
    val language: StateFlow<String> = _language.asStateFlow()

    var onResult: ((IdeResult) -> Unit)? = null
    var onRunStart: ((String) -> Unit)? = null
    private var selfTestDone: CompletableDeferred<JsonObject>? = null
    private var lastOpen: JsonObject? = null
    private var keyboard: Boolean? = null
    private var problemId = "playground"
    private var destroyed = false

    var webView: WebView = createWebView()
        private set

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView(): WebView {
        val wv = WebView(context)
        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100 // the editor has its own font size setting
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
        }
        wv.setBackgroundColor(0xFF2B2B2B.toInt())
        wv.isVerticalScrollBarEnabled = false
        wv.isHorizontalScrollBarEnabled = false
        wv.overScrollMode = View.OVER_SCROLL_NEVER
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            // only our own origin, only the main frame, can talk to the app
            WebViewCompat.addWebMessageListener(wv, "CCAndroid", setOf(ORIGIN)) { _, message, _, isMainFrame, _ ->
                if (isMainFrame) message.data?.let { receive(it) }
            }
        } else {
            wv.addJavascriptInterface(IdeBridge(this), "CCAndroid")
        }
        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                assets.shouldInterceptRequest(request.url)

            // the editor never navigates away from its own bundle
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = request.url.host != HOST

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // the system reclaimed the page (memory pressure) or it crashed: start a fresh one, restore the problem
                Log.w(TAG, "renderer gone (crashed=${if (Build.VERSION.SDK_INT >= 26) detail.didCrash() else "?"})")
                main.post { recreate(view) }
                return true
            }
        }
        wv.loadUrl(INDEX)
        return wv
    }

    private fun recreate(dead: WebView) {
        if (destroyed || dead !== webView) return
        _ready.value = false
        _running.value = false
        (dead.parent as? ViewGroup)?.removeView(dead)
        dead.destroy()
        webView = createWebView()
        _generation.value += 1
    }

    // ------------------------------------------------------------------ driving the page

    /** Opens a problem (its raw problems.json entry) or, with null, the playground. */
    fun open(problem: JsonObject?, problemId: String?, language: String, mode: String = "practice", chrome: JsonObject = JsonObject(emptyMap())) {
        this.problemId = problemId ?: "playground"
        _language.value = language
        val pid = this.problemId
        val settings = try { AppJson.parseToJsonElement(app.settings.ideSettings.value) as? JsonObject } catch (e: Exception) { null }
        val cfg = buildJsonObject {
            put("language", language)
            put("mode", if (problem == null) "playground" else mode)
            put("settings", settings ?: JsonObject(emptyMap()))
            putJsonObject("code") {
                put("java", app.codes.load(pid, "java"))
                put("python", app.codes.load(pid, "python"))
            }
            put("chrome", chrome)
            if (problem != null) put("problem", problem)
        }
        lastOpen = cfg
        if (_ready.value) send(cfg)
    }

    private fun send(cfg: JsonObject) {
        if (destroyed) return
        webView.evaluateJavascript("window.CCIDE && window.CCIDE.open($cfg); true", null)
        keyboard?.let { call("CCIDE.setKeyboard($it)") }
    }

    fun run(kind: String = "run") = call(if (kind == "submit") "CCIDE.run('submit')" else "CCIDE.run('run')")
    fun setChrome(chrome: JsonObject) = call("CCIDE.setChrome($chrome)")
    fun setReadOnly(readOnly: Boolean) = call("CCIDE.setReadOnly($readOnly)")
    fun focus() = call("CCIDE.focus()")
    fun blur() = call("CCIDE.blur()")
    fun preloadPython() = call("CCIDE.preloadPython()")

    /** The page is resized above the keyboard, so it can't see the keyboard itself. */
    fun setKeyboard(visible: Boolean) {
        if (keyboard == visible) return
        keyboard = visible
        call("CCIDE.setKeyboard($visible)")
    }

    private fun call(js: String) {
        if (!_ready.value || destroyed) return
        webView.evaluateJavascript("window.CCIDE && $js; true", null)
    }

    /** The editor's current language and code. */
    fun state(callback: (language: String, code: String) -> Unit) {
        if (!_ready.value || destroyed) { callback(_language.value, ""); return }
        val js = "(function(){var s=window.CCIDE&&window.CCIDE.getState();return s?JSON.stringify({language:s.language,code:s.code}):null})()"
        webView.evaluateJavascript(js) { raw ->
            // the result is the JSON encoding of the returned value: a JSON string holding our JSON
            val obj = try {
                val inner = (AppJson.parseToJsonElement(raw ?: "null") as? JsonPrimitive)?.takeIf { it.isString }?.content
                inner?.let { AppJson.parseToJsonElement(it).jsonObject }
            } catch (e: Exception) { null }
            callback(obj?.str("language") ?: _language.value, obj?.str("code") ?: "")
        }
    }

    /** Runs every reference solution through the in-app engines (CI self-test) and returns the page's summary. */
    suspend fun selfTest(timeoutMs: Long = 20 * 60_000L): JsonObject {
        val loaded = withTimeoutOrNull(90_000) { ready.first { it } }
        if (loaded == null) return failure("the IDE page did not load")
        val done = CompletableDeferred<JsonObject>()
        selfTestDone = done
        webView.evaluateJavascript(SELF_TEST_JS, null)
        return withTimeoutOrNull(timeoutMs) { done.await() } ?: failure("the self-test timed out")
    }

    private fun failure(why: String) = buildJsonObject { put("error", why); put("pass", 0); put("fail", 1) }

    /** Saves what's in the editor, then releases the WebView. */
    fun close() {
        if (destroyed) return
        val pid = problemId
        if (_ready.value) {
            state { lang, code ->
                if (code.isNotEmpty()) io.launch { app.codes.save(pid, lang, code) }
                destroyNow()
            }
            main.postDelayed({ destroyNow() }, 1500) // in case the page never answers
        } else destroyNow()
    }

    private fun destroyNow() {
        if (destroyed) return
        destroyed = true
        selfTestDone?.cancel()
        onResult = null
        onRunStart = null
        (webView.parent as? ViewGroup)?.removeView(webView)
        webView.stopLoading()
        webView.destroy()
    }

    // ------------------------------------------------------------------ messages from the page

    internal fun receive(json: String) {
        if (Looper.myLooper() != Looper.getMainLooper()) { main.post { receive(json) }; return }
        if (destroyed) return
        val body = try { AppJson.parseToJsonElement(json).jsonObject } catch (e: Exception) { return }
        when (body.str("type")) {
            "ready" -> {
                _ready.value = true
                lastOpen?.let { send(it) }
            }
            "code" -> {
                val code = body.str("code")
                val lang = body.str("language")
                val pid = body.str("problemId") ?: problemId
                if (code != null && (lang == "java" || lang == "python")) io.launch { app.codes.save(pid, lang, code) }
            }
            "language" -> body.str("language")?.let { _language.value = it }
            "settings" -> (body["settings"] as? JsonObject)?.let { app.settings.setIdeSettings(it.toString()) }
            "status" -> body.str("python")?.let { _pythonStatus.value = it }
            "run-start" -> {
                _running.value = true
                onRunStart?.invoke(body.str("kind") ?: "run")
            }
            "result" -> {
                _running.value = false
                val r = IdeResult(
                    kind = body.str("kind") ?: "run", language = body.str("language") ?: _language.value,
                    status = body.str("status") ?: "", passed = body.int("passed"), total = body.int("total"), ms = body.int("ms"),
                )
                _lastResult.value = r
                onResult?.invoke(r)
            }
            "selftest" -> {
                if ((body["done"] as? JsonPrimitive)?.booleanOrNull == true) selfTestDone?.complete(body)
                else Log.i(TAG, "self-test progress ${body.int("progress")} pass ${body.int("pass")} fail ${body.int("fail")}")
            }
        }
    }

    companion object {
        private const val SELF_TEST_JS = """
            (async function () {
              try {
                const r = await fetch('/content/problems.json');
                const d = await r.json();
                await window.CCIDE.selfTest(d.problems);
              } catch (e) {
                window.CCAndroid.postMessage(JSON.stringify({ type: 'selftest', done: true, pass: 0, fail: 1, error: String((e && e.message) || e) }));
              }
            })(); true
        """
    }
}

private fun JsonObject.str(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull
private fun JsonObject.int(key: String): Int = (this[key] as? JsonPrimitive)?.intOrNull ?: 0

/** Whether this device's WebView can run the editor. */
data class WebViewSupport(val ok: Boolean, val packageName: String?, val version: String?) {
    companion object {
        fun check(context: Context): WebViewSupport {
            val pkg = try { WebViewCompat.getCurrentWebViewPackage(context) } catch (e: Exception) { null }
            val major = pkg?.versionName?.substringBefore('.')?.toIntOrNull()
            return WebViewSupport(major != null && major >= MIN_WEBVIEW_MAJOR, pkg?.packageName, pkg?.versionName)
        }
    }
}

/** Creates the controller, or null when the WebView is missing, disabled or too old. */
@Composable
fun rememberIdeController(): Pair<IdeController?, WebViewSupport> {
    val context = LocalContext.current
    val app = LocalApp.current
    val support = remember { WebViewSupport.check(context) }
    val controller = remember {
        if (!support.ok) null
        else try { IdeController(context, app) } catch (e: Exception) { Log.e(TAG, "WebView unavailable", e); null }
    }
    return controller to support
}

/** Hosts the controller's WebView; follows a recreated page. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun IdeWebView(controller: IdeController, modifier: Modifier = Modifier, trackKeyboard: Boolean = true) {
    val generation by controller.generation.collectAsState()
    val imeVisible = WindowInsets.isImeVisible
    val ready by controller.ready.collectAsState()
    LaunchedEffect(imeVisible, ready, trackKeyboard) { if (trackKeyboard && ready) controller.setKeyboard(imeVisible) }
    key(generation) {
        AndroidView(
            factory = { controller.webView.also { (it.parent as? ViewGroup)?.removeView(it) } },
            modifier = modifier,
        )
    }
}

@Composable
fun EditorUnavailable(support: WebViewSupport, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    Column(modifier.padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) {
        Text("The code editor needs an update", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Text(
            if (support.version == null) "Android System WebView is missing or turned off on this device. Turn it on or install it from Google Play, then come back."
            else "Your Android System WebView (version ${support.version}) is too old for the editor. Update it from Google Play, then come back.",
            color = Color.White.copy(alpha = 0.75f), textAlign = TextAlign.Center,
        )
        Button(onClick = {
            val pkg = support.packageName ?: "com.google.android.webview"
            try { context.startActivity(Intent(Intent.ACTION_VIEW, "market://details?id=$pkg".toUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            catch (e: ActivityNotFoundException) {
                try { context.startActivity(Intent(Intent.ACTION_VIEW, "https://play.google.com/store/apps/details?id=$pkg".toUri()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
            }
        }) { Text("Open Google Play") }
        Text("Tutorials, solutions and audiobooks keep working without it.", color = Color.White.copy(alpha = 0.5f), fontSize = 13.sp, textAlign = TextAlign.Center)
    }
}

// ------------------------------------------------------------------ screens

/** Full-screen code editor for a problem (or the playground when problemId is null). */
@Composable
fun IdeScreen(nav: NavHostController, problemId: String?, lang: String) {
    LightSystemBars()
    val app = LocalApp.current
    val content = app.content.content.collectAsState().value ?: return
    val problem = problemId?.let { content.problem(it) }
    val (controller, support) = rememberIdeController()
    var showStatement by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val activity = LocalActivity.current

    DisposableEffect(controller) {
        if (controller != null) {
            if (problem != null) {
                controller.open(content.rawProblems[problem.id], problem.id, lang)
                app.progress.opened(problem.id)
            } else controller.open(null, null, lang)
            controller.onResult = { r ->
                if (problem != null && r.kind == "submit" && r.status == "Accepted") {
                    val first = !app.progress.isSolved(problem.id)
                    app.progress.markSolved(problem.id)
                    haptics.performHapticFeedback(HapticFeedbackType.Confirm)
                    banner = if (first) "Solved! All ${r.total} tests pass" else "Accepted · ${r.total}/${r.total} tests"
                    scope.launch { delay(2400); banner = null }
                }
            }
        }
        onDispose {
            controller?.close()
            if (problem != null) activity?.let { app.ads.naturalBreak(it) }
        }
    }

    Box(Modifier.fillMaxSize().background(Brand.Navy)) {
        Column(Modifier.fillMaxSize().safeDrawingPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                IconButton(onClick = { nav.popBackStack() }, modifier = Modifier.size(40.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.1f))) {
                    Icon(Icons.Filled.Close, "Close editor", tint = Color.White)
                }
                Column(Modifier.weight(1f)) {
                    Text(problem?.let { "${it.n}. ${it.title}" } ?: "Playground", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(problem?.let { "${it.diff} · ${Brand.categoryTitle(it.cat)}" } ?: "Java & Python scratchpad", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, maxLines = 1)
                }
                if (problem != null) {
                    TextButton(onClick = { controller?.blur(); showStatement = true }, modifier = Modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.1f))) {
                        Icon(Icons.Filled.Description, null, tint = Color.White, modifier = Modifier.size(18.dp))
                        Text(" Problem", color = Color.White, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            Box(Modifier.weight(1f).fillMaxWidth().background(Color(0xFF2B2B2B))) {
                if (controller != null) IdeWebView(controller, Modifier.fillMaxSize())
                else EditorUnavailable(support, Modifier.fillMaxSize().background(Brand.Navy))
            }
        }
        AnimatedVisibility(banner != null, Modifier.align(Alignment.TopCenter).padding(top = 72.dp), enter = slideInVertically() + fadeIn(), exit = slideOutVertically() + fadeOut()) {
            Row(Modifier.clip(RoundedCornerShape(50)).background(Color(0xFF15803D)).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Verified, null, tint = Color.White, modifier = Modifier.size(18.dp))
                Text(" ${banner.orEmpty()}", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            }
        }
    }
    if (showStatement && problem != null) ProblemStatementSheet(problem) { showStatement = false }
}

/** The statement, examples, constraints and hints, readable while coding. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProblemStatementSheet(problem: Problem, onDismiss: () -> Unit) {
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = false)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("#${problem.n} ${problem.title}", fontSize = 22.sp, fontWeight = FontWeight.Bold)
            MarkdownBlock(problem.statement, 15)
            problem.examples.forEachIndexed { i, ex ->
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Example ${i + 1}", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text(ex.input, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                    Text("Output: ${ex.out}", fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                    ex.why?.let { Text(it, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
            }
            if (problem.constraints.isNotEmpty()) {
                Text("Constraints", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                problem.constraints.forEach { Text("• $it", fontSize = 14.sp) }
            }
            if (problem.hints.isNotEmpty()) {
                Text("Hints", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                problem.hints.forEachIndexed { i, h ->
                    var open by remember { mutableStateOf(false) }
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                        TextButton(onClick = { open = !open }) { Text(if (open) "Hide hint ${i + 1}" else "Show hint ${i + 1}") }
                        if (open) Text(h, fontSize = 14.sp, modifier = Modifier.padding(start = 12.dp, end = 12.dp, bottom = 12.dp))
                    }
                }
            }
        }
    }
}

/** CI: runs every reference solution through the in-app engines; writes files/selftest.json and logs CC-SELFTEST. */
@Composable
fun SelfTestScreen() {
    LightSystemBars()
    val app = LocalApp.current
    val context = LocalContext.current
    val (controller, support) = rememberIdeController()
    var summary by remember { mutableStateOf("Running…") }
    LaunchedEffect(controller) {
        app.content.content.first { it != null }
        val started = System.currentTimeMillis()
        val r = controller?.selfTest() ?: buildJsonObject {
            put("error", "WebView unavailable (${support.packageName} ${support.version})"); put("pass", 0); put("fail", 1)
        }
        val out = JsonObject(r + mapOf(
            "wallSeconds" to JsonPrimitive(((System.currentTimeMillis() - started) / 1000).toInt()),
            "webview" to JsonPrimitive("${support.packageName} ${support.version}"),
            "sdk" to JsonPrimitive(android.os.Build.VERSION.SDK_INT),
        ))
        val pass = (out["pass"] as? JsonPrimitive)?.intOrNull ?: 0
        val fail = (out["fail"] as? JsonPrimitive)?.intOrNull ?: -1
        summary = "pass $pass · fail $fail\nmode ${(out["mode"] as? JsonPrimitive)?.contentOrNull ?: "?"}"
        withContext(Dispatchers.IO) { File(context.filesDir, "selftest.json").writeText(out.toString()) }
        // logcat lines are limited in length: the summary first, then the failures one by one
        Log.i("CC-SELFTEST", "summary pass=$pass fail=$fail mode=${out["mode"]} ms=${out["ms"]} wall=${out["wallSeconds"]} webview=${support.version} error=${out["error"]}")
        (out["failures"] as? kotlinx.serialization.json.JsonArray)?.take(40)?.forEach { Log.i("CC-SELFTEST", "failure ${it.jsonPrimitive.content}") }
        Log.i("CC-SELFTEST", "done")
    }
    DisposableEffect(controller) { onDispose { controller?.close() } }
    Column(Modifier.fillMaxSize().background(Brand.Navy).safeDrawingPadding().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text("IDE self-test", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text(summary, color = Color.White, fontFamily = FontFamily.Monospace, textAlign = TextAlign.Center)
        if (controller != null) IdeWebView(controller, Modifier.fillMaxWidth().height(220.dp).alpha(0.3f), trackKeyboard = false)
        if (BuildConfig.DEBUG) Text("debug build", color = Color.White.copy(alpha = 0.4f), fontSize = 11.sp)
    }
}
