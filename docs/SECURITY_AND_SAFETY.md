# Security & 4-Layer Non-Overridable Hard Safety Guard

PlainPage enforces a **local-only, zero-telemetry 4-layer safety architecture** that cannot be bypassed by user Whitelists, Auto-Run toggles, or manual clicks.

## Layer Breakdown
1. **Layer 1 — Dark Web, Overlay Networks & Restricted Schemes:** Permanently blocks `.onion`, `.i2p`, `.loki`, `.freenet`, `.bit`, `.zkey`, `.exit`, darknet clearnet gateways (`tor2web`, `*.onion.ws`), browser internal URIs (`chrome://`, `about:`, `edge://`), extension stores, non-RFC1918 raw public IP literals, and financial Punycode homographs.
2. **Layer 2 — Global & Australian Banking, Payments & Crypto:** Blocks Australian APRA ADIs, Big Four, regional/mutual banks, neobanks, BPAY/Osko/PayID, ATO/myGov, super funds, global major banks, `.bank`/`.insurance`/`.creditunion` TLDs, payment processors, crypto exchanges, and multilingual banking host/path patterns—while exempting keyword heuristics on verified open academic/encyclopedia domains so economics/banking papers on `arxiv.org` or `wikipedia.org` remain readable.
3. **Layer 3 — Illegal Sites, Phishing & Malware Filter:** Evaluates hostnames and parent domains locally against an offline 16-hex-char SHA-256 threat prefix filter and illicit host/path patterns in `< 1 ms` using pure JS SHA-256—with zero external URL lookups and zero browsing history collection.
4. **Layer 4 — High-Risk Authenticated Portals & Live DOM Risk Inspector:** Blocks regulated identity, tax/welfare/defence (`*.mil`), healthcare/EHR, password managers, SSO portals, webmail, cloud developer consoles, checkout subdomains, and any page whose live DOM contains active password inputs, payment card/OTP fields, Stripe/PayPal/Adyen checkout iframes, browser certificate interstitials, or crypto recovery seed UIs.

## Honest Scope Notice
The offline Hard Safety Guard acts as a best-effort local defense-in-depth boundary without transmitting your browsing URLs to third-party lookup servers. It complements—rather than replaces—browser Safe Browsing protections and user legal responsibility.
