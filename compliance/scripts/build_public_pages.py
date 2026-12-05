#!/usr/bin/env python3
"""
Lexiweft Universal — Deterministic Zero-Tracker Public Pages Generator.

Compiles docs/PRIVACY.md, SECURITY.md, and docs/TRADEMARK_AND_IP_NOTICE.md into
standalone, zero-JavaScript, zero-tracker, WCAG 2.2 AA static HTML pages under
dist/public-pages/ plus deterministic archive dist/lexiweft-public-pages-0.1.0.zip.

Uses Python 3 standard library only and emits byte-for-byte reproducible output.
"""

from __future__ import annotations

import argparse
import html
from pathlib import Path
import re
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
DEFAULT_OUT_DIR = DIST_DIR / "public-pages"
DEFAULT_ZIP_PATH = DIST_DIR / "lexiweft-public-pages-0.1.0.zip"
ICON_SRC = ROOT / "apps" / "browser-extension" / "icons" / "icon-128.png"
DETERMINISTIC_ZIP_TIMESTAMP = (2026, 1, 1, 0, 0, 0)

STRICT_ZERO_JS_CSP = (
    "default-src 'none'; style-src 'self'; img-src 'self'; "
    "base-uri 'none'; form-action 'none'"
)

NAV_ITEMS: tuple[tuple[str, str], ...] = (
    ("index.html", "Overview"),
    ("privacy.html", "Privacy Policy"),
    ("support.html", "Support & Security"),
    ("legal.html", "Trademark & Legal"),
)

STYLE_CSS = """/* Lexiweft Universal — Zero-Tracker WCAG 2.2 AA Public Legal & Support Stylesheet */
:root {
  color-scheme: light dark;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-alt: #f1f5f9;
  --text: #0f172a;
  --text-muted: #334155;
  --accent: #0f766e;
  --accent-strong: #115e59;
  --accent-soft: #ccfbf1;
  --border: #cbd5e1;
  --focus: #0284c7;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b1120;
    --surface: #0f172a;
    --surface-alt: #1e293b;
    --text: #f8fafc;
    --text-muted: #cbd5e1;
    --accent: #2dd4bf;
    --accent-strong: #5eead4;
    --accent-soft: #134e4a;
    --border: #334155;
    --focus: #38bdf8;
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: clamp(16px, 0.95rem + 0.3vw, 18px);
  line-height: 1.72;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  background: var(--accent-strong);
  color: #ffffff;
  padding: 12px 18px;
  font-weight: 700;
  text-decoration: none;
  z-index: 100;
}

.skip-link:focus {
  left: 16px;
  top: 16px;
  border-radius: 8px;
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}

.page-wrap {
  max-width: 860px;
  margin: 0 auto;
  padding: 24px 20px 48px;
}

.site-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  color: var(--text);
  min-height: 44px;
}

.brand-lockup img {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: block;
}

.brand-name {
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.brand-tag {
  display: block;
  font-size: 0.85rem;
  color: var(--text-muted);
  font-weight: 400;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.site-nav a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
}

.site-nav a:hover {
  border-color: var(--accent);
}

.site-nav a[aria-current="page"] {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--text);
}

a:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}

.doc-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: clamp(20px, 3vw, 36px);
}

h1 {
  margin-top: 0;
  margin-bottom: 16px;
  font-size: clamp(24px, 1.35rem + 1.1vw, 34px);
  line-height: 1.26;
  letter-spacing: -0.02em;
}

h2 {
  margin-top: 32px;
  margin-bottom: 12px;
  font-size: clamp(19px, 1.05rem + 0.45vw, 23px);
  line-height: 1.35;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
}

h3 {
  margin-top: 22px;
  margin-bottom: 8px;
  font-size: 1.06rem;
  line-height: 1.4;
}

p {
  margin: 0 0 14px;
}

ul,
ol {
  margin: 0 0 16px;
  padding-left: 24px;
}

li {
  margin-bottom: 8px;
}

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
  background: var(--surface-alt);
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--border);
  word-break: break-word;
}

a {
  color: var(--accent-strong);
}

.callout-box {
  background: var(--surface-alt);
  border: 1px solid var(--border);
  border-left: 4px solid var(--accent);
  border-radius: 10px;
  padding: 16px 20px;
  margin: 0 0 24px;
}

.callout-box h2 {
  margin-top: 0;
  border-bottom: 0;
  padding-bottom: 0;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin: 24px 0 8px;
}

.hub-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface-alt);
}

.hub-card h2 {
  margin: 0 0 8px;
  border: 0;
  padding: 0;
  font-size: 1.1rem;
}

.hub-card p {
  font-size: 0.94rem;
  color: var(--text-muted);
  margin-bottom: 14px;
}

.hub-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 700;
}

.table-wrap {
  overflow-x: auto;
  margin: 16px 0 20px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}

th,
td {
  text-align: left;
  padding: 10px 12px;
  border: 1px solid var(--border);
}

th {
  background: var(--surface-alt);
  font-weight: 700;
}

hr {
  border: 0;
  height: 1px;
  background: var(--border);
  margin: 24px 0;
}

.site-footer {
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
  font-size: 0.88rem;
  color: var(--text-muted);
}

@media (prefers-reduced-motion: reduce) {
  * {
    scroll-behavior: auto;
    transition: none;
  }
}

@media print {
  body {
    background: #ffffff;
    color: #000000;
    font-size: 12pt;
  }
  .site-nav,
  .skip-link {
    display: none;
  }
  .doc-card {
    border: 0;
    padding: 0;
  }
}
"""

HEADERS_FILE = f"""/*
  Content-Security-Policy: {STRICT_ZERO_JS_CSP}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
"""

INLINE_CODE_RE = re.compile(r"`([^`]+)`")
LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
BOLD_RE = re.compile(r"\*\*([^*]+)\*\*")
ITALIC_RE = re.compile(r"(?<!\*)\*([^*]+)\*(?!\*)")
ORDERED_ITEM_RE = re.compile(r"^\d+\.\s+(.*)$")
TABLE_SEP_RE = re.compile(r"^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$")


def slugify(text: str) -> str:
    plain = re.sub(r"[`*_]", "", text).strip().lower()
    slug = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")
    return slug or "section"


def render_inline(raw_text: str) -> str:
    # Protect inline code spans before escaping & applying emphasis/link formatting
    code_tokens: list[str] = []

    def _stash_code(match: re.Match[str]) -> str:
        idx = len(code_tokens)
        code_tokens.append(f"<code>{html.escape(match.group(1), quote=True)}</code>")
        return f"\x00CODE{idx}\x00"

    working = INLINE_CODE_RE.sub(_stash_code, raw_text)
    escaped = html.escape(working, quote=True)

    def _render_link(match: re.Match[str]) -> str:
        label = match.group(1)
        href = match.group(2).strip()
        if href.startswith("https://"):
            return f'<a href="{href}" rel="noopener noreferrer">{label}</a>'
        if href.startswith("./") or href.startswith("#"):
            return f'<a href="{href}">{label}</a>'
        return label

    escaped = LINK_RE.sub(_render_link, escaped)
    escaped = BOLD_RE.sub(r"<strong>\1</strong>", escaped)
    escaped = ITALIC_RE.sub(r"<em>\1</em>", escaped)

    for idx, token_html in enumerate(code_tokens):
        escaped = escaped.replace(f"\x00CODE{idx}\x00", token_html)
    return escaped


def split_table_row(line: str) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    return [cell.strip() for cell in stripped.split("|")]


def render_markdown(md_text: str) -> str:
    lines = md_text.replace("\r\n", "\n").split("\n")
    out: list[str] = []
    i = 0
    n = len(lines)

    while i < n:
        line = lines[i]
        stripped = line.strip()
        if not stripped:
            i += 1
            continue

        if stripped == "---":
            out.append("<hr>")
            i += 1
            continue

        if stripped.startswith("### "):
            heading = stripped[4:].strip()
            out.append(f'<h3 id="{slugify(heading)}">{render_inline(heading)}</h3>')
            i += 1
            continue
        if stripped.startswith("## "):
            heading = stripped[3:].strip()
            out.append(f'<h2 id="{slugify(heading)}">{render_inline(heading)}</h2>')
            i += 1
            continue
        if stripped.startswith("# "):
            heading = stripped[2:].strip()
            out.append(f"<h1>{render_inline(heading)}</h1>")
            i += 1
            continue

        # GFM Pipe Table
        if "|" in stripped and i + 1 < n and TABLE_SEP_RE.match(lines[i + 1].strip()):
            header_cells = split_table_row(stripped)
            i += 2
            body_rows: list[list[str]] = []
            while i < n and "|" in lines[i].strip() and lines[i].strip():
                body_rows.append(split_table_row(lines[i]))
                i += 1
            ths = "".join(f'<th scope="col">{render_inline(c)}</th>' for c in header_cells)
            trs = "".join(
                "<tr>" + "".join(f"<td>{render_inline(c)}</td>" for c in row) + "</tr>"
                for row in body_rows
            )
            out.append(
                '<div class="table-wrap" role="region" aria-label="Reference table" tabindex="0">'
                f"<table><thead><tr>{ths}</tr></thead><tbody>{trs}</tbody></table>"
                "</div>"
            )
            continue

        # Unordered list
        if stripped.startswith("- "):
            items: list[str] = []
            while i < n and lines[i].strip().startswith("- "):
                items.append(f"<li>{render_inline(lines[i].strip()[2:].strip())}</li>")
                i += 1
            out.append("<ul>" + "".join(items) + "</ul>")
            continue

        # Ordered list
        if ORDERED_ITEM_RE.match(stripped):
            items = []
            while i < n:
                m = ORDERED_ITEM_RE.match(lines[i].strip())
                if not m:
                    break
                items.append(f"<li>{render_inline(m.group(1).strip())}</li>")
                i += 1
            out.append("<ol>" + "".join(items) + "</ol>")
            continue

        # Paragraph (preserve trailing double-space hard breaks)
        para_parts: list[str] = []
        while i < n:
            cur = lines[i]
            cur_s = cur.strip()
            if (
                not cur_s
                or cur_s == "---"
                or cur_s.startswith(("# ", "## ", "### ", "- "))
                or ORDERED_ITEM_RE.match(cur_s)
                or ("|" in cur_s and i + 1 < n and TABLE_SEP_RE.match(lines[i + 1].strip()))
            ):
                break
            hard_break = cur.endswith("  ")
            rendered = render_inline(cur_s)
            para_parts.append(rendered + ("<br>" if hard_break else " "))
            i += 1
        out.append(f"<p>{''.join(para_parts).strip()}</p>")

    return "\n".join(out)


def render_page_shell(
    *,
    filename: str,
    title: str,
    description: str,
    body_html: str,
) -> str:
    nav_links: list[str] = []
    for href, label in NAV_ITEMS:
        current_attr = ' aria-current="page"' if href == filename else ""
        nav_links.append(f'<a href="./{href}"{current_attr}>{html.escape(label)}</a>')

    safe_title = html.escape(title, quote=True)
    safe_desc = html.escape(description, quote=True)
    return (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '  <meta charset="UTF-8">\n'
        f'  <meta http-equiv="Content-Security-Policy" content="{STRICT_ZERO_JS_CSP}">\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
        f'  <meta name="description" content="{safe_desc}">\n'
        '  <meta name="referrer" content="no-referrer">\n'
        f"  <title>{safe_title}</title>\n"
        '  <link rel="icon" type="image/png" href="./icon-128.png">\n'
        '  <link rel="stylesheet" href="./style.css">\n'
        "</head>\n"
        "<body>\n"
        '  <a class="skip-link" href="#main-content">Skip to main content</a>\n'
        '  <div class="page-wrap">\n'
        '    <header class="site-header">\n'
        '      <a class="brand-lockup" href="./index.html">\n'
        '        <img src="./icon-128.png" width="36" height="36" alt="Lexiweft icon">\n'
        "        <span>\n"
        '          <span class="brand-name">Lexiweft Universal</span>\n'
        '          <span class="brand-tag">Adaptive Reader for Gemini™ · Zero-Tracker Public Docs</span>\n'
        "        </span>\n"
        "      </a>\n"
        '      <nav class="site-nav" aria-label="Legal and Support Navigation">\n'
        f"        {' '.join(nav_links)}\n"
        "      </nav>\n"
        "    </header>\n"
        '    <main id="main-content" class="doc-card">\n'
        f"      <article>\n{body_html}\n      </article>\n"
        "    </main>\n"
        '    <footer class="site-footer">\n'
        "      <p><strong>Zero-Tracker Guarantee:</strong> These static pages use zero JavaScript, zero cookies, zero analytics, and zero external network requests.</p>\n"
        "      <p>Maintainer: Lexiweft Universal Contributors · Independent utility not affiliated with Alphabet Inc., Google LLC, Apple Inc., Mozilla Foundation, Microsoft Corporation, or Huawei. Statutory consumer guarantees under the Australian Consumer Law apply and are never excluded.</p>\n"
        "    </footer>\n"
        "  </div>\n"
        "</body>\n"
        "</html>\n"
    )


def write_deterministic_zip(source_dir: Path, zip_path: Path) -> int:
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(source_dir.rglob("*")):
            if file_path.is_dir():
                continue
            rel = file_path.relative_to(source_dir).as_posix()
            info = zipfile.ZipInfo(filename=rel, date_time=DETERMINISTIC_ZIP_TIMESTAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            zf.writestr(info, file_path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    return zip_path.stat().st_size


def build_public_pages(out_dir: Path = DEFAULT_OUT_DIR, *, write_zip: bool = True, zip_path: Path = DEFAULT_ZIP_PATH) -> Path | None:
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    privacy_md = (ROOT / "docs" / "PRIVACY.md").read_text(encoding="utf-8")
    security_md = (ROOT / "SECURITY.md").read_text(encoding="utf-8")
    trademark_md = (ROOT / "docs" / "TRADEMARK_AND_IP_NOTICE.md").read_text(encoding="utf-8")

    (out_dir / "style.css").write_text(STYLE_CSS, encoding="utf-8")
    (out_dir / "_headers").write_text(HEADERS_FILE, encoding="utf-8")
    shutil.copy2(ICON_SRC, out_dir / "icon-128.png")

    index_body = (
        "<h1>Lexiweft Universal — Official Privacy, Support &amp; Legal Documentation</h1>\n"
        "<p><strong>Baseline Verified:</strong> 5 December 2026 · <strong>Version:</strong> <code>0.1.0</code> · <strong>Bundle ID:</strong> <code>app.lexiweft.universal</code></p>\n"
        "<p><strong>Lexiweft — Adaptive Reader for Gemini™</strong> and <strong>Lexiweft Studio</strong> operate strictly on your device with zero developer servers, zero user accounts, zero advertising trackers, and a non-overridable 4-layer local safety guard for banking, dark-web, and credential pages.</p>\n"
        '<div class="card-grid">\n'
        '  <section class="hub-card">\n'
        "    <h2>Privacy Policy</h2>\n"
        "    <p>Local storage boundaries, On-Device Gemini Nano vs. opt-in Free API notice, Australian APP 1.7–1.9 ADM disclosure, EU AI Act Art. 50, Chrome Web Store Limited Use, and Apple PrivacyInfo details.</p>\n"
        '    <a class="hub-link" href="./privacy.html">Read Privacy Policy →</a>\n'
        "  </section>\n"
        '  <section class="hub-card">\n'
        "    <h2>Support, Data Deletion &amp; Security</h2>\n"
        "    <p>1-click local data wipe instructions, zero-account Data Deletion confirmation, supported versions, GitHub Private Vulnerability Reporting, and EU CRA Article 14 timelines.</p>\n"
        '    <a class="hub-link" href="./support.html">Read Support &amp; Security →</a>\n'
        "  </section>\n"
        '  <section class="hub-card">\n'
        "    <h2>Trademark, Brand &amp; Legal Notice</h2>\n"
        "    <p>MIT code vs. brand asset reservation, independent non-affiliation notice, Alphabet &amp; Google ecosystem compliance, and Australian Consumer Law consumer guarantee preservation.</p>\n"
        '    <a class="hub-link" href="./legal.html">Read Trademark &amp; Legal →</a>\n'
        "  </section>\n"
        "</div>"
    )

    support_callout = (
        '<section class="callout-box" aria-label="Support and Data Deletion Summary">\n'
        "  <h2>Support &amp; Account / Data Deletion Summary</h2>\n"
        "  <ul>\n"
        "    <li><strong>Zero User Accounts (Data Deletion N/A):</strong> Lexiweft Universal does not create, require, or host user accounts or cloud databases.</li>\n"
        "    <li><strong>Instant 1-Click Local Data Wipe:</strong> Open <strong>Settings &amp; Profile</strong> in the browser extension or <strong>Profile &amp; Settings</strong> in Lexiweft Studio and select <strong>Wipe All Local Data &amp; Revoke Site Permissions</strong> to erase all local profiles, snippets, optional API keys, dynamic scripts, and site permissions immediately.</li>\n"
        "    <li><strong>Store Publisher Support:</strong> For general support enquiries, use the official support contact shown on your browser extension or mobile app store listing page, or open an issue on the official repository.</li>\n"
        "  </ul>\n"
        "</section>\n"
    )

    pages: tuple[tuple[str, str, str, str], ...] = (
        (
            "index.html",
            "Lexiweft Universal — Privacy, Support & Legal Hub",
            "Official zero-tracker privacy policy, support, data deletion, security disclosure, and legal notice hub for Lexiweft Universal.",
            index_body,
        ),
        (
            "privacy.html",
            "Privacy Policy — Lexiweft Universal",
            "Zero-telemetry privacy policy covering local-first storage, Gemini Nano vs. Free API data boundaries, Australian APP 1.7-1.9 ADM, EU AI Act Art. 50, and Chrome Web Store Limited Use.",
            render_markdown(privacy_md),
        ),
        (
            "support.html",
            "Support, Data Deletion & Security Policy — Lexiweft Universal",
            "User support, 1-click local data deletion, EU Cyber Resilience Act Article 14 response timelines, and coordinated vulnerability reporting for Lexiweft Universal.",
            render_markdown(security_md).replace("</h1>", "</h1>\n" + support_callout, 1),
        ),
        (
            "legal.html",
            "Trademark, Brand & Legal Notice — Lexiweft Universal",
            "Brand asset reservation, independent non-affiliation notice, Alphabet ecosystem compliance, and Australian Consumer Law notice for Lexiweft Universal.",
            render_markdown(trademark_md),
        ),
    )

    for fname, title, desc, body in pages:
        html_out = render_page_shell(
            filename=fname,
            title=title,
            description=desc,
            body_html=body,
        )
        (out_dir / fname).write_text(html_out, encoding="utf-8")

    if write_zip:
        zip_path.parent.mkdir(parents=True, exist_ok=True)
        size = write_deterministic_zip(out_dir, zip_path)
        print(
            f"Built Public Pages: {out_dir.relative_to(ROOT)} + "
            f"{zip_path.relative_to(ROOT)} ({size} bytes)"
        )
        return zip_path

    print(f"Built Public Pages directory: {out_dir}")
    return None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build deterministic zero-tracker public legal & support HTML pages.")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR, help="Output directory (default: dist/public-pages).")
    parser.add_argument("--no-zip", action="store_true", help="Skip generating dist/lexiweft-public-pages-0.1.0.zip.")
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    build_public_pages(out_dir=args.out_dir.resolve(), write_zip=not args.no_zip)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
