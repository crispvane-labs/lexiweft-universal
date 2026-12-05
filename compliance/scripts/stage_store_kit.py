#!/usr/bin/env python3
"""
Lexiweft Universal — Deterministic Zero-PII Multi-Store Submission Kit Stager.

Consolidates verified release ZIPs, store screenshots/tiles, zero-JS static public
legal/support pages, and the Android 16 release AAB (when built) into a clean,
untracked local staging directory (default: dist/store-submission-kit/) with a
KIT_SHA256SUMS.txt manifest and Zero-PII SUBMISSION_GUIDE.md.
"""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
DEFAULT_OUT_DIR = DIST_DIR / "store-submission-kit"
STORE_ASSETS_DIR = ROOT / "store-assets"
ANDROID_AAB = ROOT / "apps" / "android" / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"


def copy_required(src: Path, dst: Path) -> None:
    if not src.is_file():
        raise FileNotFoundError(f"Missing required built artifact: {src.relative_to(ROOT).as_posix()} (run npm run package first)")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def stage_kit(out_dir: Path) -> dict[str, int]:
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    copy_required(DIST_DIR / "lexiweft-chromium-0.1.0.zip", out_dir / "chromium" / "lexiweft-chromium-0.1.0.zip")
    copy_required(DIST_DIR / "lexiweft-firefox-0.1.0.zip", out_dir / "firefox" / "lexiweft-firefox-0.1.0.zip")
    copy_required(DIST_DIR / "lexiweft-source-0.1.0.zip", out_dir / "firefox" / "lexiweft-source-0.1.0.zip")
    copy_required(DIST_DIR / "lexiweft-safari-0.1.0.zip", out_dir / "safari" / "lexiweft-safari-0.1.0.zip")
    copy_required(DIST_DIR / "lexiweft-web-pwa-0.1.0.zip", out_dir / "web-pwa" / "lexiweft-web-pwa-0.1.0.zip")
    copy_required(DIST_DIR / "lexiweft-public-pages-0.1.0.zip", out_dir / "public-pages" / "lexiweft-public-pages-0.1.0.zip")

    public_pages_src = DIST_DIR / "public-pages"
    if not public_pages_src.is_dir():
        raise FileNotFoundError("Missing dist/public-pages directory; run npm run package first.")
    for item in sorted(public_pages_src.iterdir()):
        if item.is_file() and not item.name.startswith("."):
            shutil.copy2(item, out_dir / "public-pages" / item.name)

    android_staged = 0
    if ANDROID_AAB.is_file():
        dst_aab = out_dir / "android" / ANDROID_AAB.name
        dst_aab.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ANDROID_AAB, dst_aab)
        android_staged = 1

    store_assets_staged = 0
    if STORE_ASSETS_DIR.is_dir():
        for png in sorted(STORE_ASSETS_DIR.glob("*.png")):
            if png.is_file():
                dst_png = out_dir / "store-assets" / png.name
                dst_png.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(png, dst_png)
                store_assets_staged += 1

    guide_text = """# Lexiweft Universal v0.1.0 — Local Multi-Store Submission Kit

All artifacts in this folder are 100% Zero-PII and checksummed in `KIT_SHA256SUMS.txt`.
Refer to `docs/RELEASE_KIT.md` for copy-paste store descriptions, permission justifications,
Data Safety / App Privacy answers, and EU DSA trader dashboard instructions.

## Folder Map
- `chromium/lexiweft-chromium-0.1.0.zip` — Chrome Web Store & Microsoft Edge Add-ons MV3 package.
  *(If generating an untracked CWS build with verified publisher attribution, run `npm run package:cws-attributed` and verify with `npm run audit:store`.)*
- `firefox/lexiweft-firefox-0.1.0.zip` — Mozilla Add-ons (AMO) Desktop & Android MV3 package (`data_collection_permissions.required = ["none"]`).
- `firefox/lexiweft-source-0.1.0.zip` — Deterministic reviewer source archive with embedded `REVIEWER_BUILD_INSTRUCTIONS.md`.
- `safari/lexiweft-safari-0.1.0.zip` — Safari Web Extension bundle (wrapped via `apps/apple/convert-safari-extension.sh` with `PrivacyInfo.xcprivacy`).
- `web-pwa/lexiweft-web-pwa-0.1.0.zip` — Standalone offline `Lexiweft Studio` PWA bundle.
- `public-pages/` — Zero-JS, strict-CSP WCAG 2.2 AA Privacy Policy, Support, and Legal HTML pages + ZIP.
- `android/app-release.aab` — Android 16 (`API 36`) R8-shrunk pure-Kotlin release bundle (`0` `.so` files, `vcsInfo.include = false`, `bundletool` verified) when built locally.
- `store-assets/` — 24-bit RGB metadata-free screenshots (`1280x800`) and promotional tiles (`440x280`, `1400x560`).
"""
    (out_dir / "SUBMISSION_GUIDE.md").write_text(guide_text, encoding="utf-8")

    checksum_lines: list[str] = []
    staged_files = sorted(
        p for p in out_dir.rglob("*") if p.is_file() and p.name != "KIT_SHA256SUMS.txt"
    )
    for file_path in staged_files:
        digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
        rel = file_path.relative_to(out_dir).as_posix()
        checksum_lines.append(f"{digest}  {rel}")
    (out_dir / "KIT_SHA256SUMS.txt").write_text("\n".join(checksum_lines) + "\n", encoding="utf-8")

    return {
        "total_staged_files": len(staged_files),
        "android_aab_staged": android_staged,
        "store_assets_staged": store_assets_staged,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Stage deterministic Zero-PII multi-store submission kit.")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR, help="Output staging directory.")
    args = parser.parse_args(argv)

    out_dir = args.out_dir.expanduser().resolve()
    summary = stage_kit(out_dir)
    try:
        display_dir = out_dir.relative_to(ROOT).as_posix()
    except ValueError:
        display_dir = out_dir.name
    print(
        f"Staged Zero-PII Multi-Store Submission Kit: {display_dir} "
        f"({summary['total_staged_files']} files, android_aab={summary['android_aab_staged']}, store_assets={summary['store_assets_staged']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
