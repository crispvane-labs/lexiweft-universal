import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const chromiumDist = path.join(rootDir, 'dist', 'chromium-unpacked');
const backgroundFile = path.join(chromiumDist, 'src', 'background.js');
const contentBundleFile = path.join(chromiumDist, 'src', 'content.bundle.js');

// --- Lightweight Standards-Compliant DOM & CSS Selector Harness ---

function matchSimpleSelector(el, sel) {
  let rem = sel.trim();
  if (!rem) return false;

  const tagMatch = /^([a-zA-Z0-9_-]+)/.exec(rem);
  if (tagMatch) {
    if (el.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) return false;
    rem = rem.slice(tagMatch[0].length);
  }

  while (rem.length > 0) {
    if (rem.startsWith('#')) {
      const m = /^#([a-zA-Z0-9_-]+)/.exec(rem);
      if (!m || el.attrs.id !== m[1]) return false;
      rem = rem.slice(m[0].length);
    } else if (rem.startsWith('.')) {
      const m = /^\.([a-zA-Z0-9_-]+)/.exec(rem);
      const classes = (el.attrs.class || '').split(/\s+/).filter(Boolean);
      if (!m || !classes.includes(m[1])) return false;
      rem = rem.slice(m[0].length);
    } else if (rem.startsWith('[')) {
      const m = /^\[([^\]]+)\]/.exec(rem);
      if (!m) return false;
      const expr = m[1].trim();
      const opMatch = /^([a-zA-Z0-9_-]+)\s*(\^=|\*=|=)\s*["']([^"']*)["'](?:\s+(i))?$/.exec(expr);
      if (opMatch) {
        const [, attr, op, expected, flagI] = opMatch;
        const actual = el.attrs[attr];
        if (actual == null) return false;
        const a = flagI ? String(actual).toLowerCase() : String(actual);
        const b = flagI ? expected.toLowerCase() : expected;
        if (op === '=' && a !== b) return false;
        if (op === '^=' && !a.startsWith(b)) return false;
        if (op === '*=' && !a.includes(b)) return false;
      } else {
        if (!Object.prototype.hasOwnProperty.call(el.attrs, expr)) return false;
      }
      rem = rem.slice(m[0].length);
    } else {
      return false;
    }
  }

  return true;
}

function createFakeDom(title = 'Test Document', lang = 'en') {
  const doc = {
    title,
    documentElement: null,
    body: null,
    createTextNode(val) {
      return {
        nodeType: 3,
        nodeValue: String(val ?? ''),
        parentNode: null,
        parentElement: null
      };
    },
    createElement(tag) {
      const el = {
        nodeType: 1,
        tagName: tag.toUpperCase(),
        attrs: {},
        childNodes: [],
        parentNode: null,
        parentElement: null,
        shadowRoot: null,
        _rectTop: 100,
        get isConnected() {
          let cur = this;
          while (cur) {
            if (cur === doc.documentElement || cur === doc.body) return true;
            cur = cur.parentNode;
          }
          return false;
        },
        get className() {
          return this.attrs.class || '';
        },
        set className(v) {
          this.attrs.class = String(v);
        },
        get textContent() {
          return this.childNodes
            .map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent || ''))
            .join('');
        },
        set textContent(v) {
          const txt = doc.createTextNode(String(v ?? ''));
          txt.parentNode = this;
          txt.parentElement = this;
          this.childNodes = [txt];
        },
        setAttribute(k, v) {
          this.attrs[String(k)] = String(v);
        },
        getAttribute(k) {
          return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
        },
        removeAttribute(k) {
          delete this.attrs[String(k)];
        },
        appendChild(child) {
          child.parentNode = this;
          child.parentElement = this;
          this.childNodes.push(child);
          return child;
        },
        append(...items) {
          for (const item of items) {
            this.appendChild(typeof item === 'string' ? doc.createTextNode(item) : item);
          }
        },
        removeChild(child) {
          const idx = this.childNodes.indexOf(child);
          if (idx >= 0) {
            this.childNodes.splice(idx, 1);
            child.parentNode = null;
            child.parentElement = null;
          }
          return child;
        },
        replaceChildren(...items) {
          for (const old of this.childNodes) {
            old.parentNode = null;
            old.parentElement = null;
          }
          this.childNodes = [];
          this.append(...items);
        },
        addEventListener() {},
        getBoundingClientRect() {
          return { top: this._rectTop };
        },
        attachShadow({ mode }) {
          const shadow = {
            mode,
            childNodes: [],
            append(...items) {
              for (const item of items) {
                this.childNodes.push(item);
              }
            }
          };
          this.shadowRoot = shadow;
          return shadow;
        },
        matches(selectorList) {
          return String(selectorList)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .some((sel) => matchSimpleSelector(this, sel));
        },
        querySelector(sel) {
          return this.querySelectorAll(sel)[0] || null;
        },
        querySelectorAll(sel) {
          const out = [];
          const visit = (node) => {
            for (const c of node.childNodes || []) {
              if (c.nodeType === 1) {
                if (c.matches(sel)) out.push(c);
                visit(c);
              }
            }
          };
          visit(this);
          return out;
        }
      };
      return el;
    },
    querySelector(sel) {
      return this.documentElement ? this.documentElement.querySelector(sel) : null;
    },
    querySelectorAll(sel) {
      return this.documentElement ? this.documentElement.querySelectorAll(sel) : [];
    }
  };

  doc.documentElement = doc.createElement('html');
  doc.documentElement.setAttribute('lang', lang);
  doc.body = doc.createElement('body');
  doc.documentElement.appendChild(doc.body);
  return doc;
}

// --- Shared MV3 Chrome Mock Harness ---

function createMv3Harness() {
  const state = {
    storage: {},
    grantedOrigins: new Set(),
    registeredScripts: [],
    executedScripts: [],
    tabs: [],
    activeTabId: 1,
    badgeByTab: new Map(),
    fetchCalls: [],
    fetchHandler: null,
    contentMessageListeners: new Map(),
    bgMessageListeners: [],
    bgConnectListeners: [],
    commandListeners: [],
    tabUpdatedListeners: [],
    tabActivatedListeners: []
  };

  const mockChrome = {
    runtime: {
      lastError: null,
      getURL: (p) => `chrome-extension://plainpage-test/${p}`,
      openOptionsPage: (cb) => { if (cb) cb(); },
      onInstalled: { addListener: () => {} },
      onStartup: { addListener: () => {} },
      onMessage: { addListener: (fn) => state.bgMessageListeners.push(fn) },
      onConnect: { addListener: (fn) => state.bgConnectListeners.push(fn) },
      sendMessage: (msg, cb) => {
        for (const listener of state.bgMessageListeners) {
          listener(msg, { tab: state.tabs.find((t) => t.id === state.activeTabId) }, (reply) => {
            if (cb) cb(reply);
          });
        }
      }
    },
    storage: {
      local: {
        get: (keys, cb) => {
          let out = {};
          if (keys == null) {
            out = structuredClone(state.storage);
          } else if (typeof keys === 'string') {
            if (keys in state.storage) out[keys] = structuredClone(state.storage[keys]);
          } else if (Array.isArray(keys)) {
            for (const k of keys) {
              if (k in state.storage) out[k] = structuredClone(state.storage[k]);
            }
          }
          if (cb) cb(out);
        },
        set: (items, cb) => {
          for (const [k, v] of Object.entries(items || {})) {
            state.storage[k] = structuredClone(v);
          }
          if (cb) cb();
        },
        remove: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) delete state.storage[k];
          if (cb) cb();
        },
        clear: (cb) => {
          state.storage = {};
          if (cb) cb();
        }
      }
    },
    tabs: {
      query: (q, cb) => {
        let res = state.tabs;
        if (q?.active) {
          res = state.tabs.filter((t) => t.id === state.activeTabId);
        }
        if (cb) cb(res);
      },
      get: (id, cb) => {
        const found = state.tabs.find((t) => t.id === id) || null;
        if (cb) cb(found);
      },
      create: (opts, cb) => {
        const created = { id: state.tabs.length + 10, url: opts?.url || 'about:blank', title: '' };
        state.tabs.push(created);
        if (cb) cb(created);
      },
      sendMessage: (tabId, msg, cb) => {
        const listener = state.contentMessageListeners.get(tabId);
        if (!listener) {
          mockChrome.runtime.lastError = { message: 'Receiving end does not exist.' };
          if (cb) cb(undefined);
          mockChrome.runtime.lastError = null;
          return;
        }
        listener(msg, {}, (reply) => {
          if (cb) cb(reply);
        });
      },
      onActivated: { addListener: (fn) => state.tabActivatedListeners.push(fn) },
      onUpdated: { addListener: (fn) => state.tabUpdatedListeners.push(fn) }
    },
    scripting: {
      executeScript: (opts, cb) => {
        state.executedScripts.push(opts);
        if (cb) cb([]);
      },
      registerContentScripts: (scripts, cb) => {
        for (const s of scripts) {
          state.registeredScripts = state.registeredScripts.filter((x) => x.id !== s.id);
          state.registeredScripts.push(s);
        }
        if (cb) cb();
      },
      unregisterContentScripts: (filter, cb) => {
        const ids = new Set(filter?.ids || []);
        state.registeredScripts = state.registeredScripts.filter((s) => !ids.has(s.id));
        if (cb) cb();
      },
      getRegisteredContentScripts: (filter, cb) => {
        if (cb) cb(state.registeredScripts);
      }
    },
    permissions: {
      contains: (perms, cb) => {
        const origins = perms?.origins || [];
        if (cb) cb(origins.every((o) => state.grantedOrigins.has(o)));
      },
      request: (perms, cb) => {
        for (const o of perms?.origins || []) state.grantedOrigins.add(o);
        if (cb) cb(true);
      },
      remove: (perms, cb) => {
        for (const o of perms?.origins || []) state.grantedOrigins.delete(o);
        if (cb) cb(true);
      },
      getAll: (cb) => {
        if (cb) cb({ origins: Array.from(state.grantedOrigins), permissions: ['activeTab', 'scripting', 'storage'] });
      }
    },
    action: {
      setBadgeText: ({ tabId, text }, cb) => {
        const prev = state.badgeByTab.get(tabId) || {};
        state.badgeByTab.set(tabId, { ...prev, text });
        if (cb) cb();
      },
      setBadgeBackgroundColor: ({ tabId, color }, cb) => {
        const prev = state.badgeByTab.get(tabId) || {};
        state.badgeByTab.set(tabId, { ...prev, color });
        if (cb) cb();
      }
    },
    commands: {
      onCommand: { addListener: (fn) => state.commandListeners.push(fn) }
    }
  };

  function bgSendMessage(msg, senderTab = null) {
    return new Promise((resolve) => {
      const sender = { tab: senderTab || state.tabs.find((t) => t.id === state.activeTabId) };
      for (const listener of state.bgMessageListeners) {
        listener(msg, sender, resolve);
      }
    });
  }

  function connectPortFromTab(tabId, name) {
    const tab = state.tabs.find((t) => t.id === tabId);
    const clientMsgListeners = [];
    const clientDisconnectListeners = [];
    const serverMsgListeners = [];
    const serverDisconnectListeners = [];

    const clientPort = {
      name,
      postMessage(msg) {
        queueMicrotask(() => {
          for (const fn of serverMsgListeners) fn(msg);
        });
      },
      disconnect() {
        for (const fn of serverDisconnectListeners) fn();
      },
      onMessage: { addListener: (fn) => clientMsgListeners.push(fn) },
      onDisconnect: { addListener: (fn) => clientDisconnectListeners.push(fn) }
    };

    const serverPort = {
      name,
      sender: { tab },
      postMessage(msg) {
        queueMicrotask(() => {
          for (const fn of clientMsgListeners) fn(msg);
        });
      },
      disconnect() {
        for (const fn of clientDisconnectListeners) fn();
      },
      onMessage: { addListener: (fn) => serverMsgListeners.push(fn) },
      onDisconnect: { addListener: (fn) => serverDisconnectListeners.push(fn) }
    };

    for (const fn of state.bgConnectListeners) {
      fn(serverPort);
    }
    return clientPort;
  }

  function mountContentBundleOnTab(tabId, doc, rawUrl) {
    const parsed = new URL(rawUrl);
    const bundleCode = fs.readFileSync(contentBundleFile, 'utf8');
    const tab = state.tabs.find((t) => t.id === tabId);

    const tabChrome = {
      runtime: {
        sendMessage: (msg, cb) => {
          for (const listener of state.bgMessageListeners) {
            listener(msg, { tab }, (reply) => {
              if (cb) cb(reply);
            });
          }
        },
        connect: ({ name }) => connectPortFromTab(tabId, name),
        onMessage: {
          addListener: (fn) => state.contentMessageListeners.set(tabId, fn)
        }
      }
    };

    const sandbox = {
      chrome: tabChrome,
      document: doc,
      location: {
        href: parsed.href,
        hostname: parsed.hostname,
        protocol: parsed.protocol,
        pathname: parsed.pathname
      },
      history: {
        pushState: () => {},
        replaceState: () => {}
      },
      innerHeight: 900,
      URL,
      TextEncoder,
      TextDecoder,
      Uint32Array,
      Uint8Array,
      DataView,
      Map,
      Set,
      Array,
      Object,
      JSON,
      RegExp,
      Promise,
      Error,
      setTimeout,
      clearTimeout,
      console,
      addEventListener: () => {}
    };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    sandbox.self = sandbox;

    vm.runInNewContext(bundleCode, sandbox, { filename: 'content.bundle.js' });
    return sandbox;
  }

  function reset() {
    state.storage = {};
    state.grantedOrigins.clear();
    state.registeredScripts = [];
    state.executedScripts = [];
    state.tabs = [];
    state.activeTabId = 1;
    state.badgeByTab.clear();
    state.fetchCalls = [];
    state.fetchHandler = null;
    state.contentMessageListeners.clear();
  }

  return {
    state,
    mockChrome,
    bgSendMessage,
    mountContentBundleOnTab,
    reset
  };
}

const harness = createMv3Harness();
globalThis.chrome = harness.mockChrome;
globalThis.fetch = async (url, init) => {
  harness.state.fetchCalls.push({ url, init });
  if (typeof harness.state.fetchHandler === 'function') {
    return harness.state.fetchHandler(url, init);
  }
  throw new Error('Unexpected fetch without mock fetchHandler');
};

await import(backgroundFile);

// --- End-to-End Scenarios ---

test('E2E 1: Hard Safety Guard blocks banking and dark-web URLs across background and content bundle', async () => {
  harness.reset();
  harness.state.tabs = [{ id: 1, title: 'CommBank NetBank', url: 'https://www.commbank.com.au/' }];
  harness.state.activeTabId = 1;

  const doc = createFakeDom('CommBank NetBank');
  const p = doc.createElement('p');
  p.textContent = 'Sensitive banking balance information that must never be extracted or modified.';
  doc.body.appendChild(p);

  harness.mountContentBundleOnTab(1, doc, 'https://www.commbank.com.au/');

  const tabState = await harness.bgSendMessage({ type: 'GET_STATE_FOR_TAB' });
  assert.equal(tabState.access.decision, 'HARD_BLOCK');
  assert.equal(tabState.access.allowed, false);

  const convertAttempt = await harness.bgSendMessage({ type: 'TRIGGER_CONVERT_ACTIVE' });
  assert.equal(convertAttempt.ok, false);
  assert.equal(convertAttempt.blocked, true);
  assert.equal(harness.state.badgeByTab.get(1)?.text, 'SAFE');

  const whitelistAttempt = await harness.bgSendMessage({ type: 'ADD_WHITELIST', pattern: 'commbank.com.au' });
  assert.equal(whitelistAttempt.ok, false);

  // Dark web URL check
  harness.state.tabs.push({ id: 2, title: 'Hidden Site', url: 'http://exampledarkservice1234.onion/' });
  harness.state.activeTabId = 2;
  const darkState = await harness.bgSendMessage({ type: 'GET_STATE_FOR_TAB' });
  assert.equal(darkState.access.decision, 'HARD_BLOCK');
  assert.equal(darkState.access.safety.category, 'dark-web');
});

test('E2E 2: Live DOM password input triggers Layer 4 Hard Safety Block even on regular HTTPS domain', async () => {
  harness.reset();
  harness.state.tabs = [{ id: 1, title: 'Sign In', url: 'https://example.org/portal' }];
  harness.state.activeTabId = 1;

  const doc = createFakeDom('Sign In');
  const pw = doc.createElement('input');
  pw.setAttribute('type', 'password');
  const p = doc.createElement('p');
  p.textContent = 'Account credential entry instructions that must remain untouched.';
  doc.body.append(pw, p);

  harness.mountContentBundleOnTab(1, doc, 'https://example.org/portal');

  const res = await harness.bgSendMessage({ type: 'TRIGGER_CONVERT_ACTIVE' });
  assert.equal(res.ok, false);
  assert.equal(res.blocked, true);
  assert.equal(p.getAttribute('data-plainpage-adapted'), null);
});

test('E2E 3: Full Port-streamed academic conversion preserves links/ads/math and Master Off restores DOM', async () => {
  harness.reset();
  const paperUrl = 'https://arxiv.org/html/2501.04192v1';
  harness.state.tabs = [{ id: 1, title: 'ArXiv Calibration Study', url: paperUrl }];
  harness.state.activeTabId = 1;

  await harness.bgSendMessage({
    type: 'SAVE_SETTINGS',
    patch: {
      enabled: true,
      engineMode: 'cloud-free',
      cloudConsentAccepted: true,
      geminiApiKey: 'test-free-key-xyz',
      preferredModel: 'gemini-3.5-flash-lite',
      readerProfile: 'Year 12 plain English for a Library and Information Services student.',
      customInstructions: 'Preserve inline citation links.'
    }
  });

  harness.state.fetchHandler = async () => ({
    status: 200,
    ok: true,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  blocks: [
                    {
                      id: 'b0',
                      text: 'Simple plain summary linking to [[LINK_0]]the longitudinal benchmark[[/LINK_0]] [12].'
                    }
                  ],
                  summaryBullets: ['Calibration weakens under data shift.']
                })
              }
            ]
          }
        }
      ]
    })
  });

  const doc = createFakeDom('ArXiv Calibration Study');
  const article = doc.createElement('article');

  const proseP = doc.createElement('p');
  const link = doc.createElement('a');
  link.setAttribute('href', 'https://arxiv.org/abs/2501.04192');
  link.setAttribute('target', '_blank');
  link.textContent = 'prior cohort benchmark';
  proseP.append('Empirical parameterizations exhibit heteroscedastic variance in ', link, ' [12] across strata.');

  const adBox = doc.createElement('ins');
  adBox.setAttribute('class', 'adsbygoogle');
  adBox.setAttribute('data-ad-slot', '999');
  const adText = doc.createElement('p');
  adText.textContent = 'Sponsored advertisement copy that must never be touched by the extension.';
  adBox.appendChild(adText);

  const mathBox = doc.createElement('div');
  mathBox.setAttribute('class', 'katex');
  const mathText = doc.createElement('p');
  mathText.textContent = 'E = mc^2 mathematical KaTeX block that must remain verbatim.';
  mathBox.appendChild(mathText);

  article.append(proseP, adBox, mathBox);
  doc.body.appendChild(article);

  harness.mountContentBundleOnTab(1, doc, paperUrl);

  const started = await harness.bgSendMessage({ type: 'TRIGGER_CONVERT_ACTIVE' });
  assert.equal(started.ok, true);
  assert.equal(started.action, 'started');

  // Allow Port microtasks & async fetch loop to complete
  await new Promise((r) => setTimeout(r, 40));

  assert.equal(harness.state.fetchCalls.length, 1);
  assert.equal(harness.state.fetchCalls[0].url.includes('test-free-key-xyz'), false);
  assert.equal(harness.state.fetchCalls[0].init.headers['x-goog-api-key'], 'test-free-key-xyz');

  assert.equal(proseP.getAttribute('data-plainpage-adapted'), 'true');
  assert.ok(proseP.textContent.includes('Simple plain summary linking to the longitudinal benchmark [12].'));
  const rebuiltLink = proseP.querySelector('a');
  assert.equal(rebuiltLink.getAttribute('href'), 'https://arxiv.org/abs/2501.04192');
  assert.equal(rebuiltLink.getAttribute('rel'), 'noopener noreferrer');

  // AdSense and KaTeX must remain 100% untouched
  assert.equal(adText.getAttribute('data-plainpage-adapted'), null);
  assert.ok(adText.textContent.includes('Sponsored advertisement copy'));
  assert.equal(mathText.getAttribute('data-plainpage-adapted'), null);
  assert.ok(mathText.textContent.includes('E = mc^2'));

  // Shadow DOM floating pill mounted cleanly
  const pill = doc.querySelector('[data-plainpage-ui="true"]');
  assert.ok(pill);
  assert.ok(pill.shadowRoot);

  // Turning Master Power OFF restores exact original prose and removes pill
  const offRes = await harness.bgSendMessage({ type: 'TOGGLE_POWER' });
  assert.equal(offRes.settings.enabled, false);
  assert.equal(harness.state.badgeByTab.get(1)?.text, 'OFF');
  assert.equal(proseP.getAttribute('data-plainpage-adapted'), null);
  assert.ok(proseP.textContent.includes('Empirical parameterizations exhibit heteroscedastic variance'));
  assert.equal(doc.querySelector('[data-plainpage-ui="true"]'), null);
});

test('E2E 4: Whitelist Auto-Run registers dynamic content scripts and Blacklist overrides Whitelist', async () => {
  harness.reset();
  harness.state.grantedOrigins.add('https://arxiv.org/*');
  harness.state.tabs = [{ id: 1, title: 'Paper', url: 'https://arxiv.org/html/2401.00001' }];
  harness.state.activeTabId = 1;

  await harness.bgSendMessage({
    type: 'SAVE_SETTINGS',
    patch: { enabled: true, autoRunWhitelisted: true }
  });
  const wlRes = await harness.bgSendMessage({ type: 'ADD_WHITELIST', pattern: 'arxiv.org' });
  assert.equal(wlRes.ok, true);

  assert.equal(harness.state.registeredScripts.length, 1);
  assert.equal(harness.state.registeredScripts[0].id, 'plainpage-autorun');
  assert.ok(harness.state.registeredScripts[0].matches.includes('https://arxiv.org/*'));

  const shouldRun = await harness.bgSendMessage({
    type: 'SHOULD_AUTO_RUN',
    url: 'https://arxiv.org/html/2401.00001'
  });
  assert.equal(shouldRun.shouldRun, true);

  // Blacklisting removes auto-run execution immediately
  await harness.bgSendMessage({ type: 'ADD_BLACKLIST', pattern: 'arxiv.org' });
  const afterBlacklist = await harness.bgSendMessage({
    type: 'SHOULD_AUTO_RUN',
    url: 'https://arxiv.org/html/2401.00001'
  });
  assert.equal(afterBlacklist.shouldRun, false);
  assert.equal(harness.state.registeredScripts.length, 0);
});

test('E2E 5: 1-Click WIPE_ALL_DATA clears storage, unregisters scripts, and revokes permissions', async () => {
  harness.reset();
  harness.state.grantedOrigins.add('https://arxiv.org/*');
  harness.state.grantedOrigins.add('https://generativelanguage.googleapis.com/*');
  harness.state.tabs = [{ id: 1, title: 'Paper', url: 'https://arxiv.org/html/2401.00001' }];
  harness.state.activeTabId = 1;

  await harness.bgSendMessage({
    type: 'SAVE_SETTINGS',
    patch: {
      enabled: true,
      autoRunWhitelisted: true,
      whitelist: ['arxiv.org'],
      geminiApiKey: 'key-to-wipe',
      cloudConsentAccepted: true
    }
  });
  await harness.bgSendMessage({
    type: 'SAVE_SNIPPET',
    payload: { title: 'Saved Note', sourceUrl: 'https://arxiv.org/abs/1', adaptedText: 'Note.' }
  });

  const wipeRes = await harness.bgSendMessage({ type: 'WIPE_ALL_DATA' });
  assert.equal(wipeRes.ok, true);
  assert.deepEqual(harness.state.storage, {});
  assert.equal(harness.state.registeredScripts.length, 0);
  assert.equal(harness.state.grantedOrigins.size, 0);
});
