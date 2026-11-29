package com.computercyantist.app.ui.onboarding

import com.computercyantist.app.ui.common.LightSystemBars
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.CompareArrows
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.OndemandVideo
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.School
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.computercyantist.app.LocalApp
import com.computercyantist.app.speech.Presenter
import com.computercyantist.app.ui.presenter.PresenterView
import com.computercyantist.app.ui.theme.Brand
import com.computercyantist.app.ui.theme.BrandLockup
import com.computercyantist.app.ui.theme.LogoTile
import kotlinx.coroutines.launch

@Composable
fun OnboardingScreen() {
    LightSystemBars()
    val app = LocalApp.current
    val pager = rememberPagerState { 3 }
    val scope = rememberCoroutineScope()
    val presenterId by app.settings.presenterId.collectAsState()
    val language by app.settings.language.collectAsState()
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Brand.Ink, Brand.Navy, Brand.NavyLight)))) {
        Column(Modifier.fillMaxSize().safeDrawingPadding()) {
            HorizontalPager(pager, Modifier.weight(1f)) { page ->
                when (page) {
                    0 -> Column(Modifier.fillMaxSize().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(22.dp, Alignment.CenterVertically)) {
                        LogoTile(110.dp)
                        BrandLockup(fontSize = 46)
                        Text("Coding interview prep that works anywhere: on a plane, on the subway, with zero bars.", color = Color.White.copy(alpha = 0.85f), fontSize = 19.sp, textAlign = TextAlign.Center)
                    }
                    1 -> Column(Modifier.fillMaxSize().padding(28.dp), verticalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterVertically)) {
                        Feature(Icons.Filled.OndemandVideo, "Animated walkthroughs", "Every problem comes with a narrated, step-by-step animation of the real solution.", Brand.Amber)
                        Feature(Icons.AutoMirrored.Filled.CompareArrows, "Sliding Window & Two Pointers first", "Short, optimal Java and Python solutions, O(n) wherever possible.", Brand.Cyan)
                        Feature(Icons.Filled.Code, "A real code editor", "Autocomplete, live errors and tests that run on your phone, in Java and Python.", Color(0xFF8EB1FF))
                        Feature(Icons.Filled.RecordVoiceOver, "Spoken mock interviews", "Talk through your approach; the interviewer listens, nudges and scores you.", Color(0xFFF472B6))
                        Feature(Icons.Filled.Headphones, "Audiobook mode", "Listen to patterns, problems and reviewers with the screen off.", Brand.Mint)
                        Feature(Icons.Filled.School, "Bite-sized reviewers", "Computer science, AI, advanced math and calculus in condensed, spoken bites.", Brand.Amber)
                    }
                    else -> Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp, Alignment.CenterVertically)) {
                        Text("Pick your tutor", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Black)
                        PresenterView(Presenter.find(presenterId), 150.dp, owner = "onboarding", modifier = Modifier.border(3.dp, Color.White.copy(alpha = 0.3f), CircleShape))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Presenter.all.forEach { p ->
                                val bg = if (p.id == presenterId) Brand.gradient else Brush.linearGradient(listOf(Color.White.copy(alpha = 0.12f), Color.White.copy(alpha = 0.12f)))
                                Text(p.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp,
                                    modifier = Modifier.clip(CircleShape).background(bg)
                                        .clickable {
                                            app.settings.setPresenter(p.id)
                                            app.speech.speak("Hi, I'm ${p.name}! I'll explain every solution out loud, step by step.", "onboarding")
                                        }
                                        .padding(horizontal = 14.dp, vertical = 8.dp))
                            }
                        }
                        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(horizontal = 24.dp)) {
                            listOf("python" to "Python", "java" to "Java").forEachIndexed { i, (id, label) ->
                                SegmentedButton(selected = language == id, onClick = { app.settings.setLanguage(id) }, shape = SegmentedButtonDefaults.itemShape(i, 2)) { Text(label) }
                            }
                        }
                        Text("You can change both anytime in Me.", color = Color.White.copy(alpha = 0.6f), fontSize = 13.sp)
                    }
                }
            }
            Button(
                onClick = { if (pager.currentPage < 2) scope.launch { pager.animateScrollToPage(pager.currentPage + 1) } else { app.speech.stop("onboarding"); app.settings.setOnboarded(true) } },
                modifier = Modifier.fillMaxWidth().padding(24.dp).clip(RoundedCornerShape(16.dp)).background(Brand.gradient),
                colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
            ) {
                Text(if (pager.currentPage < 2) "Continue" else "Start learning", fontWeight = FontWeight.Bold, fontSize = 17.sp, modifier = Modifier.padding(vertical = 6.dp))
            }
        }
    }
}

@Composable
private fun Feature(icon: ImageVector, title: String, text: String, color: Color) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Icon(icon, null, tint = color, modifier = Modifier.size(30.dp))
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Text(text, color = Color.White.copy(alpha = 0.75f), fontSize = 14.sp)
        }
    }
}
