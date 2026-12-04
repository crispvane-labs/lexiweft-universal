# PlainPage Universal — Apple Platforms (macOS, iOS, iPadOS, visionOS)

This directory builds the universal Apple host app + Safari Web Extension wrapper targeting **macOS 14+**, **iOS 17+**, **iPadOS 17+**, and **visionOS 2+ (Apple Vision Pro)**.

## Standalone Utility Container App (App Store Review Guideline 4.2)

Apple App Store review requires Safari Web Extension apps to offer standalone utility inside the host app rather than acting as an empty splash screen. `./convert-safari-extension.sh` automatically wires the full offline **Universal Snippet Vault & Reader Profile Manager** (`Main.html`, `Style.css`, and a self-contained Zero-PII IIFE `Script.js` bundle) directly into `Shared (App)/Resources/` alongside Apple's `SFSafariExtensionManager` extension-status banner, enables iOS/iPadOS `WKWebView` scrolling, and configures a resizable `980×700` macOS workspace window.

For SwiftUI-first hosts (such as standalone visionOS scenes), `PlainPageVaultApp.swift` also loads the same `Main.html` / `web-pwa` resources inside a hardened `WKWebView` with zero external trackers and `>= 48–60pt` spatial targets.

## Generate & Build the Xcode Project

1. Build the Safari extension bundle first from the monorepo root:
   ```bash
   npm run package
   ```
2. Run the helper script inside this folder on macOS with Xcode installed:
   ```bash
   ./convert-safari-extension.sh
   ```
3. Open `generated-xcode/PlainPage Vault/PlainPage Vault.xcodeproj` in Xcode to sign, test, or archive for macOS, iOS, iPadOS, and visionOS (the Universal Snippet Vault and Safari Extension status controls are already wired and scrubbed of template PII headers and PNG metadata chunks).
