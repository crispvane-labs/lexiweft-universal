# Lexiweft Universal Android — R8 / ProGuard Rules (Zero-PII, Pure Kotlin + AndroidX)
-keep class app.lexiweft.universal.MainActivity { *; }
-keepclassmembers class * extends android.webkit.WebViewClient {
    public *;
}
-dontwarn androidx.window.**
