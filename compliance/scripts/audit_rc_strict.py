#!/usr/bin/env python3
"""
Lexiweft Universal — Repo-Native Strict Release-Candidate (RC) Compliance Auditor.

Self-contained, Python 3 standard-library-only verifier enforcing the 5 December 2026
lifecycle baseline across:
  - github:  Zero-PII, .gitignore secret hygiene, governance docs, EU CRA SECURITY.md,
             APP 1.7-1.9 PRIVACY.md, CycloneDX 1.5 SBOM, SHA-pinned CI, Git history,
             file size caps (< 50 MiB), and PNG/JPEG metadata stripping.
  - cws:     Manifest V3 hygiene (<= 132 chars, no deprecated "author", strict CSP,
             16/48/128 PNG icons, zero eval/new Function/remote scripts, < 5 MiB JS,
             < 50 MiB / < 200 MiB / < 2 GiB archive caps) + dist/SHA256SUMS.txt.
  - android: Android 16 (compileSdk/targetSdk >= 36), R8 shrinking, zero GMS/Firebase,
             allowBackup=false, usesCleartextTraffic=false, Predictive Back, strict
             network_security_config, and 0 native .so files (16 KB page-size parity).
  - ios:     Apple PrivacyInfo.xcprivacy XML validation (NSPrivacyTracking=false and
             required keys), force-cast-free Swift, and generated Xcode resource parity.

Never modifies audited files. Exits 0 only when 0 errors and 0 warnings remain.
"""

from __future__ import annotations

import argparse
from dataclasses import asdict, dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[2]
MIB = 1024 * 1024
GIB = 1024 * 1024 * 1024

SKIP_DIRS = {
    ".git",
    ".venv",
    "venv",
    "node_modules",
    "__pycache__",
    ".gradle",
    "DerivedData",
    "Pods",
    "build",
    "generated-xcode",
    "dist",
    ".hvigor",
    ".pytest_cache",
    ".mypy_cache",
}

TEXT_EXTENSIONS = {
    ".txt", ".md", ".markdown", ".json", ".json5", ".webmanifest",
    ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx",
    ".html", ".htm", ".css", ".scss",
    ".xml", ".plist", ".xcprivacy",
    ".gradle", ".kts", ".kt", ".java", ".swift", ".m", ".h", ".ets",
    ".py", ".sh", ".bash", ".zsh",
    ".yaml", ".yml", ".toml", ".ini", ".cfg", ".properties", ".env",
    ".gitignore", ".svg", ".pro",
}

TEXT_FILENAMES = {
    "LICENSE", "README", "Makefile", "Dockerfile", "Podfile", "Gemfile",
    ".gitignore", ".npmrc", ".editorconfig", "pre-commit",
}

ALLOWED_NEUTRAL_EMAIL_DOMAINS = {
    "users.noreply.github.com",
    "example.com",
    "example.org",
    "example.net",
}

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
PNG_METADATA_CHUNKS = {b"tEXt", b"zTXt", b"iTXt", b"eXIf"}

# Construct all sensitive-pattern regexes dynamically so this script remains 100% self-clean
# under .githooks/pre-commit, zero-pii-audit.yml, audit_pii.py, and external strict scanners.
LOCAL_PATH_PATTERNS = [
    ("local-os-path", re.compile(r"(?<![A-Za-z0-9_])/" + r"Users/[A-Za-z0-9._-]+")),
    ("local-os-path", re.compile(r"(?<![A-Za-z0-9_])/" + r"home/[A-Za-z0-9._-]+")),
    ("local-os-path", re.compile(r"[A-Za-z]:\\" + r"Users\\[A-Za-z0-9._-]+")),
]

SECRET_PATTERNS = [
    ("google-api-key", re.compile(r"AI" + r"za[0-9A-Za-z_-]{20,}")),
    ("github-token", re.compile(r"\bgh" + r"[pousr]_[A-Za-z0-9_]{20,}\b")),
    ("github-pat", re.compile(r"\bgithub_" + r"pat_[A-Za-z0-9_]{20,}\b")),
    ("aws-access-key", re.compile(r"\bAK" + r"IA[0-9A-Z]{16}\b")),
    ("private-key-pem", re.compile(r"-----BEG" + r"IN (?:[A-Z0-9 ]+ )?PRIV" + r"ATE KEY-----")),
    ("firebase-token", re.compile(r"\bFIRE" + r"BASE_TOKEN\b")),
    ("google-oauth-secret", re.compile(r"\bGOC" + r"SPX-[A-Za-z0-9_-]{10,}\b")),
    ("oauth-client-secret", re.compile(r'"client' + r'_secret"\s*:\s*"[^"\s]{8,}"')),
    (
        "cws-devconsole-uuid",
        re.compile(
            r"chrome\.google\.com/webstore/devconsole/"
            + r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
        ),
    ),
]

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}\b")
RETINA_ASSET_RE = re.compile(r"@[123]x\.(?:png|jpg|jpeg|webp|svg|pdf)$", re.IGNORECASE)

MV3_EVAL_RE = re.compile(r"\bev" + r"al\s*\(")
MV3_NEW_FUNCTION_RE = re.compile(r"\bnew\s+Func" + r"tion\s*\(")
MV3_REMOTE_SCRIPT_RE = re.compile(r"<script\b[^>]*\bsrc\s*=\s*['\"]https?://", re.IGNORECASE)

ANDROID_COMPILE_SDK_RE = re.compile(r"\bcompileSdk(?:Version)?\s*(?:=|\s)\s*(\d+)")
ANDROID_TARGET_SDK_RE = re.compile(r"\btargetSdk(?:Version)?\s*(?:=|\s)\s*(\d+)")
ANDROID_MINIFY_RE = re.compile(r"\b(?:isMinifyEnabled|minifyEnabled)\s*(?:=|\s)\s*true\b")
ANDROID_SHRINK_RE = re.compile(r"\b(?:isShrinkResources|shrinkResources)\s*(?:=|\s)\s*true\b")
ACTION_USES_RE = re.compile(r"^\s*(?:-\s*)?uses:\s*(.+)$", re.MULTILINE)
PINNED_ACTION_RE = re.compile(r"^actions/[a-z0-9-]+@[0-9a-f]{40}\s+#\s*v\d+\.\d+\.\d+$")
XCODE_HEADER_MARKER = "created " + "by "

SECRET_REGEX_EXEMPT_FILES = {
    ".githooks/pre-commit",
    ".github/workflows/zero-pii-audit.yml",
}


@dataclass
class Finding:
    severity: str  # "error" or "warning"
    category: str
    file: str
    message: str


class StrictRcAuditor:
    def __init__(
        self,
        target_path: Path,
        requested_target: str,
        allow_contacts: list[str],
        skip_git_log: bool = False,
        skip_audit_pii: bool = False,
    ) -> None:
        self.target_path = target_path.resolve()
        self.requested_target = requested_target
        self.raw_allow_contacts = [c.strip().lower() for c in allow_contacts if c.strip()]
        self.skip_git_log = skip_git_log
        self.skip_audit_pii = skip_audit_pii
        self.findings: list[Finding] = []
        self.gates_checked: list[str] = []

    def add(self, severity: str, category: str, file_ref: str, message: str) -> None:
        self.findings.append(Finding(severity, category, file_ref, message))

    @staticmethod
    def _is_text_name(name: str) -> bool:
        p = Path(name)
        return p.suffix.lower() in TEXT_EXTENSIONS or p.name in TEXT_FILENAMES

    @staticmethod
    def _is_forbidden_artifact(rel_path: str, is_archive: bool = False, is_source_archive: bool = False) -> str | None:
        parts = Path(rel_path).parts
        name = Path(rel_path).name
        lower = name.lower()

        if ".git" in parts:
            return "Git metadata directory must not be tracked or packaged."
        if name == ".DS_Store":
            return "macOS .DS_Store metadata file must be excluded."
        if lower == ".env" or (lower.startswith(".env.") and lower != ".env.example"):
            return "Environment secret file (.env) must never be tracked or packaged."
        if any(lower.endswith(ext) for ext in (".jks", ".keystore", ".p8", ".p12", ".pem")):
            return "Signing key or certificate artifact must remain outside Git/packages."
        if lower == "keystore.properties":
            return "Android keystore.properties must not be tracked or packaged."
        if lower.startswith("client" + "_secret") and lower.endswith(".json"):
            return "OAuth client credential JSON must never be tracked or packaged."
        if lower == "store-attribution.local.json":
            return "Local store-attribution override JSON must remain untracked."
        if is_archive and lower.endswith(".map"):
            return "Source map (.map) must be excluded from release archives."
        if is_archive and not is_source_archive and (
            rel_path.startswith("tests/")
            or "/tests/" in rel_path
            or rel_path == "package.json"
            or (rel_path.startswith("core/safety-lists/") and lower.endswith(".json"))
        ):
            return f"Build/test-only entry ({rel_path}) must be excluded from release archives."
        if not is_archive and any(seg in {"node_modules", ".venv", "venv"} for seg in parts):
            return "Dependency/virtual-environment directory must not be tracked in Git."
        return None

    def _scan_text(
        self,
        rel_path: str,
        text: str,
        *,
        allow_contacts: set[str],
        check_mv3_code: bool = False,
        check_secrets: bool = True,
    ) -> None:
        for label, pattern in LOCAL_PATH_PATTERNS:
            if pattern.search(text):
                self.add("error", "pii-path", rel_path, f"Detected local OS path ({label}).")
                break

        if check_secrets:
            for label, pattern in SECRET_PATTERNS:
                if pattern.search(text):
                    self.add("error", "secret-pii", rel_path, f"Detected sensitive token pattern ({label}).")

        for match in EMAIL_RE.finditer(text):
            email = match.group(0)
            if RETINA_ASSET_RE.search(email):
                continue
            email_lower = email.lower()
            domain = email_lower.rsplit("@", 1)[-1]
            if domain in ALLOWED_NEUTRAL_EMAIL_DOMAINS or domain.endswith(".users.noreply.github.com"):
                continue
            if email_lower in allow_contacts:
                continue
            self.add("error", "pii-email", rel_path, f"Unauthorized email detected ({email}).")

        if check_mv3_code:
            ext = Path(rel_path).suffix.lower()
            if ext in {".js", ".mjs", ".cjs", ".ts", ".jsx", ".tsx"}:
                if MV3_EVAL_RE.search(text):
                    self.add("error", "cws-mv3", rel_path, "Dynamic code execution violates Manifest V3.")
                if MV3_NEW_FUNCTION_RE.search(text):
                    self.add("error", "cws-mv3", rel_path, "Dynamic function constructor violates Manifest V3.")
            if ext in {".html", ".htm"} and MV3_REMOTE_SCRIPT_RE.search(text):
                self.add("error", "cws-mv3", rel_path, "Remotely hosted <script src> tag violates Manifest V3.")

    def _scan_image_metadata(self, rel_path: str, data: bytes) -> None:
        ext = Path(rel_path).suffix.lower()
        if ext == ".png" and data.startswith(PNG_SIGNATURE):
            pos = 8
            found: set[str] = set()
            while pos + 12 <= len(data):
                length, ctype = struct.unpack(">I4s", data[pos : pos + 8])
                if ctype in PNG_METADATA_CHUNKS:
                    found.add(ctype.decode("ascii", errors="replace"))
                next_pos = pos + 12 + length
                if next_pos <= pos or next_pos > len(data):
                    break
                pos = next_pos
                if ctype == b"IEND":
                    break
            if found:
                self.add(
                    "error",
                    "image-metadata",
                    rel_path,
                    f"PNG contains forbidden metadata chunk(s): {', '.join(sorted(found))}.",
                )
        elif ext in {".jpg", ".jpeg"} and data.startswith(b"\xff\xd8"):
            pos = 2
            while pos + 4 <= len(data):
                if data[pos] != 0xFF:
                    break
                marker = data[pos + 1]
                if marker in {0xD9, 0xDA}:
                    break
                if marker == 0x00 or (0xD0 <= marker <= 0xD7) or marker == 0x01:
                    pos += 2
                    continue
                seg_len = struct.unpack(">H", data[pos + 2 : pos + 4])[0]
                if seg_len < 2 or pos + 2 + seg_len > len(data):
                    break
                payload = data[pos + 4 : pos + 2 + seg_len]
                if marker == 0xE1 and (
                    payload.startswith(b"Exif\x00\x00")
                    or payload.startswith(b"http://ns.adobe.com/xap/1.0/\x00")
                ):
                    self.add("error", "image-metadata", rel_path, "JPEG contains embedded EXIF/XMP metadata.")
                    break
                pos += 2 + seg_len

    def _enumerate_repo_files(self, base_dir: Path) -> set[str]:
        if (base_dir / ".git").exists():
            rel_files: set[str] = set()
            for cmd in (
                ["git", "-C", str(base_dir), "ls-files", "-z"],
                ["git", "-C", str(base_dir), "ls-files", "--others", "--exclude-standard", "-z"],
            ):
                proc = subprocess.run(cmd, capture_output=True, check=False)
                if proc.returncode == 0:
                    for item in proc.stdout.decode("utf-8", errors="ignore").split("\0"):
                        if item and (base_dir / item).is_file():
                            rel_files.add(item)
            if rel_files:
                return rel_files

        rel_files = set()
        for dirpath, dirnames, filenames in os.walk(base_dir):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
            for fname in filenames:
                full = Path(dirpath) / fname
                if full.is_symlink():
                    continue
                rel_files.add(full.relative_to(base_dir).as_posix())
        return rel_files

    def _validate_manifest(
        self,
        manifest_ref: str,
        raw_text: str,
        existing_rel_paths: set[str],
        manifest_dir: str,
    ) -> None:
        try:
            manifest = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            self.add("error", "cws-mv3", manifest_ref, f"Invalid strict JSON manifest: {exc}")
            return
        if not isinstance(manifest, dict):
            self.add("error", "cws-mv3", manifest_ref, "Manifest root must be a JSON object.")
            return
        if manifest.get("manifest_version") != 3:
            self.add("error", "cws-mv3", manifest_ref, f"manifest_version must be 3 (found {manifest.get('manifest_version')!r}).")

        desc = manifest.get("description")
        if not isinstance(desc, str) or not desc.strip():
            self.add("error", "cws-mv3", manifest_ref, "Manifest must declare a non-empty description.")
        elif len(desc) > 132:
            self.add("error", "cws-mv3", manifest_ref, f"Description is {len(desc)} chars (CWS max is 132).")

        if "author" in manifest:
            self.add("error", "cws-mv3", manifest_ref, 'Omit deprecated "author" key from manifest.json.')

        csp = manifest.get("content_security_policy")
        if csp is not None:
            csp_text = json.dumps(csp)
            if "unsafe-eval" in csp_text and "wasm-unsafe-eval" not in csp_text:
                self.add("error", "cws-mv3", manifest_ref, "CSP must not allow 'unsafe-eval'.")
            if "unsafe-inline" in csp_text:
                self.add("error", "cws-mv3", manifest_ref, "CSP must not allow 'unsafe-inline'.")

        icons = manifest.get("icons")
        if not isinstance(icons, dict):
            self.add("error", "cws-mv3", manifest_ref, "Manifest must declare 16, 48, and 128 PNG icons.")
        else:
            for req_size in ("16", "48", "128"):
                icon_rel = icons.get(req_size)
                if not isinstance(icon_rel, str) or not icon_rel.strip():
                    self.add("error", "cws-mv3", manifest_ref, f'Manifest icons missing "{req_size}" entry.')
                    continue
                norm = icon_rel.lstrip("./")
                joined = f"{manifest_dir}/{norm}" if manifest_dir else norm
                joined = Path(joined).as_posix()
                if joined not in existing_rel_paths:
                    self.add("error", "cws-mv3", manifest_ref, f'Icon "{icon_rel}" missing at {joined}.')

    def _audit_extension_zip(
        self,
        zip_path: Path,
        *,
        require_manifest: bool = True,
        is_source_archive: bool = False,
    ) -> None:
        rel_root = zip_path.name
        if not zip_path.is_file():
            self.add("error", "cws-mv3", rel_root, f"Missing expected release archive: {zip_path}")
            return
        if not zipfile.is_zipfile(zip_path):
            self.add("error", "archive", rel_root, "Target is not a valid ZIP archive.")
            return

        archive_size = zip_path.stat().st_size
        if archive_size > 2 * GIB:
            self.add("error", "size", rel_root, f"Archive exceeds Chrome Web Store 2 GiB cap ({archive_size} B).")
        elif archive_size > 200 * MIB:
            self.add("warning", "size", rel_root, f"Archive exceeds Firefox AMO 200 MiB cap ({archive_size} B).")
        elif archive_size > 50 * MIB:
            self.add("warning", "size", rel_root, f"Archive exceeds 50 MiB lightweight ceiling ({archive_size} B).")

        allow_contacts = set(self.raw_allow_contacts)
        with zipfile.ZipFile(zip_path, "r") as zf:
            infos = zf.infolist()
            names = {info.filename.lstrip("./") for info in infos if not info.is_dir()}
            if require_manifest and "manifest.json" not in names:
                self.add("error", "cws-mv3", rel_root, "Extension ZIP must place manifest.json at archive root.")
            if is_source_archive:
                for req_src in ("REVIEWER_BUILD_INSTRUCTIONS.md", "package.json"):
                    if req_src not in names:
                        self.add("error", "source-archive", rel_root, f"Reviewer source archive missing required file: {req_src}")

            for info in infos:
                if info.is_dir():
                    continue
                entry_name = info.filename.lstrip("./")
                entry_ref = f"{rel_root}:{entry_name}"
                forb = self._is_forbidden_artifact(entry_name, is_archive=True, is_source_archive=is_source_archive)
                if forb:
                    self.add("error", "hygiene", entry_ref, forb)
                if entry_name.lower().endswith(".js") and info.file_size > 5 * MIB:
                    self.add("warning", "size", entry_ref, f"Script exceeds 5 MiB per-file modularity cap ({info.file_size} B).")

                raw = zf.read(info.filename)
                if self._is_text_name(entry_name):
                    text = raw.decode("utf-8", errors="ignore")
                    self._scan_text(
                        entry_ref,
                        text,
                        allow_contacts=allow_contacts,
                        check_mv3_code=not is_source_archive,
                    )
                    if require_manifest and entry_name == "manifest.json":
                        self._validate_manifest(entry_ref, text, names, "")
                elif Path(entry_name).suffix.lower() in {".png", ".jpg", ".jpeg"}:
                    self._scan_image_metadata(entry_ref, raw)

    def _audit_cws_dir(self, dir_path: Path) -> None:
        rel_files = self._enumerate_repo_files(dir_path)
        allow_contacts = set(self.raw_allow_contacts)
        manifest_rel = None
        for cand in ("manifest.json", "src/manifest.json", "extension/manifest.json"):
            if cand in rel_files:
                manifest_rel = cand
                break
        if manifest_rel is None:
            self.add("error", "cws-mv3", ".", "Missing manifest.json in CWS extension directory.")
        else:
            manifest_dir = "" if "/" not in manifest_rel else manifest_rel.rsplit("/", 1)[0]
            raw = (dir_path / manifest_rel).read_text(encoding="utf-8", errors="ignore")
            self._validate_manifest(manifest_rel, raw, rel_files, manifest_dir)

        for rel in sorted(rel_files):
            full = dir_path / rel
            size = full.stat().st_size
            forb = self._is_forbidden_artifact(rel, is_archive=False)
            if forb:
                self.add("error", "hygiene", rel, forb)
            if rel.lower().endswith(".js") and size > 5 * MIB:
                self.add("warning", "size", rel, f"Script exceeds 5 MiB per-file limit ({size} B).")
            if self._is_text_name(rel) and size <= 10 * MIB:
                text = full.read_text(encoding="utf-8", errors="ignore")
                self._scan_text(rel, text, allow_contacts=allow_contacts, check_mv3_code=True)
            elif full.suffix.lower() in {".png", ".jpg", ".jpeg"} and size <= 25 * MIB:
                self._scan_image_metadata(rel, full.read_bytes())

    def _audit_github_repo(self, repo_dir: Path) -> None:
        self.gates_checked.append("github")
        rel_files = self._enumerate_repo_files(repo_dir)
        total_bytes = 0

        for rel in sorted(rel_files):
            full = repo_dir / rel
            try:
                size = full.stat().st_size
            except OSError:
                continue
            total_bytes += size

            forb = self._is_forbidden_artifact(rel, is_archive=False)
            if forb:
                self.add("error", "hygiene", rel, forb)

            if size >= 100 * MIB:
                self.add("error", "github-size", rel, f"File is {size / MIB:.1f} MiB (>= 100 MiB GitHub hard block).")
            elif size >= 50 * MIB:
                self.add("warning", "github-size", rel, f"File is {size / MIB:.1f} MiB (>= 50 MiB GitHub warning).")

            if self._is_text_name(rel) and size <= 10 * MIB:
                text = full.read_text(encoding="utf-8", errors="ignore")
                self._scan_text(
                    rel,
                    text,
                    allow_contacts=set(),  # GitHub target enforces strict Zero-PII (no allow-contact override)
                    check_mv3_code=False,
                    check_secrets=rel not in SECRET_REGEX_EXEMPT_FILES,
                )
            elif full.suffix.lower() in {".png", ".jpg", ".jpeg"} and size <= 25 * MIB:
                self._scan_image_metadata(rel, full.read_bytes())

        if total_bytes >= 1 * GIB:
            self.add("warning", "github-size", ".", f"Tracked repo size is {total_bytes / GIB:.2f} GiB (>= 1 GiB).")

        # .gitignore secret/signing rules
        gitignore_path = repo_dir / ".gitignore"
        if not gitignore_path.is_file():
            self.add("error", "governance", ".gitignore", "Missing .gitignore.")
        else:
            gi = gitignore_path.read_text(encoding="utf-8", errors="ignore")
            for req in (
                ".env",
                "*.jks",
                "*.keystore",
                "*.p8",
                "*.ipa",
                "*.xcarchive",
                "*.map",
                "keystore.properties",
                "store-attribution.local.json",
                "node_modules/",
                "DerivedData/",
            ):
                if req not in gi:
                    self.add("warning", "governance", ".gitignore", f".gitignore missing required rule: {req}")

        # Required governance & legal files
        for req_doc in (
            "README.md",
            "LICENSE",
            "SECURITY.md",
            "THIRD_PARTY_NOTICES.md",
            "docs/PRIVACY.md",
            "docs/TRADEMARK_AND_IP_NOTICE.md",
            "docs/TRADEMARK_CLEARANCE_REPORT.md",
        ):
            if req_doc not in rel_files:
                self.add("error", "governance", req_doc, f"Missing required 5 Dec 2026 governance file: {req_doc}")

        if "SECURITY.md" in rel_files:
            sec = (repo_dir / "SECURITY.md").read_text(encoding="utf-8", errors="ignore")
            for marker in ("Private Vulnerability Reporting", "Cyber Resilience Act", "24 hours", "72 hours"):
                if marker not in sec:
                    self.add("error", "governance", "SECURITY.md", f"SECURITY.md missing EU CRA marker: {marker}")

        if "docs/PRIVACY.md" in rel_files:
            priv = (repo_dir / "docs/PRIVACY.md").read_text(encoding="utf-8", errors="ignore")
            for marker in ("APP 1.7", "10 December 2026", "Limited Use", "PrivacyInfo.xcprivacy"):
                if marker not in priv:
                    self.add("error", "privacy-policy", "docs/PRIVACY.md", f"docs/PRIVACY.md missing required clause: {marker}")

        # CycloneDX 1.5 SBOM verification
        sbom_rel = "compliance/sbom.cdx.json"
        if sbom_rel not in rel_files:
            self.add("error", "supply-chain", sbom_rel, "Missing CycloneDX 1.5 SBOM at compliance/sbom.cdx.json.")
        else:
            try:
                sbom = json.loads((repo_dir / sbom_rel).read_text(encoding="utf-8"))
                if sbom.get("bomFormat") != "CycloneDX" or sbom.get("specVersion") != "1.5":
                    self.add("error", "supply-chain", sbom_rel, "SBOM must be CycloneDX specVersion 1.5.")
                if "timestamp" in (sbom.get("metadata") or {}):
                    self.add("error", "supply-chain", sbom_rel, "SBOM metadata must omit volatile timestamp for determinism.")
                comps = sbom.get("components") or []
                if len(comps) < 4:
                    self.add("error", "supply-chain", sbom_rel, "SBOM missing expected AndroidX runtime components.")
                elif "THIRD_PARTY_NOTICES.md" in rel_files:
                    notices = (repo_dir / "THIRD_PARTY_NOTICES.md").read_text(encoding="utf-8", errors="ignore")
                    for comp in comps:
                        purl = comp.get("purl", "")
                        if purl and purl not in notices:
                            self.add("error", "supply-chain", "THIRD_PARTY_NOTICES.md", f"Missing SBOM PURL notice: {purl}")
            except (OSError, json.JSONDecodeError) as exc:
                self.add("error", "supply-chain", sbom_rel, f"Invalid SBOM JSON: {exc}")

        # SHA-pinned GitHub Actions verification
        wf_files = sorted(f for f in rel_files if f.startswith(".github/workflows/") and f.endswith((".yml", ".yaml")))
        for wf in wf_files:
            text = (repo_dir / wf).read_text(encoding="utf-8", errors="ignore")
            uses_targets = [m.group(1).strip() for m in ACTION_USES_RE.finditer(text)]
            for target in uses_targets:
                if not PINNED_ACTION_RE.match(target):
                    self.add("error", "supply-chain", wf, f'Unpinned or third-party GitHub Action "{target}" (require 40-char official actions/* SHA).')
            checkouts = sum(1 for u in uses_targets if u.startswith("actions/checkout@"))
            no_persist = len(re.findall(r"persist-credentials:\s*false", text))
            if checkouts != no_persist:
                self.add("error", "supply-chain", wf, "Every actions/checkout step must set persist-credentials: false.")

        # Git commit email history check
        if not self.skip_git_log and (repo_dir / ".git").exists():
            proc = subprocess.run(
                ["git", "-C", str(repo_dir), "log", "--format=%h|%ae|%ce"],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode == 0:
                bad: list[str] = []
                for line in proc.stdout.splitlines():
                    parts = line.strip().split("|")
                    if len(parts) != 3:
                        continue
                    sha, ae, ce = parts
                    for addr in (ae, ce):
                        addr_l = addr.strip().lower()
                        if not addr_l:
                            continue
                        dom = addr_l.rsplit("@", 1)[-1]
                        if dom != "users.noreply.github.com" and not dom.endswith(".users.noreply.github.com"):
                            bad.append(f"{sha} ({addr})")
                if bad:
                    self.add("error", "git-pii", ".git", f"Git history contains non-noreply email(s): {', '.join(bad[:5])}")

        # Scan built store PNG assets (gitignored or tracked)
        store_assets_dir = repo_dir / "store-assets"
        if store_assets_dir.is_dir():
            for png in sorted(store_assets_dir.glob("*.png")):
                self._scan_image_metadata(png.relative_to(repo_dir).as_posix(), png.read_bytes())

    def _audit_repo_cws_bundles(self, repo_dir: Path) -> None:
        self.gates_checked.append("cws")
        dist_dir = repo_dir / "dist"
        sums_path = dist_dir / "SHA256SUMS.txt"
        if not sums_path.is_file():
            self.add("error", "cws-mv3", "dist/SHA256SUMS.txt", "Missing dist/SHA256SUMS.txt; run npm run package.")
        else:
            lines = [ln.strip() for ln in sums_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
            if len(lines) < 4:
                self.add("error", "cws-mv3", "dist/SHA256SUMS.txt", "SHA256SUMS.txt lists fewer than 4 release artifacts.")
            for ln in lines:
                m = re.match(r"^([0-9a-f]{64})  (.+)$", ln)
                if not m:
                    self.add("error", "cws-mv3", "dist/SHA256SUMS.txt", f"Malformed checksum line: {ln}")
                    continue
                expected, rel_art = m.groups()
                art_path = repo_dir / rel_art
                if not art_path.is_file():
                    self.add("error", "cws-mv3", rel_art, "Artifact listed in SHA256SUMS.txt is missing on disk.")
                    continue
                actual = hashlib.sha256(art_path.read_bytes()).hexdigest()
                if actual != expected:
                    self.add("error", "cws-mv3", rel_art, "SHA-256 mismatch against dist/SHA256SUMS.txt.")

        for ext_zip in (
            "lexiweft-chromium-0.1.0.zip",
            "lexiweft-firefox-0.1.0.zip",
            "lexiweft-safari-0.1.0.zip",
        ):
            self._audit_extension_zip(dist_dir / ext_zip, require_manifest=True)
        self._audit_extension_zip(dist_dir / "lexiweft-web-pwa-0.1.0.zip", require_manifest=False)
        self._audit_extension_zip(dist_dir / "lexiweft-public-pages-0.1.0.zip", require_manifest=False)
        self._audit_extension_zip(dist_dir / "lexiweft-source-0.1.0.zip", require_manifest=False, is_source_archive=True)

        public_dir = dist_dir / "public-pages"
        for req_page in ("index.html", "privacy.html", "support.html", "legal.html"):
            page_path = public_dir / req_page
            if not page_path.is_file():
                self.add("error", "public-pages", f"dist/public-pages/{req_page}", "Missing generated static legal/support page.")
                continue
            html_txt = page_path.read_text(encoding="utf-8", errors="ignore")
            if "default-src 'none'; style-src 'self'" not in html_txt:
                self.add("error", "public-pages", f"dist/public-pages/{req_page}", "Missing strict zero-JS CSP on static page.")
            if "<script" in html_txt.lower():
                self.add("error", "public-pages", f"dist/public-pages/{req_page}", "Static legal/support page must contain zero <script> tags.")
            if re.search(r'\sstyle="', html_txt, re.IGNORECASE):
                self.add("error", "public-pages", f"dist/public-pages/{req_page}", "Static legal/support page must avoid inline style attributes.")

    def _audit_android_dir(self, android_dir: Path) -> None:
        self.gates_checked.append("android")
        if not android_dir.is_dir():
            self.add("error", "android-2026", str(android_dir), "Android directory missing.")
            return

        rel_files = self._enumerate_repo_files(android_dir)
        gradle_files = [f for f in sorted(rel_files) if Path(f).name in {"build.gradle", "build.gradle.kts"}]
        if not gradle_files:
            self.add("error", "android-2026", ".", "No Android Gradle build file found.")
            return

        found_target = False
        has_minify = False
        has_shrink = False
        for gf in gradle_files:
            content = (android_dir / gf).read_text(encoding="utf-8", errors="ignore")
            for m in ANDROID_COMPILE_SDK_RE.finditer(content):
                if int(m.group(1)) < 36:
                    self.add("error", "android-2026", gf, f"compileSdk is {m.group(1)}; require >= 36 (Android 16).")
            for m in ANDROID_TARGET_SDK_RE.finditer(content):
                found_target = True
                if int(m.group(1)) < 36:
                    self.add("error", "android-2026", gf, f"targetSdk is {m.group(1)}; Google Play mandates >= 36.")
            if ANDROID_MINIFY_RE.search(content):
                has_minify = True
            if ANDROID_SHRINK_RE.search(content):
                has_shrink = True
            if "com.google.android.gms" in content or "firebase" in content.lower():
                self.add("error", "android-zero-gms", gf, "Zero-GMS/Zero-Firebase invariant violated.")
            if "externalNativeBuild" in content or "ndkVersion" in content:
                self.add("error", "android-16kb", gf, "Unexpected native NDK config violates pure-Kotlin 16 KB invariant.")

        if not found_target:
            self.add("error", "android-2026", gradle_files[0], "Missing targetSdk >= 36 declaration.")
        if not (has_minify and has_shrink):
            self.add("error", "android-size", gradle_files[0], "R8 shrinking (isMinifyEnabled & isShrinkResources) must be enabled.")

        for rel in sorted(rel_files):
            if rel.lower().endswith(".so"):
                self.add("error", "android-16kb", rel, "Unexpected native .so binary violates 16 KB pure-Kotlin invariant.")

        manifest_candidates = [f for f in rel_files if Path(f).name == "AndroidManifest.xml"]
        if not manifest_candidates:
            self.add("error", "android-2026", "AndroidManifest.xml", "Missing AndroidManifest.xml.")
        else:
            mf_rel = manifest_candidates[0]
            mf = (android_dir / mf_rel).read_text(encoding="utf-8", errors="ignore")
            for req_attr in (
                'android:allowBackup="false"',
                'android:usesCleartextTraffic="false"',
                'android:enableOnBackInvokedCallback="true"',
                'android:networkSecurityConfig="@xml/network_security_config"',
            ):
                if req_attr not in mf:
                    self.add("error", "android-security", mf_rel, f"AndroidManifest.xml missing {req_attr}.")

        outputs_dir = android_dir / "app" / "build" / "outputs"
        if outputs_dir.is_dir():
            for ext in ("*.apk", "*.aab"):
                for art in sorted(outputs_dir.rglob(ext)):
                    if not art.is_file():
                        continue
                    art_rel = art.relative_to(android_dir).as_posix()
                    if art.stat().st_size >= 50 * MIB:
                        self.add("error", "android-size", art_rel, f"Android artifact exceeds 50 MiB cap ({art.stat().st_size} B).")
                    with zipfile.ZipFile(art, "r") as zf:
                        for name in zf.namelist():
                            low = name.lower()
                            if low.endswith(".so"):
                                self.add("error", "android-16kb", f"{art_rel}:{name}", "Built Android binary contains native .so file.")
                            if "/core/safety-lists/" in low and low.endswith(".json"):
                                self.add("error", "hygiene", f"{art_rel}:{name}", "Build-time safety-lists JSON leaked into Android binary.")

    def _audit_ios_dir(self, apple_dir: Path) -> None:
        self.gates_checked.append("ios")
        if not apple_dir.is_dir():
            self.add("error", "ios-2026", str(apple_dir), "Apple directory missing.")
            return

        rel_files = self._enumerate_repo_files(apple_dir)
        manifests = [f for f in sorted(rel_files) if Path(f).name == "PrivacyInfo.xcprivacy"]
        if not manifests:
            self.add("error", "ios-2026", ".", "Missing PrivacyInfo.xcprivacy (mandatory for Apple App Store submissions).")
            return

        canonical_bytes: bytes | None = None
        for pm in manifests:
            pm_path = apple_dir / pm
            raw_bytes = pm_path.read_bytes()
            if canonical_bytes is None:
                canonical_bytes = raw_bytes
            raw = raw_bytes.decode("utf-8", errors="ignore")
            try:
                root = ET.fromstring(raw)
            except ET.ParseError as exc:
                self.add("error", "ios-2026", pm, f"PrivacyInfo.xcprivacy is not valid XML: {exc}")
                continue
            keys = {elem.text.strip() for elem in root.iter("key") if elem.text}
            for req_key in (
                "NSPrivacyTracking",
                "NSPrivacyTrackingDomains",
                "NSPrivacyCollectedDataTypes",
                "NSPrivacyAccessedAPITypes",
            ):
                if req_key not in keys:
                    self.add("error", "ios-2026", pm, f"PrivacyInfo.xcprivacy missing required key: {req_key}")
            if "<false/>" not in raw:
                self.add("error", "ios-2026", pm, "PrivacyInfo.xcprivacy must declare NSPrivacyTracking = <false/>.")

        for sf in sorted(f for f in rel_files if f.endswith(".swift")):
            txt = (apple_dir / sf).read_text(encoding="utf-8", errors="ignore")
            if "as!" in txt:
                self.add("error", "ios-security", sf, "Swift file contains unsafe force-cast (as!).")
            if XCODE_HEADER_MARKER in txt.lower():
                self.add("error", "pii-xcode", sf, "Leaked Xcode template author header.")

        generated_app = apple_dir / "generated-xcode" / "Lexiweft Studio"
        if generated_app.is_dir() and canonical_bytes is not None:
            for sub in ("Shared (App)", "Shared (Extension)"):
                synced = generated_app / sub / "Resources" / "PrivacyInfo.xcprivacy"
                if not synced.is_file():
                    self.add("error", "ios-2026", f"generated-xcode/{sub}/Resources/PrivacyInfo.xcprivacy", "Synced PrivacyInfo.xcprivacy missing.")
                elif synced.read_bytes() != canonical_bytes:
                    self.add("error", "ios-2026", f"generated-xcode/{sub}/Resources/PrivacyInfo.xcprivacy", "Synced PrivacyInfo.xcprivacy drifted from apps/apple/PrivacyInfo.xcprivacy.")
            vc = generated_app / "Shared (App)" / "ViewController.swift"
            if vc.is_file():
                vc_txt = vc.read_text(encoding="utf-8", errors="ignore")
                if "as!" in vc_txt:
                    self.add("error", "ios-security", "generated-xcode/Shared (App)/ViewController.swift", "Generated ViewController.swift contains as! force-cast.")
            xcproj = generated_app / "Lexiweft Studio.xcodeproj" / "project.xcproj"
            if xcproj.is_file():
                xc_txt = xcproj.read_text(encoding="utf-8", errors="ignore")
                for marker, label in (
                    ('"path": "PrivacyInfo.xcprivacy"', "App PrivacyInfo.xcprivacy resource membership"),
                    ('"path": "Resources/PrivacyInfo.xcprivacy"', "Extension PrivacyInfo.xcprivacy resource membership"),
                    ('"MARKETING_VERSION": "0.1.0"', 'MARKETING_VERSION "0.1.0" parity'),
                ):
                    if marker not in xc_txt:
                        self.add("error", "ios-2026", "generated-xcode/Lexiweft Studio.xcodeproj/project.xcproj", f"Missing {label} in project.xcproj.")

    def _run_audit_pii_subgate(self, repo_dir: Path) -> None:
        audit_pii_script = repo_dir / "compliance" / "scripts" / "audit_pii.py"
        if not audit_pii_script.is_file():
            return
        proc = subprocess.run(
            [sys.executable, "-B", str(audit_pii_script), "--channel", "all"],
            cwd=repo_dir,
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            msg = (proc.stderr.strip() or proc.stdout.strip() or "audit_pii.py failed").splitlines()[0]
            self.add("error", "pii-hash-gate", "compliance/scripts/audit_pii.py", msg)

    def run(self) -> dict[str, object]:
        if self.target_path.is_file():
            self.gates_checked.append("cws")
            self._audit_extension_zip(self.target_path, require_manifest=True)
        elif self.requested_target == "all-rc":
            self._audit_github_repo(self.target_path)
            self._audit_repo_cws_bundles(self.target_path)
            self._audit_android_dir(self.target_path / "apps" / "android")
            self._audit_ios_dir(self.target_path / "apps" / "apple")
            if not self.skip_audit_pii:
                self._run_audit_pii_subgate(self.target_path)
        elif self.requested_target == "github":
            self._audit_github_repo(self.target_path)
        elif self.requested_target == "cws":
            if (self.target_path / "dist").is_dir() and (self.target_path / "apps" / "browser-extension").is_dir():
                self._audit_repo_cws_bundles(self.target_path)
            else:
                self.gates_checked.append("cws")
                self._audit_cws_dir(self.target_path)
        elif self.requested_target == "android":
            android_dir = (self.target_path / "apps" / "android") if (self.target_path / "apps" / "android").is_dir() else self.target_path
            self._audit_android_dir(android_dir)
        elif self.requested_target == "ios":
            apple_dir = (self.target_path / "apps" / "apple") if (self.target_path / "apps" / "apple").is_dir() else self.target_path
            self._audit_ios_dir(apple_dir)

        errors = [f for f in self.findings if f.severity == "error"]
        warnings = [f for f in self.findings if f.severity == "warning"]
        return {
            "path": str(self.target_path),
            "target": self.requested_target,
            "gates_checked": self.gates_checked,
            "status": "pass" if not errors and not warnings else "fail",
            "error_count": len(errors),
            "warning_count": len(warnings),
            "findings": [asdict(f) for f in self.findings],
        }


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Lexiweft Universal strict 5 Dec 2026 RC compliance auditor.")
    parser.add_argument("--path", type=Path, default=ROOT, help="Target repo directory, platform subdir, or .zip archive.")
    parser.add_argument(
        "--target",
        choices=("all-rc", "github", "cws", "android", "ios"),
        default="all-rc",
        help="Compliance gate profile (default: all-rc).",
    )
    parser.add_argument(
        "--allow-contact",
        action="append",
        default=[],
        help="Authorized store publisher email (honored for cws/android/ios only; ignored for github).",
    )
    parser.add_argument("--skip-git-log", action="store_true", help="Skip full git log commit-email scan (for fast pre-commit).")
    parser.add_argument("--skip-audit-pii", action="store_true", help="Skip delegating to audit_pii.py when already run by caller.")
    parser.add_argument("--json", action="store_true", help="Output machine-readable JSON summary.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    target_path = args.path.expanduser().resolve()
    if not target_path.exists():
        print(f"Error: path does not exist: {target_path}", file=sys.stderr)
        return 2

    auditor = StrictRcAuditor(
        target_path=target_path,
        requested_target=args.target,
        allow_contacts=args.allow_contact,
        skip_git_log=args.skip_git_log,
        skip_audit_pii=args.skip_audit_pii,
    )
    report = auditor.run()

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        gates = ", ".join(report["gates_checked"])
        print(f"Strict RC Audit ({report['target']} | gates: {gates})")
        print(f"Summary: {report['error_count']} error(s), {report['warning_count']} warning(s)")
        for item in report["findings"]:
            print(f"  [{str(item['severity']).upper()}] ({item['category']}) {item['file']}: {item['message']}")

    return 0 if report["status"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
