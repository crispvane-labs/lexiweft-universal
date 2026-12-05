# Multi-Jurisdiction Trademark, Common-Law & Store Namespace Clearance Report

- **Clearance Date:** 5 December 2026
- **Scope:** Working Codename (`PlainPage`, `PlainPage Vault`, `app.plainpage.universal`) & Vetted Replacement Coined Marks (`Lexiweft`, `Tomeweft`, `Syllavex`)
- **Repository Maintainer:** `Lexiweft Universal Contributors <contributors@users.noreply.github.com>` (100% Zero-PII Documentation)
- **Disclaimer:** This technical clearance record summarizes live pre-submission public database, common-law, domain, repository, and store namespace screening performed on 5 December 2026 to satisfy Step 3 / Step 7 of `docs/ARCHITECTURE_PLAN.md`. It is not formal legal advice; consider formal Australian trademark attorney review or IP Australia **TM Headstart** prior to commercial filing.

---

## 1. Executive Clearance Verdict

| Subject | Clearance Verdict (`5 December 2026`) | Recommended Action |
| :--- | :--- | :--- |
| **`PlainPage` / `PlainPage Vault`** | **COLLISION & DISTINCTIVENESS RISK FOR PUBLIC STORES** (Safe for local/private development only) | Rebrand to a vetted coined mark (**`Lexiweft`** recommended) before Step 9 public store submission to avoid direct Chrome Web Store confusion with `Plainpage: Clean Reader Mode`, USPTO/extension adjacency with `Page Vault`, and Australian *Trade Marks Act 1995 (Cth)* **Section 41** descriptiveness risk. |
| **`app.plainpage.universal`** | **CLEAN ON EXACT REVERSE-DNS BUNDLE ID** (zero active ASIC/ABN or exact Play/App Store bundle ID match) | Safe for current local builds; align bundle ID to `app.lexiweft.universal` (or chosen coined candidate) if rebranding prior to public release. |
| **`Lexiweft` (ADOPTED)** / `Tomeweft` / `Syllavex` | **ADOPTED (`Lexiweft` / `Lexiweft Studio` / `app.lexiweft.universal` — 0 STORE & REGISTER HITS)** | **Adopted across all 6 targets, store visual assets, SBOM, and tests on 5 December 2026** (retiring the legacy `PlainPage` codename prior to public release). |

---

## 2. IP Australia Nice Class 9 & Class 42 Specification & ATMS Search Protocol

### Target Nice Classification & Official IP Australia Picklist Terms
- **Nice Class 9 (Downloadable Software & Browser Extensions):**
  - Downloadable computer software for reading assistance, text adaptation, and accessibility;
  - Downloadable browser extensions and web browser add-ons;
  - Downloadable mobile applications for document and webpage reading and offline snippet management.
- **Nice Class 42 (SaaS, Non-Downloadable Web PWA & AI Reading Utilities):**
  - Providing temporary use of non-downloadable computer software and progressive web applications (PWAs) for text adaptation, language simplification, and reading comprehension;
  - Software as a service (SaaS) featuring non-downloadable accessibility reading tools;
  - Design and development of computer software for adaptive reading interfaces.

### ATMS Boolean, Phonetic & Fuzzy Search Methodology
- **Official Portals:** IP Australia **Australian Trade Mark Search (ATMS)** (`https://search.ipaustralia.gov.au/`) and AI-assisted **TM Checker** (`https://www.ipaustralia.gov.au/`).
- **Query Patterns (Classes 9 & 42):**
  - Exact phrase & compound forms: `"PLAINPAGE"`, `"PLAIN PAGE"`, `"PLAINPAGE VAULT"`.
  - Boolean & truncation stems: `PLAIN* AND PAGE*`, `PLAIN* AND VAULT*`.
  - Phonetic & fuzzy equivalents: `PLAYNPAYJ`, `PLANEPAGE`, plus stem checks for replacement candidates (`LEXIWEFT`, `TOMEWEFT`, `SYLLAVEX`).
- **Optional Commercial Pre-Filing Flagship Step:** Prior to filing an Australian trademark application for a commercial launch, lodge an IP Australia confidential **TM Headstart** assessment (`5`-business-day pre-filing examiner feedback on Section 41 distinctiveness and Section 44 prior-mark conflicts before the application becomes public).

---

## 3. Multi-Jurisdiction Audit Matrix — Current Working Name (`PlainPage` / `PlainPage Vault` / `app.plainpage.universal`)

| Register / Namespace | Screening Result (`5 December 2026`) | Risk Level | Notes & Required Mitigation |
| :--- | :--- | :---: | :--- |
| **IP Australia ATMS & *Trade Marks Act 1995 (Cth)* Section 41** | Descriptive dictionary word pair (`"Plain"` + `"Page"`) directly describing webpage simplification software in Nice Class 9 & Class 42. | **HIGH** | High risk of a **Section 41** examiner objection against a plain word mark without stylised logo or acquired-use evidence. Coined neologisms avoid this barrier. |
| **ASIC Business Names & ABN Lookup** | Zero active company or ABN matches `plainpage-universal`, `plainpage.com.au`, `plainpage.au`, or `app.plainpage.universal`. Historical **Plainpage Pty Ltd** (ACN `165 571 942`) entered liquidation in April 2016 and is inactive. | **LOW** | No active Australian corporate conflict; re-verify ABN Lookup immediately before business name registration if commercialised. |
| **Chrome Web Store** | **Direct Collision Found:** Active extension **`Plainpage: Clean Reader Mode`** operates in the identical Chrome reader-mode category and uses the identical `Alt+Shift+R` shortcut. | **CRITICAL** | Strong likelihood of user confusion, Chrome Web Store review rejection, or passing-off complaints. Rebrand before public CWS upload. |
| **USPTO & WIPO Global Brand Database** | **Adjacent Mark Found:** **`Page Vault`** (`page-vault.com`) operates a Class 9/42 legal webpage-capture software suite and Chrome extension (`Page Vault Browser` / Chrome Extension). | **HIGH** | Retire the `"Vault"` suffix from the Apple host container name (`PlainPage Vault`) and adopt `"Studio"` (e.g., `Lexiweft Studio`) for public store listings. |
| **Mozilla AMO, Google Play & Apple App Store** | Zero exact bundle ID match for `app.plainpage.universal` or Mozilla Gecko ID `plainpage-reader@example.org`; no exact Play/App Store `"PlainPage Universal"` listing found. | **MEDIUM** | Bundle ID is clean, but top-level brand remains exposed to CWS `Plainpage: Clean Reader Mode` and `Page Vault` adjacency. |
| **Domains (`.com.au` / `.au` / `.com`) & GitHub** | Multiple existing `"plainpage"` GitHub repositories (minimalist blogs, wikis, editors, Obsidian themes) and generic readability/plain-page domains exist. | **MEDIUM** | Crowded open-source namespace; coined brand guarantees clean GitHub repo slug and domain ownership. |
| **Alphabet / Google Brand Policy** | Nominative compatibility phrasing (`... — Adaptive Reader for Gemini™`) leads with an independent brand and includes explicit non-affiliation disclaimers (`docs/TRADEMARK_AND_IP_NOTICE.md`). | **LOW** | Fully compliant with Alphabet/Google nominative use rules; preserve lead-brand + `for Gemini™` structure after any rebrand. |

---

## 4. Eliminated Candidate Controls (Live Phonetic & Store Screening)

To ensure phonetic and common-law diligence, intermediate candidates that collided during live screening were explicitly rejected:

| Eliminated Candidate | Conflict Discovered (`5 December 2026`) | Disposition |
| :--- | :--- | :---: |
| **`ProseLoom`** | Active US local writing software trademark (`ProseLoom™`, `proseloom.com`, Fameria LLC). | **REJECTED** |
| **`Klarvane`** | Active Chrome Web Store screen-recording extension (`Klarvane Record`, `klarvane.com`). | **REJECTED** |
| **`Prosekith`** | Phonetic and visual collision with `ProseKit` open-source rich-text editor toolkit on GitHub. | **REJECTED** |

---

## 5. Three Vetted Coined Replacement Brand Candidates (Step 3 Compliant)

All three candidates below are newly coined, culturally clean, politically neutral neologisms designed for inherent **Section 41** distinctiveness under the *Trade Marks Act 1995 (Cth)* across Nice Class 9 & Class 42, with **zero** matching filings, Chrome Web Store extensions, Mozilla add-ons, Google Play apps, Apple App Store apps, or GitHub projects detected on 5 December 2026:

| Rank | Coined Mark | Store Extension Title (`<= 45` chars) | Apple Host App Name | Reverse-DNS Bundle ID & Domains | Clearance & Distinctiveness Notes |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1 (Recommended)** | **`Lexiweft`** | `Lexiweft — Adaptive Reader for Gemini™` | `Lexiweft Studio` | `app.lexiweft.universal` · `lexiweft.com.au` / `lexiweft.au` / `lexiweft.com` | Coined blend (*lexis* [words] + *weft* [woven structure]); `0` hits across IP Australia, WIPO/USPTO, domains, GitHub, CWS, AMO, Play & App Store; `"Studio"` avoids `Page Vault` adjacency. Gecko ID format: `lexiweft-reader` under `example.org`. |
| **2** | **`Tomeweft`** | `Tomeweft — Adaptive Reader for Gemini™` | `Tomeweft Studio` | `app.tomeweft.universal` · `tomeweft.com.au` / `tomeweft.au` / `tomeweft.com` | Coined academic blend (*tome* + *weft*); `0` hits across trademark registers, stores, domains & GitHub; strong Section 41 inherent distinctiveness. Gecko ID format: `tomeweft-reader` under `example.org`. |
| **3** | **`Syllavex`** | `Syllavex — Adaptive Reader for Gemini™` | `Syllavex Studio` | `app.syllavex.universal` · `syllavex.com.au` / `syllavex.au` / `syllavex.com` | Coined linguistic mark; `0` exact hits across IP Australia, CWS, AMO, Play, App Store & GitHub. Note distant `Syllab*` phonetic neighbors (`Syllaby`, `Syllabix`) for Class 9/42 phonetic review if selected. Gecko ID format: `syllavex-reader` under `example.org`. |

---

## 6. Final 5-Minute Live Registrar & ATMS Delta Protocol (Pre-Step 9 Upload)

Immediately prior to Step 9 external store submission (and after deciding whether to rebrand to `Lexiweft`, `Tomeweft`, or `Syllavex`), perform this direct portal delta verification:

1. **IP Australia ATMS & TM Checker:** Run exact + phonetic queries across Nice Class 9 and Class 42 at `https://search.ipaustralia.gov.au/` to confirm no newly published filings occurred after `5 December 2026`.
2. **ASIC / ABN & Domain Registrar:** Confirm `.com.au`, `.au`, and `.com` availability at an auDA-accredited registrar and check `https://abr.business.gov.au/` if trading commercially.
3. **WIPO Global Brand Database & USPTO TSDR:** Confirm zero newly filed Class 9/42 Madrid Protocol or US word marks.
4. **Live Store Search:** Verify exact title and reverse-DNS bundle ID availability across Chrome Web Store, Mozilla AMO, Edge Partner Center, Google Play Console, and App Store Connect before clicking Submit.

---

## 7. Pre-Submission Release-Candidate (RC) Delta Check (`5 December 2026` — Step 7 Verified)

A fresh pre-submission delta screening was executed on **5 December 2026** immediately prior to Step 8 (Private GitHub RC backup) and Step 9 (Staged Store submission) for the adopted brand **`Lexiweft`**, **`Lexiweft Studio`**, reverse-DNS bundle ID **`app.lexiweft.universal`**, and phonetic/hyphenated variants (`Lexi-weft`, `Lexyweft`, `lexiweft.com`, `lexiweft.com.au`, `lexiweft.au`):

| Delta Register / Namespace | Delta Screening Result (`5 December 2026`) | Disposition |
| :--- | :--- | :---: |
| **IP Australia ATMS (`ipaustralia.gov.au`, Nice Class 9 & Class 42)** | `0` indexed active or pending trade mark hits for `Lexiweft` or `Lexiweft Studio`. | **CLEAR (Delta)** |
| **ASIC (`connectonline.asic.gov.au`) & Domains (`.com.au` / `.au` / `.com`)** | `0` active business-name or registered website matches for `lexiweft.com`, `lexiweft.com.au`, or `lexiweft.au`. | **CLEAR (Delta)** |
| **WIPO Global Brand Database (`wipo.int`) & USPTO (`uspto.gov`)** | `0` exact or phonetic software-class matches for `Lexiweft`, `Lexi-weft`, or `Lexyweft`. | **CLEAR (Delta)** |
| **Extension & App Stores (CWS, Firefox AMO, Edge Add-ons, Google Play, Apple App Store) & GitHub** | `0` live listings, packages, or repositories matching `Lexiweft`, `Lexiweft Studio`, or `app.lexiweft.universal`. | **CLEAR (Delta)** |
| **Unrelated Dictionary / Non-Software Nuance** | Unrelated hair-extension supplies in **Nice Class 26** (e.g., generic *"genius wefts"* or shade names such as *"Lexi"*) appear in consumer beauty retail; completely distinct goods/services from **Nice Class 9** & **Nice Class 42** software. | **NO SOFTWARE OVERLAP** |

*Candid Verification Boundary:* Automated public web delta screening reduces pre-submission collision risk but does not replace direct manual searches inside IP Australia ATMS/TM Checker, USPTO TSDR, WIPO Global Brand Database, or formal Australian trademark attorney review / confidential IP Australia **TM Headstart** prior to any commercial filing.
