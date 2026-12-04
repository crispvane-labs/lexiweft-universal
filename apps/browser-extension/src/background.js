/**
 * PlainPage — Adaptive Reader for Gemini™ (Zero-PII)
 * PlainPage MV3 Background Service Worker / Event Page
 */
import { ext } from './browser-adapter.js';
import { DEFAULT_SETTINGS, FREE_GEMINI_MODEL_CHAIN } from '../core/defaults.js';
import { evaluateSiteAccess, normalizeRulePattern, patternToOriginPermissions, validateWhitelistCandidate } from '../core/site-rules.js';
import { adaptBlocks, detectBuiltInAiAvailability, testGeminiFreeConnection } from '../core/ai-client.js';
import { createExtensionStorageAdapter, createVaultStore } from '../core/snippet-vault.js';

const SETTINGS_KEY = 'plainpage_settings_v1';
const AUTORUN_SCRIPT_ID = 'plainpage-autorun';
const activeTabAbortControllers = new Map();

const vaultStore = createVaultStore(createExtensionStorageAdapter(ext.storageLocal));

async function loadSettings() {
  const res = await ext.storageLocal.get(SETTINGS_KEY);
  const stored = res?.[SETTINGS_KEY] || {};
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    whitelist: Array.isArray(stored.whitelist) ? stored.whitelist : [],
    blacklist: Array.isArray(stored.blacklist) ? stored.blacklist : []
  };
}

async function saveSettings(partial) {
  const current = await loadSettings();
  const next = {
    ...current,
    ...partial,
    whitelist: Array.isArray(partial.whitelist) ? partial.whitelist : current.whitelist,
    blacklist: Array.isArray(partial.blacklist) ? partial.blacklist : current.blacklist
  };
  await ext.storageLocal.set({ [SETTINGS_KEY]: next });
  await syncAutoRunContentScripts(next);
  await refreshActiveTabBadge(next);
  return next;
}

async function syncAutoRunContentScripts(settingsInput = null) {
  const settings = settingsInput || (await loadSettings());
  if (!ext.raw?.scripting?.registerContentScripts) return;

  try {
    await ext.scripting.unregisterContentScripts({ ids: [AUTORUN_SCRIPT_ID] });
  } catch {
    // Not previously registered
  }

  if (!settings.enabled || !settings.autoRunWhitelisted || settings.whitelist.length === 0) {
    return;
  }

  let grantedOrigins = new Set();
  try {
    const allPerms = await ext.permissions.getAll();
    grantedOrigins = new Set(allPerms?.origins || []);
  } catch {
    return;
  }

  const matches = [];
  for (const rawRule of settings.whitelist) {
    const check = validateWhitelistCandidate(rawRule);
    if (!check.valid) continue;
    for (const origin of patternToOriginPermissions(check.normalized)) {
      if (grantedOrigins.has(origin) || grantedOrigins.has('<all_urls>')) {
        matches.push(origin);
      }
    }
  }

  const uniqueMatches = Array.from(new Set(matches));
  if (uniqueMatches.length === 0) return;

  try {
    await ext.scripting.registerContentScripts([
      {
        id: AUTORUN_SCRIPT_ID,
        matches: uniqueMatches,
        js: ['src/content.bundle.js'],
        runAt: 'document_idle',
        persistAcrossSessions: true
      }
    ]);
  } catch {
    // Gracefully skip if browser restricts registration for a pattern
  }
}

async function updateBadgeForTab(tabId, url, settings) {
  if (!tabId || !ext.raw?.action) return;
  try {
    if (!settings.enabled) {
      await ext.action.setBadgeText({ tabId, text: 'OFF' });
      await ext.action.setBadgeBackgroundColor({ tabId, color: '#64748b' });
      return;
    }
    const access = evaluateSiteAccess(url || '', settings);
    if (access.decision === 'HARD_BLOCK') {
      await ext.action.setBadgeText({ tabId, text: 'SAFE' });
      await ext.action.setBadgeBackgroundColor({ tabId, color: '#d97706' });
      return;
    }
    if (access.decision === 'USER_BLACKLISTED') {
      await ext.action.setBadgeText({ tabId, text: 'BLK' });
      await ext.action.setBadgeBackgroundColor({ tabId, color: '#475569' });
      return;
    }
    if (access.decision === 'USER_WHITELISTED' && access.autoRun) {
      await ext.action.setBadgeText({ tabId, text: 'AUTO' });
      await ext.action.setBadgeBackgroundColor({ tabId, color: '#0d9488' });
      return;
    }
    await ext.action.setBadgeText({ tabId, text: '' });
  } catch {
    // Tab may have closed
  }
}

async function refreshActiveTabBadge(settingsInput = null) {
  const settings = settingsInput || (await loadSettings());
  try {
    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    if (tabs && tabs[0]) {
      await updateBadgeForTab(tabs[0].id, tabs[0].url, settings);
    }
  } catch {
    // Ignore when no window is focused
  }
}

async function ensureContentScript(tabId) {
  try {
    const ping = await ext.tabs.sendMessage(tabId, { type: 'PING' });
    if (ping?.ok) return ping;
  } catch {
    // Not injected yet
  }
  await ext.scripting.executeScript({
    target: { tabId },
    files: ['src/content.bundle.js']
  });
  return ext.tabs.sendMessage(tabId, { type: 'PING' });
}

async function broadcastRestoreAll() {
  try {
    const tabs = await ext.tabs.query({});
    for (const tab of tabs) {
      if (tab.id) {
        ext.tabs.sendMessage(tab.id, { type: 'RESTORE_ORIGINAL' }).catch(() => {});
      }
    }
  } catch {
    // Ignore if tabs cannot be queried
  }
}

async function toggleGlobalPower() {
  const current = await loadSettings();
  const next = await saveSettings({ enabled: !current.enabled });
  if (!next.enabled && next.restoreAllOnPowerOff) {
    await broadcastRestoreAll();
  }
  return next;
}

async function triggerConvertOrRestore(tab) {
  if (!tab?.id || !tab?.url) {
    return { ok: false, error: 'No active webpage tab found.' };
  }
  const settings = await loadSettings();
  const access = evaluateSiteAccess(tab.url, settings);
  if (!access.allowed) {
    await updateBadgeForTab(tab.id, tab.url, settings);
    return {
      ok: false,
      blocked: access.decision === 'HARD_BLOCK',
      decision: access.decision,
      error: access.safety?.reason || 'Extension is turned off or this site is blocked.'
    };
  }

  let status;
  try {
    status = await ensureContentScript(tab.id);
  } catch (err) {
    return { ok: false, error: `Cannot access this page: ${err?.message || 'Restricted tab'}` };
  }

  if (status?.domSafety?.blocked) {
    return {
      ok: false,
      blocked: true,
      decision: 'HARD_BLOCK',
      error: status.domSafety.reason
    };
  }

  if (status?.converted) {
    await ext.tabs.sendMessage(tab.id, { type: 'RESTORE_ORIGINAL' });
    return { ok: true, action: 'restored' };
  }

  const res = await ext.tabs.sendMessage(tab.id, {
    type: 'START_CONVERT',
    uiProfile: settings.uiProfile,
    maxBlocksPerPass: settings.maxBlocksPerPass
  });
  return res || { ok: true, action: 'started' };
}

if (ext.runtime.onInstalled) {
  ext.runtime.onInstalled.addListener(() => {
    syncAutoRunContentScripts().then(() => refreshActiveTabBadge());
  });
}

if (ext.runtime.onStartup) {
  ext.runtime.onStartup.addListener(() => {
    syncAutoRunContentScripts().then(() => refreshActiveTabBadge());
  });
}

if (ext.raw?.tabs?.onActivated) {
  ext.raw.tabs.onActivated.addListener(async ({ tabId }) => {
    const settings = await loadSettings();
    try {
      const tab = await ext.tabs.get(tabId);
      await updateBadgeForTab(tabId, tab?.url, settings);
    } catch {
      // Ignore
    }
  });
}

if (ext.raw?.tabs?.onUpdated) {
  ext.raw.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.url || changeInfo.status === 'complete') {
      const settings = await loadSettings();
      await updateBadgeForTab(tabId, tab?.url, settings);
    }
  });
}

if (ext.commands.onCommand) {
  ext.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle-power') {
      await toggleGlobalPower();
      return;
    }
    if (command === 'convert-or-restore') {
      const tabs = await ext.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0]) {
        await triggerConvertOrRestore(tabs[0]);
      }
    }
  });
}

if (ext.runtime.onConnect) {
  ext.runtime.onConnect.addListener((port) => {
    if (port.name !== 'plainpage-convert') return;

    const tabId = port.sender?.tab?.id || 0;
    const controller = new AbortController();
    if (tabId) {
      const prev = activeTabAbortControllers.get(tabId);
      if (prev) prev.abort();
      activeTabAbortControllers.set(tabId, controller);
    }

    port.onDisconnect.addListener(() => {
      controller.abort();
      if (tabId && activeTabAbortControllers.get(tabId) === controller) {
        activeTabAbortControllers.delete(tabId);
      }
    });

    port.onMessage.addListener(async (msg) => {
      if (msg?.type === 'ABORT') {
        controller.abort();
        return;
      }
      if (msg?.type !== 'CONVERT_CHUNKS') return;

      try {
        const settings = await loadSettings();
        const pageMeta = msg.pageMeta || {};
        const chunks = Array.isArray(msg.chunks) ? msg.chunks : [];

        const access = evaluateSiteAccess(pageMeta.url || port.sender?.tab?.url || '', settings);
        if (!access.allowed) {
          port.postMessage({
            type: 'CONVERT_ERROR',
            error: access.safety?.reason || 'Extension disabled or site restricted.'
          });
          return;
        }

        let lastModel = 'local';
        let summaryBullets = [];

        for (let i = 0; i < chunks.length; i += 1) {
          if (controller.signal.aborted) break;
          port.postMessage({
            type: 'CONVERT_PROGRESS',
            chunkIndex: i,
            totalChunks: chunks.length,
            status: `Adapting section ${i + 1} of ${chunks.length}...`
          });

          const result = await adaptBlocks({
            blocks: chunks[i],
            settings,
            pageMeta,
            signal: controller.signal,
            onStatus: (st) => {
              try {
                port.postMessage({
                  type: 'CONVERT_PROGRESS',
                  chunkIndex: i,
                  totalChunks: chunks.length,
                  status: `Using ${st.model} (${i + 1}/${chunks.length})...`
                });
              } catch {
                // Port disconnected
              }
            }
          });

          lastModel = result.model || lastModel;
          if (summaryBullets.length === 0 && result.summaryBullets?.length > 0) {
            summaryBullets = result.summaryBullets;
          }

          port.postMessage({
            type: 'CHUNK_RESULT',
            chunkIndex: i,
            totalChunks: chunks.length,
            model: lastModel,
            summaryBullets,
            adaptedEntries: Array.from(result.adaptedMap.entries())
          });
        }

        port.postMessage({
          type: 'CONVERT_DONE',
          model: lastModel,
          summaryBullets
        });
      } catch (err) {
        try {
          port.postMessage({
            type: 'CONVERT_ERROR',
            error: err?.message || 'Adaptation failed.'
          });
        } catch {
          // Port already closed
        }
      }
    });
  });
}

if (ext.runtime.onMessage) {
  ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    const handle = async () => {
      const settings = await loadSettings();

      switch (msg?.type) {
        case 'GET_SETTINGS': {
          const nano = await detectBuiltInAiAvailability();
          return { ok: true, settings, nano, freeModelChain: FREE_GEMINI_MODEL_CHAIN };
        }

        case 'SAVE_SETTINGS': {
          const next = await saveSettings(msg.patch || {});
          return { ok: true, settings: next };
        }

        case 'TOGGLE_POWER': {
          const next = await toggleGlobalPower();
          return { ok: true, settings: next };
        }

        case 'GET_STATE_FOR_TAB': {
          const tabs = await ext.tabs.query({ active: true, currentWindow: true });
          const tab = tabs?.[0] || null;
          const url = tab?.url || '';
          const access = evaluateSiteAccess(url, settings);
          const nano = await detectBuiltInAiAvailability();
          let tabStatus = null;
          if (tab?.id && access.allowed) {
            try {
              tabStatus = await ext.tabs.sendMessage(tab.id, { type: 'PING' });
            } catch {
              tabStatus = null;
            }
          }
          const finalAccess = tabStatus?.domSafety?.blocked
            ? { allowed: false, autoRun: false, decision: 'HARD_BLOCK', safety: tabStatus.domSafety }
            : access;

          return {
            ok: true,
            tab: tab ? { id: tab.id, title: tab.title || '', url } : null,
            settings,
            access: finalAccess,
            tabStatus,
            nano
          };
        }

        case 'TRIGGER_CONVERT_ACTIVE': {
          const tabs = await ext.tabs.query({ active: true, currentWindow: true });
          return triggerConvertOrRestore(tabs?.[0]);
        }

        case 'TRIGGER_RESTORE_ACTIVE': {
          const tabs = await ext.tabs.query({ active: true, currentWindow: true });
          if (tabs?.[0]?.id) {
            await ext.tabs.sendMessage(tabs[0].id, { type: 'RESTORE_ORIGINAL' }).catch(() => {});
          }
          return { ok: true };
        }

        case 'SHOULD_AUTO_RUN': {
          const url = msg.url || sender?.tab?.url || '';
          const access = evaluateSiteAccess(url, settings, msg.domSignals || null);
          return {
            ok: true,
            shouldRun: access.allowed && access.autoRun,
            access,
            uiProfile: settings.uiProfile,
            maxBlocksPerPass: settings.maxBlocksPerPass
          };
        }

        case 'ADD_WHITELIST': {
          const check = validateWhitelistCandidate(msg.pattern);
          if (!check.valid) return { ok: false, error: check.reason };
          const nextWhitelist = Array.from(new Set([...settings.whitelist, check.normalized]));
          const nextBlacklist = settings.blacklist.filter((b) => normalizeRulePattern(b) !== check.normalized);
          const next = await saveSettings({ whitelist: nextWhitelist, blacklist: nextBlacklist });
          return { ok: true, settings: next, added: check.normalized };
        }

        case 'ADD_BLACKLIST': {
          const normalized = normalizeRulePattern(msg.pattern);
          if (!normalized) return { ok: false, error: 'Invalid domain pattern.' };
          const nextBlacklist = Array.from(new Set([...settings.blacklist, normalized]));
          const nextWhitelist = settings.whitelist.filter((w) => normalizeRulePattern(w) !== normalized);
          const next = await saveSettings({ whitelist: nextWhitelist, blacklist: nextBlacklist });
          if (sender?.tab?.id) {
            ext.tabs.sendMessage(sender.tab.id, { type: 'RESTORE_ORIGINAL' }).catch(() => {});
          }
          return { ok: true, settings: next, added: normalized };
        }

        case 'BLACKLIST_CURRENT_TAB': {
          const tabs = await ext.tabs.query({ active: true, currentWindow: true });
          const tab = tabs?.[0];
          if (!tab?.url) return { ok: false, error: 'No active URL.' };
          const host = new URL(tab.url).hostname;
          const normalized = normalizeRulePattern(host);
          const nextBlacklist = Array.from(new Set([...settings.blacklist, normalized]));
          const nextWhitelist = settings.whitelist.filter((w) => normalizeRulePattern(w) !== normalized);
          const next = await saveSettings({ whitelist: nextWhitelist, blacklist: nextBlacklist });
          if (tab.id) {
            await ext.tabs.sendMessage(tab.id, { type: 'RESTORE_ORIGINAL' }).catch(() => {});
          }
          return { ok: true, settings: next, added: normalized };
        }

        case 'TEST_GEMINI_CONNECTION': {
          return testGeminiFreeConnection({
            apiKey: msg.apiKey ?? settings.geminiApiKey,
            preferredModel: msg.preferredModel ?? settings.preferredModel
          });
        }

        case 'SAVE_SNIPPET': {
          const saved = await vaultStore.saveSnippet(msg.payload || {});
          return { ok: true, snippet: saved };
        }

        case 'LIST_SNIPPETS': {
          const snippets = await vaultStore.listSnippets(msg.query || '');
          return { ok: true, snippets };
        }

        case 'DELETE_SNIPPET': {
          await vaultStore.deleteSnippet(msg.id);
          return { ok: true };
        }

        case 'EXPORT_VAULT': {
          const data = await vaultStore.exportBundle({ format: msg.format || 'json', settings });
          return { ok: true, data };
        }

        case 'IMPORT_VAULT': {
          const res = await vaultStore.importBundle(msg.bundle);
          if (res.settings) {
            await saveSettings(res.settings);
          }
          return { ok: true, ...res };
        }

        case 'WIPE_ALL_DATA': {
          await broadcastRestoreAll();
          await vaultStore.wipeAll();
          await ext.storageLocal.clear();
          try {
            await ext.scripting.unregisterContentScripts({ ids: [AUTORUN_SCRIPT_ID] });
          } catch {
            // Ignore
          }
          try {
            const allPerms = await ext.permissions.getAll();
            if (allPerms?.origins?.length > 0) {
              await ext.permissions.remove({ origins: allPerms.origins });
            }
          } catch {
            // Ignore
          }
          const reset = await loadSettings();
          await refreshActiveTabBadge(reset);
          return { ok: true, settings: reset };
        }

        default:
          return { ok: false, error: 'Unknown message type.' };
      }
    };

    handle()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || 'Internal error' }));
    return true;
  });
}
