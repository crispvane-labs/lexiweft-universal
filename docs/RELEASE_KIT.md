# Chrome Web Store & Multi-Store Release Kit (Verified 5 December 2026)

**Extension Name:** `Lexiweft — Adaptive Reader for Gemini™`  
**Short Name:** `Lexiweft`  
**Version:** `0.1.0`  
**Maintainer:** `Lexiweft Universal Contributors` *(For untracked local Chrome Web Store builds that require verified publisher contact attribution, use `npm run package:cws-attributed` — or `python3 -B compliance/scripts/package_all.py --store-attribution store-attribution.local.json` — and verify with `npm run audit:store` using an untracked local config ignored by `.gitignore`; enter statutory EU DSA trader details directly inside each store's developer dashboard only — never embed personal PII inside Git-tracked repository files.)*

---

## 1. Upload Package & Visual Asset Inventory

| Asset Role | Relative File | Verified Specification |
| :--- | :--- | :--- |
| **Chrome Web Store Package** | `dist/lexiweft-chromium-0.1.0.zip` | MV3, `~76 KB` (cap: `2 GB`), no deprecated `"author"` key, `description` `122/132` chars |
| **Opt-In CWS Attributed Package (Untracked)** | `dist/lexiweft-chromium-cws-attributed-0.1.0.zip` | Generated locally via `npm run package:cws-attributed` & verified via `npm run audit:store` (excluded from `SHA256SUMS.txt` & Git) |
| **Public Privacy & Support Site** | `dist/public-pages/` + `dist/lexiweft-public-pages-0.1.0.zip` | Zero-JS, zero-tracker WCAG 2.2 AA `index.html`, `privacy.html`, `support.html`, `legal.html`, `style.css`, `_headers`, `icon-128.png` (`default-src 'none'; style-src 'self'`) |
| **Store Listing Icon** | `dist/chromium-unpacked/icons/icon-128.png` | `128x128` RGBA PNG, 0 metadata chunks |
| **Screenshot 1** | `store-assets/screenshot-1-academic-adaptation.png` | `1280x800`, 24-bit RGB (no alpha), 0 metadata chunks |
| **Screenshot 2** | `store-assets/screenshot-2-popup-and-power-controls.png` | `1280x800`, 24-bit RGB (no alpha), 0 metadata chunks |
| **Screenshot 3** | `store-assets/screenshot-3-profile-and-custom-instructions.png` | `1280x800`, 24-bit RGB (no alpha), 0 metadata chunks |
| **Screenshot 4** | `store-assets/screenshot-4-safety-guard-and-privacy.png` | `1280x800`, 24-bit RGB (no alpha), 0 metadata chunks |
| **Small Promotional Tile** | `store-assets/promo-small-440x280.png` | `440x280`, 24-bit RGB (no alpha), 0 metadata chunks |
| **Marquee Promotional Tile** | `store-assets/promo-marquee-1400x560.png` | `1400x560`, 24-bit RGB (no alpha), 0 metadata chunks |

---

## 2. Chrome Web Store Dashboard Fields (Copy-Paste Ready)

- **Title:** `Lexiweft — Adaptive Reader for Gemini™`
- **Summary (122 / 132 characters):**
  `Adapt webpage text to your reading level, language & background with Gemini AI. Local banking & high-risk site protection.`
- **Category:** `Accessibility` (or `Productivity`)
- **Language:** `English`
- **Full Description:**
  ```text
  Turn dense academic literature, technical documentation, and complex articles into clear prose tailored to you — directly inside your browser.

  Key Features:
  - Natural-Language Reader Profile: Enter your reading level, target language, profession, academic qualifications, and background in plain words.
  - Gemini-Style Custom Instructions: Fine-tune tone, jargon definitions, bullet takeaways, and citation preservation.
  - Hybrid Free-First AI Engine: Defaults to your free Google AI Studio Gemini Cloud API key (with explicit Prominent Disclosure consent), with optional On-Device Gemini Nano mode where available.
  - Non-Destructive New-Tab Cloud Reader: Leaves your original webpage tab 100% untouched (zero DOM replacement, never interfering with AdSense ads, code blocks, math equations, or YouTube players), copies the webpage URL, and opens the adapted article as the last tab in your browser window.
  - Whitelist, Blacklist & Auto-Run: Automatically adapt whitelisted sites (with least-privilege per-origin permissions), blacklist sites (overrides whitelist), or switch off globally in one click.
  - Lexiweft Studio Offline Library: Save converted articles as clean Markdown into Documents / Lexiweft Studio (with Switch Save Location in Settings) and search/export offline snippets locally.
  - Non-Overridable 4-Layer Local Safety Guard: Permanently disables execution on global and Australian banking sites, dark web domains, offline threat matches, and active password/payment forms with zero browsing-history telemetry.

  Independent utility compatible with Gemini™. Not affiliated with Google LLC or Alphabet Inc.
  ```
- **Independent Trademark Attribution:** Keep the non-affiliation sentence visible in both the description and Privacy Policy (`docs/PRIVACY.md`).

---

## 3. Chrome Web Store Privacy Tab & Permission Justifications

- **Single Purpose Description:**
  `Copies the active webpage URL and readable prose read-only, adapts text to the user's natural-language reader profile in a new browser tab, and enforces a local safety guard on banking, dark-web, and credential/payment pages.`
- **Permission Justifications:**
  - **`activeTab`:** Grants temporary read-only access solely to the active webpage tab after an explicit user click to copy its URL and extract readable prose without modifying the source webpage.
  - **`scripting`:** Injects the bundled read-only extractor on user click and manages dynamic `registerContentScripts` solely for non-blocked origins the user explicitly whitelists when Auto-Run is enabled.
  - **`storage`:** Stores Reader Profile, Custom Instructions, Whitelist/Blacklist, display profile, optional local API key, and Snippet Library records strictly in device-local `chrome.storage.local` (never synced).
  - **`optional_permissions` (`downloads`):** Requested at runtime only as a fallback when saving converted Markdown files to `Downloads / Lexiweft Studio/` if the browser does not support choosing a local folder via the File System Access API (`Documents / Lexiweft Studio/`).
  - **`optional_host_permissions` (`https://*/*`, `http://*/*`):** Requested per-origin at runtime only when the user enables Auto-Run on a whitelisted site or explicitly grants consent to connect directly to `generativelanguage.googleapis.com`.
- **Remote Code Declaration:** `No, I am not using remote code` (100% locally bundled ES modules and IIFE scripts; zero dynamic script evaluation).
- **Data Usage Declarations:** Lexiweft operates zero developer servers and does not collect, sell, or share browsing history, credentials, or user data. Webpage text and profile prompts stay on-device (Gemini Nano) or travel directly from the user's browser to Google's Gemini API only after explicit Prominent Disclosure consent.
- **EU DSA Trader Declaration Reminder:** Enter statutory EU DSA trader/non-trader details manually inside the Chrome Web Store Developer Dashboard account profile only—never embed home address or phone details inside extension files or `.zip` packages.

---

## 4. Mozilla Add-ons (`Firefox AMO` — Desktop & Android)

- **Upload Archive:** `dist/lexiweft-firefox-0.1.0.zip` (`~76 KB`; MV3 event page `background.scripts: ["src/background.js"]`, `type: "module"`).
- **Add-on ID & Minimum Versions:** `gecko.id: "lexiweft-reader@example.org"`, `strict_min_version: "128.0"` for both `gecko` (Desktop) and `gecko_android` (Firefox for Android).
- **Mandatory Built-in Data Collection Consent (`data_collection_permissions`):**
  ```json
  "data_collection_permissions": {
    "required": ["none"]
  }
  ```
  Lexiweft collects and transmits zero telemetry or browsing history to developer servers. Optional direct client-to-Google Gemini API calls require explicit in-app Prominent Disclosure consent and a user-supplied free Google AI Studio API key.
- **Category & License:** `Appearance` / `Language Support` (or `Productivity`); License: `MIT`.
- **Source Code Submission Note:** All extension scripts (`src/background.js`, `src/popup.js`, `src/options.js`, `src/browser-adapter.js`, `core/*.js`, and concatenated `src/content.bundle.js`) are unminified, unobfuscated plain JavaScript. If AMO reviewers ever request a companion source archive, upload the pre-built deterministic archive `dist/lexiweft-source-0.1.0.zip` (generated by `npm run package:amo-source` with embedded `REVIEWER_BUILD_INSTRUCTIONS.md`, excluding `.git`, dotfiles, `dist/`, `store-assets/`, and native build outputs).
- **Notes for AMO Reviewers (Copy-Paste Ready):**
  ```text
  Lexiweft requires no login or developer backend.
  1. Open Settings (Options page) to inspect Reader Profile starter chips, Custom Instructions, Display Profiles (including E-Ink), and the local Universal Snippet Vault.
  2. Test the 4-Layer Local Hard Safety Guard by attempting to whitelist "commbank.com.au" or "example1234567890.onion" — both are permanently rejected locally.
  3. Open any standard article (e.g., https://en.wikipedia.org/wiki/Readability) and click the toolbar icon -> "Convert in New Tab": without Prominent Disclosure consent, Lexiweft redirects to Settings and sends zero network requests, leaving the source webpage 100% untouched.
  4. Optional live adaptation can be tested with any free Google AI Studio Gemini API key after accepting the Prominent Disclosure checkbox in Settings; the converted article streams into a new tab at the end of the browser window.
  ```

---

## 5. Microsoft Edge Add-ons (`Partner Center`)

- **Upload Archive:** `dist/lexiweft-chromium-0.1.0.zip` (`~76 KB`, Manifest V3, comment-free `manifest.json`).
- **Visual Assets:**
  - **Store Icon:** `dist/chromium-unpacked/icons/icon-128.png` (`128x128` PNG, 0 metadata chunks).
  - **Screenshots (`1280x800` 24-bit PNG):** `store-assets/screenshot-1-academic-adaptation.png`, `store-assets/screenshot-2-popup-and-power-controls.png`, `store-assets/screenshot-3-profile-and-custom-instructions.png`, `store-assets/screenshot-4-safety-guard-and-privacy.png`.
  - **Promotional Tiles:** `store-assets/promo-small-440x280.png` (`440x280`) and `store-assets/promo-marquee-1400x560.png` (`1400x560`).
- **Category & Summary:** Category: `Accessibility` (secondary: `Productivity`); Short Summary (`122 / 132` chars): `Adapt webpage text to your reading level, language & background with Gemini AI. Local banking & high-risk site protection.`
- **Certification Notes for Edge Reviewers (Copy-Paste Ready):**
  ```text
  No user account or sign-in is required. Lexiweft operates zero developer servers and uses least-privilege permissions (activeTab, scripting, storage, plus runtime per-origin optional_host_permissions).
  - Test Settings UI, starter chips, E-Ink ergonomics profile, Universal Snippet Vault, and 1-click "Wipe All Local Data".
  - Verify the non-overridable local Hard Safety Guard blocks banking domains (e.g., commbank.com.au) and .onion domains from whitelisting or execution.
  - On standard pages, clicking "Convert in New Tab" leaves the original webpage untouched, copies the URL, and enforces Prominent Disclosure consent before opening a cloud-adapted reader tab at the end of the browser window using a user-supplied free Google AI Studio key.
  ```

---

## 6. Apple App Store Connect (`macOS 14+`, `iOS 17+`, `iPadOS 17+`, `visionOS 2+`)

- **App Name & Bundle Identifier:** `Lexiweft Studio` (`app.lexiweft.universal`) with embedded Safari Web Extension (`Lexiweft Studio Extension`).
- **Build Generation & Privacy Manifest:** Run `apps/apple/convert-safari-extension.sh` (passes `--copy-resources --no-open --no-prompt --force`, automatically scrubs Xcode `Created by` template PII headers, replaces Xcode's `message.body as! String` force-cast with a `guard let` check, copies `apps/apple/PrivacyInfo.xcprivacy` into both `Shared (App)/Resources/` and `Shared (Extension)/Resources/`, registers both manifests in `project.xcproj` target membership, syncs `MARKETING_VERSION` to `0.1.0`, and strips `eXIf` metadata chunks from generated AppIcon PNGs) into `apps/apple/generated-xcode/`, and wire `apps/apple/LexiweftStudioApp.swift` + `dist/web-pwa/` into the host container target.
- **Apple Privacy Manifest (`apps/apple/PrivacyInfo.xcprivacy`):** Declares `NSPrivacyTracking = false`, `NSPrivacyTrackingDomains = []`, `NSPrivacyCollectedDataTypes = []`, and `NSPrivacyAccessedAPITypes = []` for Xcode 26 / iOS 26 / macOS 26 App Store Connect submission.
- **App Store Review Guideline `4.2` (Minimum Functionality) Reviewer Note (Copy-Paste Ready):**
  ```text
  Lexiweft Studio provides standalone utility inside the host container app in addition to the Safari Web Extension: users can manage their natural-language Reader Profile, configure Custom Instructions, inspect the 4-Layer Local Safety Guard policy, and search/import/export their offline Universal Snippet Vault directly inside the container app before enabling the Safari Web Extension in Safari Settings > Extensions. No account or login is required.
  ```
- **App Privacy ("Nutrition Label") Declarations:**
  - **Data Collection:** `No, we do not collect data from this app` (**Data Not Collected**).
  - **Justification:** Zero developer servers, zero analytics/crash/advertising SDKs, and zero cross-app tracking. All profiles, snippets, and optional API keys stay strictly on-device (`WKWebView` / `browser.storage.local`). Optional cloud adaptation routes directly from the user's device to Google's Gemini API (`generativelanguage.googleapis.com`) only after affirmative Prominent Disclosure consent with the user's own API key.
- **Export Compliance (`ITSAppUsesNonExemptEncryption`):** `NO` (`false`) — uses standard Apple OS HTTPS/TLS (`URLSession` / `WKWebView` / `fetch`) only, with no custom or proprietary encryption algorithms.

---

## 7. Google Play Console & Zero-GMS Android (`API 36` / `Fire OS` / `F-Droid`)

- **Application Metadata & Technical Compliance (Verified 5 December 2026):**
  - **Application ID:** `app.lexiweft.universal` (`versionCode = 1`, `versionName = "0.1.0"`).
  - **Target & Compile SDK:** `minSdk = 26`, `compileSdk = 36`, `targetSdk = 36` (Android 16 — meets Google Play requirement effective 31 August 2026; AGP `8.9.1`, `android.useAndroidX=true`, R8 `isMinifyEnabled = true` + `isShrinkResources = true`).
  - **16 KB Memory Page Size & Size Budget:** Pure Kotlin + AndroidX (`0` `.so` native libraries across both `.aab` and all `83` generated split APKs — automatically 16 KB page-size compliant; `vcsInfo.include = false` omits Git remote metadata). Stage `dist/web-pwa/` into `apps/android/app/src/main/assets/web-pwa/` before building `.aab`/`.apk`; verified via `npm run audit:android-size` (`bundletool 1.18.1`): release AAB `1,008,145` bytes (`0.96 MiB`), Play compressed OTA download `420,081–436,126` bytes (`410.2–425.9 KiB` / `0.40–0.42 MiB` across `14` ABI-independent SDK/density tiers; Play Console base module cap: `500 MB` compressed; mobile-data warning threshold: `200 MB`), universal APK `710,513` bytes (`693.9 KiB`).
  - **Supply-Chain & Governance Artifacts:** CycloneDX 1.5 SBOM at `compliance/sbom.cdx.json`, EU CRA vulnerability policy at `SECURITY.md`, and third-party license notices at `THIRD_PARTY_NOTICES.md`.
  - **Staged Track Rollout Requirement (Personal Play Account):** Submit first to **Closed Testing** with `16–20` opted-in active testers (buffer above the mandatory `12`-tester minimum) for `14` continuous days prior to applying for Production access and phased rollout (`10% -> 25% -> 50% -> 100%`).
  - **Zero-GMS / Open Ecosystem Parity:** Zero Google Play Services (`com.google.android.gms`) and zero Firebase SDKs — identical APK/AAB support for **Google Play**, **GrapheneOS**, **LineageOS**, **/e/OS**, **F-Droid / IzzyOnDroid**, **Amazon Fire OS**, **Samsung DeX**, **Foldables**, **E-Ink Tablets**, **GoogleBook (AluminiumOS)**, and **Android XR**.
- **Google Play Console — Data Safety Questionnaire:**
  - *Does your app collect or share any of the required user data types?* **No**.
  - *Is all of the user data collected by your app encrypted in transit?* **Not applicable** (no developer data collection; optional user-initiated Gemini API requests use HTTPS TLS exclusively with `android:usesCleartextTraffic="false"`).
  - *Do you provide a way for users to request that their data is deleted?* **Not applicable** (no accounts or remote storage; built-in 1-click **Wipe All Local Data** clears all on-device storage immediately).
- **Google Play Console — App Content Declarations:**
  - **Ads:** `No, my app does not contain ads`.
  - **App Access:** `All functionality is available without special access` (offline Universal Snippet Vault, Reader Profile manager, Android Share Sheet `"Adapt with Lexiweft"`, and 4-Layer Hard Safety Guard work immediately without login; optional cloud adaptation uses any free Google AI Studio key).
  - **Account Deletion Policy:** `Not applicable` (no user accounts created or required).
  - **Financial Features / Health / Government Apps:** `None` (accessibility/reading utility whose local Hard Safety Guard blocks banking, payment, and government auth portals).
  - **Target Audience:** `13+ / General Audience` (not designed primarily for children under 13).

---

## 8. Huawei AppGallery Connect (`HarmonyOS NEXT 5.0+`)

- **Bundle Metadata:** `bundleName: "app.lexiweft.universal"`, `vendor: "lexiweft"`, `versionCode: 100000`, `versionName: "0.1.0"` (`apps/harmonyos/AppScope/app.json5`).
- **Build Staging:** Copy `dist/web-pwa/` into `apps/harmonyos/entry/src/main/resources/rawfile/web-pwa/` for HarmonyOS NEXT ArkTS + ArkWeb (`@ohos.web.webview`) packaging.
- **PIPL & AppGallery Privacy Compliance Notes:**
  - Displays a clear first-launch local privacy notice aligned with PIPL requirements prior to any user-initiated network request.
  - Contains zero third-party analytics, advertising, or tracking SDKs; stores all snippets, profiles, and optional settings strictly locally on-device.
  - Falls back cleanly to offline **Universal Snippet Vault** and local **Reader Profile / Custom Instructions** management when external `generativelanguage.googleapis.com` endpoints are unreachable on mainland networks.
