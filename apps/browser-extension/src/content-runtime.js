/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Lexiweft Read-Only Content Snapshot Extractor
 * Strictly read-only: NEVER mutates, replaces, or injects UI into the source webpage DOM.
 * Enforces local 4-Layer Hard Safety Guard before reading any prose blocks.
 */
import { evaluateUrlSafety, inspectDomRiskSignals } from '../core/safety-guard.js';
import { extractReadableBlocks, chunkBlocks } from '../core/dom-extractor.js';

(function initLexiweftReadOnlyExtractor() {
  if (globalThis.__lexiweftContentInitialized) {
    return;
  }
  globalThis.__lexiweftContentInitialized = true;

  const runtimeApi = typeof globalThis.browser !== 'undefined' ? globalThis.browser : globalThis.chrome;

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

  function extractReadOnlySnapshot({ maxBlocksPerPass = 36 } = {}) {
    const safety = verifyPageSafetyNow();
    if (safety.blocked) {
      return { ok: false, blocked: true, domSafety: safety, error: safety.reason };
    }

    const extracted = extractReadableBlocks(document, { maxBlocks: maxBlocksPerPass });
    if (extracted.length === 0) {
      return {
        ok: false,
        blocked: false,
        domSafety: safety,
        error: 'No convertible HTML prose blocks found on this tab.'
      };
    }

    const blocks = extracted.map((b) => ({
      id: b.id,
      tag: b.tag,
      text: b.text,
      plainOriginalText: b.element.textContent || '',
      linkMap: b.linkMap
    }));

    const chunks = chunkBlocks(blocks).map((chunk) =>
      chunk.map((b) => ({ id: b.id, tag: b.tag, text: b.text }))
    );

    return {
      ok: true,
      blocked: false,
      domSafety: safety,
      pageMeta: {
        title: document.title || '',
        lang: document.documentElement?.lang || 'auto',
        url: globalThis.location?.href || ''
      },
      blocks,
      chunks
    };
  }

  async function evaluateAutoRun() {
    const safety = verifyPageSafetyNow();
    if (safety.blocked) return;

    const domSignals = {
      passwordInputCount: document.querySelectorAll('input[type="password"]').length,
      paymentAutocompleteCount: document.querySelectorAll(
        'input[autocomplete*="cc-number"], input[autocomplete*="cc-csc"]'
      ).length
    };
    const reply = await sendRuntimeMsg({
      type: 'SHOULD_AUTO_RUN',
      url: globalThis.location?.href || '',
      domSignals
    });
    if (reply?.shouldRun) {
      const snapshot = extractReadOnlySnapshot({
        maxBlocksPerPass: reply.maxBlocksPerPass || 36
      });
      if (snapshot.ok) {
        await sendRuntimeMsg({
          type: 'OPEN_READER_FROM_SNAPSHOT',
          snapshot
        });
      }
    }
  }

  runtimeApi.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    const safety = verifyPageSafetyNow();
    if (msg?.type === 'PING') {
      sendResponse({
        ok: true,
        readOnly: true,
        domSafety: safety
      });
      return false;
    }
    if (msg?.type === 'EXTRACT_PAGE_SNAPSHOT') {
      sendResponse(
        extractReadOnlySnapshot({
          maxBlocksPerPass: msg.maxBlocksPerPass || 36
        })
      );
      return false;
    }
    return false;
  });

  const initialSafety = verifyPageSafetyNow();
  if (!initialSafety.blocked) {
    evaluateAutoRun();
  }
})();
