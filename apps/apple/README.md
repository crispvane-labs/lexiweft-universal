# PlainPage Universal — Apple Platforms (macOS, iOS, iPadOS, visionOS)

This directory scaffolds the universal Apple SwiftUI host app + Safari Web Extension wrapper targeting **macOS 14+**, **iOS 17+**, **iPadOS 17+**, and **visionOS 2+ (Apple Vision Pro)**.

## Why a Standalone Utility Container App

Apple App Store review requires Safari Web Extension apps to offer standalone utility inside the host app rather than acting as an empty shell. `PlainPageVaultApp.swift` hosts the **Universal Snippet Vault & Reader Profile Manager** (`dist/web-pwa/`) inside a hardened `WKWebView` with zero external trackers and `>= 48–60pt` spatial targets on visionOS.

## Generate the Xcode Project

1. Build the Safari extension bundle first from the monorepo root:
   ```bash
   npm run package
   ```
2. Run the helper script inside this folder on macOS with Xcode installed:
   ```bash
   ./convert-safari-extension.sh
   ```
3. Replace or wire the generated main SwiftUI entry point with `PlainPageVaultApp.swift` and bundle `dist/web-pwa/` as a folder reference if distributing the Universal Snippet Vault inside the container app.
