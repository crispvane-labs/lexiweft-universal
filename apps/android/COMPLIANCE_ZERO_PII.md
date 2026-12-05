# Android Compliance, Size Limit & Zero-PII Checklist (Verified 5 December 2026)

- **Target API Level:** `compileSdk = 36`, `targetSdk = 36` (Android 16 — meets Google Play Store requirement effective 31 August 2026).
- **16 KB Memory Page Size Compliance:** Uses pure Kotlin + AndroidX only (**zero NDK/C/C++ `.so` native libraries**), automatically compliant ahead of the 1 February 2027 Google Play Store enforcement deadline.
- **AAB Size Budget:** Base module limit is **500 MB** compressed download (4 GB cumulative across modules + install-time packs). With R8 (`isMinifyEnabled = true`, `isShrinkResources = true`) and pure-web assets from `dist/web-pwa/`, the verified release `.aab` is `1,007,562` bytes with a Play compressed OTA download of `419,468–435,527` bytes (`npm run audit:android-size`, `bundletool 1.18.1`).
- **Zero-GMS / Open-Ecosystem Parity:** Contains zero Google Play Services (`com.google.android.gms`), zero Firebase SDKs, and zero Play Integrity traps — runs identically on **GrapheneOS**, **LineageOS**, **/e/OS**, **Amazon Fire OS**, **Samsung DeX**, **Boox/Bigme E-Ink**, **Foldables** (`androidx.window:window`), **Android XR**, and **GoogleBook (AluminiumOS)**.
- **Zero-PII Rule:** No personal developer names, emails, keys, or local paths are included in Gradle scripts, `AndroidManifest.xml`, Kotlin sources, or assets.
- **Hardened WebView:** `allowFileAccess = false`, `allowContentAccess = false`, `MIXED_CONTENT_NEVER_ALLOW`, served via `WebViewAssetLoader`.
- **Copy Assets Step Before Gradle Build:** Copy `../../dist/web-pwa/` into `app/src/main/assets/web-pwa/` before assembling `.aab` or `.apk`.
