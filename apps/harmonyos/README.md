# PlainPage Universal — HarmonyOS NEXT (5.0+) Container Scaffold

HarmonyOS NEXT removes AOSP/Android APK runtime support and uses Huawei's native **ArkTS** application model with the Chromium-based **ArkWeb** (`@ohos.web.webview`) rendering engine.

## Highlights
- **Shared Pure-ESM Core:** Copy `../../dist/web-pwa/` into `entry/src/main/resources/rawfile/web-pwa/` so ArkWeb renders the full **Universal Snippet Vault** and enforces the exact same **4-Layer Hard Safety Guard** locally.
- **Extension Bridge:** Includes architecture hooks for HarmonyOS `WebNativeMessagingExtensionAbility` where supported by Huawei Browser / system web containers.
- **Regional Connectivity Fallback:** Displays a clear first-launch privacy notice (PIPL aligned) and falls back cleanly to offline Snippet Vault & manual profile editing when external Gemini API endpoints are unreachable in mainland regions.
- **Zero-PII:** Strictly contains zero personal developer details or tracking SDKs.
