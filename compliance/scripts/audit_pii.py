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
import html
import json
from pathlib import Path
import re
import struct
import subprocess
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
    extra_allowed_emails: set[str] | None = None,
    extra_allowed_token_hashes: set[str] | None = None,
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

    allowed_emails = ALLOWED_EMAILS | (extra_allowed_emails or set())
    for match in EMAIL_RE.findall(text):
        if RETINA_ASSET_RE.search(match):
            continue
        if match.lower() not in allowed_emails:
            errors.append(f"{label}: unauthorized email address detected")
            break

    allowed_token_hashes = extra_allowed_token_hashes or set()
    tokens = set(TOKEN_HYPHEN_RE.findall(low)) | set(TOKEN_WORD_RE.findall(low))
    for token in tokens:
        digest_prefix = hashlib.sha256(token.encode("utf-8")).hexdigest()[:24]
        if digest_prefix in FORBIDDEN_TOKEN_SHA256_PREFIXES and digest_prefix not in allowed_token_hashes:
            errors.append(f"{label}: restricted PII token hash matched ({digest_prefix})")
            break


def scan_zip_archive(
    zip_path: Path,
    errors: list[str],
    *,
    extra_allowed_emails: set[str] | None = None,
    extra_allowed_token_hashes: set[str] | None = None,
) -> None:
    try:
        rel = zip_path.relative_to(ROOT).as_posix()
    except ValueError:
        rel = zip_path.name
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
                scan_text(
                    entry_label,
                    entry_suffix,
                    text,
                    errors,
                    extra_allowed_emails=extra_allowed_emails,
                    extra_allowed_token_hashes=extra_allowed_token_hashes,
                )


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
        if "-cws-attributed-" in zip_path.name:
            continue
        scan_zip_archive(zip_path, errors)


def verify_untracked_attributed_artifacts(errors: list[str]) -> None:
    if not (ROOT / ".git").exists():
        return
    proc = subprocess.run(
        ["git", "-C", str(ROOT), "ls-files", "-z"],
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        return
    for item in proc.stdout.decode("utf-8", errors="ignore").split("\0"):
        if not item:
            continue
        parts = Path(item).parts
        if (
            Path(item).name == "store-attribution.local.json"
            or "cws-attributed-unpacked" in parts
            or "-cws-attributed-" in item
        ):
            errors.append(f"{item}: store-attributed artifact or local attribution JSON must never be Git-tracked")


def audit_repository_zero_pii(errors: list[str]) -> None:
    verify_untracked_attributed_artifacts(errors)
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        rel_parts = path.relative_to(ROOT).parts
        if any(part in SKIP_DIR_NAMES for part in rel_parts[:-1]):
            continue
        if (
            path.name == "store-attribution.local.json"
            or "cws-attributed-unpacked" in rel_parts[:-1]
            or (path.suffix.lower() == ".zip" and "-cws-attributed-" in path.name)
        ):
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


def audit_cws_attributed_package(
    attribution_json: Path,
    attributed_dir: Path,
    errors: list[str],
) -> None:
    if not attribution_json.is_file():
        errors.append(f"Missing store attribution JSON: {attribution_json.name}")
        return
    try:
        raw_cfg = json.loads(attribution_json.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        errors.append(f"Invalid store attribution JSON ({attribution_json.name}): {exc}")
        return

    publisher_name = str(raw_cfg.get("publisherName", "")).strip()
    publisher_email = str(raw_cfg.get("publisherEmail", "")).strip()
    if not publisher_name or not publisher_email or "@" not in publisher_email:
        errors.append("store-attribution JSON must define non-empty 'publisherName' and valid 'publisherEmail'")
        return

    extra_allowed_emails = {publisher_email.lower()}
    attr_low = f"{publisher_name} {publisher_email.split('@', 1)[0]}".lower()
    attr_tokens = set(TOKEN_HYPHEN_RE.findall(attr_low)) | set(TOKEN_WORD_RE.findall(attr_low))
    extra_allowed_token_hashes = {
        hashlib.sha256(tok.encode("utf-8")).hexdigest()[:24]
        for tok in attr_tokens
    }

    unpacked_dir = attributed_dir / "cws-attributed-unpacked"
    attr_zip = attributed_dir / "lexiweft-chromium-cws-attributed-0.1.0.zip"
    if not unpacked_dir.is_dir() or not attr_zip.is_file():
        errors.append(
            "Missing cws-attributed-unpacked or lexiweft-chromium-cws-attributed-0.1.0.zip; "
            "run package_all.py --store-attribution first."
        )
        return

    cws_manifest = json.loads((unpacked_dir / "manifest.json").read_text(encoding="utf-8"))
    if cws_manifest.get("manifest_version") != 3:
        errors.append("cws-attributed manifest.json must use manifest_version 3")
    if "author" in cws_manifest:
        errors.append("cws-attributed manifest.json must NOT include deprecated 'author'")
    if len(cws_manifest.get("description", "")) > 132:
        errors.append("cws-attributed manifest.json description exceeds 132 chars")

    scan_zip_archive(
        attr_zip,
        errors,
        extra_allowed_emails=extra_allowed_emails,
        extra_allowed_token_hashes=extra_allowed_token_hashes,
    )

    expected_license = f"{publisher_name} <{publisher_email}>"
    expected_code_header = f"/* Developer: {publisher_name} <{publisher_email}> */"
    safe_name = html.escape(publisher_name)
    safe_email = html.escape(publisher_email)
    expected_html_header = (
        f"<!-- Lexiweft — Adaptive Reader for Gemini™ | Developer: {safe_name} <{safe_email}> -->"
    )
    expected_mailto = f"mailto:{safe_email}"

    with zipfile.ZipFile(attr_zip, "r") as zf:
        names = set(zf.namelist())
        if "LICENSE" not in names:
            errors.append(f"{attr_zip.name}: missing LICENSE")
        else:
            lic_text = zf.read("LICENSE").decode("utf-8", errors="ignore")
            if expected_license not in lic_text:
                errors.append(f"{attr_zip.name}:LICENSE missing attributed publisher copyright")

        checked_src_code = 0
        checked_core_code = 0
        for name in sorted(names):
            if name.endswith("/"):
                continue
            entry_suffix = Path(name).suffix.lower()
            if entry_suffix in {".js", ".css"} and (name.startswith("src/") or name.startswith("core/")):
                text = zf.read(name).decode("utf-8", errors="ignore")
                if not text.startswith(expected_code_header):
                    errors.append(f"{attr_zip.name}:{name} missing attributed Developer header comment")
                if entry_suffix == ".js" and "(Zero-PII" in text:
                    errors.append(f"{attr_zip.name}:{name} still contains stale '(Zero-PII' marker")
                if name.startswith("src/"):
                    checked_src_code += 1
                else:
                    checked_core_code += 1
            elif entry_suffix == ".html" and name.startswith("src/"):
                text = zf.read(name).decode("utf-8", errors="ignore")
                if not text.startswith(expected_html_header):
                    errors.append(f"{attr_zip.name}:{name} missing attributed HTML header comment")
                if expected_mailto not in text:
                    errors.append(f"{attr_zip.name}:{name} missing clickable mailto publisher footer link")
                if "(Zero-PII" in text:
                    errors.append(f"{attr_zip.name}:{name} still contains stale '(Zero-PII' marker")

        if checked_src_code == 0 or checked_core_code == 0:
            errors.append(f"{attr_zip.name}: expected attributed source files in both src/ and core/")
        for req_html in ("src/popup.html", "src/options.html"):
            if req_html not in names:
                errors.append(f"{attr_zip.name}: missing required UI file {req_html}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", choices=["all", "cws", "zero-pii", "store"], default="all")
    parser.add_argument(
        "--store-attribution",
        type=Path,
        default=None,
        help="Attribution JSON ({publisherName, publisherEmail}); valid exclusively with --channel store.",
    )
    parser.add_argument(
        "--attributed-dir",
        type=Path,
        default=ROOT / "dist",
        help="Directory holding cws-attributed-unpacked and lexiweft-chromium-cws-attributed-0.1.0.zip.",
    )
    args = parser.parse_args()

    if args.channel == "store" and args.store_attribution is None:
        print("FAIL: --channel store requires --store-attribution <path>", file=sys.stderr)
        sys.exit(2)
    if args.channel != "store" and args.store_attribution is not None:
        print("FAIL: --store-attribution is permitted only with --channel store", file=sys.stderr)
        sys.exit(2)

    errors: list[str] = []
    if args.channel == "store":
        verify_untracked_attributed_artifacts(errors)
        audit_cws_attributed_package(args.store_attribution, args.attributed_dir, errors)
    else:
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

    if args.channel == "store":
        print(
            "PASS (store): verified CWS attribution headers/footers, 0 dangerous sinks, "
            "0 PNG metadata chunks, 0 unauthorized PII/path/secret leaks."
        )
    else:
        print(f"PASS ({args.channel}): 0 dangerous sinks, 0 PNG metadata chunks, 0 PII/path/secret leaks.")


if __name__ == "__main__":
    main()
