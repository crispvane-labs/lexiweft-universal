# Lexiweft Universal — Adaptive Reader & Lexiweft Studio

An independent, local-first cross-platform browser extension and offline-first Progressive Web App (**Lexiweft Studio**) that adapts dense academic, technical, or multi-language webpage text to your natural-language **Reader Profile** (reading level, language, profession, academic qualifications, background) and **Custom Instructions** — while permanently blocking global & Australian banking, dark web, illegal, and high-risk websites locally on-device.

## Core Capabilities
- **1-Click Page Adaptation & Instant RAM Restore:** Converts readable article prose in place while preserving links, inline citations, math equations, code blocks, AdSense/Google Ads, and YouTube players untouched.
- **Natural-Language Profile & Gemini-Style Custom Instructions:** Describe your background and formatting instructions in plain text.
- **Whitelist, Blacklist & Auto-Run Toggle:** `Hard Safety Block > Master Off > User Blacklist > User Whitelist > Manual Click`. Toggle automatic execution on whitelisted origins using least-privilege per-origin permissions.
- **Convenient Power Controls:** 1-click Master Switch in the popup, Shadow DOM floating bar (`Show Original`, `Save Snippet`, `Pause Site`, `Turn Off`), and `Alt+Shift+L` / `Alt+Shift+O` shortcuts.
- **Hybrid Free-First AI Engine:** Prefers **On-Device Gemini Nano** (`LanguageModel` / `Rewriter`) where available and falls back (with explicit Prominent Disclosure consent) to the user's free Google AI Studio key across the ordered free Gemini/Gemma fallback chain. Paid-only models are never silently called.
- **Non-Overridable 4-Layer Hard Safety Guard:** Blocks Australian & global banking, `.onion`/`.i2p` dark web domains, offline SHA-256 threat matches, high-risk identity/health/password/cloud/creator/publisher portals (including YouTube Studio, AdSense, AdMob, Google Ads, Blogger dashboard, Google AI Studio, and Google Play), and active credential/card DOM forms with zero telemetry.
- **Alphabet Ecosystem & Legal Compliance:** Strictly preserves AdSense, Google Ads/GPT, Google Funding Choices CMP, Blogger AdSense widgets, and YouTube players untouched. Complies with Australian law (*Privacy Act 1988 (Cth)* & APPs, non-excludable *Australian Consumer Law* guarantees, *Copyright Act 1968 (Cth)*, *Spam Act 2003 (Cth)*, *Online Safety Act 2021 (Cth)*) and international laws (GDPR/UK GDPR, EU AI Act Art. 50 transparency, EU DSA, CCPA/CPRA, Singapore PDPA, COPPA, WCAG 2.2 AA, PIPL). Independent utility—not affiliated with Alphabet Inc. or Google LLC.

## Quick Build & Verify Commands
```bash
npm run icons     # Generate metadata-free PNG icons
npm run pages     # Build zero-JS WCAG 2.2 AA Privacy, Support & Legal HTML bundle
npm test          # Run core safety, rules, DOM, AI & vault unit tests
npm run package                 # Build Chromium, Firefox, Safari, PWA, public pages & source archives
npm run package:amo-source      # Build deterministic reviewer source archive (dist/lexiweft-source-0.1.0.zip)
npm run package:cws-attributed  # Build & audit untracked opt-in CWS attributed ZIP from store-attribution.local.json
npm run package:store-kit       # Stage untracked local multi-store submission kit (dist/store-submission-kit/)
npm run audit                   # Run XSS, PNG metadata & repository-wide Zero-PII audit
npm run audit:store             # Audit untracked opt-in CWS attributed ZIP against store-attribution.local.json
npm run audit:rc                # Run full repo-native 5 Dec 2026 strict RC gate (GitHub, CWS, Android, iOS, SBOM)
npm run audit:android-size      # Verify Android 16 AAB compressed OTA download size & split APKs via bundletool
```

See [docs/ARCHITECTURE_PLAN.md](docs/ARCHITECTURE_PLAN.md) (Master Architecture, 5-Phase / 13-Step Workflow & Unified RC Audit Plan), [docs/RC_VERIFICATION_REPORT.md](docs/RC_VERIFICATION_REPORT.md) (Consolidated v0.1.0 RC Verification Dossier), [docs/PLATFORM_COMPATIBILITY_MATRIX.md](docs/PLATFORM_COMPATIBILITY_MATRIX.md), [docs/PRIVACY.md](docs/PRIVACY.md), [SECURITY.md](SECURITY.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/TRADEMARK_AND_IP_NOTICE.md](docs/TRADEMARK_AND_IP_NOTICE.md), and [docs/TRADEMARK_CLEARANCE_REPORT.md](docs/TRADEMARK_CLEARANCE_REPORT.md) for deployment, supply-chain SBOM (`compliance/sbom.cdx.json`), trademark clearance, and legal compliance details.

## Official Website & Legal Documentation

- **Official Website:** [https://www.crispvanelabs.com/](https://www.crispvanelabs.com/)
- **Privacy Policy:** [https://www.crispvanelabs.com/lexiweft-privacy](https://www.crispvanelabs.com/lexiweft-privacy)
