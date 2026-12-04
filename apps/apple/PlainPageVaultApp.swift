// PlainPage Universal — Apple Container App (macOS, iOS, iPadOS, visionOS)
// Zero-PII container host for Safari Web Extension + Universal Snippet Vault.

import SwiftUI
import WebKit

@main
struct PlainPageVaultApp: App {
    var body: some Scene {
        WindowGroup {
            PlainPageVaultRootView()
                #if os(visionOS)
                .frame(minWidth: 680, minHeight: 540)
                #endif
        }
    }
}

struct PlainPageVaultRootView: View {
    @State private var showPrivacySheet = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                VaultWebContainerView()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .navigationTitle("PlainPage Vault")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button("Privacy & Safety") {
                        showPrivacySheet = true
                    }
                    #if os(visionOS)
                    .controlSize(.large)
                    #endif
                }
            }
            .sheet(isPresented: $showPrivacySheet) {
                PrivacySummarySheet()
            }
        }
    }
}

struct PrivacySummarySheet: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("PlainPage Privacy & Local Safety Guard")
                .font(.title2.bold())
            Text("Enable the PlainPage Safari Web Extension in Safari Settings > Extensions to adapt dense web articles inline.")
            Text("Global and Australian banking websites, dark web overlays, and high-risk credential/payment pages are permanently blocked locally on-device.")
            Text("All snippets and API keys stay strictly on this device. No developer servers exist.")
            Spacer()
            Button("Close") { dismiss() }
                .buttonStyle(.borderedProminent)
                #if os(visionOS)
                .controlSize(.large)
                #endif
        }
        .padding(24)
        .frame(minWidth: 360, minHeight: 320)
    }
}

final class HardenedWebNavigationDelegate: NSObject, WKNavigationDelegate {
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if url.isFileURL || url.scheme?.lowercased() == "blob" {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
    }
}

#if os(macOS)
struct VaultWebContainerView: NSViewRepresentable {
    func makeCoordinator() -> HardenedWebNavigationDelegate {
        HardenedWebNavigationDelegate()
    }

    func makeNSView(context: Context) -> WKWebView {
        makeHardenedWebView(delegate: context.coordinator)
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
#else
struct VaultWebContainerView: UIViewRepresentable {
    func makeCoordinator() -> HardenedWebNavigationDelegate {
        HardenedWebNavigationDelegate()
    }

    func makeUIView(context: Context) -> WKWebView {
        makeHardenedWebView(delegate: context.coordinator)
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
#endif

private func makeHardenedWebView(delegate: WKNavigationDelegate) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    config.preferences.javaScriptCanOpenWindowsAutomatically = false
    let webView = WKWebView(frame: .zero, configuration: config)
    webView.navigationDelegate = delegate
    if let mainHtml = Bundle.main.url(forResource: "Main", withExtension: "html") {
        let accessRoot = Bundle.main.resourceURL ?? mainHtml.deletingLastPathComponent()
        webView.loadFileURL(mainHtml, allowingReadAccessTo: accessRoot)
    } else if let pwaIndex = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web-pwa") {
        webView.loadFileURL(pwaIndex, allowingReadAccessTo: pwaIndex.deletingLastPathComponent())
    }
    return webView
}
