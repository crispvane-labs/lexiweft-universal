# Privacy Policy — Lexiweft — Adaptive Reader for Gemini™

**Effective Date:** 5 December 2026  
**Maintainer:** Lexiweft Universal Contributors *(Store-specific publisher support contact is listed directly on each official store listing page.)*

## 1. Zero Developer Servers & Zero Telemetry
Lexiweft runs strictly on your device. Lexiweft Universal Contributors operate **zero** backend servers, analytics, telemetry, advertising SDKs, crash trackers, or user accounts, and never collect, log, view, sell, or share your browsing history, Reader Profile, Custom Instructions, API key, or saved snippets.

## 2. What Data Is Stored Locally
Stored exclusively on your device via `chrome.storage.local` (never `chrome.storage.sync`) or local WebView/PWA storage:
- Your natural-language **Reader Profile** and **Custom Instructions**
- Your domain **Whitelist**, **Blacklist**, and Auto-Run toggle state
- Your optional **Google AI Studio Free API Key** (never included in Snippet Vault exports)
- Excerpts you explicitly choose to save in your **Lexiweft Studio**

Original webpage DOM nodes restored via **Restore Original** stay strictly in volatile memory during your active tab session and are discarded immediately when the tab closes or the extension turns off.

## 3. On-Device Mode vs. Opt-In Cloud Free-Tier Gemini API Data Boundary
- **On-Device Mode (Chrome Built-in Gemini Nano):** 100% of webpage adaptation runs locally on your hardware with zero network transmission.
- **Cloud Free-Tier Gemini API Mode (Opt-In Only):** Enabled only after you explicitly accept the **Prominent In-App Disclosure** checkbox and enter your own free Google AI Studio API key. Requests transmit only visible readable prose blocks, your Reader Profile, and Custom Instructions directly from your browser to Google (`https://generativelanguage.googleapis.com`) over HTTPS TLS using the `x-goog-api-key` header only.
- **Free-Tier Data Boundary Notice:** Per Google's Gemini API Free Tier terms, unpaid/free-tier prompts and outputs submitted outside the EEA, UK, and Switzerland may be logged and reviewed by Google to improve its products. Do **not** submit personal, confidential, medical, or financial information to unpaid cloud endpoints—use **On-Device Only** mode for sensitive reading material.

## 4. Automated Decision-Making & AI Transparency (Australia APP 1.7–1.9 & EU AI Act Art. 50)
- **Australian Privacy Act Automated Decision-Making Disclosure (`APP 1.7–1.9`, commencing 10 December 2026):** Lexiweft collects **zero** personal information and does **not** use personal information in any computer program (AI model, algorithm, or rules engine) to make, or do something substantially and directly related to making, a decision that could reasonably be expected to significantly affect the rights or interests of an individual.
- **Australian Statutory Tort for Serious Invasions of Privacy (active 10 June 2025):** Lexiweft performs zero silent background tracking, zero microphone/camera/location/clipboard surveillance, and zero unauthorized scraping.
- **EU AI Act Article 50 (active 2 August 2026; legacy grace period ended 2 December 2026):** Lexiweft clearly labels every AI-adapted view on-page with an explicit AI adaptation indicator and active model badge (`Art. 50(1)`), and provides instant (`< 10 ms`) restoration to the original unmodified webpage text.

## 5. Non-Overridable Local Safety Exclusions
To protect financial, creator, publisher, and personal security, Lexiweft permanently blocks execution locally (in `< 1 ms`, with zero external URL lookups) on global and Australian banking sites, dark web domains, offline-matched threat hosts, active password/payment/OTP/checkout forms, and authenticated identity, health, password, email, cloud, creator, publisher, and advertising consoles (including YouTube Studio, Google AdSense, AdMob, Google Ads, Blogger dashboard, Google AI Studio, Google Play, and Google Pay).

## 6. Legal Rights, Store Age-Signal APIs & Data Deletion
- **Australian Law:** Aligned with the *Privacy Act 1988 (Cth)* and all 13 Australian Privacy Principles (APP 1 including APP 1.7–1.9 ADM transparency, APP 5 collection notice, APP 8 cross-border disclosure notice for optional direct browser-to-Google Gemini API transmission, and APP 11 local security/deletion), the *Spam Act 2003 (Cth)* (zero commercial electronic messaging), the *Online Safety Act 2021 (Cth)*, and the *Competition and Consumer Act 2010 (Cth)* (non-excludable Australian Consumer Law consumer guarantees are never excluded, restricted, or modified).
- **International Law & Security:** Aligned with EU GDPR, UK GDPR, EU Digital Services Act (DSA — statutory disclosures entered exclusively inside store developer dashboards), **EU Cyber Resilience Act (CRA) Article 14** (see `SECURITY.md` and CycloneDX SBOM `compliance/sbom.cdx.json`), European Accessibility Act (EAA) / WCAG 2.2 AA, California CCPA/CPRA, Singapore PDPA, COPPA (general audience `13+`, zero child profiling), and PIPL first-launch notice on HarmonyOS.
- **US State App Store Age-Assurance Compliance (Texas SB 2420 active 4 June 2026; California AB 1043 effective 1 January 2027):** Lexiweft never collects raw dates of birth or government ID PII. Where platform age assurance applies on mobile distribution tracks, Lexiweft relies strictly on OS/store age-bracket signals (**Apple Declared Age Range API** and **Google Play Age Signals API**).
- **Chrome Web Store Limited Use & Store Privacy Manifests:** Strictly adheres to the Chrome Web Store User Data Policy (including **Limited Use** requirements), Google API Services User Data Policy, Google Play Data Safety ("No data collected or shared"), and Apple's `PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `NSPrivacyCollectedDataTypes = []`).
- **1-Click Local Data Wipe:** Use **Wipe All Local Data & Revoke Site Permissions** in Settings at any time to permanently erase all local storage, optional API keys, saved snippets, dynamic scripts, and optional host permissions.

## Official Website & Legal Documentation

- **Official Website:** [https://www.crispvanelabs.com/](https://www.crispvanelabs.com/)
- **Privacy Policy:** [https://www.crispvanelabs.com/lexiweft-privacy](https://www.crispvanelabs.com/lexiweft-privacy)
