/**
 * PlainPage Universal — Non-Overridable 4-Layer Local Hard Safety Guard
 * Zero-PII shared core module. Runs 100% locally with zero network telemetry.
 */
import {
  BANKS_AU,
  BANKS_GLOBAL,
  HIGH_RISK_PORTALS,
  THREAT_HASHES
} from './safety-lists/safety-data.js';

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

/**
 * Pure synchronous SHA-256 hex digest (UTF-8) so threat checks run even in plain HTTP content scripts.
 * @param {string} input
 * @returns {string}
 */
export function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input || ''));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

const AU_BANK_DOMAIN_SET = new Set(BANKS_AU.domains);
const GLOBAL_BANK_DOMAIN_SET = new Set(BANKS_GLOBAL.domains);
const RESERVED_BANK_TLD_SET = new Set(BANKS_GLOBAL.reservedTlds);
const DARK_WEB_TLD_SET = new Set(HIGH_RISK_PORTALS.darkWebTlds);
const DARK_WEB_GATEWAY_SET = new Set(HIGH_RISK_PORTALS.darkWebGateways);
const BLOCKED_SCHEME_SET = new Set(HIGH_RISK_PORTALS.blockedSchemes);
const EXTENSION_STORE_SET = new Set(HIGH_RISK_PORTALS.extensionStores);
const HIGH_RISK_PORTAL_SET = new Set(HIGH_RISK_PORTALS.highRiskPortals);
const ACADEMIC_EXEMPT_SET = new Set(HIGH_RISK_PORTALS.academicHeuristicExemptDomains);
const THREAT_PREFIX_SET = new Set(THREAT_HASHES.prefixes);

/**
 * Checks whether hostname equals any domain in set or is a subdomain of one.
 * @param {string} hostname
 * @param {Set<string>} domainSet
 * @returns {string|null}
 */
export function domainMatchesAny(hostname, domainSet) {
  if (!hostname) return null;
  const parts = hostname.split('.');
  for (let i = 0; i < parts.length; i += 1) {
    const candidate = parts.slice(i).join('.');
    if (domainSet.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Extracts normalized hostname labels without trailing dot or IPv6 brackets.
 * @param {string} hostname
 * @returns {string[]}
 */
export function extractHostnameLabels(hostname) {
  return String(hostname || '')
    .toLowerCase()
    .replace(/\.+$/, '')
    .split('.')
    .filter(Boolean);
}

/**
 * Returns true for non-RFC1918, non-loopback raw public IPv4 or IPv6 literals.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isPublicIpLiteral(hostname) {
  const clean = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean) return false;
  if (clean === 'localhost' || clean === '127.0.0.1' || clean === '::1') {
    return false;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => Number(n));
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 10) return false;
    if (a === 127) return false;
    if (a === 192 && b === 168) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 169 && b === 254) return false;
    return true;
  }

  if (clean.includes(':')) {
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
      return false;
    }
    return true;
  }

  return false;
}

function blockResult(layer, category, reason) {
  return Object.freeze({
    blocked: true,
    layer,
    category,
    reason,
    overridable: false
  });
}

function allowResult() {
  return Object.freeze({
    blocked: false,
    layer: null,
    category: null,
    reason: null,
    overridable: false
  });
}

/**
 * Evaluates a URL against the non-overridable 4-layer local Hard Safety Guard.
 * @param {string} rawUrl
 * @returns {{blocked: boolean, layer: number|null, category: string|null, reason: string|null, overridable: false}}
 */
export function evaluateUrlSafety(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return blockResult(1, 'invalid-url', 'Missing or malformed URL is blocked by local safety policy.');
  }

  const trimmed = rawUrl.trim();
  const schemePrefixMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:)/.exec(trimmed);
  if (schemePrefixMatch) {
    const rawScheme = schemePrefixMatch[1].toLowerCase();
    if (BLOCKED_SCHEME_SET.has(rawScheme) || (rawScheme !== 'http:' && rawScheme !== 'https:')) {
      return blockResult(1, 'blocked-scheme', `Protocol "${rawScheme}" is restricted from extension execution.`);
    }
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return blockResult(1, 'invalid-url', 'Unparseable URL is blocked by local safety policy.');
  }

  const protocol = parsed.protocol.toLowerCase();
  if (BLOCKED_SCHEME_SET.has(protocol) || (protocol !== 'http:' && protocol !== 'https:')) {
    return blockResult(1, 'blocked-scheme', `Protocol "${protocol}" is restricted from extension execution.`);
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const pathname = parsed.pathname.toLowerCase();
  const labels = extractHostnameLabels(hostname);
  const tld = labels.length > 0 ? labels[labels.length - 1] : '';

  if (!hostname) {
    return blockResult(1, 'invalid-url', 'Empty hostname is restricted from extension execution.');
  }

  // Layer 1: Dark web TLDs, clearnet gateways, extension stores, public IP literals, suspicious Punycode
  if (DARK_WEB_TLD_SET.has(tld)) {
    return blockResult(1, 'dark-web', 'Dark web and anonymous overlay domains are permanently blocked.');
  }
  if (domainMatchesAny(hostname, DARK_WEB_GATEWAY_SET) || hostname.includes('tor2web')) {
    return blockResult(1, 'dark-web-gateway', 'Dark web gateway domains are permanently blocked.');
  }
  if (domainMatchesAny(hostname, EXTENSION_STORE_SET)) {
    return blockResult(1, 'extension-store', 'Browser extension marketplaces are protected system pages.');
  }
  if (isPublicIpLiteral(hostname)) {
    return blockResult(1, 'public-ip-literal', 'Direct public IP address URLs are blocked as high-risk hosts.');
  }
  if (labels.some((l) => l.startsWith('xn--'))) {
    const combined = `${hostname}${pathname}`;
    const suspicious = ['bank', 'pay', 'login', 'signin', 'wallet', 'gov', 'tax', 'auth'].some((tok) =>
      combined.includes(tok)
    );
    if (suspicious) {
      return blockResult(1, 'idn-homograph', 'Internationalized homograph domain matching financial/auth patterns is blocked.');
    }
  }

  // Layer 2: Global & Australian Banking, Payments & Crypto
  if (domainMatchesAny(hostname, AU_BANK_DOMAIN_SET)) {
    return blockResult(2, 'banking-au', 'Australian banking, payments, and government financial websites are permanently blocked.');
  }
  if (domainMatchesAny(hostname, GLOBAL_BANK_DOMAIN_SET)) {
    return blockResult(2, 'banking-global', 'Global banking, payment, brokerage, and crypto websites are permanently blocked.');
  }
  if (RESERVED_BANK_TLD_SET.has(tld)) {
    return blockResult(2, 'banking-tld', `Regulated ".${tld}" domains are permanently blocked.`);
  }

  const isAcademicExempt = Boolean(domainMatchesAny(hostname, ACADEMIC_EXEMPT_SET));

  if (!isAcademicExempt) {
    for (const token of BANKS_GLOBAL.bankingHostTokens) {
      if (hostname.includes(token)) {
        return blockResult(2, 'banking-heuristic', 'Online banking portal pattern detected; extension disabled.');
      }
    }
    for (const pathPattern of BANKS_GLOBAL.bankingPathPatterns) {
      if (pathname.includes(pathPattern)) {
        return blockResult(2, 'banking-path', 'Banking transaction or transfer path detected; extension disabled.');
      }
    }
  }

  // Layer 3: Local SHA-256 Threat Hashes, Illicit Hosts & Insecure Auth
  const hostParts = hostname.split('.');
  for (let i = 0; i < hostParts.length; i += 1) {
    const candidate = hostParts.slice(i).join('.');
    if (!candidate.includes('.') && i > 0) continue;
    const prefix = sha256Hex(candidate).slice(0, 16);
    if (THREAT_PREFIX_SET.has(prefix)) {
      return blockResult(3, 'threat-hash-match', 'Restricted or high-risk website detected via local safety filter.');
    }
  }

  for (const token of HIGH_RISK_PORTALS.illicitHostTokens) {
    if (hostname.includes(token)) {
      return blockResult(3, 'illicit-host', 'Restricted or high-risk website blocked by local safety policy.');
    }
  }
  if (!isAcademicExempt) {
    for (const pathTok of HIGH_RISK_PORTALS.illicitPathTokens) {
      if (pathname.includes(pathTok)) {
        return blockResult(3, 'illicit-path', 'Restricted or high-risk path blocked by local safety policy.');
      }
    }
  }

  if (protocol === 'http:') {
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.');
    if (!isLocalHost && ['/login', '/signin', '/checkout', '/payment', '/banking'].some((p) => pathname.includes(p))) {
      return blockResult(3, 'insecure-auth-http', 'Unencrypted HTTP authentication or payment pages are permanently blocked.');
    }
  }

  // Layer 4: High-Risk Authenticated Portals (Identity, Health, Password Managers, Webmail, Cloud, Gov Auth)
  if (domainMatchesAny(hostname, HIGH_RISK_PORTAL_SET)) {
    return blockResult(4, 'high-risk-portal', 'High-risk identity, health, password, email, or cloud console portal is permanently blocked.');
  }
  if (tld === 'mil' || hostname.endsWith('.mil.au') || hostname.endsWith('.mod.uk')) {
    return blockResult(4, 'defence-portal', 'Military and defence portals are permanently blocked.');
  }
  const isGovHost = tld === 'gov' || labels.includes('gov');
  if (isGovHost && !isAcademicExempt) {
    if (['/login', '/signin', '/sso', '/auth', '/myaccount', '/tax', '/welfare', '/medicare', '/pension', '/passport', '/visa'].some((p) => pathname.includes(p))) {
      return blockResult(4, 'government-auth-portal', 'Authenticated government identity, tax, or benefits portal is permanently blocked.');
    }
  }
  if (!isAcademicExempt) {
    for (const prefix of HIGH_RISK_PORTALS.highRiskSubdomainPrefixes) {
      if (hostname.startsWith(prefix)) {
        return blockResult(4, 'high-risk-subdomain', `Sensitive "${prefix}*" subdomain is permanently blocked.`);
      }
    }
  }

  return allowResult();
}

/**
 * Inspects live DOM signals or extracted risk-signal summary for sensitive credential/payment surfaces.
 * @param {Document|object|null} docOrSignals
 * @returns {{blocked: boolean, layer: number|null, category: string|null, reason: string|null, overridable: false}}
 */
export function inspectDomRiskSignals(docOrSignals) {
  if (!docOrSignals) return allowResult();

  if (typeof docOrSignals.querySelectorAll !== 'function') {
    const sig = docOrSignals;
    if (sig.isBrowserErrorPage) {
      return blockResult(4, 'dom-browser-interstitial', 'Browser security warning interstitial detected.');
    }
    if ((sig.passwordInputCount || 0) > 0) {
      return blockResult(4, 'dom-password-form', 'Active password or credential entry form detected; extension disabled.');
    }
    if ((sig.paymentAutocompleteCount || 0) > 0) {
      return blockResult(4, 'dom-payment-form', 'Payment card or one-time-code form detected; extension disabled.');
    }
    if (Array.isArray(sig.paymentFrameSrcs) && sig.paymentFrameSrcs.some((src) => /stripe\.com|braintreegateway|adyen\.com|paypal\.com\/sdk|checkout/i.test(src))) {
      return blockResult(4, 'dom-payment-iframe', 'Embedded payment processor frame detected; extension disabled.');
    }
    if (sig.hasWebAuthnOrOtp) {
      return blockResult(4, 'dom-otp-auth', 'Multi-factor authentication or passkey prompt detected; extension disabled.');
    }
    if (sig.hasCryptoSeedUi) {
      return blockResult(4, 'dom-crypto-seed', 'Cryptocurrency seed phrase interface detected; extension disabled.');
    }
    return allowResult();
  }

  const doc = docOrSignals;
  const passwordInputs = doc.querySelectorAll('input[type="password"]');
  const visiblePasswordCount = Array.from(passwordInputs).filter((el) => {
    const style = typeof globalThis.getComputedStyle === 'function' ? globalThis.getComputedStyle(el) : null;
    return !style || (style.display !== 'none' && style.visibility !== 'hidden');
  }).length;

  const paymentInputs = doc.querySelectorAll(
    'input[autocomplete*="cc-number"], input[autocomplete*="cc-csc"], input[autocomplete*="cc-exp"], input[autocomplete*="one-time-code"], input[autocomplete*="current-password"], input[autocomplete*="new-password"]'
  );
  const iframes = Array.from(doc.querySelectorAll('iframe[src]')).map((el) => el.getAttribute('src') || '');
  const titleText = (doc.title || '').toLowerCase();
  const isInterstitial =
    titleText.includes('privacy error') ||
    titleText.includes('security error') ||
    Boolean(doc.querySelector('#interstitial-wrapper, .ssl-warning, [data-error-code*="CERT"]'));

  const hasOtpInput = Boolean(
    doc.querySelector('input[name*="otp" i], input[id*="otp" i], input[name*="2fa" i], input[id*="mfa" i]')
  );
  const bodySnippet = (doc.body && doc.body.textContent ? doc.body.textContent.slice(0, 4000) : '').toLowerCase();
  const hasCryptoSeedUi =
    bodySnippet.includes('secret recovery phrase') ||
    bodySnippet.includes('12-word seed phrase') ||
    bodySnippet.includes('24-word mnemonic');

  return inspectDomRiskSignals({
    isBrowserErrorPage: isInterstitial,
    passwordInputCount: visiblePasswordCount,
    paymentAutocompleteCount: paymentInputs.length,
    paymentFrameSrcs: iframes,
    hasWebAuthnOrOtp: hasOtpInput,
    hasCryptoSeedUi
  });
}
