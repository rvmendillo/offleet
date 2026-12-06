import AppTrackingTransparency
import GoogleMobileAds
import SwiftUI
import UserMessagingPlatform

/// Google AdMob, done politely: consent (UMP) first, then the App Tracking Transparency prompt, then ads.
/// Banners sit at the bottom of browse screens; an interstitial may show at a natural break (after a
/// tutorial or an interview), at most once every few minutes, and never while you code, listen or talk.
/// Ad unit IDs come from Info.plist, filled from build settings (Google's test IDs unless production IDs
/// are passed to the build, see docs/ADS.md).
@MainActor
final class AdsManager: NSObject, ObservableObject, FullScreenContentDelegate {
    static let shared = AdsManager()

    @Published private(set) var canShowAds = false
    @Published private(set) var privacyOptionsRequired = false

    private var consentRequested = false
    private var sdkStarted = false
    private var interstitial: InterstitialAd?
    private var loadingInterstitial = false
    private var lastInterstitial = Date.distantPast
    private let launchedAt = Date()
    private var breaksSinceAd = 0

    /// Ads stay off for UI tests and screenshots unless `-uiAds 1` is passed.
    private var disabled: Bool { DebugLaunch.isActive && DebugLaunch.value("-uiAds") != "1" }

    // Debug builds always use Google's test units, so development never touches the live ones.
    #if DEBUG
    static var bannerUnitID: String { "ca-app-pub-3940256099942544/2435281174" }
    static var interstitialUnitID: String { "ca-app-pub-3940256099942544/4411468910" }
    #else
    static var bannerUnitID: String { info("CCAdBannerUnitID") ?? "ca-app-pub-3940256099942544/2435281174" }
    static var interstitialUnitID: String { info("CCAdInterstitialUnitID") ?? "ca-app-pub-3940256099942544/4411468910" }
    #endif
    private static func info(_ key: String) -> String? {
        guard let v = Bundle.main.object(forInfoDictionaryKey: key) as? String, v.hasPrefix("ca-app-pub-") else { return nil }
        return v
    }

    // MARK: consent → tracking → SDK

    /// Call once the user is past onboarding. Safe to call repeatedly.
    func start() {
        guard !disabled, !consentRequested else { return }
        consentRequested = true
        // consent given in an earlier session lets ads start right away
        startSDKIfAllowed()
        ConsentInformation.shared.requestConsentInfoUpdate(with: RequestParameters()) { [weak self] error in
            Task { @MainActor in
                guard let self else { return }
                if error != nil { self.startSDKIfAllowed(); return } // offline: keep any earlier consent
                ConsentForm.loadAndPresentIfRequired(from: nil) { _ in
                    Task { @MainActor in
                        self.privacyOptionsRequired = ConsentInformation.shared.privacyOptionsRequirementStatus == .required
                        await self.requestTrackingIfNeeded()
                        self.startSDKIfAllowed()
                    }
                }
            }
        }
    }

    private func requestTrackingIfNeeded() async {
        guard ATTrackingManager.trackingAuthorizationStatus == .notDetermined else { return }
        // the prompt is only shown while the app is active
        try? await Task.sleep(nanoseconds: 600_000_000)
        _ = await ATTrackingManager.requestTrackingAuthorization()
    }

    private func startSDKIfAllowed() {
        guard !disabled, ConsentInformation.shared.canRequestAds, !sdkStarted else { return }
        sdkStarted = true
        MobileAds.shared.start(completionHandler: nil)
        canShowAds = true
        loadInterstitial()
    }

    /// The "Privacy choices" entry required for users in regions with consent rules (GDPR).
    func showPrivacyOptions() {
        ConsentForm.presentPrivacyOptionsForm(from: nil) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.canShowAds = ConsentInformation.shared.canRequestAds && self.sdkStarted
            }
        }
    }

    // MARK: interstitials

    private func loadInterstitial() {
        guard canShowAds, interstitial == nil, !loadingInterstitial else { return }
        loadingInterstitial = true
        InterstitialAd.load(with: Self.interstitialUnitID, request: Request()) { [weak self] ad, _ in
            Task { @MainActor in
                guard let self else { return }
                self.loadingInterstitial = false
                self.interstitial = ad
                ad?.fullScreenContentDelegate = self
            }
        }
    }

    /// A natural break happened (a tutorial or interview ended). Shows an interstitial only when it won't
    /// interrupt: not in the first two minutes, at most once every four minutes, every second break.
    func naturalBreak() {
        guard canShowAds else { return }
        breaksSinceAd += 1
        guard breaksSinceAd >= 2,
              Date().timeIntervalSince(launchedAt) > 120,
              Date().timeIntervalSince(lastInterstitial) > 240,
              !SpeechEngine.shared.isSpeaking,
              let ad = interstitial,
              let root = Self.topViewController() else {
            loadInterstitial()
            return
        }
        lastInterstitial = Date()
        breaksSinceAd = 0
        interstitial = nil
        ad.present(from: root)
    }

    nonisolated func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        Task { @MainActor in self.loadInterstitial() }
    }

    nonisolated func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        Task { @MainActor in self.loadInterstitial() }
    }

    static func topViewController() -> UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
            ?? UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        var top = scene?.windows.first(where: \.isKeyWindow)?.rootViewController
        while let presented = top?.presentedViewController { top = presented }
        return top
    }
}

// MARK: - Banner

/// An anchored adaptive banner for the bottom of a screen; takes no space when ads can't be shown.
struct AdBanner: View {
    @ObservedObject private var ads = AdsManager.shared

    var body: some View {
        if ads.canShowAds {
            let width = Self.width
            let size = largeAnchoredAdaptiveBanner(width: width)
            BannerAdView(adSize: size)
                .frame(width: size.size.width, height: size.size.height)
                .frame(maxWidth: .infinity)
                .background(.bar)
                .accessibilityLabel("Advertisement")
        }
    }

    private static var width: CGFloat {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        return scene?.screen.bounds.width ?? 375
    }
}

private struct BannerAdView: UIViewRepresentable {
    let adSize: AdSize

    func makeUIView(context: Context) -> BannerView {
        let banner = BannerView(adSize: adSize)
        banner.adUnitID = AdsManager.bannerUnitID
        banner.rootViewController = AdsManager.topViewController()
        banner.load(Request())
        return banner
    }

    func updateUIView(_ banner: BannerView, context: Context) {
        if banner.rootViewController == nil { banner.rootViewController = AdsManager.topViewController() }
    }
}
