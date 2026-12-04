#!/usr/bin/env python3
"""
Generate clean, metadata-free RGBA PNG icons (zero tEXt/iTXt/zTXt/eXIf chunks)
using Python standard library only.
"""
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[2]
EXT_ICONS = ROOT / "apps" / "browser-extension" / "icons"
PWA_ICONS = ROOT / "apps" / "web-pwa" / "icons"


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    body = chunk_type + data
    crc = zlib.crc32(body) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + body + struct.pack(">I", crc)


def encode_rgba_png(width: int, height: int, pixels: bytearray) -> bytes:
    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # Filter type 0 (None)
        start = y * stride
        raw_rows.extend(pixels[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)
    return b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", idat) + png_chunk(b"IEND", b"")


def sample_icon_pixel(nx: float, ny: float):
    # Rounded square badge background (#0f766e)
    margin = 0.08
    radius = 0.22
    ax = max(0.0, abs(nx - 0.5) - (0.5 - margin - radius))
    ay = max(0.0, abs(ny - 0.5) - (0.5 - margin - radius))
    in_badge = (ax * ax + ay * ay) <= (radius * radius)
    if not in_badge:
        return (0, 0, 0, 0)

    # Inner white document silhouette
    if 0.27 <= nx <= 0.73 and 0.20 <= ny <= 0.80:
        # Three crisp teal simplified-reading lines inside page
        if (0.35 <= nx <= 0.65 and 0.34 <= ny <= 0.39) or (0.35 <= nx <= 0.65 and 0.48 <= ny <= 0.53) or (0.35 <= nx <= 0.55 and 0.62 <= ny <= 0.67):
            return (15, 118, 110, 255)
        return (248, 250, 252, 255)

    return (15, 118, 110, 255)


def render_icon(size: int) -> bytes:
    pixels = bytearray(size * size * 4)
    samples = 4
    inv = 1.0 / (samples * samples)
    for y in range(size):
        for x in range(size):
            r_acc = g_acc = b_acc = a_acc = 0.0
            for sy in range(samples):
                for sx in range(samples):
                    nx = (x + (sx + 0.5) / samples) / size
                    ny = (y + (sy + 0.5) / samples) / size
                    r, g, b, a = sample_icon_pixel(nx, ny)
                    r_acc += r
                    g_acc += g
                    b_acc += b
                    a_acc += a
            idx = (y * size + x) * 4
            pixels[idx] = int(round(r_acc * inv))
            pixels[idx + 1] = int(round(g_acc * inv))
            pixels[idx + 2] = int(round(b_acc * inv))
            pixels[idx + 3] = int(round(a_acc * inv))
    return encode_rgba_png(size, size, pixels)


def main() -> None:
    EXT_ICONS.mkdir(parents=True, exist_ok=True)
    PWA_ICONS.mkdir(parents=True, exist_ok=True)

    for size in (16, 48, 128):
        out = EXT_ICONS / f"icon-{size}.png"
        out.write_bytes(render_icon(size))
        print(f"Generated {out.relative_to(ROOT)} ({size}x{size}, {out.stat().st_size} bytes)")

    for size in (192, 512):
        out = PWA_ICONS / f"icon-{size}.png"
        out.write_bytes(render_icon(size))
        print(f"Generated {out.relative_to(ROOT)} ({size}x{size}, {out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
