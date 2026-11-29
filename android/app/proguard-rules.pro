# The IDE page calls into the app through this bridge.
-keepclassmembers class com.computercyantist.app.ui.ide.IdeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
# kotlinx.serialization ships its own rules; keep our serializable models' companions just in case of reflection.
-keepclassmembers @kotlinx.serialization.Serializable class com.computercyantist.app.** {
    *** Companion;
    kotlinx.serialization.KSerializer serializer(...);
}

# R8 full mode doesn't keep constructors for a bare "-keep class" rule. The ads SDK brings WorkManager, which builds
# its Room database and its workers by reflection: without these, minified builds crashed at launch with
# "Failed to create an instance of androidx.work.impl.WorkDatabase".
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keepclassmembers class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keepclassmembers class * extends androidx.work.InputMerger { public <init>(); }
