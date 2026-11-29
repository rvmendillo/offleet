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
