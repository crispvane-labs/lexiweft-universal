# Cross-Platform Compatibility Matrix (18+ Targets)

| Target Platform / Form Factor | Primary Delivery | Key Adaptations |
| :--- | :--- | :--- |
| **Chrome, Edge, Brave, Arc (Desktop)** | `dist/chromium-unpacked` / CWS ZIP | MV3 `activeTab` + `optional_host_permissions`, Port streaming, Gemini Nano + Free Gemini API fallback. |
| **Firefox (Desktop & Android)** | `dist/firefox-unpacked` / AMO ZIP | `browser.*` Promise adapter, Gecko MV3 manifest, AMO `data_collection_permissions`. |
| **Safari (macOS, iOS, iPadOS, visionOS)** | `apps/apple` + `dist/safari-unpacked` | Universal SwiftUI Universal Snippet Vault container app + Safari Web Extension via `xcrun safari-web-extension-converter`. |
| **macOS (Apple Silicon & Intel)** | WebExtensions + PWA | Zero arch-specific binaries; native dark/light theme & keyboard shortcuts. |
| **Windows (x64 & Windows on ARM64)** | WebExtensions + PWA | 100% pure ESM runs natively on ARM64 with zero emulation overhead. |
| **Linux (x64 & Linux ARM64)** | WebExtensions + PWA | Zero glibc native hosts; Flatpak browser compatible. |
| **ChromeOS** | Chromium Extension + PWA | Built-in Gemini Nano on Chromebook Plus + automatic Free Gemini API fallback. |
| **GoogleBook (AluminiumOS)** | Chromium Desktop Extension + Android APK + PWA | Desktop toolbar extensions menu + multi-window Kotlin companion app. |
| **Android (Phones & Tablets)** | `apps/android` (API 36) + Firefox Android + PWA | Zero `.so` native libs (automatic 16 KB page-size compliance), Share Sheet integration, `< 5 MB` AAB footprint. |
| **GMS-Free Android (GrapheneOS, LineageOS, /e/OS) & Fire OS** | Zero-GMS Android APK + Firefox/Cromite/Vanadium + PWA | Zero Google Play Services or Firebase SDKs; pure-WebView Share integration. |
| **Android Foldables** | Adaptive Android Companion + PWA | CSS `@media (horizontal-viewport-segments: 2)` dual-pane Original + Adapted split + `androidx.window:window`. |
| **Samsung DeX / Android Desktop Mode** | Resizable Kotlin App + Desktop PWA/Ext | `resizeableActivity="true"`, mouse & keyboard shortcuts. |
| **Android E-Ink Tablets (Boox, Bigme)** | E-Ink Profile (`data-ui-profile="eink"`) | `#000`/`#FFF` monochrome palette, `0ms` transitions, zero shadows/animations. |
| **Apple visionOS (Apple Vision Pro)** | `apps/apple` visionOS + Safari Ext | `>= 48–60pt` spatial targets, zero hover-only traps. |
| **Android XR (Headsets & Smart Glasses)** | `xr` & `xr-glasses` Profiles + Android App | Large spatial cards for headsets; **Smart Glasses Glance Mode** compressing blocks into 12–25 word bullets. |
| **HarmonyOS NEXT (5.0+)** | `apps/harmonyos` (ArkTS + ArkWeb) | Pure ArkWeb `<Web>` container + PIPL consent + offline Snippet Vault fallback. |
| **SteamOS / Gaming Handhelds (Steam Deck, Bazzite)** | Flatpak Firefox/Chrome + `handheld` PWA | `1280x800` layout + crisp high-contrast `:focus-visible` D-Pad rings. |
| **FreeBSD & OpenBSD Desktops** | `www/firefox` / Chromium WebExt + PWA | Zero Linux syscalls or systemd dependencies. |
