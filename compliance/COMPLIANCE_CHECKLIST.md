# PlainPage Universal — Compliance & Release Audit Checklist (Verified 4 December 2026)

- **Audit Date:** 4 December 2026
- **Maintainer:** PlainPage Universal Contributors (100% Zero-PII Repository & Build Archives)

## 1. Chrome Web Store & Manifest V3 Gate
- [x] **Package Size Cap:** Verified `2 GB` upload maximum; `dist/plainpage-chromium-0.1.0.zip` stays `< 100 KB`.
- [x] **Manifest V3 Hygiene:** Comment-free `manifest.json` at archive root; `description` ≤ `132` characters; omitted deprecated `"author"` key; Safari manifest removes unsupported `persistent` and `open_in_tab` keys.
- [x] **Zero Remotely Hosted Code:** 100% bundled vanilla ESM/IIFE JavaScript; zero dynamic code evaluation (`eval`, `new Function`) or unsafe HTML sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`).
- [x] **Least-Privilege Permissions:** `activeTab`, `scripting`, `storage`, plus per-origin `optional_host_permissions` (`incognito: "split"`).
- [x] **Alphabet & Google Brand / Trademark Compliance:** Independent lead name (`PlainPage — Adaptive Reader for Gemini™`) with explicit non-affiliation notice covering Alphabet Inc., Google LLC, Antigravity™, Gemini™, AdSense™, Google Ads™, Blogger™, YouTube™, and YouTube Studio™.
- [x] **Prominent In-App Disclosure:** Interactive consent checkbox required before first cloud Gemini API request, clearly disclosing direct browser-to-Google routing (`x-goog-api-key` header only) and free-tier data terms vs. 100% local Gemini Nano mode.

## 2. Google Play Store & Cross-Platform Ecosystem Gate
- [x] **Target API Level:** `compileSdk = 36`, `targetSdk = 36`, AGP `8.9.1`, `android.useAndroidX=true`, R8 shrinking + `proguard-rules.pro`, AppCompat DayNight theme (Android 16 requirement effective 31 August 2026).
- [x] **16 KB Memory Page Size Compliance:** Pure Kotlin + AndroidX (`apps/android/`) with `0` native C/C++ `.so` libraries (automatically compliant ahead of 1 February 2027 enforcement).
- [x] **AAB Base Limit:** Projected `< 5 MB` (base module cap `500 MB` compressed; mobile-data warning `200 MB`).
- [x] **Zero-GMS Android & Fire OS Compatibility:** Zero Google Play Services (`com.google.android.gms`) or Firebase SDKs (`GrapheneOS`, `LineageOS`, `/e/OS`, `Amazon Fire OS`, `F-Droid`).
- [x] **Apple / Mozilla / HarmonyOS / BSD / Handhelds:** Scrubbed Xcode project (`apps/apple/convert-safari-extension.sh` strips template PII & EXIF), AMO `data_collection_permissions: { required: ["none"] }`, HarmonyOS NEXT ArkWeb + PIPL notice (`apps/harmonyos`), and pure-web PWA (`apps/web-pwa`).

## 3. Alphabet Ecosystem, Safety, Legal & Strict Zero-PII Gate
- [x] **4-Layer Non-Overridable Hard Safety Guard:** Permanently blocks global & Australian banking, dark web (`.onion`/`.i2p`/gateways), offline SHA-256 threat hashes, active password/payment/OTP/checkout DOM forms, and sensitive Alphabet creator/publisher/ad/key consoles (`studio.youtube.com`, `adsense.google.com`, `admob.google.com`, `admanager.google.com`, `ads.google.com`, `blogger.com`, `draft.blogger.com`, `aistudio.google.com`, `play.google.com`, `pay.google.com`, `wallet.google.com`, `payments.google.com`, `accounts.google.com`, `mail.google.com`, `console.cloud.google.com`, `console.firebase.google.com`) while keeping public Blogger blogs and academic repositories readable.
- [x] **AdSense, Google Ads, Blogger & YouTube DOM Protection:** Strictly excludes `ins.adsbygoogle`, `.adsbygoogle`, `[data-ad-client]`, `[data-ad-slot]`, `[id^="div-gpt-ad"]`, `amp-ad`, `.google-auto-placed`, `.widget.AdSense`, `.fc-consent-root`, `#movie_player`, `ytd-player`, `.html5-video-player`, `.ytp-ad-module`, `ytd-ad-slot-renderer`, `ytd-display-ad-renderer`, and `ytcp-app` (`core/dom-extractor.js`).
- [x] **Australian Law:** *Privacy Act 1988 (Cth)* & APPs 1/5/8/11, *Competition and Consumer Act 2010 (Cth)* Schedule 2 (non-excludable Australian Consumer Law consumer guarantees preserved), *Copyright Act 1968 (Cth)*, *Spam Act 2003 (Cth)*, and *Online Safety Act 2021 (Cth)*.
- [x] **International Law:** EU GDPR, UK GDPR, EU AI Act (Regulation (EU) 2024/1689 Art. 50 AI transparency badge & `<10 ms` original-text restore), EU Digital Services Act (DSA — dashboard-only trader disclosure), CCPA/CPRA, Singapore PDPA, COPPA (13+ general audience, zero profiling), WCAG 2.2 AA / EAA, PIPL notice, and export-control compliance.
- [x] **Strict Repository-Wide Zero-PII Audit (`audit_pii.py`):** Hash-based zero-plaintext-PII scanner enforces `0` personal names, `0` personal emails, `0` biographical profile leaks, `0` local filesystem paths, `0` private Dev Console UUIDs, `0` hardcoded API keys, `0` Xcode `Created by` headers, `0` dangerous DOM sinks, and `0` PNG metadata chunks across all source files, docs, tests, `store-assets/`, `dist/` archives, `apps/apple/generated-xcode/`, and Git history.
