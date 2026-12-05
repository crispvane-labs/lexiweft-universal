#!/usr/bin/env python3
"""
Lexiweft Universal — Deterministic Store-Reviewer Source Archive Builder.

Builds a clean, Zero-PII, byte-for-byte reproducible source-code archive
(dist/lexiweft-source-0.1.0.zip) with embedded offline build instructions
(REVIEWER_BUILD_INSTRUCTIONS.md) for Mozilla AMO or store-review requests.
Uses Python 3 standard library only and excludes .git, hidden dotfiles,
dist/, store-assets/, binary wrapper jars, and native build caches.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT_ZIP = ROOT / "dist" / "lexiweft-source-0.1.0.zip"
DETERMINISTIC_ZIP_TIMESTAMP = (2026, 1, 1, 0, 0, 0)

SOURCE_ROOT_DIRS: tuple[str, ...] = (
    "core",
    "apps/browser-extension",
    "apps/web-pwa",
    "compliance",
    "docs",
    "scripts",
    "tests",
)

SOURCE_ROOT_FILES: tuple[str, ...] = (
    "LICENSE",
    "README.md",
    "SECURITY.md",
    "THIRD_PARTY_NOTICES.md",
    "package.json",
)

FORBIDDEN_DIR_NAMES = {
    ".git",
    ".github",
    ".githooks",
    "__pycache__",
    "node_modules",
    "dist",
    "store-assets",
    "build",
    "generated-xcode",
    ".gradle",
    ".hvigor",
    "DerivedData",
}

FORBIDDEN_SUFFIXES = {
    ".pyc",
    ".pyo",
    ".jar",
    ".zip",
    ".apk",
    ".aab",
    ".jks",
    ".keystore",
    ".p8",
    ".p12",
    ".pem",
    ".ipa",
    ".xcarchive",
    ".map",
}

FORBIDDEN_FILENAMES = {
    ".DS_Store",
    ".env",
    "keystore.properties",
    "store-attribution.local.json",
}

REVIEWER_BUILD_INSTRUCTIONS = """# Lexiweft Universal — Store Reviewer Offline Build Instructions

- **Version:** `0.1.0`
- **Targets Covered:** Firefox MV3 (`dist/lexiweft-firefox-0.1.0.zip`), Chromium MV3 (`dist/lexiweft-chromium-0.1.0.zip`), Safari MV3 (`dist/lexiweft-safari-0.1.0.zip`), Standalone Web PWA (`dist/lexiweft-web-pwa-0.1.0.zip`), and Static Public Legal Pages (`dist/lexiweft-public-pages-0.1.0.zip`)

## 1. Zero-Dependency Toolchain Requirements
- **Operating System:** macOS, Linux, or Windows
- **Node.js:** `>= 20` (tested on Node.js `22`) — used exclusively for `node --check` syntax validation and built-in `node --test` unit/E2E tests.
- **Python 3:** `>= 3.11` (standard library only; **zero** `pip` packages and **zero** `npm` packages are installed or downloaded).
- **Zero Minifiers or Transpilers:** All JavaScript files (`core/*.js`, `apps/browser-extension/src/*.js`, and concatenated `src/content.bundle.js`) are unminified, unobfuscated plain ECMAScript.

## 2. Exact Offline Reproduction Steps

From the unpacked root directory of this source archive:

```bash
# 1. Compile safety JSON lists, generate metadata-free PNG icons, bundle unminified
#    src/content.bundle.js, package all deterministic ZIPs, and generate SHA256SUMS.txt
python3 -B compliance/scripts/package_all.py

# 2. Verify all unit, MV3 E2E, and cross-platform parity tests pass
npm test

# 3. Verify Zero-PII, dangerous-sink, PNG metadata, MV3 manifest, and SBOM integrity
npm run audit
python3 -B compliance/scripts/audit_rc_strict.py --skip-git-log
```

## 3. Verifying Byte-for-Byte Reproducibility
- `compliance/scripts/package_all.py` writes fixed `ZipInfo` timestamps (`2026-01-01 00:00:00`) and sorted entries so consecutive runs produce identical SHA-256 digests in `dist/SHA256SUMS.txt`.
- Running `shasum -a 256 -c dist/SHA256SUMS.txt` confirms every rebuilt archive matches its recorded digest cleanly.
"""


def collect_source_entries(root: Path = ROOT) -> list[tuple[str, bytes]]:
    entries: dict[str, bytes] = {
        "REVIEWER_BUILD_INSTRUCTIONS.md": REVIEWER_BUILD_INSTRUCTIONS.encode("utf-8"),
    }

    for rel_file in SOURCE_ROOT_FILES:
        file_path = root / rel_file
        if file_path.is_file():
            entries[rel_file] = file_path.read_bytes()

    for rel_dir in SOURCE_ROOT_DIRS:
        dir_path = root / rel_dir
        if not dir_path.is_dir():
            continue
        for file_path in sorted(dir_path.rglob("*")):
            if not file_path.is_file() or file_path.is_symlink():
                continue
            rel = file_path.relative_to(root)
            if any(part in FORBIDDEN_DIR_NAMES or part.startswith(".") for part in rel.parts):
                continue
            if file_path.name in FORBIDDEN_FILENAMES or file_path.name.lower().startswith(".env."):
                continue
            if file_path.suffix.lower() in FORBIDDEN_SUFFIXES:
                continue
            entries[rel.as_posix()] = file_path.read_bytes()

    return sorted(entries.items(), key=lambda pair: pair[0])


def build_source_archive(out_zip: Path = DEFAULT_OUT_ZIP) -> int:
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    if out_zip.exists():
        out_zip.unlink()

    entries = collect_source_entries(ROOT)
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel_name, payload in entries:
            info = zipfile.ZipInfo(filename=rel_name, date_time=DETERMINISTIC_ZIP_TIMESTAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            zf.writestr(info, payload, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    size = out_zip.stat().st_size
    try:
        display_rel = out_zip.relative_to(ROOT).as_posix()
    except ValueError:
        display_rel = str(out_zip)
    print(f"Built Reviewer Source Archive: {display_rel} ({len(entries)} files, {size} bytes)")
    return size


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build deterministic store-reviewer source archive.")
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT_ZIP,
        help="Destination ZIP path (default: dist/lexiweft-source-0.1.0.zip).",
    )
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    build_source_archive(args.out.resolve())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
