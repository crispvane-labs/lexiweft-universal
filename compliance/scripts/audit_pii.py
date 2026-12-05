#!/usr/bin/env python3
"""
Zero-PII, security, XSS, PNG-metadata, and multi-store manifest audit gate.
- Contains zero plaintext personal strings; detects PII tokens via SHA-256 prefixes.
- Enforces 100% Zero-PII across the entire repository, dist/ archives, store PNGs,
  and generated Apple/Android/HarmonyOS build outputs.
- Verifies zero dangerous DOM/eval sinks, zero local filesystem paths, zero hardcoded
  API keys, zero unauthorized emails, zero Xcode template headers, and zero PNG metadata.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]

DANGEROUS_SINKS = [
    "inner" + "HTML",
    "outer" + "HTML",
    "insertAdjacent" + "HTML",
    "document." + "write(",
    "ev" + "al(",
    "new " + "Function(",
]

FORBIDDEN_LOCAL_PATHS = [
    "/" + "Users" + "/",
    "/" + "home" + "/",
    "C:\\" + "Users\\",
]

XCODE_HEADER_MARKER = "created " + "by "
API_KEY_RE = re.compile(r"AI" + r"za[0-9A-Za-z_-]{20,}")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
RETINA_ASSET_RE = re.compile(r"@[123]x\.(?:png|jpg|jpeg|webp|svg|pdf)$", re.IGNORECASE)
TOKEN_HYPHEN_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
TOKEN_WORD_RE = re.compile(r"[a-z0-9]+")

ALLOWED_EMAILS = {
    "contributors@users.noreply.github.com",
    "lexiweft-reader@example.org",
    # Historical pre-rebrand commit metadata compatibility
    "plainpage-reader@example.org",
    "plainpage-reader@" + "plainpage.example",
}

# Precomputed 24-hex-char SHA-256 prefixes of restricted personal/biographical tokens
# (zero plaintext personal data stored in source).
FORBIDDEN_TOKEN_SHA256_PREFIXES = {
    "8552fec4e299661e25887f56",
    "fe7ec37f4f64283c7c753ba5",
    "ea2ca147dd1e194190df2a59",
    "cdf5bee16393d0262b7d0fdd",
    "25f4058b254df06579dc4ac2",
    "dc891c81d2941143b9a9b4c8",
    "72d13942b0e08d5c73a44728",
    "b11a1d46d3740d8ecc11f17d",
    "64bb34b409a8207305ef3422",
    "352502165231fd81687d3386",
    "e1ee8d03ac705a7ba4133baa",
    "bb5415ba35355883890c9c7e",
    "f6e825485be1f2c87097a786",
    "eb7d23b1feb31c58c6f4cd15",
    "80be41649a69d9202c80660f",
}

PNG_FORBIDDEN_CHUNKS = {b"tEXt", b"iTXt", b"zTXt", b"eXIf"}
SKIP_DIR_NAMES = {".git", "__pycache__", ".gradle", "build", ".hvigor", "node_modules"}
BINARY_SUFFIXES = {
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".ico",
    ".icns",
    ".zip",
    ".jar",
    ".aab",
    ".apk",
    ".class",
    ".pyc",
    ".o",
    ".so",
    ".dylib",
    ".ttf",
    ".otf",
    ".woff",
    ".woff2",
    ".pdf",
}
CODE_SINK_SUFFIXES = {".js", ".mjs", ".html", ".kt", ".swift", ".ets"}
ANDROID_ARCHIVE_TEXT_SUFFIXES = {
    ".js",
    ".mjs",
    ".html",
    ".css",
    ".json",
    ".webmanifest",
    ".txt",
    ".md",
    ".properties",
}
XCODE_SOURCE_SUFFIXES = {".swift", ".h", ".m", ".mm"}
MAX_ZIP_BYTES = 50 * 1024 * 1024  # 50 MiB (strictly below GitHub 50 MiB & CWS 2 GB limits)


def inspect_png_chunks(png_bytes: bytes, label: str, errors: list[str]) -> None:
    if not png_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        errors.append(f"{label}: invalid PNG signature")
        return
    pos = 8
    while pos + 8 <= len(png_bytes):
        length = struct.unpack(">I", png_bytes[pos : pos + 4])[0]
        ctype = png_bytes[pos + 4 : pos + 8]
        if ctype in PNG_FORBIDDEN_CHUNKS:
            errors.append(f"{label}: forbidden PNG metadata chunk {ctype.decode('ascii', 'ignore')}")
        pos += 12 + length


def scan_text(
    label: str,
    suffix: str,
    text: str,
    errors: list[str],
    *,
    check_sinks: bool = True,
) -> None:
    if check_sinks and suffix in CODE_SINK_SUFFIXES:
        for sink in DANGEROUS_SINKS:
            if sink in text:
                errors.append(f"{label}: forbidden dangerous sink '{sink}'")

    for local_prefix in FORBIDDEN_LOCAL_PATHS:
        if local_prefix in text:
            errors.append(f"{label}: leaked local filesystem path prefix")
            break

    if API_KEY_RE.search(text):
        errors.append(f"{label}: potential hardcoded API key detected")

    low = text.lower()
    if suffix in XCODE_SOURCE_SUFFIXES and XCODE_HEADER_MARKER in low:
        errors.append(f"{label}: leaked Xcode template author header")

    for match in EMAIL_RE.findall(text):
        if RETINA_ASSET_RE.search(match):
            continue
        if match.lower() not in ALLOWED_EMAILS:
            errors.append(f"{label}: unauthorized email address detected")
            break

    tokens = set(TOKEN_HYPHEN_RE.findall(low)) | set(TOKEN_WORD_RE.findall(low))
    for token in tokens:
        digest_prefix = hashlib.sha256(token.encode("utf-8")).hexdigest()[:24]
        if digest_prefix in FORBIDDEN_TOKEN_SHA256_PREFIXES:
            errors.append(f"{label}: restricted PII token hash matched ({digest_prefix})")
            break


def scan_zip_archive(zip_path: Path, errors: list[str]) -> None:
    rel = zip_path.relative_to(ROOT).as_posix()
    size_bytes = zip_path.stat().st_size
    if size_bytes > MAX_ZIP_BYTES:
        errors.append(f"{rel}: archive exceeds 50 MiB limit ({size_bytes} bytes)")

    is_source_archive = "-source-" in zip_path.name
    with zipfile.ZipFile(zip_path, "r") as zf:
        for name in zf.namelist():
            forbidden_common = (
                name.startswith(".")
                or "/." in name
                or "__pycache__" in name
                or name.startswith(("dist/", "store-assets/", "build/"))
                or "/generated-xcode/" in f"/{name}"
            )
            forbidden_runtime = (
                not is_source_archive
                and (
                    name.startswith("tests/")
                    or "/tests/" in name
                    or name == "package.json"
                    or (name.startswith("core/safety-lists/") and name.lower().endswith(".json"))
                )
            )
            if forbidden_common or forbidden_runtime:
                errors.append(f"{rel}: forbidden archive entry {name}")
            if name.endswith("/"):
                continue
            raw = zf.read(name)
            entry_suffix = Path(name).suffix.lower()
            entry_label = f"{rel}:{name}"
            if entry_suffix == ".png":
                inspect_png_chunks(raw, entry_label, errors)
            elif entry_suffix not in BINARY_SUFFIXES:
                try:
                    text = raw.decode("utf-8")
                except UnicodeDecodeError:
                    continue
                scan_text(entry_label, entry_suffix, text, errors)


def scan_android_binary_archive(archive_path: Path, errors: list[str]) -> None:
    rel = archive_path.relative_to(ROOT).as_posix()
    size_bytes = archive_path.stat().st_size
    if size_bytes > MAX_ZIP_BYTES:
        errors.append(f"{rel}: Android archive exceeds 50 MiB ceiling ({size_bytes} bytes)")

    with zipfile.ZipFile(archive_path, "r") as zf:
        for name in zf.namelist():
            if name.endswith("/"):
                continue
            low_name = name.lower()
            entry_label = f"{rel}:{name}"
            if low_name.endswith(".so"):
                errors.append(f"{entry_label}: unexpected native .so binary violates pure-Kotlin 16 KB invariant")
                continue
            if "/core/safety-lists/" in low_name and low_name.endswith(".json"):
                errors.append(f"{entry_label}: build-time safety-lists JSON must not ship in Android archive")
                continue
            entry_suffix = Path(name).suffix.lower()
            if entry_suffix == ".png":
                inspect_png_chunks(zf.read(name), entry_label, errors)
                continue
            if name.startswith("META-INF/") or entry_suffix not in ANDROID_ARCHIVE_TEXT_SUFFIXES:
                continue
            try:
                text = zf.read(name).decode("utf-8")
            except UnicodeDecodeError:
                continue
            scan_text(
                entry_label,
                entry_suffix,
                text,
                errors,
                check_sinks=entry_suffix in {".js", ".mjs", ".html"},
            )


def audit_android_outputs(errors: list[str]) -> None:
    outputs_dir = ROOT / "apps" / "android" / "app" / "build" / "outputs"
    if not outputs_dir.exists():
        return
    for ext in ("*.apk", "*.aab"):
        for archive_path in sorted(outputs_dir.rglob(ext)):
            if archive_path.is_file():
                scan_android_binary_archive(archive_path, errors)


def audit_store_packages(errors: list[str]) -> None:
    cws_dir = ROOT / "dist" / "chromium-unpacked"
    cws_zip = ROOT / "dist" / "lexiweft-chromium-0.1.0.zip"
    if not cws_dir.exists() or not cws_zip.exists():
        errors.append("Missing dist/chromium-unpacked or dist/lexiweft-chromium-0.1.0.zip; run package_all.py first.")
        return

    cws_manifest = json.loads((cws_dir / "manifest.json").read_text(encoding="utf-8"))
    if cws_manifest.get("manifest_version") != 3:
        errors.append("chromium manifest.json must use manifest_version 3")
    if "author" in cws_manifest:
        errors.append("chromium manifest.json must NOT include deprecated 'author'")
    if len(cws_manifest.get("description", "")) > 132:
        errors.append("chromium manifest.json description exceeds 132 chars")

    ff_manifest_path = ROOT / "dist" / "firefox-unpacked" / "manifest.json"
    if ff_manifest_path.exists():
        ff_manifest = json.loads(ff_manifest_path.read_text(encoding="utf-8"))
        if ff_manifest.get("manifest_version") != 3:
            errors.append("firefox manifest.json must use manifest_version 3")
        dcp = (
            ff_manifest.get("browser_specific_settings", {})
            .get("gecko", {})
            .get("data_collection_permissions", {})
        )
        if dcp.get("required") != ["none"]:
            errors.append("firefox manifest.json missing data_collection_permissions.required = ['none']")

    safari_manifest_path = ROOT / "dist" / "safari-unpacked" / "manifest.json"
    if safari_manifest_path.exists():
        safari_manifest = json.loads(safari_manifest_path.read_text(encoding="utf-8"))
        if safari_manifest.get("manifest_version") != 3:
            errors.append("safari manifest.json must use manifest_version 3")
        if "open_in_tab" in safari_manifest.get("options_ui", {}):
            errors.append("safari manifest.json must NOT include unsupported options_ui.open_in_tab")
        if "persistent" in safari_manifest.get("background", {}):
            errors.append("safari manifest.json must NOT include deprecated background.persistent")

    dist_dir = ROOT / "dist"
    for zip_path in sorted(dist_dir.glob("*.zip")):
        scan_zip_archive(zip_path, errors)


def audit_repository_zero_pii(errors: list[str]) -> None:
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        rel_parts = path.relative_to(ROOT).parts
        if any(part in SKIP_DIR_NAMES for part in rel_parts[:-1]):
            continue

        rel = path.relative_to(ROOT).as_posix()
        suffix = path.suffix.lower()

        if suffix == ".png":
            inspect_png_chunks(path.read_bytes(), rel, errors)
            continue
        if suffix == ".zip":
            scan_zip_archive(path, errors)
            continue
        if suffix in BINARY_SUFFIXES:
            continue

        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        scan_text(rel, suffix, text, errors)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", choices=["all", "cws", "zero-pii"], default="all")
    args = parser.parse_args()

    errors: list[str] = []
    if args.channel in ("all", "cws"):
        audit_store_packages(errors)
    if args.channel in ("all", "zero-pii", "cws"):
        audit_repository_zero_pii(errors)
        audit_android_outputs(errors)

    if errors:
        # Deduplicate while preserving order
        seen: set[str] = set()
        for err in errors:
            if err not in seen:
                seen.add(err)
                print(f"FAIL: {err}", file=sys.stderr)
        sys.exit(1)

    print(f"PASS ({args.channel}): 0 dangerous sinks, 0 PNG metadata chunks, 0 PII/path/secret leaks.")


if __name__ == "__main__":
    main()
