import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeHref,
  tokenizeInlineLinks,
  buildSafeNodesFromTokens,
  extractReadableBlocks,
  chunkBlocks
} from '../core/dom-extractor.js';

function makeElement(tagName, attrs = {}, children = [], rectTop = 100) {
  const el = {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    attrs: { ...attrs },
    childNodes: [],
    parentElement: null,
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getBoundingClientRect() { return { top: rectTop }; },
    matches(selectorList) {
      const selectors = selectorList.split(',').map((s) => s.trim());
      const tag = this.tagName.toLowerCase();
      const cls = (this.attrs.class || '').split(/\s+/).filter(Boolean);
      const id = this.attrs.id || '';
      return selectors.some((sel) => {
        if (sel === tag) return true;
        if (sel === 'ins.adsbygoogle') return tag === 'ins' && cls.includes('adsbygoogle');
        if (sel === '.adsbygoogle') return cls.includes('adsbygoogle');
        if (sel === '[data-ad-client]') return 'data-ad-client' in this.attrs;
        if (sel === '[id^="google_ads"]') return id.startsWith('google_ads');
        if (sel === '[id^="div-gpt-ad"]') return id.startsWith('div-gpt-ad');
        if (sel === '[data-ad-slot]') return 'data-ad-slot' in this.attrs;
        if (sel === '.widget.AdSense') return cls.includes('widget') && cls.includes('AdSense');
        if (sel === '.fc-consent-root') return cls.includes('fc-consent-root');
        if (sel === '#movie_player') return id === 'movie_player';
        if (sel === 'ytd-player') return tag === 'ytd-player';
        if (sel === 'ytd-display-ad-renderer') return tag === 'ytd-display-ad-renderer';
        if (sel === '.post-body') return cls.includes('post-body');
        if (sel === '.katex') return cls.includes('katex');
        if (sel === '.MathJax') return cls.includes('MathJax');
        if (sel === 'mjx-container') return tag === 'mjx-container';
        if (sel === '[data-plainpage-ui="true"]') return this.attrs['data-plainpage-ui'] === 'true';
        if (sel === '[aria-hidden="true"]') return this.attrs['aria-hidden'] === 'true';
        return false;
      });
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (child.matches(sel)) out.push(child);
            visit(child);
          }
        }
      };
      visit(this);
      return out;
    }
  };
  for (const child of children) {
    if (typeof child === 'string') {
      el.childNodes.push({ nodeType: 3, nodeValue: child, parentElement: el });
    } else {
      child.parentElement = el;
      el.childNodes.push(child);
    }
  }
  return el;
}

function makeFakeDoc(root) {
  return {
    body: root,
    querySelector(sel) { return root.matches(sel) ? root : root.querySelector(sel); },
    querySelectorAll(sel) { return root.querySelectorAll(sel); },
    createTextNode(txt) { return { nodeType: 3, nodeValue: txt }; },
    createElement(tag) {
      const node = makeElement(tag);
      Object.defineProperty(node, 'textContent', {
        get() { return this._text || ''; },
        set(v) { this._text = String(v); }
      });
      return node;
    }
  };
}

test('sanitizeHref permits http/https/relative and blocks javascript/data protocols', () => {
  assert.equal(sanitizeHref('https://arxiv.org/abs/1'), 'https://arxiv.org/abs/1');
  assert.equal(sanitizeHref('#section-2'), '#section-2');
  assert.equal(sanitizeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeHref('data:text/html,<script>'), null);
});

test('tokenizeInlineLinks and buildSafeNodesFromTokens preserve links and strip unsafe hrefs', () => {
  const safeA = makeElement('a', { href: 'https://arxiv.org/paper', target: '_blank' }, ['this study']);
  const unsafeA = makeElement('a', { href: 'javascript:evil()' }, ['bad link']);
  const p = makeElement('p', {}, ['According to ', safeA, ' and ', unsafeA, ', efficiency improves.']);

  const { tokenizedText, linkMap } = tokenizeInlineLinks(p);
  assert.equal(tokenizedText, 'According to [[LINK_0]]this study[[/LINK_0]] and bad link, efficiency improves.');
  assert.equal(linkMap.length, 1);

  const doc = makeFakeDoc(p);
  const built = buildSafeNodesFromTokens('See [[LINK_0]]the paper[[/LINK_0]] for details.', linkMap, doc);
  assert.equal(built.length, 3);
  assert.equal(built[1].tagName, 'A');
  assert.equal(built[1].getAttribute('href'), 'https://arxiv.org/paper');
  assert.equal(built[1].getAttribute('rel'), 'noopener noreferrer');
  assert.equal(built[1].textContent, 'the paper');
});

test('extractReadableBlocks excludes AdSense, YouTube, math, code, and prioritizes viewport blocks', () => {
  const adP = makeElement('p', {}, ['Sponsored ad content that must never be modified or read by the extension.']);
  const adBox = makeElement('ins', { class: 'adsbygoogle', 'data-ad-slot': '123' }, [adP]);
  const ytBox = makeElement('div', { id: 'movie_player' }, [
    makeElement('p', {}, ['YouTube player overlay text that must stay completely untouched.'])
  ]);
  const mathBox = makeElement('div', { class: 'katex' }, [
    makeElement('p', {}, ['Mathematical formula rendered inside KaTeX span that must stay untouched.'])
  ]);
  const codeBlock = makeElement('pre', {}, [makeElement('code', {}, ['const x = 42; // source code must not be converted'])]);

  const belowFold = makeElement('p', {}, ['Below-fold detailed methodology section explaining empirical validation outcomes clearly.'], 1800);
  const inViewport = makeElement('p', {}, ['In-viewport abstract summarizing neural scaling laws in clear academic language.'], 120);

  const article = makeElement('article', {}, [adBox, ytBox, mathBox, codeBlock, belowFold, inViewport]);
  const doc = makeFakeDoc(makeElement('body', {}, [article]));

  const blocks = extractReadableBlocks(doc, { viewportHeight: 900 });
  assert.equal(blocks.length, 2);
  assert.ok(blocks[0].text.includes('In-viewport abstract'));
  assert.ok(blocks[1].text.includes('Below-fold detailed methodology'));

  const chunks = chunkBlocks(blocks, 80);
  assert.equal(chunks.length, 2);
});

test('extractReadableBlocks protects Blogger AdSense, Google Ads GPT, Funding Choices CMP, and YouTube elements', () => {
  const bloggerAd = makeElement('div', { class: 'widget AdSense', 'data-ad-client': 'ca-pub-000' }, [
    makeElement('p', {}, ['Blogger AdSense widget copy that must never be modified or obscured.'])
  ]);
  const gptAd = makeElement('div', { id: 'div-gpt-ad-12345' }, [
    makeElement('p', {}, ['Google Publisher Tag ad slot text that must stay untouched.'])
  ]);
  const cmpBanner = makeElement('div', { class: 'fc-consent-root' }, [
    makeElement('p', {}, ['Google Funding Choices consent banner text that must stay intact.'])
  ]);
  const ytPlayer = makeElement('ytd-player', {}, [
    makeElement('p', {}, ['YouTube custom player element controls and captions must stay untouched.'])
  ]);
  const ytDisplayAd = makeElement('ytd-display-ad-renderer', {}, [
    makeElement('p', {}, ['YouTube display advertisement content must never be touched.'])
  ]);
  const blogProse = makeElement('p', {}, ['Public Blogger science post paragraph explaining climate modelling results clearly.'], 140);

  const postBody = makeElement('div', { class: 'post-body' }, [
    bloggerAd,
    gptAd,
    cmpBanner,
    ytPlayer,
    ytDisplayAd,
    blogProse
  ]);
  const doc = makeFakeDoc(makeElement('body', {}, [postBody]));

  const blocks = extractReadableBlocks(doc, { viewportHeight: 900 });
  assert.equal(blocks.length, 1);
  assert.ok(blocks[0].text.includes('Public Blogger science post paragraph'));
});
