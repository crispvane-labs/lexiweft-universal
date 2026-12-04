# Trademark, Brand, Legal & Alphabet Ecosystem Notice

**Maintainer:** PlainPage Universal Contributors  
**Updated:** 5 December 2026

## 1. Separation of Source Code License and Brand / Store Assets
While the source code of PlainPage Universal is licensed under the MIT License (see `LICENSE`), that license grants **no rights** to use the **PlainPage**, **PlainPage — Adaptive Reader for Gemini™**, or **PlainPage Vault** names, logos, app icons (`apps/browser-extension/icons/`, `apps/web-pwa/icons/`, Android vector icons), screenshots, promotional tiles, or store listing copy to redistribute modified or third-party clone builds on the Chrome Web Store, Firefox AMO, Microsoft Edge Add-ons, Apple App Store, Google Play Store, or Huawei AppGallery.

Forks or derivative distributions must adopt a distinct name, bundle/package identifier (replacing `app.plainpage.universal`), and visual identity so users are not misled regarding official origin (including under section 18 of the Australian Consumer Law).

## 2. Independent Status & Third-Party Trademark Non-Affiliation
**PlainPage — Adaptive Reader for Gemini™** is an independent open-architecture software utility. It is **not** affiliated with, endorsed by, sponsored by, or officially connected to **Alphabet Inc.**, **Google LLC**, **Google DeepMind**, **Apple Inc.**, **Mozilla Foundation**, **Microsoft Corporation**, **Huawei Technologies Co., Ltd.**, **GitHub, Inc.**, or **Valve Corporation**.

- *Alphabet™*, *Google™*, *Google Chrome™*, *Chrome Web Store™*, *ChromeOS™*, *Android™*, *Android XR™*, *Google Play™*, *Google Antigravity™*, *Gemini™*, *Gemma™*, *Google AI Studio™*, *Google AdSense™*, *Google AdMob™*, *Google Ads™*, *Blogger™*, *YouTube™*, *YouTube Studio™*, *Google Pay™*, *DeepMind™*, *Waymo™*, *Wing™*, *Verily™*, *Calico™*, and *Isomorphic Labs™* are trademarks or registered trademarks of Alphabet Inc. and/or Google LLC.
- *Safari™*, *macOS™*, *iPadOS™*, *iOS™*, *visionOS™*, and *App Store™* are trademarks of Apple Inc.
- *Firefox™* is a trademark of the Mozilla Foundation.
- *Microsoft Edge™* and *Windows™* are trademarks of Microsoft Corporation.
- *HarmonyOS™* is a trademark of Huawei Technologies Co., Ltd.
- *GitHub™* is a trademark of GitHub, Inc.

## 3. Alphabet & Google Ecosystem Policy Compliance
PlainPage is engineered for strict technical and policy compliance across all Alphabet and Google platforms:
- **Alphabet, Google Antigravity™ & Gemini™ / Gemini API:** Respects all Antigravity host, sandbox, and API boundaries; enforces the Gemini API Terms of Service and Generative AI Prohibited Use Policy with free-tier-only model gating, header-only `x-goog-api-key` authentication, Prominent In-App Disclosure + affirmative consent, free-tier data-boundary notice, and untrusted webpage prompt-injection isolation.
- **Chrome Web Store™:** Manifest V3 with zero remotely hosted executable code, strict `extension_pages` CSP, Single Purpose architecture, minimal permissions (`activeTab`, `scripting`, `storage`, runtime per-origin `optional_host_permissions`), split Incognito isolation, and Limited Use compliance.
- **Google Play™ & Android™:** Pure-Kotlin API 36 (`targetSdk = 36`) build with zero `.so` native libraries (16 KB memory page-size compliant), `~0.96 MiB` R8-shrunk AAB footprint (well below the 200 MB Play base cap), zero GMS/Firebase dependencies, and accurate Data Safety ("No data collected/shared").
- **Google AdSense™, AdMob™ & Google Ads™:** Never blocks, obscures, injects, clicks, measures, or modifies AdSense, AdMob, Google Publisher Tag (`div-gpt-ad`), AMP ads, or Google Funding Choices CMP consent banners (`core/dom-extractor.js`). Authenticated publisher/advertiser consoles (`adsense.google.com`, `admob.google.com`, `admanager.google.com`, `ads.google.com`) are permanently hard-blocked locally. PlainPage displays no in-app ads; if any companion web portal serves ads to EEA/UK/CH or applicable US states, a Google-certified IAB TCF v2.2/v2.3 CMP is required.
- **Blogger™ (`blogger.com`):** Authenticated Blogger publishing dashboards (`blogger.com`, `draft.blogger.com`) are permanently hard-blocked locally. On public Blogger blogs, PlainPage adapts readable `.post-body` prose while leaving `.widget.AdSense` and site monetization untouched in compliance with Blogger Content Policy and Terms of Service.
- **YouTube™ & YouTube Studio™:** Authenticated YouTube Studio (`studio.youtube.com`) is permanently hard-blocked locally. YouTube video players (`#movie_player`, `ytd-player`, `.html5-video-player`), playback controls, overlays, and ad slots (`ytd-ad-slot-renderer`, `.ytp-ad-module`, `ytd-display-ad-renderer`) are strictly excluded. PlainPage never downloads video/audio streams, circumvents playback/ads, or scrapes YouTube content. Any promotional demo videos using realistic AI voiceover/media on YouTube must enable YouTube Studio's Altered or Synthetic Content disclosure.

## 4. Copyright, Fair Reading & International Legal Compliance
PlainPage performs purely ephemeral, local, user-initiated text simplification and translation inside the user's browser for reading accessibility and comprehension in alignment with the *Copyright Act 1968 (Cth)* and international copyright principles. It does not republish, scrape, redistribute, or bypass paywalls on copyrighted works. Users remain responsible for respecting applicable copyright and publisher terms when saving personal excerpts locally. PlainPage also complies with the *Spam Act 2003 (Cth)*, *Online Safety Act 2021 (Cth)*, GDPR/UK GDPR, EU AI Act (Regulation (EU) 2024/1689 Art. 50), EU Cyber Resilience Act (Art. 14), EU DSA, CCPA/CPRA, Singapore PDPA, COPPA, EAA / WCAG 2.2 AA, and applicable export-control laws.

## 5. Australian Consumer Law Notice
Nothing in PlainPage's documentation, UI, or MIT License excludes, restricts, or modifies any consumer guarantee, right, or remedy conferred by Schedule 2 of the *Competition and Consumer Act 2010 (Cth)* (Australian Consumer Law) or any other applicable law that cannot lawfully be excluded.
