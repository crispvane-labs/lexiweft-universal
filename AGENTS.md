# AGENTS.md — Lexiweft Universal

Cross-platform adaptive web reader and Lexiweft Studio offline snippet library with a non-overridable local Hard Safety Guard.

## Core Engineering & Governance Rules (Mandatory)

- **Zero-PII Hygiene:** Never commit Personal Identifying Information (PII) in source code, comments, docs, test fixtures, screenshots/image metadata, build artifacts, or commit messages. This includes personal legal names, personal emails, street addresses, phone numbers, local OS usernames or home-directory paths, personal analytics/account IDs, or secrets/tokens.
- **Commit Identity:** Use a neutral contributor name and a GitHub `noreply` email (e.g. `Crispvane Labs Contributors <contributors@users.noreply.github.com>`).
- **Minimal Permissions & Dependencies:** Keep runtime dependencies minimal or zero where possible; request only the narrowest permissions required for the single stated purpose.
- **Security & CI Hygiene:** Pin third-party GitHub Actions to full commit SHAs, keep secrets out of version control, and never add telemetry or tracking.
- **Documentation Integrity:** Preserve existing comments, docstrings, and licence headers unrelated to your change.
- **Before Opening a PR:** Run the repository's verification commands below and confirm a clean `git status` with no untracked build/test artifacts.

## Commands

```bash
npm run package  # Builds browser/platform distribution packages into dist/
npm test         # Runs Node 22 native test suite (tests/*.test.js; requires dist/ built first)
npm run audit    # Runs Zero-PII audit (compliance/scripts/audit_pii.py)
npm run audit:rc # Runs strict release-candidate audit
```

## Repository-Specific Guidelines

- **Hard Safety Guard is non-overridable:** Never weaken Layer 1–4 safety checks or allow user whitelists to bypass them. Keep `safety-data.js` synchronized with canonical JSON safety list files.
- Always run `npm run package && npm test` (and `npm run audit`) before opening a PR — parity tests validate built artifacts in `dist/`.
- Keep `dist/` and local store attribution files (`store-attribution.local.json`) out of version control.
