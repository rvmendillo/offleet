# Ads (Google AdMob)

ComputerCyantist earns from Google AdMob on iOS and Android:

- **Banner**: an anchored adaptive banner at the bottom of the browse tabs (Home, Practice, Learn, Listen, Me).
  There are no banners in the editor, tutorials, interviews or the audiobook player.
- **Interstitial**: at most one at a *natural break*, after you close a tutorial, the editor or a mock interview.
  It never shows in the first 2 minutes, never more than once every 4 minutes, only on every second break, and never
  while the app is speaking.
- **Consent first**: Google's User Messaging Platform (UMP) asks for consent where the law requires it (EEA, UK,
  Switzerland, US states). On iOS, App Tracking Transparency is asked after that. Ads only load once the SDK may
  request them. **Me → Privacy choices** appears for users who must be able to change their choice.

Until you add your own IDs, every build uses **Google's test IDs**. Test ads are labelled "Test Ad" and earn nothing.
That's what you want for development and for the closed test, because testers tapping real ads can get your AdMob
account flagged for invalid traffic.

## 1. Create the AdMob apps and ad units

1. Sign in at <https://admob.google.com> and finish the account setup (payments profile, tax info).
2. **Apps → Add app**, once for Android and once for iOS. Choose "No" for "Is the app listed on a supported app store?"
   until the store listing is live, then link it.
3. In each app, create two ad units:
   - **Banner** (it's shown as an anchored adaptive banner)
   - **Interstitial**
4. Note the **App ID** (`ca-app-pub-…~…`) and the two **ad unit IDs** (`ca-app-pub-…/…`) for each platform.
5. **Privacy & messaging**: create and **publish** a *European regulations* (GDPR) message and a
   *US state regulations* message for both apps. Without a published message the consent form can't show.

## 2. Put the IDs in the builds

The IDs aren't secret, but keeping them out of the repository lets the same code build test and production versions.

### GitHub Actions (recommended)

Repository → Settings → Secrets and variables → Actions → **New repository secret**:

| Secret | Example |
|---|---|
| `ADMOB_ANDROID_APP_ID` | `ca-app-pub-1234567890123456~1111111111` |
| `ADMOB_ANDROID_BANNER_ID` | `ca-app-pub-1234567890123456/2222222222` |
| `ADMOB_ANDROID_INTERSTITIAL_ID` | `ca-app-pub-1234567890123456/3333333333` |
| `ADMOB_IOS_APP_ID` | `ca-app-pub-1234567890123456~4444444444` |
| `ADMOB_IOS_BANNER_ID` | `ca-app-pub-1234567890123456/5555555555` |
| `ADMOB_IOS_INTERSTITIAL_ID` | `ca-app-pub-1234567890123456/6666666666` |

The *Android* workflow passes the Android IDs to Gradle. The *iOS IPA* workflow passes the iOS IDs to `xcodebuild`.
Builds without the secrets keep the test IDs.

**Closed test vs production.** Leave the secrets unset while the closed test runs, so testers see test ads. Add them
right before you build the version you promote to production.

### Local Android build

Put the IDs in `android/local.properties` (git-ignored) or `~/.gradle/gradle.properties`:

```properties
ccAdmobAppId=ca-app-pub-1234567890123456~1111111111
ccAdmobBannerId=ca-app-pub-1234567890123456/2222222222
ccAdmobInterstitialId=ca-app-pub-1234567890123456/3333333333
```

### Local iOS build

```sh
xcodebuild … ADMOB_APP_ID=ca-app-pub-…~… ADMOB_BANNER_ID=ca-app-pub-…/… ADMOB_INTERSTITIAL_ID=ca-app-pub-…/…
```

or change the three `ADMOB_*` settings in `project.yml`.

## 3. app-ads.txt

AdMob checks an `app-ads.txt` file on the developer website listed in your store listings. Without it, ad revenue
can drop sharply.

1. In AdMob, open **Apps → View all apps → app-ads.txt** and copy your line. It looks like this:
   ```
   google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0
   ```
2. Serve it at the **root** of your website's domain: `https://example.com/app-ads.txt`.
   A GitHub *project* page (`https://rvmendillo.github.io/offleet/`) is not the root. Use your own domain, or a
   `rvmendillo.github.io` user-site repository with `app-ads.txt` at its top level.
3. Enter that website in the Play Console (Store presence → Store settings → Website) and in App Store Connect
   (Marketing URL).

## 4. Check it works

- Debug builds and the CI emulator/simulator runs keep ads off for screenshots unless launched with `uiAds=1`.
- To see real ads on your own phone without risk, add it as a **test device** in AdMob (Settings → Test devices).
- Never tap your own live ads.

## Where the code is

| | Android | iOS |
|---|---|---|
| Consent, SDK start, interstitial rules | `android/app/src/main/java/com/computercyantist/app/ads/Ads.kt` | `Offleet/Services/AdsManager.swift` |
| Banner | `AdBanner()` in the same file | `AdBanner` in the same file |
| IDs | `android/app/build.gradle.kts` (BuildConfig + manifest placeholder) | `project.yml` (Info.plist keys) |
