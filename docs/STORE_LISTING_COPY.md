# Chrome Web Store & Cross-Store Listing Copy (Verified 5 December 2026)

**Maintainer:** Lexiweft Universal Contributors *(Enter your verified publisher contact email strictly inside the store developer dashboard — never embed personal PII in repository files or `.zip` packages.)*

## 1. Chrome Web Store Metadata
- **Extension Name:** `Lexiweft — Adaptive Reader for Gemini™`
- **Short Summary (122 / 132 chars max):**
  `Adapt webpage text to your reading level, language & background with Gemini AI. Local banking & high-risk site protection.`
- **Category:** Accessibility / Productivity

## 2. Full Store Description
Turn dense academic literature, technical documentation, and complex articles into clear prose tailored to you — directly inside your browser.

**Key Features:**
- **Natural-Language Reader Profile:** Enter your reading level, target language, profession, academic qualifications, and background in plain words.
- **Gemini-Style Custom Instructions:** Fine-tune tone, jargon definitions, bullet takeaways, and citation preservation.
- **Hybrid Free-First AI Engine:** Runs locally with Chrome's on-device Gemini Nano where supported, with optional opt-in fallback to your free Google AI Studio Gemini API key.
- **Whitelist, Blacklist & Auto-Run:** Automatically adapt whitelisted sites (with explicit per-origin permissions), blacklist distracting sites, or pause/turn off the extension with 1 click.
- **4-Layer Local Hard Safety Guard:** Never runs on global or Australian banking portals, dark web domains, password/payment forms, or high-risk sites — checked 100% locally with zero browsing telemetry.

*Independent tool compatible with Gemini™. Not affiliated with Google LLC or Alphabet Inc.*

## 3. Chrome Web Store Permission Justifications
- **`activeTab`:** Grants temporary access only to the active tab after an explicit user click to extract readable prose and replace it locally in-place.
- **`scripting`:** Injects the bundled local reader script on user click and registers dynamic auto-run scripts solely for origins the user explicitly whitelists and enables.
- **`storage`:** Saves the user's Reader Profile, Custom Instructions, site lists, display preferences, optional local API key, and Lexiweft Studio snippet library entries strictly in device-local `chrome.storage.local` (zero cloud sync).
- **`optional_host_permissions` (`https://*/*`, `http://*/*`):** Requested per-origin only when the user enables Auto-Run on a specific whitelisted domain or explicitly consents to connecting directly to `generativelanguage.googleapis.com`.

## 4. Chrome Web Store Privacy Tab Answers
- **Single Purpose:** Adapting readable webpage text to the user's preferred reading level, language, and personal context while protecting sensitive sites locally.
- **User Data Handling:** Lexiweft collects and transmits **zero** user data to developer servers. Page text and profile instructions are processed either 100% locally via Chrome Built-in AI or transmitted directly from the user's browser to Google's Gemini API only after affirmative Prominent Disclosure consent.
- **Limited Use / No Selling / No Ads:** Compliant with Chrome Web Store Limited Use policies. Zero ads, zero data brokers, zero browsing-history logging.

## Official Website & Legal Documentation

- **Official Website:** [https://www.crispvanelabs.com/](https://www.crispvanelabs.com/)
