package app.plainpage.universal

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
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
        private const val PWA_ENTRY_URL = "https://appassets.androidplatform.net/assets/web-pwa/index.html"
        private const val MAX_SHARED_TITLE_CHARS = 300
        private const val MAX_SHARED_URL_CHARS = 2_048
        private const val MAX_SHARED_TEXT_CHARS = 24_000
        private val WHITESPACE_REGEX = Regex("\\s")

        private val ALLOWED_WEBVIEW_HOSTS = setOf(
            "appassets.androidplatform.net",
            "generativelanguage.googleapis.com"
        )
    }

    private lateinit var webView: WebView
    private lateinit var backCallback: OnBackPressedCallback

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        backCallback = object : OnBackPressedCallback(false) {
            override fun handleOnBackPressed() {
                if (::webView.isInitialized && webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, backCallback)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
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

                override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                    super.doUpdateVisitedHistory(view, url, isReload)
                    backCallback.isEnabled = view.canGoBack()
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    super.onPageFinished(view, url)
                    backCallback.isEnabled = view.canGoBack()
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

    override fun onDestroy() {
        if (::webView.isInitialized) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }

    private fun sanitizeIntentExtra(source: Intent, key: String, maxChars: Int): String {
        val raw = runCatching { source.getStringExtra(key) }.getOrNull().orEmpty()
        return raw.replace("\u0000", "").trim().take(maxChars)
    }

    private fun loadPwaWithIntent(intent: Intent?) {
        val baseUrl = Uri.parse(PWA_ENTRY_URL)
        val targetUri = if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val sharedSubject = sanitizeIntentExtra(intent, Intent.EXTRA_SUBJECT, MAX_SHARED_TITLE_CHARS)
            val rawText = sanitizeIntentExtra(intent, Intent.EXTRA_TEXT, MAX_SHARED_TEXT_CHARS)
            val builder = baseUrl.buildUpon()
            if (sharedSubject.isNotEmpty()) {
                builder.appendQueryParameter("title", sharedSubject)
            }
            val isSingleUrl = (rawText.startsWith("https://") || rawText.startsWith("http://")) &&
                rawText.length <= MAX_SHARED_URL_CHARS &&
                !WHITESPACE_REGEX.containsMatchIn(rawText)
            if (isSingleUrl) {
                builder.appendQueryParameter("url", rawText)
            } else if (rawText.isNotEmpty()) {
                builder.appendQueryParameter("text", rawText)
            }
            builder.build()
        } else {
            baseUrl
        }
        webView.loadUrl(targetUri.toString())
    }
}
