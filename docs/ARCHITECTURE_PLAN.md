# Architecture Plan — PlainPage Universal

## 1. Pure-ESM Core Architecture
All core business logic lives in `core/` as pure dependency-free ECMAScript modules with zero native binaries, enabling deterministic execution across x86_64, ARM64, Apple Silicon, WebExtensions MV3, WebViews, ArkWeb, and static PWAs:

- `core/safety-guard.js` + `core/safety-lists/`: Synchronous 4-layer local safety blocker and DOM risk signal inspector.
- `core/site-rules.js`: Rule normalization, wildcard/path matching, origin permission mapping, and strict precedence resolver.
- `core/prompt-builder.js`: Separates trusted system rules, Reader Profile, Custom Instructions, and `<untrusted_webpage_data>` JSON payload.
- `core/dom-extractor.js`: Viewport-first readable block extraction, strict AdSense/YouTube/code/math exclusion, link-token preservation, and `textContent`-only rendering (zero `innerHTML`).
- `core/ai-client.js`: Free-first hybrid router supporting Chrome Built-in AI (Gemini Nano) and direct browser-to-Google REST requests using `x-goog-api-key` header only.
- `core/snippet-vault.js`: Storage-agnostic offline snippet & profile manager with safe JSON/Markdown export (explicitly excluding API keys).
- `core/platform-profiles.js`: Ergonomic display tokens across Desktop, Touch, Foldable Dual-Pane, E-Ink Monochrome (`0ms` transitions), Apple visionOS / Android XR Headsets, Smart Glasses Glance Mode, and Handheld Gamepad layouts.

## 2. Manifest V3 Execution Lifecycle
- **On-Demand (`activeTab`):** Clicking Convert injects `src/content.bundle.js` into the active tab only after `evaluateSiteAccess()` passes.
- **Auto-Run on Whitelisted Sites:** When toggled ON, `background.js` registers a dynamic script strictly for granted whitelisted origins via `scripting.registerContentScripts`, and unregisters immediately when disabled or turned OFF.
- **Streaming Port (`plainpage-convert`):** Keeps MV3 service workers active cleanly across long academic papers and supports immediate `AbortController` cancellation on Restore or Power Off.
