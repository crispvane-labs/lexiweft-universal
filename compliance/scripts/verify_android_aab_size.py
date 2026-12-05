#!/usr/bin/env python3
"""
Lexiweft Universal — Offline Android 16 (API 36) AAB Size, Split APK & 16 KB Verifier.

Uses Google bundletool (CLI on PATH or Gradle-cached bundletool JAR) + Android SDK aapt2
inside an ephemeral TemporaryDirectory to measure Play Store compressed OTA download sizes,
inspect split/universal APKs, verify 0 native .so files (16 KB ELF page-size compliance),
validate compiled AndroidManifest.xml security/API-36 flags, check web-pwa asset parity,
and scan AAB metadata for Zero-PII compliance. Python 3 standard library only.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_AAB = ROOT / "apps" / "android" / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"

PLAY_MOBILE_WARNING_CAP_BYTES = 200_000_000  # 200 MB Google Play mobile-data warning threshold
PLAY_BASE_MODULE_CAP_BYTES = 500_000_000     # 500 MB Google Play base module compressed cap
PROJECT_LIGHTWEIGHT_CAP_BYTES = 10 * 1024 * 1024  # 10 MiB project budget
MAX_ARCHIVE_BYTES = 50 * 1024 * 1024

REQUIRED_MANIFEST_MARKERS = (
    'package="app.lexiweft.universal"',
    'android:compileSdkVersion="36"',
    'android:minSdkVersion="26"',
    'android:targetSdkVersion="36"',
    'android:versionCode="1"',
    'android:versionName="0.1.0"',
    'android:allowBackup="false"',
    'android:usesCleartextTraffic="false"',
    'android:enableOnBackInvokedCallback="true"',
    'android:extractNativeLibs="false"',
    'android:networkSecurityConfig="@xml/network_security_config"',
)


def find_java() -> str | None:
    candidates: list[Path] = []
    java_home = os.environ.get("JAVA_HOME")
    if java_home:
        candidates.append(Path(java_home) / "bin" / "java")
    candidates.extend(
        [
            Path("/opt/homebrew/opt/openjdk@21/bin/java"),
            Path("/opt/homebrew/opt/openjdk@17/bin/java"),
        ]
    )
    for cand in candidates:
        if cand.is_file() and os.access(cand, os.X_OK):
            return str(cand)
    return shutil.which("java")


def find_aapt2() -> tuple[str | None, str]:
    sdk_candidates: list[Path] = []
    for env_key in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        val = os.environ.get(env_key)
        if val:
            sdk_candidates.append(Path(val))
    sdk_candidates.extend(
        [
            Path.home() / "Library" / "Android" / "sdk",
            Path.home() / "android-sdk",
        ]
    )

    found: list[Path] = []
    for sdk_root in sdk_candidates:
        bt_dir = sdk_root / "build-tools"
        if not bt_dir.is_dir():
            continue
        for cand in sorted(bt_dir.glob("*/aapt2")):
            if cand.is_file() and os.access(cand, os.X_OK):
                found.append(cand)
    if found:
        best = sorted(found, key=lambda p: p.parent.name)[-1]
        return str(best), f"build-tools/{best.parent.name}/aapt2"

    on_path = shutil.which("aapt2")
    if on_path:
        return on_path, "aapt2"
    return None, "bundled-default"


def find_bundletool_cmd(java_bin: str | None) -> tuple[list[str], str]:
    cli = shutil.which("bundletool")
    if cli:
        return [cli], "bundletool"

    if not java_bin:
        raise RuntimeError("Neither bundletool CLI nor java runtime was found.")

    gradle_home = Path(os.environ["GRADLE_USER_HOME"]) if os.environ.get("GRADLE_USER_HOME") else (Path.home() / ".gradle")
    cache_root = gradle_home / "caches" / "modules-2" / "files-2.1"
    bt_dir = cache_root / "com.android.tools.build" / "bundletool"
    if not bt_dir.is_dir():
        raise RuntimeError("No bundletool CLI or Gradle-cached bundletool JAR found; run Gradle bundleRelease first.")

    bt_jars = sorted(
        p
        for p in bt_dir.rglob("bundletool-*.jar")
        if p.is_file() and not p.name.endswith(("-sources.jar", "-javadoc.jar"))
    )
    if not bt_jars:
        raise RuntimeError("Gradle bundletool cache directory contains no executable bundletool-*.jar.")
    bt_jar = bt_jars[-1]

    with zipfile.ZipFile(bt_jar, "r") as zf:
        manifest_raw = zf.read("META-INF/MANIFEST.MF").decode("utf-8", errors="ignore")
    unfolded = manifest_raw.replace("\r\n ", "").replace("\n ", "")
    cp_entries: list[str] = []
    for line in unfolded.splitlines():
        if line.startswith("Class-Path:"):
            cp_entries = line.split(":", 1)[1].strip().split()
            break

    all_jars = [
        p
        for p in cache_root.rglob("*.jar")
        if p.is_file() and not p.name.endswith(("-sources.jar", "-javadoc.jar"))
    ]
    by_name = {p.name: p for p in all_jars}

    classpath = [str(bt_jar)]
    missing: list[str] = []
    for dep_name in cp_entries:
        if dep_name in by_name:
            classpath.append(str(by_name[dep_name]))
            continue
        artifact = re.sub(r"-\d.*$", "", dep_name)
        pat = re.compile(r"^" + re.escape(artifact) + r"-\d.*\.jar$")
        matches = sorted(p for p in all_jars if pat.match(p.name))
        if matches:
            classpath.append(str(matches[-1]))
        else:
            missing.append(dep_name)

    if missing:
        raise RuntimeError(f"Missing Gradle-cached bundletool dependency JAR(s): {', '.join(missing)}")

    return [java_bin, "-cp", os.pathsep.join(classpath), "com.android.tools.build.bundletool.BundleToolMain"], bt_jar.name


def run_bundletool(bt_cmd: list[str], *args: str) -> str:
    proc = subprocess.run([*bt_cmd, *args], capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        err_preview = (proc.stderr.strip() or proc.stdout.strip() or "bundletool failed").splitlines()[0]
        raise RuntimeError(f"bundletool {args[0]} failed (exit {proc.returncode}): {err_preview}")
    return proc.stdout.strip()


def verify_aab(aab_path: Path) -> dict[str, object]:
    errors: list[str] = []
    try:
        rel_aab = aab_path.relative_to(ROOT).as_posix()
    except ValueError:
        rel_aab = aab_path.name

    aab_bytes = aab_path.stat().st_size
    if aab_bytes <= 0 or aab_bytes >= MAX_ARCHIVE_BYTES:
        errors.append(f"{rel_aab}: size out of bounds ({aab_bytes} bytes)")

    # Static AAB inspection: 0 native .so, web-pwa parity, and metadata Zero-PII
    sys.path.insert(0, str(ROOT / "compliance" / "scripts"))
    import audit_pii  # noqa: PLC0415

    native_so_entries: list[str] = []
    metadata_pii_errors: list[str] = []
    aab_pwa_hashes: dict[str, str] = {}

    with zipfile.ZipFile(aab_path, "r") as zf:
        for name in zf.namelist():
            if name.endswith("/"):
                continue
            low = name.lower()
            if low.endswith(".so"):
                native_so_entries.append(name)
                continue
            if name.startswith("base/assets/web-pwa/"):
                rel_pwa = name[len("base/assets/web-pwa/") :]
                aab_pwa_hashes[rel_pwa] = hashlib.sha256(zf.read(name)).hexdigest()
            if (
                "META-INF/" in name
                or name.startswith("BUNDLE-METADATA/")
                or low.endswith((".properties", ".textproto"))
            ):
                txt = zf.read(name).decode("utf-8", errors="ignore")
                audit_pii.scan_text(f"{rel_aab}:{name}", ".txt", txt, metadata_pii_errors, check_sinks=False)

    if native_so_entries:
        errors.append(f"{rel_aab}: unexpected native .so entries violate 16 KB invariant: {native_so_entries[:5]}")
    if metadata_pii_errors:
        errors.extend(metadata_pii_errors)

    pwa_asset_parity = True
    dist_pwa = ROOT / "dist" / "web-pwa"
    if dist_pwa.is_dir():
        dist_hashes = {
            p.relative_to(dist_pwa).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(dist_pwa.rglob("*"))
            if p.is_file()
        }
        pwa_asset_parity = aab_pwa_hashes == dist_hashes
        if not pwa_asset_parity:
            errors.append(
                f"{rel_aab}: base/assets/web-pwa ({len(aab_pwa_hashes)} files) drifted from dist/web-pwa ({len(dist_hashes)} files)"
            )

    # Dynamic bundletool validation, manifest verification & compressed download sizing
    java_bin = find_java()
    bt_cmd, bt_source = find_bundletool_cmd(java_bin)
    aapt2_bin, aapt2_label = find_aapt2()

    bt_version = run_bundletool(bt_cmd, "version")
    run_bundletool(bt_cmd, "validate", f"--bundle={aab_path}")
    manifest_xml = run_bundletool(bt_cmd, "dump", "manifest", f"--bundle={aab_path}")

    missing_manifest = [m for m in REQUIRED_MANIFEST_MARKERS if m not in manifest_xml]
    manifest_verified = len(missing_manifest) == 0
    if missing_manifest:
        errors.append(f"{rel_aab}: compiled AndroidManifest.xml missing: {', '.join(missing_manifest)}")

    manifest_pii_errors: list[str] = []
    audit_pii.scan_text(f"{rel_aab}:AndroidManifest.xml", ".xml", manifest_xml, manifest_pii_errors, check_sinks=False)
    if manifest_pii_errors:
        errors.extend(manifest_pii_errors)

    split_apk_count = 0
    split_so_count = 0
    universal_apk_bytes = 0
    min_download_bytes = 0
    max_download_bytes = 0
    abi_independent = False
    dimension_rows: list[dict[str, object]] = []

    with tempfile.TemporaryDirectory(prefix="lexiweft-bundletool-") as tmp_dir:
        tmp_path = Path(tmp_dir)
        splits_apks = tmp_path / "release.apks"
        univ_apks = tmp_path / "universal.apks"

        build_args = ["build-apks", f"--bundle={aab_path}", f"--output={splits_apks}"]
        univ_args = ["build-apks", f"--bundle={aab_path}", f"--output={univ_apks}", "--mode=universal"]
        if aapt2_bin:
            build_args.append(f"--aapt2={aapt2_bin}")
            univ_args.append(f"--aapt2={aapt2_bin}")

        run_bundletool(bt_cmd, *build_args)
        run_bundletool(bt_cmd, *univ_args)

        with zipfile.ZipFile(splits_apks, "r") as zf:
            split_names = [n for n in zf.namelist() if n.startswith("splits/") and n.endswith(".apk")]
            split_apk_count = len(split_names)
            for sname in split_names:
                with zipfile.ZipFile(io.BytesIO(zf.read(sname)), "r") as apk_zf:
                    for inner in apk_zf.namelist():
                        if inner.lower().endswith(".so"):
                            split_so_count += 1

        with zipfile.ZipFile(univ_apks, "r") as zf:
            if "universal.apk" not in zf.namelist():
                errors.append("universal.apks missing universal.apk")
            else:
                univ_bytes = zf.read("universal.apk")
                universal_apk_bytes = len(univ_bytes)
                with zipfile.ZipFile(io.BytesIO(univ_bytes), "r") as apk_zf:
                    for inner in apk_zf.namelist():
                        if inner.lower().endswith(".so"):
                            split_so_count += 1

        total_csv = run_bundletool(bt_cmd, "get-size", "total", f"--apks={splits_apks}")
        total_rows = list(csv.DictReader(io.StringIO(total_csv)))
        if len(total_rows) != 1 or "MIN" not in total_rows[0] or "MAX" not in total_rows[0]:
            errors.append(f"Unexpected bundletool get-size total CSV: {total_csv!r}")
        else:
            min_download_bytes = int(total_rows[0]["MIN"])
            max_download_bytes = int(total_rows[0]["MAX"])

        dims_csv = run_bundletool(
            bt_cmd,
            "get-size",
            "total",
            f"--apks={splits_apks}",
            "--dimensions=SDK,ABI,SCREEN_DENSITY",
        )
        parsed_dims = list(csv.DictReader(io.StringIO(dims_csv)))
        abi_independent = len(parsed_dims) > 0 and all((row.get("ABI") or "").strip() == "" for row in parsed_dims)
        for row in parsed_dims:
            dimension_rows.append(
                {
                    "sdk": row.get("SDK", ""),
                    "abi": row.get("ABI", ""),
                    "screen_density": row.get("SCREEN_DENSITY", ""),
                    "min_bytes": int(row["MIN"]),
                    "max_bytes": int(row["MAX"]),
                }
            )

    total_so_count = len(native_so_entries) + split_so_count
    if split_so_count > 0:
        errors.append(f"Generated split/universal APKs contain {split_so_count} unexpected .so file(s)")
    if not abi_independent:
        errors.append("Expected ABI-independent splits (empty ABI dimension) for pure-Kotlin 16 KB compliance")
    if min_download_bytes <= 0 or max_download_bytes < min_download_bytes:
        errors.append(f"Invalid compressed download size bounds: min={min_download_bytes}, max={max_download_bytes}")
    if max_download_bytes >= PROJECT_LIGHTWEIGHT_CAP_BYTES:
        errors.append(f"Compressed download MAX ({max_download_bytes} B) exceeds 10 MiB project budget")
    if max_download_bytes >= PLAY_MOBILE_WARNING_CAP_BYTES:
        errors.append(f"Compressed download MAX ({max_download_bytes} B) exceeds 200 MB Play mobile warning cap")
    if max_download_bytes >= PLAY_BASE_MODULE_CAP_BYTES:
        errors.append(f"Compressed download MAX ({max_download_bytes} B) exceeds 500 MB Play base cap")
    if universal_apk_bytes <= 0 or universal_apk_bytes >= MAX_ARCHIVE_BYTES:
        errors.append(f"Universal APK size out of bounds ({universal_apk_bytes} B)")

    return {
        "status": "pass" if not errors else "fail",
        "aab": rel_aab,
        "bundletool_version": bt_version,
        "bundletool_source": bt_source,
        "aapt2_source": aapt2_label,
        "aab_bytes": aab_bytes,
        "universal_apk_bytes": universal_apk_bytes,
        "split_apk_count": split_apk_count,
        "compressed_download_min_bytes": min_download_bytes,
        "compressed_download_max_bytes": max_download_bytes,
        "play_mobile_warning_cap_bytes": PLAY_MOBILE_WARNING_CAP_BYTES,
        "play_base_module_cap_bytes": PLAY_BASE_MODULE_CAP_BYTES,
        "native_so_count": total_so_count,
        "abi_independent": abi_independent,
        "pwa_asset_parity": pwa_asset_parity,
        "manifest_verified": manifest_verified,
        "dimension_tiers_checked": len(dimension_rows),
        "errors": errors,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verify Android 16 AAB compressed download size & splits via bundletool.")
    parser.add_argument("--aab", type=Path, default=DEFAULT_AAB, help="Path to release .aab bundle.")
    parser.add_argument(
        "--skip-if-missing",
        action="store_true",
        help="Exit 0 with status='skipped' when the release .aab has not been built yet.",
    )
    parser.add_argument("--json", action="store_true", help="Emit machine-readable JSON report.")
    args = parser.parse_args(argv)

    aab_path = args.aab.expanduser().resolve()
    if not aab_path.is_file():
        if args.skip_if_missing:
            report = {"status": "skipped", "reason": "aab-not-built"}
            if args.json:
                print(json.dumps(report, indent=2))
            else:
                print("SKIP: Android release AAB not built yet (--skip-if-missing).")
            return 0
        print(f"FAIL: Missing Android release AAB: {aab_path.name}", file=sys.stderr)
        return 1

    report = verify_aab(aab_path)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        min_kib = float(report["compressed_download_min_bytes"]) / 1024.0
        max_kib = float(report["compressed_download_max_bytes"]) / 1024.0
        aab_mib = float(report["aab_bytes"]) / (1024.0 * 1024.0)
        univ_kib = float(report["universal_apk_bytes"]) / 1024.0
        print(
            f"Android 16 AAB Size Audit ({report['status'].upper()} | bundletool {report['bundletool_version']} | {report['aapt2_source']})"
        )
        print(
            f"  AAB: {report['aab_bytes']:,} B ({aab_mib:.2f} MiB) | "
            f"Play OTA Download: {report['compressed_download_min_bytes']:,}-{report['compressed_download_max_bytes']:,} B "
            f"({min_kib:.1f}-{max_kib:.1f} KiB, cap: 200 MB warn / 500 MB base)"
        )
        print(
            f"  Split APKs: {report['split_apk_count']} ({report['dimension_tiers_checked']} SDK/density tiers, ABI-independent={report['abi_independent']}) | "
            f"Universal APK: {report['universal_apk_bytes']:,} B ({univ_kib:.1f} KiB)"
        )
        print(
            f"  16 KB Native .so: {report['native_so_count']} | "
            f"PWA Parity: {report['pwa_asset_parity']} | "
            f"API-36 Manifest & Metadata Zero-PII: {report['manifest_verified']}"
        )
        for err in report["errors"]:
            print(f"  FAIL: {err}", file=sys.stderr)

    return 0 if report["status"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
