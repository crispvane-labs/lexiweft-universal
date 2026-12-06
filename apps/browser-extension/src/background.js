/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Lexiweft MV3 Background Service Worker / Event Page
 * Non-destructive flow: copies active webpage URL + read-only prose snapshot,
 * never mutates the source page, and opens the cloud-converted reader as the last tab.
 */
import { ext } from './browser-adapter.js';
import { DEFAULT_SETTINGS, FREE_GEMINI_MODEL_CHAIN } from '../core/defaults.js';
import { evaluateSiteAccess, normalizeRulePattern, patternToOriginPermissions, validateWhitelistCandidate } from '../core/site-rules.js';
import { detectBuiltInAiAvailability, testGeminiFreeConnection } from '../core/ai-client.js';
import { createExtensionStorageAdapter, createVaultStore } from '../core/snippet-vault.js';

const SETTINGS_KEY = 'lexiweft_settings_v1';
const LAST_STUDIO_DOWNLOAD_KEY = 'lexiweft_last_studio_download_id';
const STUDIO_FOLDER_NAME = 'Lexiweft Studio';
const FINDER_NATIVE_HOST = 'app.lexiweft.studio_finder';
const AUTORUN_SCRIPT_ID = 'lexiweft-autorun';
const READER_JOB_TTL_MS = 10 * 60 * 1000;
const pendingReaderJobs = new Map();

const vaultStore = createVaultStore(createExtensionStorageAdapter(ext.storageLocal));

function buildStudioMarkdownFilename(title) {
  const datePart = new Date().toISOString().slice(0, 10);
  const slug = String(title || 'adapted-article')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'adapted-article';
  return `${STUDIO_FOLDER_NAME}/${datePart}-${slug}.md`;
}

function formatStudioSnippetMarkdown(snippet) {
  const title = String(snippet?.title || 'Adapted Article').trim();
  const sourceUrl = String(snippet?.sourceUrl || '').trim();
  const model = String(snippet?.model || 'cloud-free').trim();
  const savedAt = snippet?.createdAt || new Date().toISOString();
  const adapted = String(snippet?.adaptedText || '').trim();
  return [
    `# ${title}`,
    '',
    `- **Source URL:** ${sourceUrl || 'Offline text'}`,
    `- **Model:** ${model}`,
    `- **Saved At:** ${savedAt}`,
    '',
    '---',
    '',
    adapted,
    ''
  ].join('\n');
}

async function saveSnippetToStudioFolder(snippet) {
  if (!ext.raw?.downloads?.download) {
    return { ok: false, skipped: true, reason: 'Downloads permission not granted.' };
  }
  const filename = buildStudioMarkdownFilename(snippet?.title);
  const markdown = formatStudioSnippetMarkdown(snippet);
  const dataUrl = `data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`;
  const downloadId = await ext.downloads.download({
    url: dataUrl,
    filename,
    saveAs: false,
    conflictAction: 'uniquify'
  });
  if (typeof downloadId === 'number') {
    await ext.storageLocal.set({ [LAST_STUDIO_DOWNLOAD_KEY]: downloadId });
  }
  return { ok: true, downloadId, filename };
}

async function openStudioFolderInFinder(folderName = 'Documents') {
  if (ext.raw?.runtime?.sendNativeMessage) {
    try {
      const nativeRes = await ext.runtime.sendNativeMessage(FINDER_NATIVE_HOST, {
        action: 'open_studio_folder',
        folderName: String(folderName || 'Documents')
      });
      if (nativeRes?.ok) {
        return { ok: true, mode: 'native-finder', opened: nativeRes.opened || STUDIO_FOLDER_NAME };
      }
    } catch {
      // Optional native Finder bridge not installed; fall back to chrome.downloads Finder reveal
    }
  }

  if (!ext.raw?.downloads) {
    return {
      ok: false,
      error: 'Grant Downloads (or install the optional macOS Finder bridge) to open Lexiweft Studio directly in Finder.'
    };
  }

  const stored = await ext.storageLocal.get(LAST_STUDIO_DOWNLOAD_KEY);
  const lastId = stored?.[LAST_STUDIO_DOWNLOAD_KEY];

  if (typeof lastId === 'number' && ext.raw?.downloads?.search) {
    try {
      const found = await ext.downloads.search({ id: lastId });
      if (Array.isArray(found) && found.length > 0 && found[0].exists !== false) {
        ext.downloads.show(lastId);
        return { ok: true, mode: 'show-file', downloadId: lastId };
      }
    } catch {
      // Fall through to filename search
    }
  }

  if (ext.raw?.downloads?.search) {
    try {
      const matches = await ext.downloads.search({
        filenameRegex: 'Lexiweft Studio',
        exists: true,
        orderBy: ['-startTime'],
        limit: 1
      });
      if (Array.isArray(matches) && matches.length > 0 && typeof matches[0].id === 'number') {
        await ext.storageLocal.set({ [LAST_STUDIO_DOWNLOAD_KEY]: matches[0].id });
        ext.downloads.show(matches[0].id);
        return { ok: true, mode: 'show-file', downloadId: matches[0].id };
      }
    } catch {
      // Fall through to exporting latest snippet or default folder
    }
  }

  const snippets = await vaultStore.listSnippets('');
  if (Array.isArray(snippets) && snippets.length > 0) {
    const saved = await saveSnippetToStudioFolder(snippets[0]);
    if (saved.ok && typeof saved.downloadId === 'number') {
      ext.downloads.show(saved.downloadId);
      return { ok: true, mode: 'exported-and-shown', downloadId: saved.downloadId, filename: saved.filename };
    }
  }

  ext.downloads.showDefaultFolder();
  return { ok: true, mode: 'default-folder' };
}

function pruneExpiredReaderJobs() {
  const now = Date.now();
  for (const [id, entry] of pendingReaderJobs.entries()) {
    if (!entry || now - entry.createdAt > READER_JOB_TTL_MS) {
      pendingReaderJobs.delete(id);
    }
  }
}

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

async function toggleGlobalPower() {
  const current = await loadSettings();
  return saveSettings({ enabled: !current.enabled });
}

async function openConvertedReaderTab(snapshot, settings) {
  const sourceUrl = snapshot?.pageMeta?.url || '';
  const access = evaluateSiteAccess(sourceUrl, settings);
  if (!access.allowed) {
    return {
      ok: false,
      blocked: access.decision === 'HARD_BLOCK',
      decision: access.decision,
      error: access.safety?.reason || 'Extension is turned off or this site is blocked.'
    };
  }

  pruneExpiredReaderJobs();
  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  pendingReaderJobs.set(jobId, {
    createdAt: Date.now(),
    job: {
      pageMeta: snapshot.pageMeta,
      blocks: snapshot.blocks,
      chunks: snapshot.chunks
    }
  });

  let lastIndex;
  try {
    const windowTabs = await ext.tabs.query({ currentWindow: true });
    if (Array.isArray(windowTabs)) {
      lastIndex = windowTabs.length;
    }
  } catch {
    lastIndex = undefined;
  }

  const readerUrl = ext.runtime.getURL(`src/reader.html?job=${encodeURIComponent(jobId)}`);
  const createOpts = { url: readerUrl, active: true };
  if (typeof lastIndex === 'number') {
    createOpts.index = lastIndex;
  }
  const createdTab = await ext.tabs.create(createOpts);

  return {
    ok: true,
    action: 'opened-reader-tab',
    jobId,
    sourceUrl,
    tabId: createdTab?.id || null,
    tabIndex: typeof lastIndex === 'number' ? lastIndex : null,
    blockCount: Array.isArray(snapshot.blocks) ? snapshot.blocks.length : 0
  };
}

async function triggerConvertToNewTab(tab) {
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
    return { ok: false, error: `Cannot read this page: ${err?.message || 'Restricted tab'}` };
  }

  if (status?.domSafety?.blocked) {
    return {
      ok: false,
      blocked: true,
      decision: 'HARD_BLOCK',
      error: status.domSafety.reason
    };
  }

  const snapshot = await ext.tabs.sendMessage(tab.id, {
    type: 'EXTRACT_PAGE_SNAPSHOT',
    maxBlocksPerPass: settings.maxBlocksPerPass
  });

  if (!snapshot?.ok) {
    return {
      ok: false,
      blocked: Boolean(snapshot?.blocked),
      decision: snapshot?.blocked ? 'HARD_BLOCK' : 'EXTRACT_FAILED',
      error: snapshot?.error || 'Could not extract readable prose from this tab.'
    };
  }

  return openConvertedReaderTab(snapshot, settings);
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
        await triggerConvertToNewTab(tabs[0]);
      }
    }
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
          return triggerConvertToNewTab(tabs?.[0]);
        }

        case 'OPEN_READER_FROM_SNAPSHOT': {
          if (!msg.snapshot?.ok) {
            return { ok: false, error: 'Missing readable page snapshot.' };
          }
          return openConvertedReaderTab(msg.snapshot, settings);
        }

        case 'GET_READER_JOB': {
          pruneExpiredReaderJobs();
          const entry = pendingReaderJobs.get(msg.jobId);
          if (!entry) {
            return { ok: false, error: 'Reader job not found or expired.' };
          }
          return { ok: true, job: entry.job, settings };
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
          let fileExport = null;
          if (msg.saveFile !== false && ext.raw?.downloads?.download) {
            try {
              fileExport = await saveSnippetToStudioFolder(saved);
            } catch {
              fileExport = { ok: false };
            }
          }
          return { ok: true, snippet: saved, fileExport };
        }

        case 'OPEN_STUDIO_FOLDER': {
          return openStudioFolderInFinder(msg.folderName);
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
          pendingReaderJobs.clear();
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
