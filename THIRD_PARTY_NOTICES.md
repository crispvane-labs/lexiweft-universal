# Third-Party Notices & Open-Source Software Attribution

**Baseline Verified:** 5 December 2026  
**Project:** PlainPage Universal (`v0.1.0`, MIT License)  
**SBOM Reference:** [`compliance/sbom.cdx.json`](compliance/sbom.cdx.json) (CycloneDX 1.5)

## 1. Zero-Dependency Pure-ESM Core, Browser Extensions, Web PWA, Apple & HarmonyOS Targets

The shared JavaScript core (`core/`), Chromium/Firefox/Safari Manifest V3 browser extensions (`apps/browser-extension/`), standalone offline Web PWA (`apps/web-pwa/`), Apple Safari Web Extension container (`apps/apple/`), and HarmonyOS NEXT ArkTS scaffold (`apps/harmonyos/`) bundle **zero third-party runtime npm packages**. All runtime code is first-party MIT-licensed code relying strictly on standard browser Web APIs, Apple system frameworks (`SwiftUI`, `WebKit`, `SafariServices`), and HarmonyOS NEXT system APIs (`@ohos.web.webview`).

## 2. Android 16 (API 36) Companion Runtime Dependencies (`apps/android/`)

The pure-Kotlin Android companion (`apps/android/app/build.gradle.kts`) includes **zero** Google Play Services (`com.google.android.gms`), **zero** Firebase SDKs, and **zero** native `.so` libraries. It declares the following open-source AndroidX libraries, each licensed under the **Apache License, Version 2.0**:

| Component (PURL) | Version | License | Copyright |
| :--- | :--- | :--- | :--- |
| `pkg:maven/androidx.core/core-ktx@1.15.0` | `1.15.0` | Apache-2.0 | The Android Open Source Project |
| `pkg:maven/androidx.appcompat/appcompat@1.7.0` | `1.7.0` | Apache-2.0 | The Android Open Source Project |
| `pkg:maven/androidx.webkit/webkit@1.12.1` | `1.12.1` | Apache-2.0 | The Android Open Source Project |
| `pkg:maven/androidx.window/window@1.3.0` | `1.3.0` | Apache-2.0 | The Android Open Source Project |

### Apache License 2.0 Summary Notice
Licensed under the Apache License, Version 2.0 (the "License"); you may not use these AndroidX components except in compliance with the License. You may obtain a copy of the License at `https://www.apache.org/licenses/LICENSE-2.0`. Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.

## 3. Build-Time Tooling (Not Bundled into Runtime Releases)

Local build, packaging, and test automation relies on Node.js built-in `node:test`, Python 3 standard library (`compliance/scripts/`), Gradle Wrapper `8.11.1` (Apache-2.0), Android Gradle Plugin `8.9.1` (Apache-2.0), Kotlin Gradle Plugin `2.0.21` (Apache-2.0), and Apple Xcode command-line tools. None of these build tools are shipped inside distributed extension `.zip` or PWA archives.
