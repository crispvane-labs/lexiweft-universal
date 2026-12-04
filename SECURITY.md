# Security Policy — PlainPage Universal

**Baseline Verified:** 5 December 2026  
**Maintainer:** PlainPage Universal Contributors

## 1. Supported Versions

Security patches are provided for the latest published release of PlainPage Universal across all supported browser extension stores, the standalone Web PWA, Apple container targets, Android 16 (API 36), and HarmonyOS NEXT:

| Version | Supported |
| :--- | :---: |
| `0.1.x` (latest) | Yes |
| Older snapshots | No |

## 2. Reporting a Vulnerability (Coordinated Disclosure)

Please **do not** disclose security vulnerabilities in public GitHub issues, pull requests, or public store reviews.

1. Use **GitHub Private Vulnerability Reporting** (`Security` -> `Advisories` -> `Report a vulnerability`) in the official PlainPage Universal repository.
2. Include the affected version, target platform (Chromium/Firefox/Safari/Web PWA/Apple/Android/HarmonyOS), minimal reproduction steps, and security impact.

## 3. Response & EU Cyber Resilience Act (CRA Article 14) Timelines

PlainPage Universal maintains operational readiness aligned with **EU Cyber Resilience Act (Regulation (EU) 2024/2847) Article 14** (active 11 September 2026):

- **Critical / Actively Exploited Vulnerabilities (`<= 24 hours`):** Initial acknowledgement and early-warning triage within 24 hours, supporting EU CRA Article 14(2)(a) 24-hour early-warning reporting to ENISA / relevant CSIRTs where applicable.
- **Standard Vulnerability Reports (`<= 72 hours`):** Formal assessment and status update within 72 hours, supporting EU CRA Article 14(2)(b) notification timelines.
- **Remediation & Provenance:** Confirmed vulnerabilities are patched on an isolated branch, verified against automated unit/E2E/parity tests (`npm test`), multi-channel Zero-PII & OWASP/CSP gates (`compliance/scripts/audit_pii.py` and `audit_project.py --strict`), regenerated deterministic release packages (`dist/SHA256SUMS.txt`), and an updated CycloneDX 1.5 SBOM (`compliance/sbom.cdx.json`).

## 4. Client-Only Security Boundary

PlainPage Universal operates **zero developer servers**, stores all profiles, snippets, and optional API keys locally on-device, enforces strict browser/WebView Content Security Policy (`connect-src 'self' https://generativelanguage.googleapis.com; object-src 'none'; base-uri 'none'; form-action 'none'`), and enforces a non-overridable 4-layer local Hard Safety Guard on banking, dark-web, threat, and active credential/payment pages.
