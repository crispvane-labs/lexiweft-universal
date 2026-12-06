# Master Architecture, Best-Practice End-to-End Workflow & Unified Audit Plan — Lexiweft Universal

- **Plan & Compliance Baseline Date:** 5 December 2026
- **Project / Release Candidate:** `Lexiweft Universal` (`v0.1.0`, Bundle / Application ID: `app.lexiweft.universal`)
- **Repository Identity:** `Lexiweft Universal Contributors <contributors@users.noreply.github.com>` · Target GitHub Organization: `https://github.com/crispvane-labs` (100% Zero-PII Git source tree, tags, and commit history)

---

## Part I — Pure-ESM Core & 6-Platform Target Architecture

### 1. Pure-ESM Core Architecture
All core business logic lives in `core/` as pure, dependency-free ECMAScript modules with zero native binaries, enabling deterministic execution across x86_64, ARM64, Apple Silicon, WebExtensions MV3, Android WebView, Apple WKWebView, HarmonyOS ArkWeb, and static PWAs:

- `core/safety-guard.js` + `core/safety-lists/`: Synchronous 4-layer local Hard Safety Guard blocking global and Australian banking domains, dark-web domains (`.onion`/`.i2p`/gateways), offline SHA-256 threat matches, sensitive identity/health/cloud/Alphabet creator & publisher consoles, and active password/payment/OTP DOM forms. Canonical JSON lists compile into `core/safety-lists/safety-data.js` and are excluded from runtime archives.
- `core/site-rules.js`: Rule normalization, wildcard/path matching, origin permission mapping, and strict precedence resolver (`Hard Safety Block > Master Off > User Blacklist > User Whitelist > Manual Click`).
- `core/prompt-builder.js`: Prompt-injection boundary separating trusted system instructions, natural-language Reader Profile, Custom Instructions, and `<untrusted_webpage_data>` JSON payload (aligned with OWASP LLM Top 10).
- `core/dom-extractor.js`: Viewport-first readable block extraction, strict AdSense/Google Ads/GPT/CMP/YouTube/code/math preservation, link-token retention, and `textContent`-only rendering (zero unsafe HTML sinks).
- `core/ai-client.js`: Free-first hybrid router preferring Chrome Built-in AI (**On-Device Gemini Nano**) with opt-in direct browser-to-Google REST fallback using the `x-goog-api-key` header only (never URL query strings; paid-only models blocked by policy).
- `core/snippet-vault.js`: Storage-agnostic offline snippet & profile manager with portable JSON/Markdown export (explicitly excluding API keys) and 1-click full local data wipe.
- `core/platform-profiles.js`: Ergonomic display tokens across Desktop, Touch, Foldable Dual-Pane, E-Ink Monochrome (`0ms` transitions), Apple visionOS / Android XR Headsets, Smart Glasses Glance Mode, and Handheld Gamepad layouts.

### 2. Manifest V3 & Native Container Execution Lifecycle
- **Non-Destructive New-Tab Cloud Flow (`activeTab`):** Clicking **Convert in New Tab** (or `Alt+Shift+L`) copies the active tab's website address, performs a strictly read-only prose + safety snapshot (`EXTRACT_PAGE_SNAPSHOT` — zero DOM mutations on the source webpage), stores the volatile job briefly in RAM (`pendingReaderJobs`), and opens `src/reader.html?job=<id>` **as the last tab** (`index: windowTabs.length`) in the current browser window.
- **Cloud Conversion in Dedicated Reader Tab:** `src/reader.js` runs free-tier cloud conversion directly against `https://generativelanguage.googleapis.com` (`x-goog-api-key` header only, per-request `35s` timeout, malformed-JSON fallback, and working `AbortController` Cancel), streaming safe `textContent`-only DOM nodes into the new tab while leaving the original webpage (and all AdSense/Google Ads/YouTube/form elements) 100% untouched.
- **Auto-Run on Whitelisted Sites:** When enabled, `background.js` registers the read-only extractor strictly for explicitly granted whitelisted origins via `scripting.registerContentScripts`, opening a new converted tab at the end of the window without modifying the source page.
- **Multi-Platform Targets (6 Targets):**
  1. **Chromium MV3** (`dist/lexiweft-chromium-0.1.0.zip` — Chrome, Edge, Brave, Arc, ChromeOS, GoogleBook).
  2. **Firefox MV3** (`dist/lexiweft-firefox-0.1.0.zip` — Desktop & Firefox for Android, `gecko.id: "lexiweft-reader@example.org"`, `data_collection_permissions.required: ["none"]`).
  3. **Safari Web Extension & Apple Host Vault** (`dist/lexiweft-safari-0.1.0.zip`, `apps/apple/convert-safari-extension.sh`, `apps/apple/LexiweftStudioApp.swift`, `apps/apple/PrivacyInfo.xcprivacy` — macOS, iOS, iPadOS, visionOS).
  4. **Universal Snippet Vault PWA** (`apps/web-pwa/`, `dist/lexiweft-web-pwa-0.1.0.zip` — offline-first Service Worker, WCAG 2.2 AA).
  5. **Zero-GMS Android 16 Companion** (`apps/android/` — `compileSdk = 36`, `targetSdk = 36`, `0` native `.so` files for 16 KB page-size parity, Predictive Back, `BadParcelableException`-safe `ACTION_SEND` caps, strict `network_security_config.xml`).
  6. **HarmonyOS NEXT Companion** (`apps/harmonyos/` — ArkTS + ArkWeb with `.fileAccess(false)`, `.multiWindowAccess(false)`, `.onLoadIntercept` local-only allowlist, and PIPL notice).

---

## Part II — Best-Practice End-to-End Workflow Plan (Baseline: 5 December 2026)

### Phase 1 — Discovery, Regulatory Architecture & Early Brand Clearance (Pre-Code)

1. **Problem Framing & Zero-PII Architecture Selection:**
   - Single core problem: adapt dense academic, technical, and multi-language webpage prose to each user's natural-language Reader Profile and Custom Instructions without compromising banking/credential security or user privacy.
   - Zero-PII local-first architecture: zero developer backend servers, zero user accounts, zero analytics/crash/ad SDKs, ephemeral in-RAM original DOM restoration, and explicit Prominent Disclosure before any optional direct client-to-Google Gemini API request.
2. **Feasibility Plan, Pros/Cons/Risks & Date-Stamped Policy Gate:**
   - Lock specifications before mutating code by running the concept through Antigravity `/grill-me` (trade-off alignment) and `/plan` (full specification, per `plan-before-action.md`), aligning trade-offs, threat models, prompt-injection mitigations, store-rejection triggers, and zero-cost operation.
   - **Pros, Cons & Threat Model:** *Pros* — zero backend cost, zero breach surface, offline-first, 6-target code reuse. *Cons* — Gemini Nano availability varies by hardware; free-tier cloud quotas (`429`/`503`) cap throughput; free-tier prompts may be used by Google for product improvement outside the EEA/UK/CH. *Threats* — prompt injection from webpage text (mitigated by `<untrusted_webpage_data>` boundary + JSON schema parsing), XSS via adapted output (mitigated by `textContent`-only rendering), credential/payment page exposure (mitigated by the non-overridable 4-layer Hard Safety Guard), API key leakage (header-only `x-goog-api-key`, never exported), and store rejection for broad host access (mitigated by `activeTab` + per-origin `optional_host_permissions`).
   - **2026 Platform Technical Baselines (Verified 5 December 2026):**
     - **Android:** Android 16 (`compileSdk = 36`, `targetSdk = 36`), 16 KB native memory page-size parity (`0` `.so` libraries), R8 shrinking, `bundletool` / AAB budget (`~0.96 MiB` vs. `500 MB` Play base module cap and `200 MB` mobile-data warning threshold).
     - **Apple:** Xcode 26 / iOS 26 / macOS 26 SDK compatibility, standalone Guideline `4.2` host container utility, and mandatory `apps/apple/PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, empty collected-data & required-reason API arrays).
     - **Browser Extensions:** Chrome Manifest V3 (`description` `122/132` chars, zero remote code, omitted deprecated `"author"` key, `~66 KB` ZIP vs. `2 GB` CWS cap and `< 5 MB` script modularity).
   - **Legal & Alphabet Ecosystem Compliance Matrix (Verified 5 December 2026):**
     - **Australian Law:** *Privacy Act 1988 (Cth)* including **10 December 2026 `APP 1.7–1.9` Automated Decision-Making (ADM)** disclosure (`docs/PRIVACY.md` confirms zero automated decisions with legal or similarly significant effects) and **10 June 2025 statutory tort for serious invasions of privacy**; *Australian Consumer Law* (non-excludable statutory consumer guarantees preserved); *Copyright Act 1968*; *Spam Act 2003*; *Online Safety Act 2021*.
     - **International Law:** EU GDPR, UK GDPR, EU Digital Services Act (DSA — dashboard-only trader status), EU AI Act Art. 50 (AI transparency badge & `<10 ms` original restore), EU Cyber Resilience Act (CRA) Art. 14 (`SECURITY.md` `24h`/`72h` ENISA vulnerability readiness), European Accessibility Act (EAA) / WCAG 2.2 AA, CCPA/CPRA, Singapore PDPA, COPPA (`13+` general audience), and US state OS age-signal laws (Texas SB 2420 / California AB 1043 — zero user accounts or age-gated services; reviewed per store submission).
     - **Alphabet & Google Ecosystem Policies:** Alphabet/Google Terms & Brand Guidelines, Antigravity rules, Gemini API free-vs-paid data boundary per `free-api-keys-only.md` (explicitly disclosing Google AI Studio free-tier logging outside EEA/UK/CH vs. 100% local Gemini Nano mode; `core/ai-client.js` allows free-tier models only, and `core/defaults.js` `BLOCKED_PAID_MODELS` also blocks paid text, image, TTS, video, music, and world models), Google Play, Chrome Web Store (Limited Use & Single Purpose), Google AdSense / AdMob TCF CMP preservation (`.fc-consent-root`, `ins.adsbygoogle`), Blogger.com, Google Ads, YouTube, and YouTube Studio synthetic-media & console-block compliance (`studio.youtube.com` permanently blocked by Hard Safety Guard).
3. **Multi-Jurisdiction Trademark, Common-Law & Namespace Clearance (`3` Options: `q`, `p`, `z`):**
   - Screen candidate brand names before release for distinctiveness, political neutrality, cultural appropriateness, and zero Alphabet/third-party mark collision across:
     - **IP Australia:** TM Checker + boolean/phonetic/fuzzy searches in Australian Trade Mark Search (ATMS) across **Nice Class 9** (downloadable software/extensions) and **Nice Class 42** (SaaS/AI reading tools) using official IP Australia Picklist terms (optional commercial flagship step: confidential IP Australia **TM Headstart** for `5`-business-day examiner feedback prior to public launch).
     - **Common-Law & Global Registers:** ASIC Business Names / ABN Lookup, `.com.au` / `.au` / `.com` domains, WIPO Global Brand Database, and USPTO.
     - **Store & Repo Namespaces:** Google Play, Apple App Store, Chrome Web Store, reverse-DNS package IDs (`app.lexiweft.universal`), and GitHub.
   - Present three vetted naming options using case-sensitive opposite-end trigger keys (`[q]` `(Recommended)` first, `[p]`, `[z]`), and run a pre-submission trademark delta check in Step 7 before external store upload.

### Phase 2 — Zero-PII Scaffolding, Iterative Secure Build & Accessibility

4. **Isolated Workspace, Zero-PII Local Git & Dual-Target Build Split:**
   - Local Git repository configured with neutral contributor identity (`Lexiweft Universal Contributors <contributors@users.noreply.github.com>`), strict `.gitignore` (blocking `.env`, keystores, `.jks`, `.p8`, `.ipa`, `.xcarchive`, `.map`, `store-attribution.local.json`, `DerivedData/`, `node_modules/`, `dist/`, `apps/apple/generated-xcode/`), and active Zero-PII pre-commit hook installed via `compliance/scripts/install_git_hooks.py`.
   - **Automated Dual-Target Packaging (`compliance/scripts/package_all.py`):**
     - **Default GitHub / Open-Source Build (`npm run package`):** Produces 100% Zero-PII deterministic bundles (`dist/lexiweft-chromium-0.1.0.zip`, `dist/lexiweft-firefox-0.1.0.zip`, `dist/lexiweft-safari-0.1.0.zip`, `dist/lexiweft-web-pwa-0.1.0.zip`), `compliance/sbom.cdx.json`, and `dist/SHA256SUMS.txt`.
     - **Opt-In Store-Attributed Build (`--store-attribution store-attribution.local.json`):** Reads an untracked local JSON file (`{"publisherName": "...", "publisherEmail": "..."}`, ignored by `.gitignore`) to generate an untracked Chrome Web Store build (`dist/lexiweft-chromium-cws-attributed-0.1.0.zip`) with verified publisher footer/headers while keeping Git-tracked files, `manifest.json` (no `"author"` key), and `dist/SHA256SUMS.txt` 100% Zero-PII.
5. **Iterative Modular Development with 4 Refinement Options per Milestone (`q`, `p`, `z`, `m`):**
   - Build slice by slice with automated Node unit/parity tests (`npm test`), WCAG 2.2 AA accessibility (`<main>` landmarks, `>=24x24 px` hit targets, contrast, TalkBack/VoiceOver/keyboard navigation, `0` orphaned inputs), and local Git rollback commits/tags at each milestone.
   - Present four selectable refinement options (`[q]` `(Recommended)` + explicit clean rollback path first, `[p]`, `[z]`, `[m]`) whenever advancing interactive milestones.

### Phase 3 — OWASP Hardening, Supply-Chain Provenance & Unified RC Audit

6. **OWASP Security Hardening, SBOM & Size Optimization:**
   - **OWASP MASVS v2.1 & MV3 ASVS / LLM Top 10:** Strict zero-exfiltration CSP across all manifests and HTML UIs (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://generativelanguage.googleapis.com; object-src 'none'; base-uri 'none'; form-action 'none'`), `0` unsafe DOM/eval sinks, force-cast-free Swift `WKWebView` + Android `WebView` + HarmonyOS `ArkWeb` navigation allowlists & popup lockdown, transient RAM restore/wipe, and SHA-pinned GitHub Actions (`.github/workflows/ci.yml`).
   - **Supply Chain, SBOM & Size Hygiene:** Deterministic CycloneDX 1.5 SBOM (`compliance/sbom.cdx.json`), zero npm runtime dependencies, `4` audited Apache-2.0 AndroidX runtime components (`THIRD_PARTY_NOTICES.md`), zero PNG metadata/EXIF chunks, build-time `core/safety-lists/*.json` excluded from all runtime packages, R8/ProGuard shrinking (`~0.96 MiB` `.aab`), and complete governance files (`README.md`, `docs/PRIVACY.md`, `SECURITY.md`, `LICENSE`, `docs/TRADEMARK_AND_IP_NOTICE.md` — this project's `TRADEMARK_NOTICE.md` equivalent, `THIRD_PARTY_NOTICES.md`). EU AI Act Art. 50(2) synthetic-content marking does not apply to text adaptation of existing user-loaded pages beyond the on-page AI indicator, and Lexiweft generates no audio, video, or image media (so YouTube Studio altered/synthetic disclosure is not triggered).
7. **Unified Release-Candidate (RC) Functional, Accessibility, PII & Compliance Gate:**
   - Execute one authoritative automated RC verification gate across all layers:
     - **Unit, Parity & Build Integrity:** `shasum -a 256 -c dist/SHA256SUMS.txt`, `npm test` (`55/55` tests), Android `assembleDebug` + `bundleRelease` + `lintVitalRelease`, Apple `swiftc -parse-as-library -typecheck` + unsigned `xcodebuild` (macOS + iOS Simulator).
     - **Live UI & Accessibility Verification:** Browser priority chain (Antigravity inbuilt browser -> Chrome for Testing `--isolated` -> Chrome Beta -> main Chrome; plus isolated Safari/WebKit) with mandatory tab closure after verification (`100/100/100/100` Desktop Lighthouse across PWA, Options, Popup; `0` console errors & `0` horizontal overflow on Desktop `1280x800`, Mobile `390x844`, and `print`).
     - **Dual Automated PII, Secret & Policy Audits:** Both repository-native `compliance/scripts/audit_pii.py` (`--channel all`, `cws`, `zero-pii`) and self-contained `compliance/scripts/audit_rc_strict.py` (`npm run audit:rc`, mirrored by external `audit_project.py --strict`) across GitHub, Chromium/Firefox/Safari/PWA ZIPs, Android API 36, and Apple iOS/macOS targets must return **`0` errors and `0` warnings**.
     - **Pre-Submission Legal & Trademark Delta Check:** Confirm `compliance/COMPLIANCE_CHECKLIST.md` (`5 December 2026`) and perform a final IP Australia ATMS + store namespace delta check prior to Phase 4 external upload.

### Phase 4 — Private GitHub Backup, Staged Store Review & Public Launch

8. **Private GitHub Backup, CI Provenance & Security Verification `[Touch ID required]`:**
   - Audit `git log -p --all` and annotated tags for `0` PII, `0` secrets, `0` local paths, and `< 50 MiB` file sizes.
   - Require native macOS Touch ID authorisation prior to creating/pushing to a **Private** GitHub repository.
   - Enable GitHub Secret Scanning, Push Protection, and Private Vulnerability Reporting, and verify `.github/workflows/ci.yml` passes cleanly before external store upload.
   - **SLSA Artifact Attestation:** `.github/workflows/ci.yml` job `attest-slsa-provenance` (`actions/attest-build-provenance` pinned by SHA, `id-token: write` + `attestations: write` scoped to that job only) attests every archive in `dist/SHA256SUMS.txt` on `v*` tag pushes. GitHub only offers artifact attestations, Secret Scanning, Push Protection, and Private Vulnerability Reporting free for **public** repositories on personal plans, so on the private RC repository these controls stay pending and switch on at the Step 12 Public flip (or with a paid GitHub plan).
9. **Store Readiness Kit & Staged Track Submission `[Touch ID required]`:**
   - Publish and verify the live public Privacy Policy (`dist/public-pages/privacy.html` compiled from `docs/PRIVACY.md`), Support/Security URL (`dist/public-pages/support.html` compiled from `SECURITY.md`), and Trademark & Legal Notice (`dist/public-pages/legal.html`) via `npm run pages` / `dist/lexiweft-public-pages-0.1.0.zip` (confirming zero-account Data Deletion N/A disclosure). **Live (verified 5 December 2026):** `https://lexiweft.pages.dev/privacy`, `https://lexiweft.pages.dev/support`, and `https://lexiweft.pages.dev/legal` (HTTP `200`, zero-JS CSP served via `_headers`, `0` console errors).
   - Validate all store assets (`store-assets/*.png` exact dimensions, 24-bit no-alpha RGB, `0` metadata chunks), Data Safety / Apple App Privacy / CWS Limited Use forms, dashboard-only EU DSA Trader/Non-Trader declaration, `13+` Age Ratings, permission justifications, and reviewer walkthrough scripts in `docs/RELEASE_KIT.md`.
   - Sign release binaries strictly with isolated off-repo signing keys (never inside the repository), obtain Touch ID authorisation, and submit to each store's staged track:
     - **Google Play (Personal Account):** Submit to **Closed Testing**, onboard `16–20` opted-in active testers (buffer above the mandatory `12`-tester floor) for `14` continuous days, then apply for Production Access.
     - **Apple App Store & Chrome Web Store:** Validate via **TestFlight** and **CWS Unlisted / Trusted Testers**, then submit for formal store review.
10. **Store Reviewer Approval Loop:**
    - Monitor review queues across CWS, AMO, Edge Partner Center, Play Console, App Store Connect, and AppGallery Connect.
    - Apply any reviewer-requested code or metadata edits on a tracked Git branch, re-run the full Step 7 automated RC audit gate (`npm run package`, `npm test`, `npm run audit`, `npm run audit:rc`), sync the Private GitHub tag, and resubmit until approved.
11. **Phased Public Store Rollout & Production Verification `[Touch ID required]`:**
    - Require Touch ID authorisation before promoting approved builds to Public Production using phased percentage rollout (`10% -> 25% -> 50% -> 100%` where supported on Play, App Store, and CWS) so an instant halt/rollback remains available.
    - Install the live store-distributed package on real devices/browsers to confirm end-to-end production behavior.

### Phase 5 — Public GitHub Release & Day-2 Compliance Operations

12. **Strategic Public GitHub Release Verification & Flip `[Touch ID required]`:**
    - Sync all post-review commits to Private GitHub and re-verify that 100% of tracked files, tags, and `git log -p --all` contain `0` personal developer PII, `0` store console UUIDs, `0` local filesystem paths, and `0` secrets (or export a clean squashed zero-PII public release branch if preferred).
    - Confirm `LICENSE` (MIT) covers source code while `docs/TRADEMARK_AND_IP_NOTICE.md` explicitly reserves the `Lexiweft` name, icons, and store-listing assets against third-party clone redistribution.
    - Confirm branch protection, Secret Scanning, Push Protection, and `SECURITY.md` Private Vulnerability Reporting are enabled, then require Touch ID authorisation to publish publicly on GitHub.
13. **Day-2 Live Health, CRA Vulnerability Readiness & Policy Drift Cadence:**
    - Monitor telemetry-free store vitals (Android Vitals, Xcode Organizer, Chrome Web Store / AMO dashboards).
    - Maintain **EU CRA Art. 14** vulnerability readiness (`SECURITY.md` intake, `< 24h` actively exploited early warning / `< 72h` ENISA notification & rapid patch workflow).
    - Re-verify date-stamped platform SDK requirements, package size caps, Australian/international statutory changes, and Alphabet ecosystem policies at the start of every future release cycle.

---

## Part III — Unified Release-Candidate (`v0.1.0`) Audit Scorecard (Verified 5 December 2026)

| Workflow Step | Gate / Scope | Status (`5 Dec 2026`) | Verified Evidence & Metrics |
| :--- | :--- | :--- | :--- |
| **Step 1** | Zero-PII Local-First Architecture | **PASS** | Zero developer backend, zero accounts, zero analytics/ad SDKs, 4-layer local Hard Safety Guard |
| **Step 2** | 2026 SDK, Legal & Alphabet Policy Gate | **PASS** | Android API `36` + `0` `.so` (`16 KB`), `PrivacyInfo.xcprivacy`, MV3 `122/132` chars, `APP 1.7–1.9` ADM (`docs/PRIVACY.md`), EU CRA (`SECURITY.md`), EU AI Act Art. 50 |
| **Step 3** | Trademark & Namespace Clearance | **PASS (Rebranded to `Lexiweft`)** | Full 5 Dec 2026 multi-jurisdiction audit in `docs/TRADEMARK_CLEARANCE_REPORT.md`; resolved legacy codename CWS collision & Section 41 risk by adopting vetted coined mark `Lexiweft` (`Lexiweft Studio` / `app.lexiweft.universal`) across all 6 targets |
| **Step 4** | Zero-PII Git, Pre-Commit Hook & Dual-Target Split | **PASS** | Neutral Git author, live `.git/hooks/pre-commit`, `.gitignore` hardened, opt-in `package_all.py --store-attribution` verified |
| **Step 5** | Modular Tests & WCAG 2.2 AA Parity | **PASS** | `55/55` automated Node tests (`npm test`), `100/100/100/100` Lighthouse on PWA/Options/Popup, Safari WebKit Desktop/Mobile/Print verified |
| **Step 6** | OWASP Hardening, CycloneDX SBOM & Size Hygiene | **PASS** | Strict CSP across all manifests/HTMLs, SHA-pinned CI actions, `compliance/sbom.cdx.json` (`1.5`), `THIRD_PARTY_NOTICES.md`, ZIPs `~40–67 KB`, `.aab` `1,007,562` B (`0.96 MiB`), Play OTA `419,468–435,527` B |
| **Step 7** | Unified Strict RC Audit (`audit_pii.py` + `audit_project.py --strict`) | **PASS** | `0` errors / `0` warnings across Git tree, CWS/Firefox/Safari ZIPs, Android API 36, and Apple iOS/macOS targets; `12/12` `SHA256SUMS.txt` match; `0` PII in the `.aab` R8 `proguard.map` (Play deobfuscation metadata, never installed on devices) |
| **Step 8** | Private GitHub Backup & CI Attestation | **PARTIAL** | Target org: `https://github.com/crispvane-labs` (`Crispvane Labs` Enterprise). Private repo migration, Enterprise Secret Scanning, Push Protection & Private Vulnerability Reporting tracked in Part IV; SLSA attestation job added (public `v*` tag gated) |
| **Step 9** | Store Readiness Kit & Staged Track Submission | **PARTIAL `[Touch ID required]`** | Live Privacy/Support/Legal URLs on `lexiweft.pages.dev`; `docs/RELEASE_KIT.md`, 6 metadata-free PNGs & `dist/store-submission-kit/` ready. Remaining: off-repo signing, attributed CWS build, staged submissions (Play Closed Testing `16–20` testers / `14` days, TestFlight, CWS Unlisted) |
| **Steps 10–13** | Reviewer Loop, Phased Rollout, Public GitHub Flip & Day-2 CRA Ops | **PLANNED `[Touch ID required]`** | Governed by `SECURITY.md`, `docs/TRADEMARK_AND_IP_NOTICE.md`, and automated Step 7 re-audit before every resubmission or release |

---

## Part IV — Outstanding Task Ledger (as of 5 December 2026)

| # | Task | Workflow Step | Gate |
| :---: | :--- | :--- | :--- |
| 1 | Push the audited fix commit (SLSA job, paid-model blocklist, doc sync) to the Private repo and confirm CI stays green | Step 8 | `[Touch ID required]` |
| 2 | Build the untracked attributed Chrome Web Store ZIP (`npm run package:cws-attributed` + `npm run audit:store`) from a local `store-attribution.local.json` | Step 4 / 9 | Local only |
| 3 | Sign Android AAB and Apple builds with off-repo keys; create Play Console, App Store Connect, CWS, AMO, Edge and AppGallery listings | Step 9 | `[Touch ID required]` |
| 4 | Staged submissions: Play Closed Testing (`16–20` testers, `14` continuous days), TestFlight, CWS Unlisted / Trusted Testers, AMO, Edge | Step 9 | `[Touch ID required]` |
| 5 | Reviewer remediation loop with automated Step 7 re-audit before each resubmission | Step 10 | Per change |
| 6 | Phased production rollout (`10% → 25% → 50% → 100%`) and live install smoke test | Step 11 | `[Touch ID required]` |
| 7 | Public GitHub flip: re-audit `git log -p --all`, enable branch protection, Secret Scanning, Push Protection, Private Vulnerability Reporting; first public `v*` tag produces SLSA attestation | Step 12 | `[Touch ID required]` |
| 8 | Day-2: store vitals, EU CRA `24h`/`72h` readiness, and date-stamped SDK/legal/policy re-verification each release cycle | Step 13 | Ongoing |
