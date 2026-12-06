/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Lexiweft Settings, Site Lists, Disclosure & Lexiweft Studio Controller
 */
import { ext } from './browser-adapter.js';
import {
  DEFAULT_SETTINGS,
  FREE_GEMINI_MODEL_CHAIN,
  INSTRUCTION_STARTER_CHIPS,
  PROFILE_STARTER_CHIPS
} from '../core/defaults.js';
import {
  normalizeRulePattern,
  patternToOriginPermissions,
  validateWhitelistCandidate
} from '../core/site-rules.js';
import { getProfileTokens } from '../core/platform-profiles.js';
import {
  clearSavedStudioDirHandle,
  describeStudioFolder,
  loadSavedStudioDirHandle,
  pickStudioSaveFolder,
  supportsDirectoryPicker
} from './studio-fs.js';

const els = {
  enabledToggle: document.getElementById('enabledToggle'),
  enabledLabel: document.getElementById('enabledLabel'),
  saveBtn: document.getElementById('saveBtn'),
  saveBanner: document.getElementById('saveBanner'),
  readerProfileInput: document.getElementById('readerProfileInput'),
  profileChips: document.getElementById('profileChips'),
  customInstructionsInput: document.getElementById('customInstructionsInput'),
  instructionChips: document.getElementById('instructionChips'),
  autoRunToggle: document.getElementById('autoRunToggle'),
  whitelistInput: document.getElementById('whitelistInput'),
  addWhitelistBtn: document.getElementById('addWhitelistBtn'),
  whitelistList: document.getElementById('whitelistList'),
  blacklistInput: document.getElementById('blacklistInput'),
  addBlacklistBtn: document.getElementById('addBlacklistBtn'),
  blacklistList: document.getElementById('blacklistList'),
  nanoStatusText: document.getElementById('nanoStatusText'),
  engineModeSelect: document.getElementById('engineModeSelect'),
  cloudConsentCheck: document.getElementById('cloudConsentCheck'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  toggleKeyVisBtn: document.getElementById('toggleKeyVisBtn'),
  testKeyBtn: document.getElementById('testKeyBtn'),
  testKeyResult: document.getElementById('testKeyResult'),
  preferredModelSelect: document.getElementById('preferredModelSelect'),
  uiProfileSelect: document.getElementById('uiProfileSelect'),
  restoreOnOffToggle: document.getElementById('restoreOnOffToggle'),
  floatingPillToggle: document.getElementById('floatingPillToggle'),
  vaultSearchInput: document.getElementById('vaultSearchInput'),
  chooseStudioFolderBtn: document.getElementById('chooseStudioFolderBtn'),
  openStudioFolderBtn: document.getElementById('openStudioFolderBtn'),
  studioFolderStatus: document.getElementById('studioFolderStatus'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),
  exportMdBtn: document.getElementById('exportMdBtn'),
  importJsonInput: document.getElementById('importJsonInput'),
  vaultList: document.getElementById('vaultList'),
  wipeAllBtn: document.getElementById('wipeAllBtn')
};

let currentSettings = { ...DEFAULT_SETTINGS };

function showBanner(msg, isError = false) {
  els.saveBanner.textContent = msg;
  els.saveBanner.classList.remove('hidden', 'error');
  if (isError) els.saveBanner.classList.add('error');
}

function applyUiProfileTheme(profileId) {
  const tokens = getProfileTokens(profileId, globalThis);
  document.documentElement.setAttribute('data-ui-profile', tokens.id);
}

function populateModels() {
  els.preferredModelSelect.replaceChildren();
  for (const model of FREE_GEMINI_MODEL_CHAIN) {
    const opt = document.createElement('option');
    opt.value = model;
    opt.textContent = `${model} (Free Tier)`;
    els.preferredModelSelect.appendChild(opt);
  }
}

function populateStarterChips() {
  els.profileChips.replaceChildren();
  for (const chip of PROFILE_STARTER_CHIPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = chip.label;
    btn.addEventListener('click', () => {
      els.readerProfileInput.value = chip.text;
    });
    els.profileChips.appendChild(btn);
  }

  els.instructionChips.replaceChildren();
  for (const chip of INSTRUCTION_STARTER_CHIPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = chip.label;
    btn.addEventListener('click', () => {
      els.customInstructionsInput.value = chip.text;
    });
    els.instructionChips.appendChild(btn);
  }
}

function renderRuleList(ulEl, rules, onRemove) {
  ulEl.replaceChildren();
  if (!rules || rules.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'small';
    empty.textContent = 'No rules added yet.';
    ulEl.appendChild(empty);
    return;
  }

  for (const rule of rules) {
    const li = document.createElement('li');
    li.className = 'rule-item';

    const span = document.createElement('span');
    span.textContent = rule;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-ghost';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => onRemove(rule));

    li.append(span, removeBtn);
    ulEl.appendChild(li);
  }
}

function renderSiteListsOnly(settings) {
  currentSettings = {
    ...currentSettings,
    whitelist: Array.isArray(settings?.whitelist) ? settings.whitelist : [],
    blacklist: Array.isArray(settings?.blacklist) ? settings.blacklist : []
  };

  renderRuleList(els.whitelistList, currentSettings.whitelist, async (rule) => {
    const next = currentSettings.whitelist.filter((r) => r !== rule);
    const origins = patternToOriginPermissions(rule);
    if (origins.length > 0 && ext.raw?.permissions?.remove) {
      ext.permissions.remove({ origins }).catch(() => {});
    }
    const res = await ext.runtime.sendMessage({ type: 'SAVE_SETTINGS', patch: { whitelist: next } });
    if (res?.ok) {
      renderSiteListsOnly(res.settings);
      showBanner(`Removed "${rule}" from Whitelist and revoked host permission.`);
    } else {
      showBanner(res?.error || 'Could not update Whitelist.', true);
    }
  });

  renderRuleList(els.blacklistList, currentSettings.blacklist, async (rule) => {
    const next = currentSettings.blacklist.filter((r) => r !== rule);
    const res = await ext.runtime.sendMessage({ type: 'SAVE_SETTINGS', patch: { blacklist: next } });
    if (res?.ok) {
      renderSiteListsOnly(res.settings);
      showBanner(`Removed "${rule}" from Blacklist.`);
    } else {
      showBanner(res?.error || 'Could not update Blacklist.', true);
    }
  });
}

function renderSettingsToForm(settings) {
  currentSettings = { ...DEFAULT_SETTINGS, ...settings };
  els.enabledToggle.checked = Boolean(currentSettings.enabled);
  els.enabledLabel.textContent = currentSettings.enabled ? 'Extension ON' : 'Extension OFF';
  els.readerProfileInput.value = currentSettings.readerProfile || '';
  els.customInstructionsInput.value = currentSettings.customInstructions || '';
  els.autoRunToggle.checked = Boolean(currentSettings.autoRunWhitelisted);
  els.engineModeSelect.value = currentSettings.engineMode || 'cloud-free';
  els.cloudConsentCheck.checked = Boolean(currentSettings.cloudConsentAccepted);
  els.apiKeyInput.value = currentSettings.geminiApiKey || '';
  els.preferredModelSelect.value = FREE_GEMINI_MODEL_CHAIN.includes(currentSettings.preferredModel)
    ? currentSettings.preferredModel
    : FREE_GEMINI_MODEL_CHAIN[0];
  els.uiProfileSelect.value = currentSettings.uiProfile || 'auto';
  els.restoreOnOffToggle.checked = Boolean(currentSettings.restoreAllOnPowerOff);
  els.floatingPillToggle.checked = Boolean(currentSettings.showFloatingPill);

  applyUiProfileTheme(currentSettings.uiProfile);
  renderSiteListsOnly(currentSettings);
}

async function persistPatch(patch, successMsg = 'Settings saved locally.') {
  const res = await ext.runtime.sendMessage({ type: 'SAVE_SETTINGS', patch });
  if (res?.ok) {
    renderSettingsToForm(res.settings);
    showBanner(successMsg);
  } else {
    showBanner(res?.error || 'Could not save settings.', true);
  }
}

async function renderVault() {
  const res = await ext.runtime.sendMessage({
    type: 'LIST_SNIPPETS',
    query: els.vaultSearchInput.value || ''
  });
  const snippets = res?.snippets || [];
  els.vaultList.replaceChildren();

  if (snippets.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'small';
    empty.textContent = 'No snippets saved yet. Click "Save to Lexiweft Studio" in any converted reader tab or the PWA.';
    els.vaultList.appendChild(empty);
    return;
  }

  for (const s of snippets) {
    const li = document.createElement('li');
    li.className = 'vault-item';

    const head = document.createElement('div');
    head.className = 'vault-item-head';

    const title = document.createElement('strong');
    title.textContent = s.title || 'Adapted Excerpt';

    const actions = document.createElement('div');
    actions.className = 'input-row';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn-ghost';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(s.adaptedText || '');
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-ghost';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      await ext.runtime.sendMessage({ type: 'DELETE_SNIPPET', id: s.id });
      await renderVault();
    });

    actions.append(copyBtn, delBtn);
    head.append(title, actions);

    const body = document.createElement('p');
    body.className = 'small';
    body.textContent = (s.adaptedText || '').slice(0, 320);

    const meta = document.createElement('p');
    meta.className = 'small';
    meta.textContent = `${s.model || 'local'} · ${s.sourceUrl || 'Offline text'}`;

    li.append(head, body, meta);
    els.vaultList.appendChild(li);
  }
}

async function refreshStudioFolderStatus() {
  if (!els.studioFolderStatus) return;
  try {
    const handle = await loadSavedStudioDirHandle();
    els.studioFolderStatus.textContent = `Save location: ${describeStudioFolder(handle)}`;
  } catch {
    els.studioFolderStatus.textContent = 'Save location: Downloads / Lexiweft Studio/';
  }
}

async function init() {
  populateModels();
  populateStarterChips();

  const res = await ext.runtime.sendMessage({ type: 'GET_SETTINGS' });
  if (res?.ok) {
    renderSettingsToForm(res.settings);
    const nano = res.nano;
    els.nanoStatusText.textContent = nano?.available
      ? `Chrome Built-in Gemini Nano: Ready (${nano.apiType})`
      : `Chrome Built-in Gemini Nano: ${nano?.status || 'unavailable'} on this browser/hardware (Free Gemini API fallback supported)`;
  }

  await refreshStudioFolderStatus();
  await renderVault();
}

els.saveBtn.addEventListener('click', async () => {
  const accepted = Boolean(els.cloudConsentCheck.checked);
  if (accepted && ext.raw?.permissions?.request) {
    try {
      await ext.permissions.request({ origins: ['https://generativelanguage.googleapis.com/*'] });
    } catch {
      // Optional permission request
    }
  }

  await persistPatch({
    enabled: els.enabledToggle.checked,
    readerProfile: els.readerProfileInput.value,
    customInstructions: els.customInstructionsInput.value,
    autoRunWhitelisted: els.autoRunToggle.checked,
    engineMode: els.engineModeSelect.value,
    cloudConsentAccepted: accepted,
    cloudConsentTimestamp: accepted ? (currentSettings.cloudConsentTimestamp || new Date().toISOString()) : null,
    geminiApiKey: els.apiKeyInput.value.trim(),
    preferredModel: els.preferredModelSelect.value,
    uiProfile: els.uiProfileSelect.value,
    restoreAllOnPowerOff: els.restoreOnOffToggle.checked,
    showFloatingPill: els.floatingPillToggle.checked
  });
});

els.enabledToggle.addEventListener('change', async () => {
  await persistPatch({ enabled: els.enabledToggle.checked }, els.enabledToggle.checked ? 'Extension enabled.' : 'Extension turned OFF globally.');
});

els.autoRunToggle.addEventListener('change', async () => {
  const wantAuto = els.autoRunToggle.checked;
  if (wantAuto && currentSettings.whitelist.length > 0 && ext.raw?.permissions?.request) {
    const origins = currentSettings.whitelist.flatMap((r) => patternToOriginPermissions(r));
    if (origins.length > 0) {
      try {
        await ext.permissions.request({ origins: Array.from(new Set(origins)) });
      } catch {
        // User may decline some origins
      }
    }
  }
  await persistPatch({ autoRunWhitelisted: wantAuto }, `Auto-Run on Whitelisted sites ${wantAuto ? 'ENABLED' : 'DISABLED'}.`);
});

els.addWhitelistBtn.addEventListener('click', async () => {
  const check = validateWhitelistCandidate(els.whitelistInput.value);
  if (!check.valid) {
    showBanner(check.reason, true);
    return;
  }
  if (els.autoRunToggle.checked && ext.raw?.permissions?.request) {
    try {
      await ext.permissions.request({ origins: patternToOriginPermissions(check.normalized) });
    } catch {
      // Optional
    }
  }
  const res = await ext.runtime.sendMessage({ type: 'ADD_WHITELIST', pattern: check.normalized });
  if (res?.ok) {
    els.whitelistInput.value = '';
    renderSiteListsOnly(res.settings);
    showBanner(`Whitelisted "${res.added}".`);
  } else {
    showBanner(res?.error || 'Could not whitelist rule.', true);
  }
});

els.addBlacklistBtn.addEventListener('click', async () => {
  const normalized = normalizeRulePattern(els.blacklistInput.value);
  if (!normalized) {
    showBanner('Enter a valid domain or wildcard such as example.com or *.example.com.', true);
    return;
  }
  const res = await ext.runtime.sendMessage({ type: 'ADD_BLACKLIST', pattern: normalized });
  if (res?.ok) {
    els.blacklistInput.value = '';
    renderSiteListsOnly(res.settings);
    showBanner(`Blacklisted "${res.added}" (always blocks running, even if whitelisted).`);
  }
});

els.toggleKeyVisBtn.addEventListener('click', () => {
  const isPass = els.apiKeyInput.type === 'password';
  els.apiKeyInput.type = isPass ? 'text' : 'password';
  els.toggleKeyVisBtn.textContent = isPass ? 'Hide' : 'Show';
});

els.testKeyBtn.addEventListener('click', async () => {
  els.testKeyResult.textContent = 'Testing free-tier Gemini connection...';
  const res = await ext.runtime.sendMessage({
    type: 'TEST_GEMINI_CONNECTION',
    apiKey: els.apiKeyInput.value.trim(),
    preferredModel: els.preferredModelSelect.value
  });
  els.testKeyResult.textContent = res?.message || 'Test completed.';
});

els.uiProfileSelect.addEventListener('change', () => {
  applyUiProfileTheme(els.uiProfileSelect.value);
});

els.vaultSearchInput.addEventListener('input', () => {
  renderVault();
});

els.chooseStudioFolderBtn.addEventListener('click', async () => {
  const existing = await loadSavedStudioDirHandle().catch(() => null);
  const picked = await pickStudioSaveFolder({ startIn: existing || 'documents' });
  if (picked.ok) {
    await refreshStudioFolderStatus();
    showBanner(`Lexiweft Studio save location set to ${picked.label}`);
  } else if (!picked.cancelled) {
    showBanner(picked.error || 'Could not switch save location.', true);
  }
});

els.openStudioFolderBtn.addEventListener('click', async () => {
  const existing = await loadSavedStudioDirHandle().catch(() => null);
  if (existing && supportsDirectoryPicker()) {
    const studioSub = await existing.getDirectoryHandle('Lexiweft Studio', { create: true }).catch(() => existing);
    try {
      await globalThis.showDirectoryPicker({
        id: 'lexiweft-studio-browse',
        mode: 'read',
        startIn: studioSub || existing
      });
    } catch {
      // User dismissed the Finder folder sheet after viewing files
    }
    showBanner(`Viewing ${describeStudioFolder(existing)} in Finder sheet.`);
    return;
  }

  if (ext.raw?.permissions?.request) {
    try {
      const granted = await ext.permissions.request({ permissions: ['downloads'] });
      if (!granted) {
        showBanner('Downloads permission is required to open the Lexiweft Studio Finder folder.', true);
        return;
      }
    } catch {
      // Proceed if browser manages downloads permission automatically
    }
  }
  const res = await ext.runtime.sendMessage({ type: 'OPEN_STUDIO_FOLDER' });
  if (res?.ok) {
    const msg = res.mode === 'default-folder'
      ? 'Opened your Downloads folder in Finder. Click "Switch Save Location" to save inside Documents / Lexiweft Studio.'
      : 'Opened the Lexiweft Studio folder in Finder.';
    showBanner(msg);
  } else {
    showBanner(res?.error || 'Could not open the Lexiweft Studio folder.', true);
  }
});

if (ext.storageLocal.onChanged) {
  ext.storageLocal.onChanged.addListener(() => {
    renderVault().catch(() => {});
  });
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

els.exportJsonBtn.addEventListener('click', async () => {
  const res = await ext.runtime.sendMessage({ type: 'EXPORT_VAULT', format: 'json' });
  if (res?.ok) triggerDownload('lexiweft-studio-export.json', res.data, 'application/json');
});

els.exportMdBtn.addEventListener('click', async () => {
  const res = await ext.runtime.sendMessage({ type: 'EXPORT_VAULT', format: 'markdown' });
  if (res?.ok) triggerDownload('lexiweft-studio-export.md', res.data, 'text/markdown');
});

els.importJsonInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const res = await ext.runtime.sendMessage({ type: 'IMPORT_VAULT', bundle: text });
  if (res?.ok) {
    showBanner(`Imported ${res.importedCount} snippet(s) (total: ${res.totalCount}).`);
    await init();
  } else {
    showBanner(res?.error || 'Import failed.', true);
  }
  e.target.value = '';
});

els.wipeAllBtn.addEventListener('click', async () => {
  await clearSavedStudioDirHandle().catch(() => {});
  const res = await ext.runtime.sendMessage({ type: 'WIPE_ALL_DATA' });
  if (res?.ok) {
    renderSettingsToForm(res.settings);
    await refreshStudioFolderStatus();
    await renderVault();
    showBanner('All local settings, API keys, snippets, saved folder handle, and site permissions have been wiped.');
  }
});

init().catch(() => {
  showBanner('Failed to load settings.', true);
});
