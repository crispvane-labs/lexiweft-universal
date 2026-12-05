# Release-Candidate (RC) Verification Dossier — `Lexiweft Universal v0.1.0`

- **Verification Date:** 5 December 2026
- **Product & Bundle Identity:** `Lexiweft` / `Lexiweft — Adaptive Reader for Gemini™` / `Lexiweft Studio` · Bundle ID `app.lexiweft.universal` · Version `0.1.0`
- **Repository Maintainer:** `Lexiweft Universal Contributors <contributors@users.noreply.github.com>` *(100% Zero-PII Repository Record)*
- **Scope:** Consolidated Phase 1–3 automated test, deterministic packaging, dual-target Chrome Web Store attribution isolation, Android 16 `bundletool` sizing, Apple Xcode `PrivacyInfo.xcprivacy` parity, supply-chain SBOM, accessibility, and Step 7 trademark delta evidence prior to Step 8 (Private GitHub RC Backup) and Step 9 (Staged Store Submission).

---

## 1. Executive Release-Candidate Gate Summary

| Compliance / Verification Gate | Command / Tool | Status (`5 December 2026`) | Verified Evidence |
| :--- | :--- | :---: | :--- |
| **Automated Unit, MV3 E2E & Cross-Platform Parity Suite** | `npm test` | **PASS** | `55/55` passing tests (`0` failures, `0` skipped) |
| **Repository Zero-PII, XSS & PNG Metadata Gate** | `npm run audit` | **PASS** | `0` dangerous sinks, `0` PNG metadata chunks, `0` PII/path/secret leaks |
| **Repo-Native Strict RC Gate (GitHub, CWS, Android, iOS)** | `npm run audit:rc` | **PASS** | `0 error(s), 0 warning(s)` across `github`, `cws`, `android`, `ios` |
| **External Lifecycle Auditor (GitHub & iOS Strict)** | `audit_project.py --strict` | **PASS** | `0 error(s), 0 warning(s)` on staged GitHub tree & `apps/apple` |
| **CI Double-Build Determinism (`package_all.py` × 2)** | `npm run package` (2 runs) | **PASS** | `12/12` `dist/SHA256SUMS.txt` entries & `8/8` generated outputs byte-for-byte identical |
| **Dual-Target Chrome Web Store Attribution Isolation** | `npm run package:cws-attributed` & `npm run audit:store` | **PASS** | Isolated dry-run verified (`0` errors / `0` warnings under `--target cws --allow-contact`; blocked under `--target github`; `0` leaks into Git/GitHub) |
| **Android 16 (`API 36`) `bundletool` Size, Splits & 16 KB Gate** | `npm run audit:android-size` | **PASS** | `bundletool 1.18.1`: AAB `1,007,562` B (`0.96 MiB`), Play OTA `419,468–435,527` B (`409.6–425.3 KiB`), `83` ABI-independent splits, `0` `.so` files, `vcsInfo.include = false` |
| **Apple Xcode macOS Release & `PrivacyInfo.xcprivacy` Parity** | `convert-safari-extension.sh`, `swiftc`, `xcodebuild` | **PASS** | `Lexiweft Studio.app` & `Lexiweft Studio Extension.appex` both bundle `PrivacyInfo.xcprivacy` byte-for-byte with `CFBundleShortVersionString = 0.1.0` |
| **Live Browser CSP, WCAG 2.2 AA & Print QA** | Inbuilt browser + Chrome for Testing | **PASS** | `0` horizontal overflow (`1280x800` Light / `390x844` Dark / `@media print`), live strict CSP verified |
| **Step 7 Multi-Jurisdiction Trademark & Store Delta Check** | [TRADEMARK_CLEARANCE_REPORT.md](TRADEMARK_CLEARANCE_REPORT.md) | **CLEAR (Delta)** | `0` Class 9/42 or store/domain/GitHub hits for `Lexiweft`, `Lexiweft Studio`, or `app.lexiweft.universal` |

---

## 2. Deterministic Runtime & Visual Artifact Inventory (`dist/SHA256SUMS.txt`)

All runtime ZIP archives (`2026-01-01 00:00:00` / `0o100644` deterministic metadata) and 24-bit metadata-free store PNGs are verified via `shasum -a 256 -c dist/SHA256SUMS.txt` (`12/12 OK`). The self-containing reviewer source archive (`dist/lexiweft-source-0.1.0.zip`, `72` tracked source files + embedded `REVIEWER_BUILD_INSTRUCTIONS.md`) is also checksummed in `dist/SHA256SUMS.txt` on every build.

| Artifact | Target / Role | Verified Size | Verified SHA-256 Digest |
| :--- | :--- | ---: | :--- |
| `dist/lexiweft-chromium-0.1.0.zip` | Chrome / Edge / Brave / Arc / ChromeOS MV3 | `67,426` B | `866f88956660c1b7f8ac1a99434cbb3db9f5e6f6169f02f16528130afef514eb` |
| `dist/lexiweft-firefox-0.1.0.zip` | Firefox Desktop & Android MV3 (`gecko` `128.0+`) | `67,520` B | `4766e30fa8c3b619e0ee7736061fb71d7d38ac9618cf8c664f7c1a73aa2231c9` |
| `dist/lexiweft-safari-0.1.0.zip` | Safari Web Extension (macOS / iOS / iPadOS / visionOS) | `67,292` B | `4ba0120b05ae29a3c4735e18eaf69bf82865d5bfe8c6046b7baa992974ae9860` |
| `dist/lexiweft-web-pwa-0.1.0.zip` | Standalone Offline `Lexiweft Studio` PWA | `40,158` B | `fe10307063c39dc0cb44e0942c9489f762f689aae6f1f3396a55060bedee4157` |
| `dist/lexiweft-public-pages-0.1.0.zip` | Zero-JS WCAG 2.2 AA Privacy, Support & Legal Bundle | `15,726` B | `3acc3ba5667baf9b3c913a5ecaf5695ad9ad4c35bee8e7fc6cc73938bcdb31b1` |
| `store-assets/promo-marquee-1400x560.png` | Store Marquee Promotional Tile (`1400x560`, 0 metadata) | 24-bit RGB | `2f7da271b1f10ac0695801d25324869a4c4eff0edc013be3a026f400c713bfef` |
| `store-assets/promo-small-440x280.png` | Store Small Promotional Tile (`440x280`, 0 metadata) | 24-bit RGB | `a04a2b3da71c646f7c8176d5135efd84c14183fa4eff7a3907228bca119867b6` |
| `store-assets/screenshot-1-academic-adaptation.png` | Store Screenshot 1 (`1280x800`, 0 metadata) | 24-bit RGB | `fbd0fc29f7fbd60bbb042a8871899fbd8fa46e03e8818008801c0392bc93ec2b` |
| `store-assets/screenshot-2-popup-and-power-controls.png` | Store Screenshot 2 (`1280x800`, 0 metadata) | 24-bit RGB | `00df5ea13221aad0dc73761e02a01ac008cc29ae556ea81baa83e98675736a23` |
| `store-assets/screenshot-3-profile-and-custom-instructions.png` | Store Screenshot 3 (`1280x800`, 0 metadata) | 24-bit RGB | `6d09fa69a6dd531da690c918e4cac7e70882068c0b9d2332f5ecfb485d2d886a` |
| `store-assets/screenshot-4-safety-guard-and-privacy.png` | Store Screenshot 4 (`1280x800`, 0 metadata) | 24-bit RGB | `91f0f73c46a3da6dc568bca1b2bb1a0b61cd8f3cd3595a24ad4f0c08dcfbc113` |

---

## 3. Native Platform Release Gates

### Android 16 (`API 36` — Google Play, F-Droid, GrapheneOS, Fire OS)
- **Gradle & SDK Posture:** `compileSdk = 36`, `targetSdk = 36`, `minSdk = 26`, AGP `8.9.1`, Kotlin `2.0.21`, R8 `isMinifyEnabled = true`, `isShrinkResources = true`, `vcsInfo.include = false` (prevents AGP from embedding Git remote URLs into `META-INF/version-control-info.textproto`), Zero-GMS, Zero-Firebase.
- **Verified `bundletool 1.18.1` Measurements (`app-release.aab`):**
  - Release AAB size: **`1,007,562` bytes (`0.96 MiB`)** (`0` VCS metadata entries, `0` PII in `META-INF/` and `BUNDLE-METADATA/`).
  - Compressed Play Store OTA download size: **`419,468–435,527` bytes (`409.6–425.3 KiB` / `0.40–0.42 MiB`)** — `< 0.22%` of Google Play's `200 MB` mobile-data warning threshold and `< 0.09%` of the `500 MB` base-module cap.
  - Split & Universal APKs: **`83` split APKs** across `14` ABI-independent SDK/screen-density tiers; **`universal.apk`** `709,929` bytes (`693.3 KiB`); **`0` native `.so` libraries** (16 KB ELF memory page-size compliant).
  - Staged `base/assets/web-pwa/*` (`16/16` files): byte-for-byte SHA-256 parity with `dist/web-pwa/*`.

### Apple Platforms (`macOS 14+`, `iOS 17+`, `iPadOS 17+`, `visionOS 2+`)
- **Xcode Build & Resource Membership:** `apps/apple/convert-safari-extension.sh` generates `Lexiweft Studio.xcodeproj`, strips Xcode template `Created by` headers and PNG metadata chunks, replaces Swift `as!` force-casts with safe `guard let` checks, registers `PrivacyInfo.xcprivacy` in both `Shared (App)` and `Shared (Extension)` target resource phases, and syncs `MARKETING_VERSION` to `0.1.0`.
- **Verified Compiled macOS Release Bundles:** `swiftc -parse-as-library -typecheck apps/apple/LexiweftStudioApp.swift` (`PASS`) and `xcodebuild -scheme "Lexiweft Studio (macOS)" -configuration Release` (`PASS`) produced `Lexiweft Studio.app` (`app.lexiweft.universal`, `0.1.0`) and `Lexiweft Studio Extension.appex` (`app.lexiweft.universal.Extension`, `0.1.0`), both containing byte-for-byte identical `PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, empty collected data & accessed API arrays).

---

## 4. Supply-Chain, Privacy, Accessibility & Legal Compliance Evidence

- **SBOM & License Notices:** Deterministic CycloneDX `1.5` SBOM at `compliance/sbom.cdx.json` (`4` pure-Kotlin AndroidX runtime components, `0` npm runtime dependencies) synchronized with `THIRD_PARTY_NOTICES.md`.
- **CI Supply-Chain Hardening:** Every `uses:` entry across `.github/workflows/ci.yml` and `.github/workflows/zero-pii-audit.yml` is pinned to a 40-character official `actions/*` commit SHA with `persist-credentials: false` and workflow-level `permissions: contents: read`. The `attest-slsa-provenance` job alone receives `id-token: write` + `attestations: write` and runs only on public `v*` tag pushes (GitHub artifact attestations are unavailable for private personal-plan repositories).
- **Android R8 Mapping Metadata:** `BUNDLE-METADATA/com.android.tools.build.obfuscation/proguard.map` (`4,085,841` B) is Play Console deobfuscation metadata that is never installed on devices; scanned with `0` local-path, username, or email hits.
- **Regulatory & Policy Coverage (`5 December 2026` Baseline):**
  - *Australian Law:* Privacy Act 1988 & APPs (including **10 December 2026** APP 1.7–1.9 Automated Decision-Making disclosure in `docs/PRIVACY.md`), non-excludable *Australian Consumer Law* statutory guarantees, *Copyright Act 1968*, *Spam Act 2003*, and *Online Safety Act 2021*.
  - *International & EU Law:* GDPR / UK GDPR, EU DSA trader separation reminder (`docs/RELEASE_KIT.md`), EU AI Act Art. 50 transparency, EU CRA Art. 14 (`SECURITY.md` 24h/72h ENISA timelines), EAA / WCAG 2.2 AA (`dist/public-pages/`), CCPA/CPRA, COPPA, PIPL, and US state OS age-signal API review (`SB 2420` / `AB 1043`).
  - *Alphabet & Browser Ecosystems:* Strict Chrome Web Store MV3 (`<= 132`-char summary, no deprecated `"author"`, zero remote code), Firefox AMO `data_collection_permissions.required = ["none"]`, YouTube / AdSense / Google Ads / Blogger DOM non-interference invariants, and independent nominative trademark disclaimers (`docs/TRADEMARK_AND_IP_NOTICE.md`).
