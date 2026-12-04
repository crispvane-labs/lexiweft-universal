#!/usr/bin/env python3
"""
Opt-in local Git pre-commit hook installer for Lexiweft Universal.
Wires a non-destructive pre-commit gate running compliance/scripts/audit_pii.py --channel all
before any local commit can be created, with safe non-clobber protection and clean --uninstall.
Zero-PII compliance helper.
"""
import argparse
import os
from pathlib import Path
import stat
import sys

ROOT = Path(__file__).resolve().parents[2]
HOOK_MARKER = "LEXIWEFT_ZERO_PII_PRE_COMMIT_HOOK_V1"
LEGACY_HOOK_MARKERS = {"PLAINPAGE_ZERO_PII_PRE_COMMIT_HOOK_V1"}

HOOK_SCRIPT = f"""#!/bin/sh
# {HOOK_MARKER}
# Blocks local commits if any Zero-PII, XSS, manifest, or PNG metadata check fails.
set -eu
REPO_ROOT="$(git rev-parse --show-toplevel)"
exec python3 -B "$REPO_ROOT/compliance/scripts/audit_pii.py" --channel all
"""


def hook_path_for(git_dir: Path) -> Path:
    return git_dir / "hooks" / "pre-commit"


def is_managed_hook(hook_path: Path) -> bool:
    if not hook_path.is_file():
        return False
    try:
        txt = hook_path.read_text(encoding="utf-8")
        return HOOK_MARKER in txt or any(m in txt for m in LEGACY_HOOK_MARKERS)
    except OSError:
        return False


def cmd_status(git_dir: Path) -> int:
    hook_path = hook_path_for(git_dir)
    if is_managed_hook(hook_path) and os.access(hook_path, os.X_OK):
        print("STATUS: INSTALLED")
    else:
        print("STATUS: NOT_INSTALLED")
    return 0


def cmd_install(git_dir: Path, force: bool) -> int:
    hooks_dir = git_dir / "hooks"
    hooks_dir.mkdir(parents=True, exist_ok=True)
    hook_path = hook_path_for(git_dir)

    if hook_path.exists() and not is_managed_hook(hook_path) and not force:
        print(
            "REFUSED: Existing custom pre-commit hook detected (pass --force to overwrite).",
            file=sys.stderr,
        )
        return 1

    hook_path.write_text(HOOK_SCRIPT, encoding="utf-8")
    current_mode = hook_path.stat().st_mode
    hook_path.chmod(current_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH | stat.S_IRUSR | stat.S_IWUSR)
    print("INSTALLED: pre-commit Zero-PII gate")
    return 0


def cmd_uninstall(git_dir: Path, force: bool) -> int:
    hook_path = hook_path_for(git_dir)
    if not hook_path.exists():
        print("ALREADY_UNINSTALLED: no pre-commit hook found")
        return 0
    if not is_managed_hook(hook_path) and not force:
        print(
            "REFUSED: Existing pre-commit hook is not managed by Lexiweft (pass --force to remove).",
            file=sys.stderr,
        )
        return 1
    hook_path.unlink()
    print("UNINSTALLED: pre-commit Zero-PII gate")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Manage Lexiweft local Git pre-commit Zero-PII hook.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--install", action="store_true", help="Install the pre-commit Zero-PII hook (default)")
    group.add_argument("--uninstall", action="store_true", help="Remove the managed pre-commit Zero-PII hook")
    group.add_argument("--status", action="store_true", help="Report whether the managed hook is installed")
    parser.add_argument("--force", action="store_true", help="Overwrite or remove an unmanaged pre-commit hook")
    parser.add_argument("--git-dir", type=Path, default=ROOT / ".git", help="Target .git directory (default: repo .git)")
    args = parser.parse_args()

    if args.status:
        return cmd_status(args.git_dir)
    if args.uninstall:
        return cmd_uninstall(args.git_dir, args.force)
    return cmd_install(args.git_dir, args.force)


if __name__ == "__main__":
    sys.exit(main())
