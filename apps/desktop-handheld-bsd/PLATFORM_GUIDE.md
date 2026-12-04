# Desktop, ARM64, ChromeOS, GoogleBook (AluminiumOS), Gaming Handheld & BSD Guide

Because PlainPage uses **100% pure standard ECMAScript (ES modules + WebExtensions MV3 + W3C PWA APIs)** with **zero native executables or OS-specific syscalls**, it runs natively without binary recompilation across all desktop and handheld platforms below.

## 1. Windows x86_64 & Windows on ARM64
- **Browsers:** Chrome, Microsoft Edge, Brave, Arc, Firefox (`dist/chromium-unpacked` or `dist/firefox-unpacked`).
- **ARM64 Verification:** Pure JavaScript executes directly in native ARM64 renderer/service-worker threads with zero x64 emulation penalty.
- **PWA:** Install **Universal Snippet Vault** (`dist/web-pwa/`) from Edge or Chrome (`Install app`).

## 2. Linux x86_64 & Linux ARM64
- **Browsers:** Chromium, Google Chrome, Brave, Firefox (`dist/firefox-unpacked`).
- **Flatpak Compatibility:** Works inside sandboxed Flatpak Chrome/Firefox without needing Native Messaging host binaries or D-Bus portals.

## 3. ChromeOS & GoogleBook (AluminiumOS / ALOS)
- **ChromeOS:** Load `dist/chromium-unpacked` or install from Chrome Web Store; Chromebook Plus devices automatically enable **On-Device Gemini Nano** (`LanguageModel` / `Rewriter`) via `auto` mode.
- **GoogleBook (AluminiumOS):** Uses the desktop-class Chromium extensions toolbar natively for inline webpage adaptation (`dist/chromium-unpacked`), and optionally installs `apps/android/` APK (API 36, `resizeableActivity="true"`) for multi-window Snippet Vault access.

## 4. SteamOS / Linux Gaming Handhelds (Steam Deck, Bazzite)
- **Browser Extension:** Load `dist/firefox-unpacked` or `dist/chromium-unpacked` inside Flatpak Firefox/Chrome in Desktop Mode or added as a non-Steam app in Gaming Mode.
- **UI Profile:** Select `Gaming Handheld` (auto-detected on `1280x800` Linux handheld viewports) for crisp high-visibility `:focus-visible` keyboard/D-Pad outlines and zero hover-only traps.

## 5. FreeBSD & OpenBSD Desktops
- **Browsers:** Firefox (`www/firefox` package using `dist/firefox-unpacked`) or Ungoogled Chromium / Iridium (`dist/chromium-unpacked`).
- **System Safety:** Requires zero systemd, udev, Linux `procfs`, or native messaging executables. Offline **Universal Snippet Vault** works seamlessly in `www/firefox` and Chromium.
