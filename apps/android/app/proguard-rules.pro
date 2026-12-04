# PlainPage Universal Android — R8 / ProGuard Rules (Zero-PII, Pure Kotlin + AndroidX)
-keep class app.plainpage.universal.MainActivity { *; }
-keepclassmembers class * extends android.webkit.WebViewClient {
    public *;
}
-dontwarn androidx.window.**
