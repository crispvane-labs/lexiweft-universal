/**
 * PlainPage — Adaptive Reader for Gemini™ (Zero-PII)
 * PlainPage Content Runtime — Non-Destructive In-Place Replacer, Original RAM Restore & Shadow DOM Pill
 * Safe textContent-only DOM builder. Enforces local 4-Layer Hard Safety Guard before extracting any DOM text.
 */
import { SHORT_NAME } from '../core/defaults.js';
import { evaluateUrlSafety, inspectDomRiskSignals } from '../core/safety-guard.js';
import { extractReadableBlocks, chunkBlocks, buildSafeNodesFromTokens } from '../core/dom-extractor.js';
import { getProfileTokens } from '../core/platform-profiles.js';

(function initPlainPageContentRuntime() {
  if (globalThis.__plainPageContentInitialized) {
    return;
  }
  globalThis.__plainPageContentInitialized = true;

  const runtimeApi = typeof globalThis.browser !== 'undefined' ? globalThis.browser : globalThis.chrome;
  const originalDomMap = new Map();
  const blockStateMap = new Map();
  let isConverted = false;
  let isConverting = false;
  let activePort = null;
  let activeUiProfile = 'desktop';
  let lastModelUsed = '';
  let pillHost = null;
  let pillRefs = null;
  let lastHref = globalThis.location?.href || '';

  function sendRuntimeMsg(payload) {
    return new Promise((resolve) => {
      try {
        const res = runtimeApi.runtime.sendMessage(payload, (reply) => {
          resolve(reply || null);
        });
        if (res && typeof res.then === 'function') {
          res.then(resolve).catch(() => resolve(null));
        }
      } catch {
        resolve(null);
      }
    });
  }

  function verifyPageSafetyNow() {
    const urlCheck = evaluateUrlSafety(globalThis.location?.href || '');
    if (urlCheck.blocked) return urlCheck;
    return inspectDomRiskSignals(document);
  }

  function removeFloatingPill() {
    if (pillHost && pillHost.parentNode) {
      pillHost.parentNode.removeChild(pillHost);
    }
    pillHost = null;
    pillRefs = null;
  }

  function ensureFloatingPill(uiProfileId) {
    const tokens = getProfileTokens(uiProfileId, globalThis);
    if (pillHost && pillRefs) {
      return pillRefs;
    }

    const host = document.createElement('div');
    host.setAttribute('data-plainpage-ui', 'true');
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    const isEink = tokens.id === 'eink' || tokens.id === 'xr-glasses';
    const isLarge = tokens.minTargetPx >= 48;
    const transitionRule = tokens.reducedMotion ? 'transition: none;' : 'transition: opacity 0.15s ease;';

    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483646;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .pill {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding: ${isLarge ? '12px 16px' : '8px 12px'};
        border-radius: ${isEink ? '4px' : '999px'};
        background: ${isEink ? '#ffffff' : '#0f172a'};
        color: ${isEink ? '#000000' : '#f8fafc'};
        border: ${isEink ? '2px solid #000000' : '1px solid #334155'};
        box-shadow: ${isEink ? 'none' : '0 8px 24px rgba(15, 23, 42, 0.28)'};
        font-size: ${isLarge ? '15px' : '13px'};
        ${transitionRule}
      }
      .badge {
        font-weight: 700;
        padding-right: 4px;
      }
      .status {
        color: ${isEink ? '#000000' : '#cbd5e1'};
        max-width: 240px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      button {
        cursor: pointer;
        min-height: ${tokens.minTargetPx}px;
        padding: 4px 10px;
        border-radius: ${isEink ? '4px' : '999px'};
        border: 1px solid ${isEink ? '#000000' : '#475569'};
        background: ${isEink ? '#ffffff' : '#1e293b'};
        color: ${isEink ? '#000000' : '#f8fafc'};
        font-size: ${isLarge ? '14px' : '12px'};
        font-weight: 600;
      }
      button:focus-visible {
        outline: 3px solid ${isEink ? '#000000' : '#38bdf8'};
        outline-offset: 2px;
      }
    `;

    const container = document.createElement('div');
    container.className = 'pill';
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', `${SHORT_NAME} status bar`);

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = SHORT_NAME;

    const status = document.createElement('span');
    status.className = 'status';
    status.textContent = 'Ready';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.textContent = 'Show Original';
    toggleBtn.addEventListener('click', () => {
      if (isConverted) {
        restoreOriginalPage(false);
      } else {
        startConversion({ uiProfile: activeUiProfile });
      }
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = 'Save Snippet';
    saveBtn.addEventListener('click', async () => {
      const blocks = Array.from(blockStateMap.values()).slice(0, 4);
      const originalText = blocks.map((b) => b.plainOriginalText).join('\n\n');
      const adaptedText = blocks.map((b) => b.element.textContent || '').join('\n\n');
      if (!adaptedText) return;
      saveBtn.textContent = 'Saving...';
      const reply = await sendRuntimeMsg({
        type: 'SAVE_SNIPPET',
        payload: {
          title: document.title || 'Adapted Article',
          sourceUrl: globalThis.location.href,
          originalText,
          adaptedText,
          model: lastModelUsed || 'local',
          tags: ['web']
        }
      });
      saveBtn.textContent = reply?.ok ? 'Saved' : 'Error';
      setTimeout(() => {
        if (pillRefs) saveBtn.textContent = 'Save Snippet';
      }, 1600);
    });

    const pauseSiteBtn = document.createElement('button');
    pauseSiteBtn.type = 'button';
    pauseSiteBtn.textContent = 'Pause Site';
    pauseSiteBtn.addEventListener('click', async () => {
      restoreOriginalPage(true);
      await sendRuntimeMsg({ type: 'ADD_BLACKLIST', pattern: globalThis.location.hostname });
    });

    const powerOffBtn = document.createElement('button');
    powerOffBtn.type = 'button';
    powerOffBtn.textContent = 'Turn Off';
    powerOffBtn.addEventListener('click', async () => {
      restoreOriginalPage(true);
      await sendRuntimeMsg({ type: 'TOGGLE_POWER' });
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss floating bar');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => removeFloatingPill());

    container.append(badge, status, toggleBtn, saveBtn, pauseSiteBtn, powerOffBtn, closeBtn);
    shadow.append(style, container);
    (document.body || document.documentElement).appendChild(host);

    pillHost = host;
    pillRefs = { status, toggleBtn, saveBtn };
    return pillRefs;
  }

  function restoreOriginalPage(dismissPill = true) {
    if (activePort) {
      try {
        activePort.postMessage({ type: 'ABORT' });
        activePort.disconnect();
      } catch {
        // Ignore
      }
      activePort = null;
    }
    isConverting = false;

    for (const saved of originalDomMap.values()) {
      if (saved.element && saved.element.isConnected) {
        saved.element.replaceChildren(...saved.nodes);
        saved.element.removeAttribute('data-plainpage-adapted');
        saved.element.removeAttribute('data-plainpage-block-id');
      }
    }
    originalDomMap.clear();
    isConverted = false;

    if (dismissPill) {
      removeFloatingPill();
    } else if (pillRefs) {
      pillRefs.status.textContent = 'Original restored';
      pillRefs.toggleBtn.textContent = 'Convert Again';
    }
  }

  function startConversion({ uiProfile = 'auto', maxBlocksPerPass = 36 } = {}) {
    if (isConverting) return { ok: true, action: 'already-running' };

    const safety = verifyPageSafetyNow();
    if (safety.blocked) {
      restoreOriginalPage(true);
      return { ok: false, blocked: true, error: safety.reason };
    }

    activeUiProfile = uiProfile;
    const extracted = extractReadableBlocks(document, { maxBlocks: maxBlocksPerPass });
    if (extracted.length === 0) {
      const refs = ensureFloatingPill(uiProfile);
      refs.status.textContent = 'No prose blocks (e.g., PDF viewer)';
      refs.toggleBtn.textContent = 'Retry';
      return { ok: false, error: 'No convertible HTML prose blocks found on this tab.' };
    }

    blockStateMap.clear();
    for (const b of extracted) {
      blockStateMap.set(b.id, {
        ...b,
        plainOriginalText: b.element.textContent || ''
      });
    }

    const chunks = chunkBlocks(extracted).map((chunk) =>
      chunk.map((b) => ({ id: b.id, tag: b.tag, text: b.text }))
    );

    const refs = ensureFloatingPill(uiProfile);
    refs.status.textContent = 'Starting adaptation...';
    refs.toggleBtn.textContent = 'Cancel';

    isConverting = true;
    const port = runtimeApi.runtime.connect({ name: 'plainpage-convert' });
    activePort = port;

    port.onMessage.addListener((msg) => {
      if (msg?.type === 'CONVERT_PROGRESS') {
        if (pillRefs) {
          pillRefs.status.textContent = msg.status || 'Adapting...';
        }
        return;
      }

      if (msg?.type === 'CHUNK_RESULT') {
        lastModelUsed = msg.model || lastModelUsed;
        const entries = Array.isArray(msg.adaptedEntries) ? msg.adaptedEntries : [];
        for (const [blockId, adaptedText] of entries) {
          const state = blockStateMap.get(blockId);
          if (!state || !state.element || !state.element.isConnected) continue;

          if (!originalDomMap.has(blockId)) {
            originalDomMap.set(blockId, {
              element: state.element,
              nodes: Array.from(state.element.childNodes)
            });
          }

          const safeNodes = buildSafeNodesFromTokens(adaptedText, state.linkMap, document);
          state.element.replaceChildren(...safeNodes);
          state.element.setAttribute('data-plainpage-adapted', 'true');
          state.element.setAttribute('data-plainpage-block-id', blockId);
        }
        isConverted = true;
        if (pillRefs) {
          pillRefs.status.textContent = `Adapted (${lastModelUsed})`;
          pillRefs.toggleBtn.textContent = 'Show Original';
        }
        return;
      }

      if (msg?.type === 'CONVERT_DONE') {
        isConverting = false;
        isConverted = originalDomMap.size > 0;
        lastModelUsed = msg.model || lastModelUsed;
        if (pillRefs) {
          pillRefs.status.textContent = `Adapted · ${lastModelUsed}`;
          pillRefs.toggleBtn.textContent = 'Show Original';
        }
        try {
          port.disconnect();
        } catch {
          // Ignore
        }
        activePort = null;
        return;
      }

      if (msg?.type === 'CONVERT_ERROR') {
        isConverting = false;
        if (pillRefs) {
          pillRefs.status.textContent = msg.error || 'Adaptation error';
          pillRefs.toggleBtn.textContent = isConverted ? 'Show Original' : 'Retry';
        }
        try {
          port.disconnect();
        } catch {
          // Ignore
        }
        activePort = null;
      }
    });

    port.onDisconnect.addListener(() => {
      isConverting = false;
      activePort = null;
    });

    port.postMessage({
      type: 'CONVERT_CHUNKS',
      pageMeta: {
        title: document.title || '',
        lang: document.documentElement?.lang || 'auto',
        url: globalThis.location.href
      },
      chunks
    });

    return { ok: true, action: 'started', blockCount: extracted.length };
  }

  async function evaluateAutoRun() {
    const safety = verifyPageSafetyNow();
    if (safety.blocked) {
      restoreOriginalPage(true);
      return;
    }

    const domSignals = {
      passwordInputCount: document.querySelectorAll('input[type="password"]').length,
      paymentAutocompleteCount: document.querySelectorAll('input[autocomplete*="cc-number"], input[autocomplete*="cc-csc"]').length
    };
    const reply = await sendRuntimeMsg({
      type: 'SHOULD_AUTO_RUN',
      url: globalThis.location.href,
      domSignals
    });
    if (reply?.shouldRun) {
      startConversion({
        uiProfile: reply.uiProfile || 'auto',
        maxBlocksPerPass: reply.maxBlocksPerPass || 36
      });
    }
  }

  runtimeApi.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    const safety = verifyPageSafetyNow();
    if (msg?.type === 'PING') {
      sendResponse({
        ok: true,
        converted: isConverted,
        converting: isConverting,
        model: lastModelUsed,
        domSafety: safety
      });
      return false;
    }
    if (msg?.type === 'RESTORE_ORIGINAL') {
      restoreOriginalPage(true);
      sendResponse({ ok: true });
      return false;
    }
    if (msg?.type === 'START_CONVERT') {
      const res = startConversion({
        uiProfile: msg.uiProfile,
        maxBlocksPerPass: msg.maxBlocksPerPass
      });
      sendResponse(res);
      return false;
    }
    return false;
  });

  // Watch SPA route changes cleanly with debounce
  let spaTimer = null;
  function handlePotentialRouteChange() {
    const current = globalThis.location?.href || '';
    if (current === lastHref) return;
    lastHref = current;
    restoreOriginalPage(true);
    clearTimeout(spaTimer);
    spaTimer = setTimeout(() => evaluateAutoRun(), 750);
  }

  const origPushState = history.pushState;
  const origReplaceState = history.replaceState;
  history.pushState = function patchedPushState(...args) {
    const out = origPushState.apply(this, args);
    handlePotentialRouteChange();
    return out;
  };
  history.replaceState = function patchedReplaceState(...args) {
    const out = origReplaceState.apply(this, args);
    handlePotentialRouteChange();
    return out;
  };
  globalThis.addEventListener('popstate', handlePotentialRouteChange);

  // Run initial check when injected on whitelisted pages
  const initialSafety = verifyPageSafetyNow();
  if (!initialSafety.blocked) {
    evaluateAutoRun();
  }
})();
