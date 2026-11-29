package com.computercyantist.app.ads

import android.app.Activity
import android.app.Application
import android.os.SystemClock
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.computercyantist.app.BuildConfig
import com.computercyantist.app.CCApplication
import com.computercyantist.app.LocalApp
import com.computercyantist.app.ui.DebugLaunch
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Google AdMob, done politely: consent (Google's User Messaging Platform) first, then ads.
 * Banners sit at the bottom of the browse tabs; an interstitial may show at a natural break (after a tutorial,
 * the editor or an interview), at most once every few minutes, and never while you code, listen or talk.
 * Ad unit IDs come from BuildConfig: Google's test IDs unless production IDs are passed to the build (docs/ADS.md).
 */
class AdsManager(private val app: Application) {
    private val _canShowAds = MutableStateFlow(false)
    val canShowAds: StateFlow<Boolean> = _canShowAds.asStateFlow()
    private val _privacyOptionsRequired = MutableStateFlow(false)
    val privacyOptionsRequired: StateFlow<Boolean> = _privacyOptionsRequired.asStateFlow()

    private val consent: ConsentInformation by lazy { UserMessagingPlatform.getConsentInformation(app) }
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var consentRequested = false
    private val sdkStarted = AtomicBoolean(false)
    private var interstitial: InterstitialAd? = null
    private var loadingInterstitial = false
    private var lastInterstitial = 0L
    private val launchedAt = SystemClock.elapsedRealtime()
    private var breaksSinceAd = 0

    /** Ads stay off for CI screenshots and the self-test unless the launch passes uiAds=1. */
    private val disabled: Boolean get() = DebugLaunch.active && DebugLaunch.ads != "1"

    // ------------------------------------------------------------------ consent → SDK

    /** Call once the user is past onboarding. Safe to call repeatedly. */
    fun start(activity: Activity) {
        if (disabled || consentRequested) return
        consentRequested = true
        // consent given in an earlier session lets ads start right away
        startSdkIfAllowed()
        val params = ConsentRequestParameters.Builder().build()
        consent.requestConsentInfoUpdate(
            activity, params,
            {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { error ->
                    if (error != null) Log.w(TAG, "consent form: ${error.message}")
                    _privacyOptionsRequired.value =
                        consent.privacyOptionsRequirementStatus == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
                    startSdkIfAllowed()
                }
            },
            { error ->
                // offline or misconfigured: keep any consent from an earlier session
                Log.w(TAG, "consent info: ${error.message}")
                startSdkIfAllowed()
            },
        )
    }

    private fun startSdkIfAllowed() {
        if (disabled || !consent.canRequestAds() || !sdkStarted.compareAndSet(false, true)) return
        // Google recommends initializing off the main thread
        CoroutineScope(Dispatchers.IO).launch {
            MobileAds.initialize(app) {
                scope.launch {
                    _canShowAds.value = true
                    loadInterstitial()
                }
            }
        }
    }

    /** The "Privacy choices" entry required for users in regions with consent rules (GDPR). */
    fun showPrivacyOptions(activity: Activity) {
        UserMessagingPlatform.showPrivacyOptionsForm(activity) { error ->
            if (error != null) Log.w(TAG, "privacy options: ${error.message}")
            _canShowAds.value = consent.canRequestAds() && sdkStarted.get()
            if (!_canShowAds.value) interstitial = null
        }
    }

    // ------------------------------------------------------------------ interstitials

    private fun loadInterstitial() {
        if (!_canShowAds.value || interstitial != null || loadingInterstitial) return
        loadingInterstitial = true
        InterstitialAd.load(app, BuildConfig.ADMOB_INTERSTITIAL_ID, AdRequest.Builder().build(), object : InterstitialAdLoadCallback() {
            override fun onAdLoaded(ad: InterstitialAd) {
                loadingInterstitial = false
                interstitial = ad
                ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                    override fun onAdDismissedFullScreenContent() { loadInterstitial() }
                    override fun onAdFailedToShowFullScreenContent(error: AdError) { loadInterstitial() }
                }
            }

            override fun onAdFailedToLoad(error: LoadAdError) {
                loadingInterstitial = false
                Log.i(TAG, "interstitial not loaded: ${error.message}")
            }
        })
    }

    /**
     * A natural break happened (a tutorial, the editor or an interview closed). Shows an interstitial only when it
     * won't interrupt: not in the first two minutes, at most once every four minutes, every second break.
     */
    fun naturalBreak(activity: Activity) {
        if (!_canShowAds.value) return
        breaksSinceAd += 1
        val now = SystemClock.elapsedRealtime()
        val ad = interstitial
        val speaking = (app as? CCApplication)?.speech?.speaking?.value == true
        if (breaksSinceAd < 2 || now - launchedAt < 120_000 || (lastInterstitial != 0L && now - lastInterstitial < 240_000) ||
            speaking || ad == null || activity.isFinishing
        ) {
            loadInterstitial()
            return
        }
        lastInterstitial = now
        breaksSinceAd = 0
        interstitial = null
        ad.show(activity)
    }

    private companion object {
        const val TAG = "CC-Ads"
    }
}

/** An anchored adaptive banner for the bottom of a screen; takes no space when ads can't be shown. */
@Composable
fun AdBanner(modifier: Modifier = Modifier) {
    val app = LocalApp.current
    val canShow by app.ads.canShowAds.collectAsState()
    if (!canShow) return
    val context = LocalContext.current
    val density = LocalDensity.current
    val width = with(density) { LocalWindowInfo.current.containerSize.width.toDp().value.toInt() }.coerceAtLeast(320)
    key(width) {
        val size = remember(width) { AdSize.getLargeAnchoredAdaptiveBannerAdSize(context, width) }
        val lifecycle = LocalLifecycleOwner.current.lifecycle
        val view = remember(width) {
            AdView(context).apply {
                setAdSize(size)
                adUnitId = BuildConfig.ADMOB_BANNER_ID
                loadAd(AdRequest.Builder().build())
            }
        }
        DisposableEffect(view, lifecycle) {
            val observer = LifecycleEventObserver { _, event ->
                when (event) {
                    Lifecycle.Event.ON_RESUME -> view.resume()
                    Lifecycle.Event.ON_PAUSE -> view.pause()
                    else -> {}
                }
            }
            lifecycle.addObserver(observer)
            onDispose {
                lifecycle.removeObserver(observer)
                view.destroy()
            }
        }
        Box(modifier.fillMaxWidth().height(size.height.dp).background(MaterialTheme.colorScheme.surfaceContainer).semantics { contentDescription = "Advertisement" },
            contentAlignment = Alignment.Center) {
            AndroidView(factory = { view.also { (it.parent as? android.view.ViewGroup)?.removeView(it) } })
        }
    }
}
