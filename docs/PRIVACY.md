# Privacy Policy — PlainPage — Adaptive Reader for Gemini™

**Effective Date:** 4 December 2026  
**Maintainer:** PlainPage Universal Contributors *(Store-specific publisher support contact is listed directly on the official store listing page.)*

## 1. Zero Developer Servers & Zero Telemetry
PlainPage runs strictly on your device. PlainPage Universal Contributors operate **zero** backend servers, analytics, telemetry, advertising SDKs, crash trackers, or user accounts, and never collect, log, view, sell, or share your browsing history, Reader Profile, Custom Instructions, API key, or saved snippets.

## 2. What Data Is Stored Locally
Stored exclusively on your device via `chrome.storage.local` (never `chrome.storage.sync`) or local WebView/PWA storage:
- Your natural-language **Reader Profile** and **Custom Instructions**
- Your domain **Whitelist**, **Blacklist**, and Auto-Run toggle state
- Your optional **Google AI Studio Free API Key** (never included in Snippet Vault exports)
- Excerpts you explicitly choose to save in your **Universal Snippet Vault**

Original webpage DOM nodes restored via **Restore Original** stay strictly in volatile memory during your active tab session and are discarded immediately when the tab closes or the extension turns off.

## 3. On-Device Mode vs. Opt-In Cloud Free-Tier Gemini API Mode
- **On-Device Mode (Chrome Built-in Gemini Nano):** 100% of webpage adaptation runs locally on your hardware with zero network transmission.
- **Cloud Free-Tier Gemini API Mode (Opt-In Only):** Enabled only after you explicitly accept the **Prominent In-App Disclosure** checkbox and enter your own API key. Requests transmit only the visible readable prose blocks, your Reader Profile, and Custom Instructions directly from your browser to Google (`https://generativelanguage.googleapis.com`) over HTTPS TLS using the `x-goog-api-key` header. Per Google's Gemini API Free Tier terms, Google may use submitted prompts and outputs to improve its products; for sensitive material, use **On-Device Only** mode.

## 4. Non-Overridable Local Safety Exclusions
To protect financial, creator, publisher, and personal security, PlainPage permanently blocks execution locally (in `< 1 ms`, with zero external URL lookups) on global and Australian banking sites, dark web domains, offline-matched threat hosts, active password/payment/OTP/checkout forms, and authenticated identity, health, password, email, cloud, creator, publisher, and advertising consoles (including YouTube Studio, Google AdSense, AdMob, Google Ads, Blogger dashboard, Google AI Studio, Google Play, and Google Pay).

## 5. Australian & International Legal Compliance & Data Deletion
- **Australian Law:** Aligned with the *Privacy Act 1988 (Cth)* and all 13 Australian Privacy Principles (including APP 1 transparent management, APP 5 collection notice, APP 8 cross-border disclosure notice for optional direct browser-to-Google Gemini API transmission, and APP 11 local security/deletion), the *Spam Act 2003 (Cth)* (zero commercial electronic messaging), the *Online Safety Act 2021 (Cth)*, and the *Competition and Consumer Act 2010 (Cth)* (non-excludable Australian Consumer Law guarantees are never excluded or limited).
- **International Law:** Aligned with EU GDPR, UK GDPR, EU AI Act (Regulation (EU) 2024/1689 Art. 50 — clear on-page AI-adapted indicator and `< 10 ms` original restoration), EU Digital Services Act (DSA — statutory disclosures entered exclusively in store dashboards), California CCPA/CPRA, Singapore PDPA, COPPA (intended for general audiences aged 13+, with zero child profiling or tracking), WCAG 2.2 AA / European Accessibility Act, and PIPL first-launch notice on HarmonyOS.
- **Alphabet & Store Limited Use Compliance:** Strictly adheres to Chrome Web Store User Data Privacy & Limited Use policies, Google API Services User Data Policy, and Google Play Data Safety requirements.
- **1-Click Local Data Wipe:** Use **Wipe All Local Data & Revoke Site Permissions** in Settings at any time to permanently erase all local storage, API keys, snippets, and optional host permissions.
