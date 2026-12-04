package app.plainpage.universal

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream

/**
 * PlainPage Universal Android Companion (Zero-GMS, Zero-Native .so, API 36)
 * Targets Phones, Foldables, Samsung DeX, GoogleBook (AluminiumOS), E-Ink Tablets (Boox/Bigme),
 * Android XR, GrapheneOS/LineageOS//e/OS, and Amazon Fire OS.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private val ALLOWED_WEBVIEW_HOSTS = setOf(
            "appassets.androidplatform.net",
            "generativelanguage.googleapis.com"
        )
    }

    private lateinit var webView: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url
                    val scheme = uri.scheme?.lowercase() ?: ""
                    val host = uri.host?.lowercase() ?: ""
                    if (scheme != "https" || host !in ALLOWED_WEBVIEW_HOSTS) {
                        return WebResourceResponse(
                            "text/plain",
                            "UTF-8",
                            403,
                            "Blocked",
                            emptyMap(),
                            ByteArrayInputStream(ByteArray(0))
                        )
                    }
                    if (host == "appassets.androidplatform.net") {
                        return assetLoader.shouldInterceptRequest(uri)
                    }
                    return null
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val host = request.url.host?.lowercase() ?: ""
                    return host != "appassets.androidplatform.net"
                }
            }
        }

        setContentView(webView)
        loadPwaWithIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        loadPwaWithIntent(intent)
    }

    private fun loadPwaWithIntent(intent: Intent?) {
        val baseUrl = Uri.parse("https://appassets.androidplatform.net/assets/web-pwa/index.html")
        val targetUri = if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
            val sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty()
            val builder = baseUrl.buildUpon()
            if (sharedSubject.isNotBlank()) builder.appendQueryParameter("title", sharedSubject)
            if (sharedText.startsWith("http://") || sharedText.startsWith("https://")) {
                builder.appendQueryParameter("url", sharedText)
            } else if (sharedText.isNotBlank()) {
                builder.appendQueryParameter("text", sharedText)
            }
            builder.build()
        } else {
            baseUrl
        }
        webView.loadUrl(targetUri.toString())
    }
}
