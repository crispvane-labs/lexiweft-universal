/**
 * PlainPage Universal — Safe DOM Extractor & XSS-Free Node Builder
 * Excludes AdSense, Google Ads, YouTube players, forms, math, and code blocks.
 * Strictly zero raw HTML string assignment; builds DOM nodes via textContent/createTextNode only.
 */

export const EXCLUDED_SELECTORS = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'iframe',
  'object',
  'embed',
  'video',
  'audio',
  'nav',
  'footer',
  'aside',
  'form',
  'input',
  'textarea',
  'select',
  'button',
  'label',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  'pre',
  'code',
  'kbd',
  'samp',
  'math',
  '.katex',
  '.MathJax',
  'mjx-container',
  'ins.adsbygoogle',
  '.adsbygoogle',
  '[data-ad-client]',
  '[data-ad-slot]',
  '[data-ad-format]',
  '[data-google-query-id]',
  '[data-google-av-cxn]',
  '[id^="google_ads"]',
  '[id*="google_ads_iframe"]',
  '[id^="div-gpt-ad"]',
  'amp-ad',
  'amp-auto-ads',
  '.google-auto-placed',
  '.widget.AdSense',
  '.fc-consent-root',
  '[id^="googlefc"]',
  '#movie_player',
  '.html5-video-player',
  'ytd-player',
  '.ytp-ad-module',
  '.ytp-chrome-bottom',
  '.ytp-ce-element',
  'ytd-ad-slot-renderer',
  'ytd-display-ad-renderer',
  'ytd-in-feed-ad-layout-renderer',
  'ytd-promoted-sparkles-web-renderer',
  'ytcp-app',
  '[data-plainpage-ui="true"]',
  '[aria-hidden="true"]'
].join(', ');

export const READABLE_ROOT_SELECTORS = [
  'article',
  'main',
  '[role="main"]',
  '.ltx_page_main',
  '#mw-content-text',
  '.article-body',
  '.entry-content',
  '.post-body'
];

export const BLOCK_TAG_SELECTOR = 'p, li, blockquote, h2, h3, h4';

/**
 * Allows only safe navigation href protocols (https, http, mailto, relative/hash).
 * Strips javascript:, data:, vbscript:, etc.
 * @param {string} href
 * @returns {string|null}
 */
export function sanitizeHref(href) {
  if (!href || typeof href !== 'string') return null;
  const trimmed = href.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

/**
 * Serializes an element's text with safe inline link tokens [[LINK_0]]text[[/LINK_0]].
 * Skips any nested excluded elements (math, code, buttons, ads).
 * @param {Element} element
 * @returns {{ tokenizedText: string, linkMap: Array<{href: string, target: string|null, rel: string|null}> }}
 */
export function tokenizeInlineLinks(element) {
  const linkMap = [];

  function walk(node) {
    if (!node) return '';
    if (node.nodeType === 3) {
      return node.nodeValue || '';
    }
    if (node.nodeType !== 1) return '';

    const tag = (node.tagName || '').toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'math' || tag === 'code' || tag === 'pre') {
      return '';
    }
    if (typeof node.matches === 'function' && node.matches(EXCLUDED_SELECTORS)) {
      return '';
    }

    if (tag === 'a') {
      const safeHref = sanitizeHref(typeof node.getAttribute === 'function' ? node.getAttribute('href') : node.href);
      const inner = Array.from(node.childNodes || []).map(walk).join('').trim();
      if (!inner) return '';
      if (safeHref) {
        const idx = linkMap.length;
        linkMap.push({
          href: safeHref,
          target: typeof node.getAttribute === 'function' ? node.getAttribute('target') : null,
          rel: typeof node.getAttribute === 'function' ? node.getAttribute('rel') : null
        });
        return `[[LINK_${idx}]]${inner}[[/LINK_${idx}]]`;
      }
      return inner;
    }

    return Array.from(node.childNodes || []).map(walk).join('');
  }

  const raw = walk(element);
  const tokenizedText = raw.replace(/\s+/g, ' ').trim();
  return { tokenizedText, linkMap };
}

/**
 * Reconstructs safe DOM child nodes from adapted text and linkMap using textContent/createTextNode only.
 * @param {string} adaptedText
 * @param {Array<{href: string, target: string|null, rel: string|null}>} linkMap
 * @param {Document} doc
 * @returns {Node[]}
 */
export function buildSafeNodesFromTokens(adaptedText, linkMap = [], doc) {
  const nodes = [];
  const text = String(adaptedText || '');
  const tokenRegex = /\[\[LINK_(\d+)]]([\s\S]*?)\[\[\/LINK_\1]]/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(doc.createTextNode(text.slice(lastIndex, match.index)));
    }
    const idx = Number(match[1]);
    const label = match[2];
    const meta = linkMap[idx];
    const safeHref = meta ? sanitizeHref(meta.href) : null;

    if (safeHref) {
      const anchor = doc.createElement('a');
      anchor.setAttribute('href', safeHref);
      if (meta.target === '_blank') {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
      } else if (meta.rel) {
        anchor.setAttribute('rel', meta.rel);
      }
      anchor.textContent = label;
      nodes.push(anchor);
    } else {
      nodes.push(doc.createTextNode(label));
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(doc.createTextNode(text.slice(lastIndex)));
  }

  if (nodes.length === 0) {
    nodes.push(doc.createTextNode(text));
  }

  return nodes;
}

function hasExcludedAncestor(el) {
  let cur = el;
  while (cur) {
    if (typeof cur.matches === 'function' && cur.matches(EXCLUDED_SELECTORS)) {
      return true;
    }
    cur = cur.parentElement || null;
  }
  return false;
}

/**
 * Extracts eligible prose blocks ordered with visible viewport blocks first.
 * @param {Document} doc
 * @param {{ minChars?: number, maxBlocks?: number, viewportHeight?: number }} options
 */
export function extractReadableBlocks(doc, options = {}) {
  const minChars = options.minChars ?? 45;
  const maxBlocks = options.maxBlocks ?? 48;
  const viewportHeight = options.viewportHeight ?? (globalThis.innerHeight || 900);

  if (!doc || typeof doc.querySelectorAll !== 'function') return [];

  let root = null;
  for (const sel of READABLE_ROOT_SELECTORS) {
    if (typeof doc.querySelector === 'function') {
      const candidate = doc.querySelector(sel);
      if (candidate) {
        root = candidate;
        break;
      }
    }
  }
  root = root || doc.body || doc;

  const elements = Array.from(root.querySelectorAll(BLOCK_TAG_SELECTOR));
  const collected = [];

  for (const el of elements) {
    if (hasExcludedAncestor(el)) continue;
    if (el.getAttribute && el.getAttribute('data-plainpage-adapted') === 'true') continue;

    // Avoid nested block duplication (e.g. <p> inside <li> or <blockquote>)
    const nested = typeof el.querySelector === 'function' ? el.querySelector('p, li, blockquote') : null;
    if (nested) continue;

    const { tokenizedText, linkMap } = tokenizeInlineLinks(el);
    const plainCheck = tokenizedText.replace(/\[\[\/?LINK_\d+]]/g, '').trim();
    if (plainCheck.length < minChars) continue;

    let top = 999999;
    if (typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      top = rect ? rect.top : 999999;
    }

    collected.push({
      element: el,
      tag: (el.tagName || 'p').toLowerCase(),
      text: tokenizedText,
      linkMap,
      inViewport: top >= -120 && top <= viewportHeight + 120,
      top
    });
  }

  // Viewport-first ordering while keeping original order within viewport and below-fold groups
  const viewportBlocks = collected.filter((b) => b.inViewport);
  const remainingBlocks = collected.filter((b) => !b.inViewport);
  const ordered = [...viewportBlocks, ...remainingBlocks].slice(0, maxBlocks);

  return ordered.map((item, idx) => ({
    id: `b${idx}`,
    ...item
  }));
}

/**
 * Splits extracted blocks into bounded chunks for low-latency streaming conversion.
 * @param {Array<object>} blocks
 * @param {number} maxCharsPerChunk
 */
export function chunkBlocks(blocks, maxCharsPerChunk = 5500) {
  const chunks = [];
  let current = [];
  let chars = 0;

  for (const block of blocks) {
    const len = (block.text || '').length;
    if (current.length > 0 && (chars + len > maxCharsPerChunk || current.length >= 10)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(block);
    chars += len;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
