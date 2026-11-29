# Publishing on Google Play (closed test with 14 testers, then production)

The Android app lives in `android/` (Kotlin + Jetpack Compose). It targets **Android 17 (API 37)** and runs on
**Android 7.0 (API 24) and newer**. Everything works offline except ads.

**Why 14 testers:** a personal Play developer account created after 13 November 2023 must run a **closed test with at
least 12 testers who stay opted in for 14 days in a row** before it can apply for production. 14 testers leaves room
for two people to drop out.

## 0. What you need

| | Where it comes from |
|---|---|
| Signed app bundle (`.aab`) | Delivered with this release, or the *Android* workflow artifact `ComputerCyantist-android` once the signing secrets are set (step 2) |
| Upload key (`computercyantist-upload.jks`) and its password | Delivered privately with this release. **Never commit it.** |
| Privacy policy URL | `docs/privacy.html` published (step 3) |
| Store text and graphics | `store/play-listing.md`, `store/play-icon-512.png`, `store/play-feature-graphic-1024x500.png`, `store/screenshots/phone/` |
| 14 Google accounts (Gmail or Workspace) | Your testers |

## 1. Create the app in Play Console

1. <https://play.google.com/console> → **Create app**.
   - App name: `ComputerCyantist: Coding Prep`
   - Default language: English (United States)
   - App or game: **App**. Free or paid: **Free**.
   - Accept the declarations.
2. Keep **Play App Signing** on (the default). Google holds the app signing key; you sign uploads with the upload key.

## 2. Signing in CI (optional, recommended)

So every push produces an upload-ready bundle, add these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `CC_UPLOAD_KEYSTORE_B64` | `base64 -w0 computercyantist-upload.jks` (macOS: `base64 -i computercyantist-upload.jks`) |
| `CC_UPLOAD_STORE_PASSWORD` | the keystore password |
| `CC_UPLOAD_KEY_PASSWORD` | the same password |
| `CC_UPLOAD_KEY_ALIAS` | `upload` |
| `CC_FEEDBACK_EMAIL` | optional: where **Me → Send feedback** sends email (otherwise it opens the Play listing) |

CI sets `versionCode` to 100 + the run number, so each bundle can be uploaded once. The delivered bundle is
`versionCode 1`, `versionName 1.0.0`.

Build locally instead:

```sh
cd web && npm ci && npm run build && cd ../android
CC_UPLOAD_KEYSTORE=/path/to/computercyantist-upload.jks \
CC_UPLOAD_STORE_PASSWORD=… CC_UPLOAD_KEY_PASSWORD=… CC_UPLOAD_KEY_ALIAS=upload \
CC_VERSION_CODE=2 ./gradlew :app:bundleRelease
# → android/app/build/outputs/bundle/release/app-release.aab
```

If you lose the upload key, Play Console → *Test and release → App integrity* lets you request an upload key reset.

## 3. Publish the privacy policy

Play needs a public URL. With GitHub Pages:

1. Repository → Settings → **Pages** → Source: *Deploy from a branch* → branch `main` (or this branch), folder `/docs`.
2. After a minute the policy is at `https://rvmendillo.github.io/offleet/privacy.html`.

Any other static host works too.

## 4. App content (Policy → App content)

Answer every item before the first review:

| Item | Answer |
|---|---|
| Privacy policy | The URL from step 3 |
| App access | All functionality is available without special access (no sign-in) |
| Ads | **Yes, my app contains ads** |
| Content rating | Start the IARC questionnaire → category **Reference, News, or Educational** → *No* to violence, sexual content, language, controlled substances, gambling; users can't interact or share content; no location sharing; no digital purchases. Expected result: Everyone / PEGI 3 |
| Target audience | **18 and over** (and "not designed for children"). The app is career prep; this also keeps it outside the Families policy |
| News app | No |
| Government app | No |
| Financial features | None |
| Health | None |
| Advertising ID | **Yes**, used for **Advertising or marketing** (the Google Mobile Ads SDK declares the `AD_ID` permission) |
| Foreground service permissions | `FOREGROUND_SERVICE_MEDIA_PLAYBACK`: **Media playback**, "Audiobook mode keeps reading chapters aloud with the screen off and shows media controls in the notification and on the lock screen." Play may ask for a short video: record Listen → a book → Play → lock the screen |
| Data safety | See below |

### Data safety form

*Does your app collect or share any of the required user data types?* **Yes** (through the Google Mobile Ads SDK).
*Is all of the user data collected by your app encrypted in transit?* **Yes**.
*Do you provide a way for users to request that their data is deleted?* Choose the option that fits: the app holds no
data on servers; data stays on the device and is removed by **Me → Reset all progress** or by uninstalling.

| Data type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Location → Approximate location (from IP, by AdMob) | Yes | Yes | No | Advertising or marketing; Fraud prevention, security and compliance |
| Device or other IDs (advertising ID, app set ID) | Yes | Yes | No | Advertising or marketing; Analytics; Fraud prevention, security and compliance |
| App activity → App interactions (ad views and taps) | Yes | Yes | No | Advertising or marketing; Analytics |
| App info and performance → Crash logs, Diagnostics (ad SDK) | Yes | Yes | No | Analytics; Fraud prevention, security and compliance |
| Audio → Voice or sound recordings | Yes, **processed ephemerally** | No | **Yes** (only if you use voice in mock interviews) | App functionality |

Google publishes the Mobile Ads SDK's own disclosure; check it once before you submit in case it changed:
<https://developers.google.com/admob/android/privacy/play-data-disclosure>.

## 5. Store listing (Grow users → Store presence → Main store listing)

Copy the texts from `store/play-listing.md` and upload:

- App icon: `store/play-icon-512.png`
- Feature graphic: `store/play-feature-graphic-1024x500.png`
- Phone screenshots: 4 to 8 from `store/screenshots/phone/`

Category: **Education**. Add a contact email. Website: the site with your `app-ads.txt` (see `docs/ADS.md`).

## 6. Closed test with 14 testers

1. **Test and release → Testing → Closed testing → Create track** (or use the default *Closed testing - Alpha*).
2. **Testers** tab → *Create email list* → name it "ComputerCyantist testers" → paste the 14 Gmail addresses
   (comma-separated) → Save. Tick the list for this track.
3. Set the **feedback URL or email** testers will see.
4. **Countries/regions**: add the countries your testers are in.
5. **Create new release** → upload `ComputerCyantist-1.0.0.aab` → release name `1.0.0 (1)` → paste the release notes
   from `store/play-listing.md` → **Next → Save → Send for review** (Publishing overview → *Send changes for review*).
   The first review usually takes from a few hours to a few days.
6. Once approved, copy the **opt-in link** from the Testers tab and send it with the invitation below.
7. Each tester opens the link **signed in with the invited Google account**, taps *Become a tester*, then installs from
   the Play Store link on that page. Installing the app isn't enough: they must stay **opted in**.
8. Keep **at least 12** testers opted in for **14 consecutive days**. Check the count in Closed testing → Testers.
   Encourage testers to open the app on several days; Google asks about tester engagement when you apply.
9. Push fixes as new releases on the same track (higher `versionCode`); testers get them as normal updates.
10. After the 14 days: **Dashboard → Apply for production**. Answer the questions about the test (how you recruited
    testers, what feedback you got, what you changed). Approval usually takes up to 7 days.
11. Production: add your real AdMob IDs (docs/ADS.md), build a new bundle, and create a production release (a staged
    rollout of 20 % is a good start).

### Invitation to send testers

> Hi! I'm testing my Android app **ComputerCyantist**, offline coding-interview prep with animated walkthroughs, a code
> editor and spoken mock interviews. Google requires 14 days of testing before it can go public, so I'd love your help:
>
> 1. Open this link on your Android phone, signed in with **this Gmail address**: `<opt-in link>`
> 2. Tap **Become a tester**, then **Download it on Google Play**.
> 3. Please keep the app installed and stay in the test for **14 days**. Opening it every few days helps a lot.
>
> Try a walkthrough, solve a problem in the editor, and do one mock interview. Send feedback from **Me → Send feedback**
> or reply to this message. Thank you!

### What testers should try (and report)

- Onboarding, then a tutorial at different speeds, with captions on and off.
- The editor in Java and Python: autocomplete, Run, Submit, a wrong answer, an infinite loop (it should stop with a time
  limit), switching apps and coming back.
- A spoken mock interview: allow the microphone, ask a question, explain an approach, code, state the complexity.
  Also try denying the microphone and typing.
- An audiobook with the screen off: lock-screen and notification controls, Bluetooth headphones.
- Dark mode, a large font size (Settings → Display), rotating the phone, a tablet if available.
- Older phones (Android 7 to 9): if the editor says Android System WebView must be updated, update it from Play.

## 7. Before every upload

- `versionCode` higher than any uploaded build (CI does this automatically).
- The *Android* workflow is green: unit tests, lint, the API 35 emulator self-test (every reference solution through
  the in-app engines) and the API 24 smoke run.
- Production builds only: real AdMob IDs are set and `app-ads.txt` is live.
