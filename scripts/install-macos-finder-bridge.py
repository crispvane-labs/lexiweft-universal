#!/usr/bin/env python3
"""
Lexiweft Studio — Opt-In macOS Chrome Native Messaging Host Installer (Zero-PII)
Registers scripts/lexiweft-studio-finder-host.py for the user's Chrome extension ID
so clicking "Open Lexiweft Studio Folder" opens ~/Documents/Lexiweft Studio directly
in macOS Finder.app. Supports --install, --status, and --uninstall for clean rollback.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import stat
import sys

HOST_NAME = "app.lexiweft.studio_finder"
EXT_ID_RE = re.compile(r"^[a-p]{32}$")
REPO_ROOT = Path(__file__).resolve().parents[1]
HOST_SCRIPT = REPO_ROOT / "scripts" / "lexiweft-studio-finder-host.py"


def default_manifest_dir() -> Path:
    return Path.home() / "Library" / "Application Support" / "Google" / "Chrome" / "NativeMessagingHosts"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Install/uninstall Lexiweft macOS Finder native messaging bridge.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--install", action="store_true", help="Install the Chrome native messaging host manifest.")
    group.add_argument("--uninstall", action="store_true", help="Remove the Chrome native messaging host manifest.")
    group.add_argument("--status", action="store_true", help="Check whether the native messaging host is installed.")
    parser.add_argument("--extension-id", default="", help="32-character Chrome extension ID (from chrome://extensions).")
    parser.add_argument("--manifest-dir", type=Path, default=default_manifest_dir(), help="Target NativeMessagingHosts dir.")
    args = parser.parse_args(argv)

    manifest_path = args.manifest_dir.expanduser().resolve() / f"{HOST_NAME}.json"

    if args.status:
        print("STATUS: INSTALLED" if manifest_path.is_file() else "STATUS: NOT_INSTALLED")
        return 0

    if args.uninstall:
        if manifest_path.exists():
            manifest_path.unlink()
            print(f"UNINSTALLED: {HOST_NAME}")
        else:
            print(f"ALREADY_UNINSTALLED: {HOST_NAME}")
        return 0

    ext_id = args.extension_id.strip().lower()
    if not EXT_ID_RE.match(ext_id):
        print("ERROR: Pass a valid 32-character Chrome extension ID via --extension-id <id>.", file=sys.stderr)
        return 1

    HOST_SCRIPT.chmod(HOST_SCRIPT.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest = {
        "name": HOST_NAME,
        "description": "Opens the Lexiweft Studio folder directly in macOS Finder.",
        "path": str(HOST_SCRIPT),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{ext_id}/"],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"INSTALLED: {HOST_NAME} for chrome-extension://{ext_id}/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
