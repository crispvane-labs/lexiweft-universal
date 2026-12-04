#!/usr/bin/env python3
"""
PlainPage — Adaptive Reader for Gemini™ — Chrome Web Store 24-bit PNG Asset Packager & Validator
Maintainer: PlainPage Universal Contributors
License: MIT

Invokes compliance/scripts/render_store_assets.swift inside a temporary directory
and encodes pure, metadata-free 24-bit RGB PNGs (color type 2, no alpha channel;
IHDR/IDAT/IEND chunks only) into store-assets/.
"""
from __future__ import annotations

import pathlib
import struct
import subprocess
import sys
import tempfile
import zlib

PNG_SIG = b"\x89PNG\r\n\x1a\n"
ALLOWED_CHUNKS = {b"IHDR", b"IDAT", b"IEND"}

ASSETS: tuple[tuple[str, int, int], ...] = (
    ("screenshot-1-academic-adaptation", 1280, 800),
    ("screenshot-2-popup-and-power-controls", 1280, 800),
    ("screenshot-3-profile-and-custom-instructions", 1280, 800),
    ("screenshot-4-safety-guard-and-privacy", 1280, 800),
    ("promo-small-440x280", 440, 280),
    ("promo-marquee-1400x560", 1400, 560),
)


def encode_rgb24_png(rgb_bytes: bytes, width: int, height: int) -> bytes:
    expected_len = width * height * 3
    if len(rgb_bytes) != expected_len:
        raise ValueError(f"Expected {expected_len} RGB bytes, got {len(rgb_bytes)}")

    stride = width * 3
    scanlines = bytearray()
    for y in range(height):
        start = y * stride
        scanlines.append(0)
        scanlines.extend(rgb_bytes[start : start + stride])

    def make_chunk(tag: bytes, payload: bytes) -> bytes:
        crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    idat = zlib.compress(bytes(scanlines), level=9)
    return PNG_SIG + make_chunk(b"IHDR", ihdr) + make_chunk(b"IDAT", idat) + make_chunk(b"IEND", b"")


def validate_png(png_path: pathlib.Path, expected_w: int, expected_h: int) -> None:
    data = png_path.read_bytes()
    if len(data) < 24 or not data.startswith(PNG_SIG):
        raise ValueError(f"{png_path.name}: invalid PNG signature")

    pos = 8
    seen_ihdr = seen_idat = seen_iend = False

    while pos + 8 <= len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        tag = data[pos + 4 : pos + 8]
        payload_start = pos + 8
        payload_end = payload_start + length
        crc_end = payload_end + 4
        if crc_end > len(data):
            raise ValueError(f"{png_path.name}: truncated chunk {tag!r}")

        payload = data[payload_start:payload_end]
        stored_crc = struct.unpack(">I", data[payload_end:crc_end])[0]
        computed_crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        if stored_crc != computed_crc:
            raise ValueError(f"{png_path.name}: CRC mismatch in chunk {tag!r}")
        if tag not in ALLOWED_CHUNKS:
            raise ValueError(f"{png_path.name}: disallowed metadata/extra chunk {tag.decode('ascii', 'replace')}")

        if tag == b"IHDR":
            if length != 13:
                raise ValueError(f"{png_path.name}: invalid IHDR length {length}")
            w, h, bit_depth, color_type, comp, flt, interlace = struct.unpack(">IIBBBBB", payload)
            if (w, h) != (expected_w, expected_h):
                raise ValueError(f"{png_path.name}: size {w}x{h} != {expected_w}x{expected_h}")
            if bit_depth != 8 or color_type != 2:
                raise ValueError(f"{png_path.name}: expected 24-bit RGB (8, 2), got ({bit_depth}, {color_type})")
            if (comp, flt, interlace) != (0, 0, 0):
                raise ValueError(f"{png_path.name}: unexpected IHDR encoding flags {(comp, flt, interlace)}")
            seen_ihdr = True
        elif tag == b"IDAT":
            seen_idat = True
        elif tag == b"IEND":
            seen_iend = True
            pos = crc_end
            break

        pos = crc_end

    if not (seen_ihdr and seen_idat and seen_iend) or pos != len(data):
        raise ValueError(f"{png_path.name}: malformed PNG chunk sequence")


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[2]
    swift_script = root / "compliance" / "scripts" / "render_store_assets.swift"
    out_dir = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else (root / "store-assets")
    out_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp_dir:
        subprocess.run(["swift", str(swift_script), tmp_dir], check=True)
        tmp_path = pathlib.Path(tmp_dir)

        for stem, width, height in ASSETS:
            rgb_path = tmp_path / f"{stem}.rgb"
            png_path = out_dir / f"{stem}.png"
            png_bytes = encode_rgb24_png(rgb_path.read_bytes(), width, height)
            png_path.write_bytes(png_bytes)
            validate_png(png_path, width, height)
            size_bytes = png_path.stat().st_size
            print(f"PASS {png_path.name}: {width}x{height}, color_type=2 (24-bit RGB, no alpha), 0 metadata chunks, {size_bytes} bytes")

    return 0


if __name__ == "__main__":
    sys.exit(main())
