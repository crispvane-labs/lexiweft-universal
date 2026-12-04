#!/usr/bin/env python3
"""
Builds and validates self-contained unpacked directories and release ZIP packages
for Chromium (Chrome/Edge/Brave/Arc/ChromeOS/GoogleBook), Firefox (Desktop/Android),
Safari (macOS/iOS/iPadOS/visionOS), and the standalone Universal Snippet Vault PWA.
"""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]
CORE_DIR = ROOT / "core"
EXT_DIR = ROOT / "apps" / "browser-extension"
PWA_DIR = ROOT / "apps" / "web-pwa"
DIST_DIR = ROOT / "dist"
STORE_ASSETS_DIR = ROOT / "store-assets"
ANDROID_PWA_ASSET_DIR = ROOT / "apps" / "android" / "app" / "src" / "main" / "assets" / "web-pwa"
HARMONYOS_PWA_RAWFILE_DIR = ROOT / "apps" / "harmonyos" / "entry" / "src" / "main" / "resources" / "rawfile" / "web-pwa"
POST_BUILD_TESTS = {"extension-runtime.test.js", "platform-parity.test.js"}
DETERMINISTIC_ZIP_TIMESTAMP = (2026, 1, 1, 0, 0, 0)

CONTENT_BUNDLE_ORDER = [
    CORE_DIR / "safety-lists" / "safety-data.js",
    CORE_DIR / "defaults.js",
    CORE_DIR / "safety-guard.js",
    CORE_DIR / "site-rules.js",
    CORE_DIR / "dom-extractor.js",
    CORE_DIR / "platform-profiles.js",
    EXT_DIR / "src" / "content-runtime.js",
]

FORBIDDEN_ZIP_PARTS = {".git", ".DS_Store", "tests", "package.json", "node_modules"}
MAX_CWS_ZIP_BYTES = 2 * 1024 * 1024 * 1024  # 2 GB Chrome Web Store cap


def sync_safety_data_js() -> None:
    lists_dir = CORE_DIR / "safety-lists"
    banks_au = json.loads((lists_dir / "banks-au.json").read_text(encoding="utf-8"))
    banks_global = json.loads((lists_dir / "banks-global.json").read_text(encoding="utf-8"))
    portals = json.loads((lists_dir / "high-risk-portals.json").read_text(encoding="utf-8"))
    threats = json.loads((lists_dir / "threat-hashes.json").read_text(encoding="utf-8"))
    out = (
        "/**\n"
        " * PlainPage Universal — Compiled Sync Safety Lists (Generated from JSON sources)\n"
        " * Zero-PII shared core module. Compatible with Chrome, Firefox, Safari, Node, and PWA.\n"
        " */\n"
        f"export const BANKS_AU = {json.dumps(banks_au, indent=2)};\n\n"
        f"export const BANKS_GLOBAL = {json.dumps(banks_global, indent=2)};\n\n"
        f"export const HIGH_RISK_PORTALS = {json.dumps(portals, indent=2)};\n\n"
        f"export const THREAT_HASHES = {json.dumps(threats, indent=2)};\n"
    )
    (lists_dir / "safety-data.js").write_text(out, encoding="utf-8")


def strip_esm_syntax(source: str) -> str:
    cleaned = re.sub(r"(?ms)^import\s+[\s\S]*?from\s+['\"][^'\"]+['\"];\s*", "", source)
    cleaned = re.sub(r"(?m)^import\s+['\"][^'\"]+['\"];\s*", "", cleaned)
    cleaned = re.sub(r"(?m)^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)", "", cleaned)
    return cleaned.strip()


def build_content_bundle(dest_path: Path) -> None:
    parts = [
        "/* PlainPage — Adaptive Reader for Gemini™ (Zero-PII Bundle) */",
        "/* PlainPage Bundled Content Script (IIFE) */",
        "(function () {",
        "'use strict';",
    ]
    for src_file in CONTENT_BUNDLE_ORDER:
        parts.append(f"// --- {src_file.name} ---")
        parts.append(strip_esm_syntax(src_file.read_text(encoding="utf-8")))
    parts.append("})();\n")
    dest_path.write_text("\n\n".join(parts), encoding="utf-8")


def validate_manifest(manifest_path: Path, channel: str) -> None:
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if data.get("manifest_version") != 3:
        raise ValueError(f"{manifest_path}: manifest_version must be 3")
    desc = data.get("description", "")
    if len(desc) > 132:
        raise ValueError(f"{manifest_path}: description exceeds 132 chars ({len(desc)})")
    if channel == "chromium" and "author" in data:
        raise ValueError(f"{manifest_path}: deprecated 'author' key must be omitted for Chrome Web Store")


def write_zip_from_dir(source_dir: Path, zip_path: Path) -> int:
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(source_dir.rglob("*")):
            if file_path.is_dir():
                continue
            rel = file_path.relative_to(source_dir)
            if any(part in FORBIDDEN_ZIP_PARTS or part.startswith(".") for part in rel.parts):
                continue
            if rel.as_posix().startswith("core/safety-lists/") and rel.suffix.lower() == ".json":
                continue
            info = zipfile.ZipInfo(filename=rel.as_posix(), date_time=DETERMINISTIC_ZIP_TIMESTAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            zf.writestr(info, file_path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    size = zip_path.stat().st_size
    if size >= MAX_CWS_ZIP_BYTES:
        raise ValueError(f"{zip_path} exceeds 2 GB cap ({size} bytes)")
    return size


def build_extension_target(target_name: str, manifest_filename: str, zip_filename: str) -> None:
    unpacked_dir = DIST_DIR / f"{target_name}-unpacked"
    if unpacked_dir.exists():
        shutil.rmtree(unpacked_dir)
    unpacked_dir.mkdir(parents=True, exist_ok=True)

    shutil.copy2(EXT_DIR / "manifests" / manifest_filename, unpacked_dir / "manifest.json")
    validate_manifest(unpacked_dir / "manifest.json", target_name)

    shutil.copy2(EXT_DIR / "LICENSE", unpacked_dir / "LICENSE")
    shutil.copytree(EXT_DIR / "icons", unpacked_dir / "icons")
    shutil.copytree(CORE_DIR, unpacked_dir / "core", ignore=shutil.ignore_patterns(".*", "*.json"))

    src_dest = unpacked_dir / "src"
    src_dest.mkdir(parents=True, exist_ok=True)
    for item in (EXT_DIR / "src").iterdir():
        if item.name.startswith(".") or item.name == "content-runtime.js":
            continue
        shutil.copy2(item, src_dest / item.name)

    bundle_path = src_dest / "content.bundle.js"
    build_content_bundle(bundle_path)

    for js_file in [bundle_path, src_dest / "background.js", src_dest / "popup.js", src_dest / "options.js"]:
        subprocess.run(["node", "--check", str(js_file)], check=True)

    zip_path = DIST_DIR / zip_filename
    size = write_zip_from_dir(unpacked_dir, zip_path)
    print(f"Built {target_name}: {unpacked_dir.relative_to(ROOT)} + {zip_path.relative_to(ROOT)} ({size} bytes)")


def build_pwa_dist() -> None:
    pwa_out = DIST_DIR / "web-pwa"
    if pwa_out.exists():
        shutil.rmtree(pwa_out)
    shutil.copytree(PWA_DIR, pwa_out, ignore=shutil.ignore_patterns(".*"))
    shutil.copytree(CORE_DIR, pwa_out / "core", ignore=shutil.ignore_patterns(".*", "*.json"))
    subprocess.run(["node", "--check", str(pwa_out / "app.js")], check=True)
    pwa_zip = DIST_DIR / "plainpage-web-pwa-0.1.0.zip"
    size = write_zip_from_dir(pwa_out, pwa_zip)
    print(f"Built PWA: {pwa_out.relative_to(ROOT)} + {pwa_zip.relative_to(ROOT)} ({size} bytes)")


def stage_native_pwa_assets() -> None:
    pwa_out = DIST_DIR / "web-pwa"
    for target_dir in (ANDROID_PWA_ASSET_DIR, HARMONYOS_PWA_RAWFILE_DIR):
        if target_dir.exists():
            shutil.rmtree(target_dir)
        target_dir.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(pwa_out, target_dir, ignore=shutil.ignore_patterns(".*"))
        print(f"Staged native PWA assets: {target_dir.relative_to(ROOT)}")


def write_sha256_manifest() -> Path:
    artifact_paths: list[Path] = list(sorted(DIST_DIR.glob("*.zip")))
    if STORE_ASSETS_DIR.exists():
        artifact_paths.extend(sorted(STORE_ASSETS_DIR.glob("*.png")))
    artifact_paths = sorted(artifact_paths, key=lambda p: p.relative_to(ROOT).as_posix())

    lines: list[str] = []
    for artifact in artifact_paths:
        digest = hashlib.sha256(artifact.read_bytes()).hexdigest()
        rel = artifact.relative_to(ROOT).as_posix()
        lines.append(f"{digest}  {rel}")

    manifest_path = DIST_DIR / "SHA256SUMS.txt"
    manifest_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote deterministic checksum manifest: {manifest_path.relative_to(ROOT)} ({len(lines)} artifacts)")
    return manifest_path


def main() -> None:
    sync_safety_data_js()
    subprocess.run([sys.executable, "-B", str(ROOT / "compliance" / "scripts" / "generate_icons.py")], check=True)
    core_tests = [
        str(p)
        for p in sorted((ROOT / "tests").glob("*.test.js"))
        if p.name not in POST_BUILD_TESTS
    ]
    subprocess.run(["node", "--test", *core_tests], check=True)

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    build_extension_target("chromium", "manifest.chromium.json", "plainpage-chromium-0.1.0.zip")
    build_extension_target("firefox", "manifest.firefox.json", "plainpage-firefox-0.1.0.zip")
    build_extension_target("safari", "manifest.safari.json", "plainpage-safari-0.1.0.zip")
    build_pwa_dist()
    stage_native_pwa_assets()
    write_sha256_manifest()

    post_build_tests = [
        str(ROOT / "tests" / name)
        for name in sorted(POST_BUILD_TESTS)
        if (ROOT / "tests" / name).exists()
    ]
    if post_build_tests:
        subprocess.run(["node", "--test", *post_build_tests], check=True)

    print("All packages built and syntax-verified cleanly.")


if __name__ == "__main__":
    main()
