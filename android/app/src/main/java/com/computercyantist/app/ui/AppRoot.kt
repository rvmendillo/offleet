package com.computercyantist.app.ui

import com.computercyantist.app.ui.common.LightSystemBars
import android.app.Activity
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.School
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.computercyantist.app.BuildConfig
import com.computercyantist.app.LocalApp
import com.computercyantist.app.ads.AdBanner
import com.computercyantist.app.data.LoadedContent
import com.computercyantist.app.data.book
import com.computercyantist.app.ui.home.CareerPathScreen
import com.computercyantist.app.ui.home.HomeScreen
import com.computercyantist.app.ui.home.PatternQuizScreen
import com.computercyantist.app.ui.home.TrackScreen
import com.computercyantist.app.ui.ide.IdeScreen
import com.computercyantist.app.ui.ide.SelfTestScreen
import com.computercyantist.app.ui.interview.InterviewScreen
import com.computercyantist.app.ui.learn.BiteScreen
import com.computercyantist.app.ui.learn.FlashcardsScreen
import com.computercyantist.app.ui.learn.LearnScreen
import com.computercyantist.app.ui.learn.QuizScreen
import com.computercyantist.app.ui.learn.ReviewQueueScreen
import com.computercyantist.app.ui.learn.SubjectScreen
import com.computercyantist.app.ui.listen.BookScreen
import com.computercyantist.app.ui.listen.ListenScreen
import com.computercyantist.app.ui.listen.MiniPlayerBar
import com.computercyantist.app.ui.listen.NowPlayingScreen
import com.computercyantist.app.ui.me.MeScreen
import com.computercyantist.app.ui.mock.MockInterviewScreen
import com.computercyantist.app.ui.onboarding.OnboardingScreen
import com.computercyantist.app.ui.practice.PracticeScreen
import com.computercyantist.app.ui.practice.ProblemScreen
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.BrandLockup
import com.computercyantist.app.ui.theme.LogoMark
import com.computercyantist.app.ui.tutorial.TutorialScreen

/** Routes, shared by the screens. */
object Routes {
    const val HOME = "home"
    const val PRACTICE = "practice"
    const val LEARN = "learn"
    const val LISTEN = "listen"
    const val ME = "me"
    val tabs = setOf(HOME, PRACTICE, LEARN, LISTEN, ME)

    fun problem(id: String) = "problem/$id"
    fun track(id: String) = "track/$id"
    fun subject(id: String) = "subject/$id"
    fun bite(id: String) = "bite/$id"
    fun book(id: String) = "book/$id"
    fun quiz(id: String) = "quiz/$id"
    fun flashcards(id: String) = "flashcards/$id"
    fun path(id: String) = "path/$id"
    fun mock(focus: String) = "mock/$focus"
    fun tutorial(problem: String, approach: String) = "tutorial/$problem/$approach"
    fun ide(problem: String, lang: String) = "ide?problem=$problem&lang=$lang"
    fun playground(lang: String) = "ide?problem=&lang=$lang"
    fun interview(problem: String, lang: String) = "interview/$problem?lang=$lang"
    const val PATTERN_QUIZ = "patternQuiz"
    const val REVIEW = "review"
    const val NOW_PLAYING = "nowplaying"
    const val SELF_TEST = "selftest"
}

/**
 * Values CI passes to open a screen directly (screenshots, the on-device self-test), e.g.
 * `adb shell am start -n <pkg>/com.computercyantist.app.MainActivity --es uiScreen ide --es uiProblem pair-sum-sorted`.
 * Only debug and staging builds listen to them; the Play build ignores them.
 */
object DebugLaunch {
    var screen: String? = null
    var problem: String? = null
    var frame: Int? = null
    var lang: String? = null
    var ads: String? = null
    var path: String? = null
    var bite: String? = null
    var book: String? = null
    var dark: Boolean = false
    private var read = false
    fun read(activity: Activity) {
        if (read || !BuildConfig.TEST_HOOKS) return
        read = true
        val i = activity.intent ?: return
        screen = i.getStringExtra("uiScreen")
        problem = i.getStringExtra("uiProblem")
        frame = i.getStringExtra("uiFrame")?.toIntOrNull()
        lang = i.getStringExtra("uiLang")
        ads = i.getStringExtra("uiAds")
        path = i.getStringExtra("uiPath")
        bite = i.getStringExtra("uiBite")
        book = i.getStringExtra("uiBook")
        dark = i.getStringExtra("uiDark") == "1"
    }
    val active: Boolean get() = screen != null
}

@Composable
fun AppRoot(activity: Activity) {
    val app = LocalApp.current
    val content by app.content.content.collectAsState()
    val error by app.content.error.collectAsState()
    val onboarded by app.settings.hasOnboarded.collectAsState()
    LaunchedEffect(Unit) {
        DebugLaunch.read(activity)
        DebugLaunch.lang?.let { app.settings.setLanguage(it) }
        if (DebugLaunch.active && DebugLaunch.screen != "onboarding") app.settings.setOnboarded(true)
        app.content.load()
    }
    val c = content
    when {
        c == null -> Splash(error)
        !onboarded -> OnboardingScreen()
        else -> {
            LaunchedEffect(Unit) { app.ads.start(activity) }
            MainNav(c, activity)
        }
    }
}

@Composable
private fun Splash(error: String?) {
    LightSystemBars()
    Box(Modifier.fillMaxSize().background(Brand.Navy), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
            LogoMark(120.dp)
            BrandLockup(fontSize = 42)
            if (error != null) Text(error, color = Color(0xFFFF8A80), textAlign = TextAlign.Center, modifier = Modifier.padding(24.dp))
            else CircularProgressIndicator(color = Color.White)
        }
    }
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab(Routes.HOME, "Home", Icons.Filled.Home),
    Tab(Routes.PRACTICE, "Practice", Icons.Filled.Code),
    Tab(Routes.LEARN, "Learn", Icons.Filled.School),
    Tab(Routes.LISTEN, "Listen", Icons.Filled.Headphones),
    Tab(Routes.ME, "Me", Icons.Filled.Person),
)

@Composable
private fun MainNav(content: LoadedContent, activity: Activity) {
    val app = LocalApp.current
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val onTab = route in Routes.tabs
    LaunchedEffect(Unit) {
        val p = DebugLaunch.problem
        when (DebugLaunch.screen) {
            "practice" -> nav.navigateTab(Routes.PRACTICE)
            "learn" -> nav.navigateTab(Routes.LEARN)
            "listen" -> nav.navigateTab(Routes.LISTEN)
            "me" -> nav.navigateTab(Routes.ME)
            "problem" -> if (p != null) nav.navigate(Routes.problem(p))
            "tutorial" -> if (p != null) nav.navigate(Routes.tutorial(p, "a1"))
            "ide" -> if (p != null) nav.navigate(Routes.ide(p, DebugLaunch.lang ?: "java"))
            "interview" -> if (p != null) nav.navigate(Routes.interview(p, DebugLaunch.lang ?: "python"))
            "playground" -> nav.navigate(Routes.playground("java"))
            "path" -> nav.navigate(Routes.path(DebugLaunch.path ?: "ai-engineer"))
            "bite" -> DebugLaunch.bite?.let { nav.navigate(Routes.bite(it)) }
            "patternQuiz" -> nav.navigate(Routes.PATTERN_QUIZ)
            "mock" -> nav.navigate(Routes.mock("any"))
            "review" -> nav.navigate(Routes.REVIEW)
            "nowplaying" -> {
                DebugLaunch.book?.let { id -> content.book(id)?.let { app.audiobook.open(it, autoplay = false) } }
                nav.navigate(Routes.NOW_PLAYING)
            }
            "selftest" -> nav.navigate(Routes.SELF_TEST)
        }
    }
    Scaffold(
        contentWindowInsets = WindowInsets(0),
        bottomBar = {
            if (onTab) {
                Column {
                    MiniPlayerBar(onOpen = { nav.navigate(Routes.NOW_PLAYING) })
                    AdBanner()
                    NavigationBar {
                        tabs.forEach { t ->
                            NavigationBarItem(
                                selected = route == t.route,
                                onClick = { nav.navigateTab(t.route) },
                                icon = { Icon(t.icon, contentDescription = null) },
                                label = { Text(t.label) },
                            )
                        }
                    }
                }
            }
        },
    ) { padding ->
        NavHost(
            nav, startDestination = Routes.HOME, modifier = Modifier.padding(padding),
            enterTransition = { fadeIn() }, exitTransition = { fadeOut() },
        ) {
            composable(Routes.HOME) { HomeScreen(nav) }
            composable(Routes.PRACTICE) { PracticeScreen(nav) }
            composable(Routes.LEARN) { LearnScreen(nav) }
            composable(Routes.LISTEN) { ListenScreen(nav) }
            composable(Routes.ME) { MeScreen(nav) }
            composable("problem/{id}") { ProblemScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("track/{id}") { TrackScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("subject/{id}") { SubjectScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("bite/{id}") { BiteScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("book/{id}") { BookScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("quiz/{id}") { QuizScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("flashcards/{id}") { FlashcardsScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("path/{id}") { CareerPathScreen(nav, it.arguments?.getString("id").orEmpty()) }
            composable("mock/{focus}") { MockInterviewScreen(nav, it.arguments?.getString("focus") ?: "any") }
            composable(Routes.PATTERN_QUIZ) { PatternQuizScreen(nav) }
            composable(Routes.REVIEW) { ReviewQueueScreen(nav) }
            composable(Routes.NOW_PLAYING) { NowPlayingScreen(nav) }
            composable(Routes.SELF_TEST) { SelfTestScreen() }
            composable("tutorial/{problem}/{approach}") {
                TutorialScreen(nav, it.arguments?.getString("problem").orEmpty(), it.arguments?.getString("approach").orEmpty())
            }
            composable(
                "ide?problem={problem}&lang={lang}",
                arguments = listOf(
                    navArgument("problem") { type = NavType.StringType; defaultValue = "" },
                    navArgument("lang") { type = NavType.StringType; defaultValue = "java" },
                ),
            ) {
                IdeScreen(nav, it.arguments?.getString("problem").orEmpty().ifEmpty { null }, it.arguments?.getString("lang") ?: "java")
            }
            composable(
                "interview/{problem}?lang={lang}",
                arguments = listOf(navArgument("lang") { type = NavType.StringType; defaultValue = "python" }),
            ) {
                InterviewScreen(nav, it.arguments?.getString("problem").orEmpty(), it.arguments?.getString("lang") ?: "python")
            }
        }
    }
}

fun NavHostController.navigateTab(route: String) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
