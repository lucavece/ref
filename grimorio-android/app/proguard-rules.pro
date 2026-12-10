# Keep JavascriptInterface bridge methods for Grimorio WebView
-keepclassmembers class com.grimorio.app.MainActivity$GrimorioAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
