#!/usr/bin/env python3
"""
Builds and validates self-contained unpacked directories and release ZIP packages
for Chromium (Chrome/Edge/Brave/Arc/ChromeOS/GoogleBook), Firefox (Desktop/Android),
Safari (macOS/iOS/iPadOS/visionOS), and the standalone Lexiweft Studio PWA.
"""
import argparse
import hashlib
import html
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
SBOM_PATH = ROOT / "compliance" / "sbom.cdx.json"
ANDROID_GRADLE_PATH = ROOT / "apps" / "android" / "app" / "build.gradle.kts"
ANDROID_PWA_ASSET_DIR = ROOT / "apps" / "android" / "app" / "src" / "main" / "assets" / "web-pwa"
HARMONYOS_PWA_RAWFILE_DIR = ROOT / "apps" / "harmonyos" / "entry" / "src" / "main" / "resources" / "rawfile" / "web-pwa"
POST_BUILD_TESTS = {"extension-runtime.test.js", "platform-parity.test.js"}
DETERMINISTIC_ZIP_TIMESTAMP = (2026, 1, 1, 0, 0, 0)
GRADLE_IMPL_RE = re.compile(r'implementation\(\s*"([^":]+):([^":]+):([^":]+)"\s*\)')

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
        " * Lexiweft Universal — Compiled Sync Safety Lists (Generated from JSON sources)\n"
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
        "/* Lexiweft — Adaptive Reader for Gemini™ (Zero-PII Bundle) */",
        "/* Lexiweft Bundled Content Script (IIFE) */",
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

    for js_file in [bundle_path, src_dest / "background.js", src_dest / "popup.js", src_dest / "options.js", src_dest / "reader.js", src_dest / "studio-fs.js"]:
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
    pwa_zip = DIST_DIR / "lexiweft-web-pwa-0.1.0.zip"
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


def write_cyclonedx_sbom() -> Path:
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    app_name = pkg.get("name", "lexiweft-universal")
    app_version = pkg.get("version", "0.1.0")
    app_license = pkg.get("license", "MIT")
    root_ref = f"pkg:generic/{app_name}@{app_version}"

    components: list[dict[str, object]] = []
    dep_refs: list[str] = []
    if ANDROID_GRADLE_PATH.exists():
        gradle_text = ANDROID_GRADLE_PATH.read_text(encoding="utf-8")
        matches = sorted(set(GRADLE_IMPL_RE.findall(gradle_text)))
        for group, artifact, version in matches:
            purl = f"pkg:maven/{group}/{artifact}@{version}"
            dep_refs.append(purl)
            components.append(
                {
                    "type": "library",
                    "bom-ref": purl,
                    "group": group,
                    "name": artifact,
                    "version": version,
                    "scope": "required",
                    "purl": purl,
                    "licenses": [{"license": {"id": "Apache-2.0"}}],
                    "properties": [
                        {"name": "lexiweft:target", "value": "android"},
                    ],
                }
            )

    sbom = {
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "version": 1,
        "metadata": {
            "component": {
                "type": "application",
                "bom-ref": root_ref,
                "name": app_name,
                "version": app_version,
                "purl": root_ref,
                "licenses": [{"license": {"id": app_license}}],
                "description": (
                    "Zero-PII cross-platform adaptive webpage reader and offline Lexiweft Studio snippet library "
                    "(zero npm runtime dependencies; pure-Kotlin AndroidX runtime components)."
                ),
            }
        },
        "components": components,
        "dependencies": [
            {
                "ref": root_ref,
                "dependsOn": dep_refs,
            }
        ],
    }

    SBOM_PATH.parent.mkdir(parents=True, exist_ok=True)
    SBOM_PATH.write_text(json.dumps(sbom, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote deterministic CycloneDX 1.5 SBOM: {SBOM_PATH.relative_to(ROOT)} ({len(components)} runtime components)")
    return SBOM_PATH


def build_cws_attributed_target(attribution_json: Path, store_out_dir: Path = DIST_DIR) -> Path:
    """
    Opt-in dual-target store packager: injects verified Chrome Web Store publisher
    attribution strictly into untracked cws-attributed-unpacked and
    lexiweft-chromium-cws-attributed-0.1.0.zip without touching Git-tracked
    files, dist/SHA256SUMS.txt, or manifest.json (deprecated 'author' stays omitted).
    """
    raw_cfg = json.loads(attribution_json.read_text(encoding="utf-8"))
    publisher_name = str(raw_cfg.get("publisherName", "")).strip()
    publisher_email = str(raw_cfg.get("publisherEmail", "")).strip()
    if not publisher_name or not publisher_email or "@" not in publisher_email:
        raise ValueError("store-attribution JSON must define non-empty 'publisherName' and valid 'publisherEmail'")

    base_dir = DIST_DIR / "chromium-unpacked"
    if not base_dir.exists():
        raise FileNotFoundError("dist/chromium-unpacked missing; build chromium target first")

    store_out_dir.mkdir(parents=True, exist_ok=True)
    attr_dir = store_out_dir / "cws-attributed-unpacked"
    if attr_dir.exists():
        shutil.rmtree(attr_dir)
    shutil.copytree(base_dir, attr_dir)

    license_path = attr_dir / "LICENSE"
    if license_path.exists():
        lic_text = license_path.read_text(encoding="utf-8")
        license_path.write_text(
            lic_text.replace("Lexiweft Universal Contributors", f"{publisher_name} <{publisher_email}>"),
            encoding="utf-8",
        )

    header_comment = f"/* Developer: {publisher_name} <{publisher_email}> */\n"
    for code_file in sorted(attr_dir.rglob("*")):
        if not code_file.is_file() or code_file.suffix not in {".js", ".css"}:
            continue
        code_text = code_file.read_text(encoding="utf-8")
        code_text = (
            code_text.replace("(Zero-PII Bundle)", "(Chrome Web Store Attributed Bundle)")
            .replace("(Zero-PII)", "(Chrome Web Store Attributed)")
            .replace("Zero-PII shared core module.", "Shared core module.")
        )
        code_file.write_text(header_comment + code_text, encoding="utf-8")

    src_dir = attr_dir / "src"
    safe_name = html.escape(publisher_name)
    safe_email = html.escape(publisher_email)
    html_header = f"<!-- Lexiweft — Adaptive Reader for Gemini™ | Developer: {safe_name} <{safe_email}> -->"
    popup_html = src_dir / "popup.html"
    if popup_html.exists():
        txt = popup_html.read_text(encoding="utf-8")
        txt = txt.replace("<!-- Lexiweft — Adaptive Reader for Gemini™ (Zero-PII) -->", html_header, 1)
        txt = txt.replace(
            "<p>Maintainer: Lexiweft Universal Contributors</p>",
            f'<p>Developer: {safe_name} · <a href="mailto:{safe_email}">{safe_email}</a></p>',
        )
        popup_html.write_text(txt, encoding="utf-8")

    options_html = src_dir / "options.html"
    if options_html.exists():
        txt = options_html.read_text(encoding="utf-8")
        txt = txt.replace("<!-- Lexiweft — Adaptive Reader for Gemini™ (Zero-PII) -->", html_header, 1)
        txt = txt.replace(
            "Maintainer: Lexiweft Universal Contributors",
            f'Developer: {safe_name} · <a href="mailto:{safe_email}">{safe_email}</a>',
        )
        options_html.write_text(txt, encoding="utf-8")

    reader_html = src_dir / "reader.html"
    if reader_html.exists():
        txt = reader_html.read_text(encoding="utf-8")
        txt = txt.replace("<!-- Lexiweft — Adaptive Reader for Gemini™ (Zero-PII) -->", html_header, 1)
        txt = txt.replace(
            "Maintainer: Lexiweft Universal Contributors",
            f'Developer: {safe_name} · <a href="mailto:{safe_email}">{safe_email}</a>',
        )
        reader_html.write_text(txt, encoding="utf-8")

    validate_manifest(attr_dir / "manifest.json", "chromium")
    for js_file in sorted(attr_dir.rglob("*.js")):
        subprocess.run(["node", "--check", str(js_file)], check=True)

    attr_zip = store_out_dir / "lexiweft-chromium-cws-attributed-0.1.0.zip"
    size = write_zip_from_dir(attr_dir, attr_zip)

    subprocess.run(
        [
            sys.executable,
            "-B",
            str(ROOT / "compliance" / "scripts" / "audit_pii.py"),
            "--channel",
            "store",
            "--store-attribution",
            str(attribution_json),
            "--attributed-dir",
            str(store_out_dir),
        ],
        check=True,
    )
    subprocess.run(
        [
            sys.executable,
            "-B",
            str(ROOT / "compliance" / "scripts" / "audit_rc_strict.py"),
            "--path",
            str(attr_zip),
            "--target",
            "cws",
            "--allow-contact",
            publisher_email,
        ],
        check=True,
    )

    try:
        rel_zip = attr_zip.relative_to(ROOT).as_posix()
    except ValueError:
        rel_zip = attr_zip.name
    print(f"Built opt-in CWS attributed store package: {rel_zip} ({size} bytes)")
    return attr_zip


def write_sha256_manifest() -> Path:
    artifact_paths: list[Path] = [
        p for p in sorted(DIST_DIR.glob("*.zip")) if "-cws-attributed-" not in p.name
    ]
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
    parser = argparse.ArgumentParser(description="Lexiweft Universal deterministic multi-platform packager")
    parser.add_argument(
        "--store-attribution",
        type=Path,
        default=None,
        help="Optional untracked JSON file ({publisherName, publisherEmail}) to build an untracked CWS attributed ZIP.",
    )
    parser.add_argument(
        "--store-out-dir",
        type=Path,
        default=DIST_DIR,
        help="Output directory for opt-in CWS attributed unpacked dir and ZIP (default: dist/).",
    )
    parser.add_argument(
        "--only-store-attribution",
        action="store_true",
        help="Build and audit only the opt-in CWS attributed ZIP from existing dist/chromium-unpacked.",
    )
    args = parser.parse_args()

    if args.only_store_attribution:
        if args.store_attribution is None:
            parser.error("--only-store-attribution requires --store-attribution <path>")
        build_cws_attributed_target(args.store_attribution, args.store_out_dir)
        return

    sync_safety_data_js()
    subprocess.run([sys.executable, "-B", str(ROOT / "compliance" / "scripts" / "generate_icons.py")], check=True)
    core_tests = [
        str(p)
        for p in sorted((ROOT / "tests").glob("*.test.js"))
        if p.name not in POST_BUILD_TESTS
    ]
    subprocess.run(["node", "--test", *core_tests], check=True)

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    for stale_zip in DIST_DIR.glob("*.zip"):
        if "-cws-attributed-" not in stale_zip.name:
            stale_zip.unlink()
    build_extension_target("chromium", "manifest.chromium.json", "lexiweft-chromium-0.1.0.zip")
    build_extension_target("firefox", "manifest.firefox.json", "lexiweft-firefox-0.1.0.zip")
    build_extension_target("safari", "manifest.safari.json", "lexiweft-safari-0.1.0.zip")
    build_pwa_dist()
    stage_native_pwa_assets()
    subprocess.run([sys.executable, "-B", str(ROOT / "compliance" / "scripts" / "build_public_pages.py")], check=True)
    write_cyclonedx_sbom()
    subprocess.run([sys.executable, "-B", str(ROOT / "compliance" / "scripts" / "build_source_archive.py")], check=True)
    write_sha256_manifest()

    if args.store_attribution is not None:
        build_cws_attributed_target(args.store_attribution, args.store_out_dir)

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
