import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// Values from the environment (CI secrets) or ~/.gradle/gradle.properties / android/local.properties.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun setting(name: String, env: String): String? =
    System.getenv(env)?.takeIf { it.isNotBlank() }
        ?: (project.findProperty(name) as String?)?.takeIf { it.isNotBlank() }
        ?: localProps.getProperty(name)?.takeIf { it.isNotBlank() }

// AdMob: Google's test IDs unless production IDs are provided (see docs/ADS.md).
val admobAppId = setting("ccAdmobAppId", "ADMOB_ANDROID_APP_ID") ?: "ca-app-pub-3940256099942544~3347511713"
val admobBannerId = setting("ccAdmobBannerId", "ADMOB_ANDROID_BANNER_ID") ?: "ca-app-pub-3940256099942544/9214589741"
val admobInterstitialId = setting("ccAdmobInterstitialId", "ADMOB_ANDROID_INTERSTITIAL_ID") ?: "ca-app-pub-3940256099942544/1033173712"
val feedbackEmail = setting("ccFeedbackEmail", "CC_FEEDBACK_EMAIL") ?: ""
val privacyUrl = setting("ccPrivacyUrl", "CC_PRIVACY_URL") ?: "https://rvmendillo.github.io/offleet/privacy.html"
val uploadKeystore = setting("ccUploadKeystore", "CC_UPLOAD_KEYSTORE")

android {
    namespace = "com.computercyantist.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.computercyantist.app"
        minSdk = 24
        targetSdk = 37
        versionCode = (setting("ccVersionCode", "CC_VERSION_CODE") ?: "1").toInt()
        versionName = setting("ccVersionName", "CC_VERSION_NAME") ?: "1.0.0"
        manifestPlaceholders["admobAppId"] = admobAppId
        buildConfigField("String", "ADMOB_BANNER_ID", "\"$admobBannerId\"")
        buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\"$admobInterstitialId\"")
        buildConfigField("String", "FEEDBACK_EMAIL", "\"$feedbackEmail\"")
        buildConfigField("String", "PRIVACY_URL", "\"$privacyUrl\"")
        // CI launch extras (open a screen, run the self-test): off in the Play build
        buildConfigField("Boolean", "TEST_HOOKS", "false")
    }

    signingConfigs {
        if (uploadKeystore != null) {
            create("upload") {
                storeFile = file(uploadKeystore)
                storePassword = setting("ccUploadStorePassword", "CC_UPLOAD_STORE_PASSWORD")
                keyAlias = setting("ccUploadKeyAlias", "CC_UPLOAD_KEY_ALIAS") ?: "upload"
                keyPassword = setting("ccUploadKeyPassword", "CC_UPLOAD_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (uploadKeystore != null) signingConfig = signingConfigs.getByName("upload")
        }
        debug {
            applicationIdSuffix = ".debug"
            buildConfigField("Boolean", "TEST_HOOKS", "true")
        }
        // the release code (R8-minified, resources shrunk) signed with the debug key, for testing on emulators
        create("staging") {
            initWith(getByName("release"))
            applicationIdSuffix = ".staging"
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += listOf("release")
            buildConfigField("Boolean", "TEST_HOOKS", "true")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    // java.time and other Java 8+ APIs on Android 7.x
    compileOptions {
        isCoreLibraryDesugaringEnabled = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    // the WebAssembly runtime and stdlib are already compressed; keep them stored so the WebView can stream them
    androidResources {
        noCompress += listOf("wasm", "zip")
    }

    packaging {
        resources.excludes += listOf("/META-INF/{AL2.0,LGPL2.1}", "/META-INF/versions/9/OSGI-INF/MANIFEST.MF")
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = true
        disable += listOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion", "ObsoleteLintCustomCheck")
    }
}

// The content bundle and the IDE come from the shared sources (Offleet/Resources/Content, web/dist).
abstract class SyncSharedAssets : DefaultTask() {
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val content: DirectoryProperty
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) @get:Optional abstract val web: DirectoryProperty
    @get:OutputDirectory abstract val outputDir: DirectoryProperty
    @get:Inject abstract val fs: FileSystemOperations

    @TaskAction
    fun sync() {
        val webDir = web.orNull?.asFile
        if (webDir == null || !File(webDir, "index.html").exists()) {
            throw GradleException("The IDE bundle is missing: run `cd web && npm ci && npm run build` first.")
        }
        fs.sync {
            from(content) { into("content") }
            from(webDir) { into("web") }
            into(outputDir)
        }
    }
}

val syncSharedAssets = tasks.register<SyncSharedAssets>("syncSharedAssets") {
    content.set(rootProject.layout.projectDirectory.dir("../Offleet/Resources/Content"))
    val webDist = rootProject.layout.projectDirectory.dir("../web/dist")
    if (webDist.asFile.exists()) web.set(webDist)
    outputDir.set(layout.buildDirectory.dir("generated/sharedAssets"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(syncSharedAssets, SyncSharedAssets::outputDir)
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.09.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    debugImplementation("androidx.compose.ui:ui-tooling")
    implementation("androidx.compose.ui:ui-tooling-preview")

    implementation("androidx.core:core-ktx:1.19.0")
    implementation("androidx.core:core-splashscreen:1.2.0")
    implementation("androidx.activity:activity-compose:1.12.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.0")
    implementation("androidx.navigation:navigation-compose:2.10.1")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.media3:media3-session:1.11.0")
    implementation("androidx.media3:media3-common:1.11.0")

    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    implementation("com.google.android.gms:play-services-ads:25.5.0")
    implementation("com.google.android.ump:user-messaging-platform:4.0.0")
    // The ads SDK asks for WorkManager 2.7 and Room 2.2, whose keep rules predate R8 full mode: use current ones
    implementation("androidx.work:work-runtime:2.11.2")

    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")

    testImplementation("junit:junit:4.13.2")
}
