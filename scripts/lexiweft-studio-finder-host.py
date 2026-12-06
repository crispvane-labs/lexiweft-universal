#!/usr/bin/env python3
"""
Lexiweft Studio — Minimal Local macOS Finder Native Messaging Host (Zero-PII)
Listens for a single allowlisted command ("open_studio_folder") from the Lexiweft
browser extension and opens ~/Documents/Lexiweft Studio (or an allowlisted
home subfolder's Lexiweft Studio directory) directly in macOS Finder.app.
Uses Python 3 standard library only; shell=False; zero network access.
"""

from __future__ import annotations

import json
from pathlib import Path
import struct
import subprocess
import sys

STUDIO_SUBFOLDER = "Lexiweft Studio"
ALLOWED_ROOT_NAMES = {"Documents", "Downloads", "Desktop"}


def read_native_message() -> dict[str, object] | None:
    raw_len = sys.stdin.buffer.read(4)
    if len(raw_len) < 4:
        return None
    msg_len = struct.unpack("<I", raw_len)[0]
    if msg_len <= 0 or msg_len > 65536:
        return None
    payload = sys.stdin.buffer.read(msg_len)
    if len(payload) < msg_len:
        return None
    data = json.loads(payload.decode("utf-8"))
    return data if isinstance(data, dict) else None


def write_native_message(obj: dict[str, object]) -> None:
    encoded = json.dumps(obj).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()


def resolve_studio_folder(folder_name: str | None) -> Path:
    home = Path.home()
    clean = str(folder_name or "Documents").strip()
    if clean == STUDIO_SUBFOLDER:
        return home / "Documents" / STUDIO_SUBFOLDER
    if clean in ALLOWED_ROOT_NAMES:
        return home / clean / STUDIO_SUBFOLDER
    return home / "Documents" / STUDIO_SUBFOLDER


def main() -> int:
    try:
        msg = read_native_message()
        if not msg or msg.get("action") != "open_studio_folder":
            write_native_message({"ok": False, "error": "Unsupported native action."})
            return 0

        target = resolve_studio_folder(msg.get("folderName"))
        target.mkdir(parents=True, exist_ok=True)
        subprocess.run(["/usr/bin/open", str(target)], check=True)
        write_native_message({"ok": True, "opened": target.name})
        return 0
    except Exception as exc:
        write_native_message({"ok": False, "error": str(exc)})
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
