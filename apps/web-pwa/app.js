/**
 * PlainPage Universal Snippet Vault & Adaptive Reader PWA Controller
 * Shares pure-ESM core engine with zero backend servers and zero PII.
 */
import {
  DEFAULT_SETTINGS,
  FREE_GEMINI_MODEL_CHAIN,
  INSTRUCTION_STARTER_CHIPS,
  PROFILE_STARTER_CHIPS
} from './core/defaults.js';
import { evaluateUrlSafety } from './core/safety-guard.js';
import { adaptBlocks, detectBuiltInAiAvailability, testGeminiFreeConnection } from './core/ai-client.js';
import { createVaultStore, createWebLocalAdapter } from './core/snippet-vault.js';
import { getProfileTokens } from './core/platform-profiles.js';

const PWA_SETTINGS_KEY = 'plainpage_pwa_settings_v1';

function resolveSafeWebStorage() {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      const probeKey = '__plainpage_storage_probe__';
      storage.setItem(probeKey, '1');
      storage.removeItem(probeKey);
      return storage;
    }
  } catch {
    // Fallback for restricted file:// WebView origins
  }
  const memory = new Map();
  return {
    getItem(key) {
      return memory.has(key) ? memory.get(key) : null;
    },
    setItem(key, value) {
      memory.set(key, String(value));
    },
    removeItem(key) {
      memory.delete(key);
    },
    clear() {
      memory.clear();
    },
    get length() {
      return memory.size;
    }
  };
}

const webStorage = resolveSafeWebStorage();
const vaultStore = createVaultStore(createWebLocalAdapter(webStorage));

const els = {
  profileSelect: document.getElementById('profileSelect'),
  pwaPowerToggle: document.getElementById('pwaPowerToggle'),
  pwaPowerLabel: document.getElementById('pwaPowerLabel'),
  tabReaderBtn: document.getElementById('tabReaderBtn'),
  tabVaultBtn: document.getElementById('tabVaultBtn'),
  tabSettingsBtn: document.getElementById('tabSettingsBtn'),
  panelReader: document.getElementById('panelReader'),
  panelVault: document.getElementById('panelVault'),
  panelSettings: document.getElementById('panelSettings'),
  statusToast: document.getElementById('statusToast'),
  sourceUrlInput: document.getElementById('sourceUrlInput'),
  sourceTitleInput: document.getElementById('sourceTitleInput'),
  sourceTextInput: document.getElementById('sourceTextInput'),
  adaptBtn: document.getElementById('adaptBtn'),
  clearSourceBtn: document.getElementById('clearSourceBtn'),
  outputModelBadge: document.getElementById('outputModelBadge'),
  summaryBulletsList: document.getElementById('summaryBulletsList'),
  adaptedOutputBox: document.getElementById('adaptedOutputBox'),
  saveToVaultBtn: document.getElementById('saveToVaultBtn'),
  copyOutputBtn: document.getElementById('copyOutputBtn'),
  pwaVaultSearch: document.getElementById('pwaVaultSearch'),
  pwaExportJsonBtn: document.getElementById('pwaExportJsonBtn'),
  pwaExportMdBtn: document.getElementById('pwaExportMdBtn'),
  pwaImportInput: document.getElementById('pwaImportInput'),
  pwaVaultList: document.getElementById('pwaVaultList'),
  pwaProfileInput: document.getElementById('pwaProfileInput'),
  pwaProfileChips: document.getElementById('pwaProfileChips'),
  pwaInstructionsInput: document.getElementById('pwaInstructionsInput'),
  pwaInstructionChips: document.getElementById('pwaInstructionChips'),
  pwaNanoStatus: document.getElementById('pwaNanoStatus'),
  pwaEngineMode: document.getElementById('pwaEngineMode'),
  pwaCloudConsent: document.getElementById('pwaCloudConsent'),
  pwaApiKey: document.getElementById('pwaApiKey'),
  pwaTestKeyBtn: document.getElementById('pwaTestKeyBtn'),
  pwaPreferredModel: document.getElementById('pwaPreferredModel'),
  pwaSaveSettingsBtn: document.getElementById('pwaSaveSettingsBtn'),
  pwaWipeBtn: document.getElementById('pwaWipeBtn')
};

let settings = loadPwaSettings();
let lastAdaptedText = '';
let lastModelUsed = '';

function loadPwaSettings() {
  try {
    const raw = webStorage.getItem(PWA_SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function savePwaSettings(next) {
  settings = { ...DEFAULT_SETTINGS, ...next };
  webStorage.setItem(PWA_SETTINGS_KEY, JSON.stringify(settings));
  applyProfile(settings.uiProfile);
}

function showToast(msg, isError = false) {
  els.statusToast.textContent = msg;
  els.statusToast.classList.remove('hidden', 'error');
  if (isError) els.statusToast.classList.add('error');
}

function applyProfile(profileId) {
  const tokens = getProfileTokens(profileId, globalThis);
  document.documentElement.setAttribute('data-ui-profile', tokens.id);
}

function switchTab(activeId) {
  const tabs = [
    [els.tabReaderBtn, els.panelReader],
    [els.tabVaultBtn, els.panelVault],
    [els.tabSettingsBtn, els.panelSettings]
  ];
  for (const [btn, panel] of tabs) {
    const selected = btn.id === activeId;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    panel.classList.toggle('hidden', !selected);
  }
}

function populateSettingsForm() {
  els.profileSelect.value = settings.uiProfile || 'auto';
  els.pwaPowerToggle.checked = Boolean(settings.enabled);
  els.pwaPowerLabel.textContent = settings.enabled ? 'Reader ON' : 'Reader OFF';
  els.adaptBtn.disabled = !settings.enabled;

  els.pwaProfileInput.value = settings.readerProfile || '';
  els.pwaInstructionsInput.value = settings.customInstructions || '';
  els.pwaEngineMode.value = settings.engineMode || 'auto';
  els.pwaCloudConsent.checked = Boolean(settings.cloudConsentAccepted);
  els.pwaApiKey.value = settings.geminiApiKey || '';

  els.pwaPreferredModel.replaceChildren();
  for (const m of FREE_GEMINI_MODEL_CHAIN) {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = `${m} (Free Tier)`;
    els.pwaPreferredModel.appendChild(opt);
  }
  els.pwaPreferredModel.value = FREE_GEMINI_MODEL_CHAIN.includes(settings.preferredModel)
    ? settings.preferredModel
    : FREE_GEMINI_MODEL_CHAIN[0];

  els.pwaProfileChips.replaceChildren();
  for (const chip of PROFILE_STARTER_CHIPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = chip.label;
    btn.addEventListener('click', () => { els.pwaProfileInput.value = chip.text; });
    els.pwaProfileChips.appendChild(btn);
  }

  els.pwaInstructionChips.replaceChildren();
  for (const chip of INSTRUCTION_STARTER_CHIPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = chip.label;
    btn.addEventListener('click', () => { els.pwaInstructionsInput.value = chip.text; });
    els.pwaInstructionChips.appendChild(btn);
  }

  applyProfile(settings.uiProfile);
}

async function renderVaultList() {
  const items = await vaultStore.listSnippets(els.pwaVaultSearch.value || '');
  els.pwaVaultList.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'small';
    empty.textContent = 'No snippets saved yet.';
    els.pwaVaultList.appendChild(empty);
    return;
  }

  for (const s of items) {
    const li = document.createElement('li');
    li.className = 'vault-item';

    const head = document.createElement('div');
    head.className = 'vault-item-head';
    const title = document.createElement('strong');
    title.textContent = s.title || 'Adapted Excerpt';

    const row = document.createElement('div');
    row.className = 'action-row';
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
      await vaultStore.deleteSnippet(s.id);
      await renderVaultList();
    });

    row.append(copyBtn, delBtn);
    head.append(title, row);

    const text = document.createElement('p');
    text.textContent = s.adaptedText || '';

    const meta = document.createElement('p');
    meta.className = 'small';
    meta.textContent = `${s.model || 'local'} · ${s.sourceUrl || 'Offline snippet'}`;

    li.append(head, text, meta);
    els.pwaVaultList.appendChild(li);
  }
}

function handleSharedParams() {
  const params = new URLSearchParams(globalThis.location.search);
  const title = params.get('title');
  const text = params.get('text');
  const url = params.get('url');
  if (title) els.sourceTitleInput.value = title;
  if (text) els.sourceTextInput.value = text;
  if (url) {
    const check = evaluateUrlSafety(url);
    if (check.blocked) {
      showToast(`Shared URL blocked by Hard Safety Guard: ${check.reason}`, true);
    } else {
      els.sourceUrlInput.value = url;
    }
  }
}

els.tabReaderBtn.addEventListener('click', () => switchTab('tabReaderBtn'));
els.tabVaultBtn.addEventListener('click', () => {
  switchTab('tabVaultBtn');
  renderVaultList();
});
els.tabSettingsBtn.addEventListener('click', () => switchTab('tabSettingsBtn'));

els.profileSelect.addEventListener('change', () => {
  savePwaSettings({ ...settings, uiProfile: els.profileSelect.value });
});

els.pwaPowerToggle.addEventListener('change', () => {
  savePwaSettings({ ...settings, enabled: els.pwaPowerToggle.checked });
  populateSettingsForm();
  showToast(settings.enabled ? 'Reader turned ON.' : 'Reader turned OFF.');
});

els.clearSourceBtn.addEventListener('click', () => {
  els.sourceTextInput.value = '';
  els.sourceTitleInput.value = '';
  els.sourceUrlInput.value = '';
  els.adaptedOutputBox.textContent = 'Adapted text will appear here.';
  els.summaryBulletsList.replaceChildren();
  lastAdaptedText = '';
});

els.adaptBtn.addEventListener('click', async () => {
  if (!settings.enabled) {
    showToast('Reader is turned OFF. Enable it in the top right toggle.', true);
    return;
  }
  const sourceUrl = els.sourceUrlInput.value.trim();
  if (sourceUrl) {
    const safety = evaluateUrlSafety(sourceUrl);
    if (safety.blocked) {
      showToast(`Hard Safety Block: ${safety.reason}`, true);
      return;
    }
  }

  const rawText = els.sourceTextInput.value.trim();
  if (!rawText) {
    showToast('Paste text to adapt first.', true);
    return;
  }

  const paragraphs = rawText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((p, idx) => ({ id: `p${idx}`, tag: 'p', text: p }));

  els.adaptBtn.disabled = true;
  els.outputModelBadge.textContent = 'Adapting...';
  try {
    const res = await adaptBlocks({
      blocks: paragraphs,
      settings,
      pageMeta: { title: els.sourceTitleInput.value.trim(), lang: 'auto' },
      onStatus: (st) => {
        els.outputModelBadge.textContent = `Using ${st.model}...`;
      }
    });

    const outBlocks = paragraphs.map((p) => res.adaptedMap.get(p.id) || p.text);
    lastAdaptedText = outBlocks.join('\n\n');
    lastModelUsed = res.model || 'local';
    els.adaptedOutputBox.textContent = lastAdaptedText;
    els.outputModelBadge.textContent = lastModelUsed;

    els.summaryBulletsList.replaceChildren();
    for (const b of res.summaryBullets || []) {
      const li = document.createElement('li');
      li.textContent = b;
      els.summaryBulletsList.appendChild(li);
    }
    showToast(`Adapted cleanly via ${lastModelUsed}.`);
  } catch (err) {
    els.outputModelBadge.textContent = 'Error';
    showToast(err?.message || 'Adaptation failed.', true);
  } finally {
    els.adaptBtn.disabled = !settings.enabled;
  }
});

els.saveToVaultBtn.addEventListener('click', async () => {
  if (!lastAdaptedText) {
    showToast('Adapt some text before saving to the Snippet Vault.', true);
    return;
  }
  await vaultStore.saveSnippet({
    title: els.sourceTitleInput.value.trim() || 'Adapted Passage',
    sourceUrl: els.sourceUrlInput.value.trim(),
    originalText: els.sourceTextInput.value.trim(),
    adaptedText: lastAdaptedText,
    model: lastModelUsed,
    tags: ['pwa']
  });
  showToast('Saved locally to Universal Snippet Vault.');
});

els.copyOutputBtn.addEventListener('click', () => {
  if (!lastAdaptedText) return;
  navigator.clipboard?.writeText(lastAdaptedText);
  showToast('Adapted text copied to clipboard.');
});

els.pwaVaultSearch.addEventListener('input', () => renderVaultList());

function downloadFile(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

els.pwaExportJsonBtn.addEventListener('click', async () => {
  const out = await vaultStore.exportBundle({ format: 'json', settings });
  downloadFile('plainpage-pwa-vault.json', out, 'application/json');
});

els.pwaExportMdBtn.addEventListener('click', async () => {
  const out = await vaultStore.exportBundle({ format: 'markdown' });
  downloadFile('plainpage-pwa-vault.md', out, 'text/markdown');
});

els.pwaImportInput.addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  const txt = await f.text();
  const res = await vaultStore.importBundle(txt);
  if (res.settings) savePwaSettings({ ...settings, ...res.settings });
  populateSettingsForm();
  await renderVaultList();
  showToast(`Imported ${res.importedCount} snippet(s).`);
  e.target.value = '';
});

els.pwaTestKeyBtn.addEventListener('click', async () => {
  showToast('Testing free-tier Gemini API...');
  const res = await testGeminiFreeConnection({
    apiKey: els.pwaApiKey.value.trim(),
    preferredModel: els.pwaPreferredModel.value
  });
  showToast(res.message, !res.ok);
});

els.pwaSaveSettingsBtn.addEventListener('click', () => {
  savePwaSettings({
    ...settings,
    readerProfile: els.pwaProfileInput.value,
    customInstructions: els.pwaInstructionsInput.value,
    engineMode: els.pwaEngineMode.value,
    cloudConsentAccepted: els.pwaCloudConsent.checked,
    cloudConsentTimestamp: els.pwaCloudConsent.checked ? new Date().toISOString() : null,
    geminiApiKey: els.pwaApiKey.value.trim(),
    preferredModel: els.pwaPreferredModel.value
  });
  showToast('Settings saved locally.');
});

els.pwaWipeBtn.addEventListener('click', async () => {
  await vaultStore.wipeAll();
  webStorage.removeItem(PWA_SETTINGS_KEY);
  settings = { ...DEFAULT_SETTINGS };
  populateSettingsForm();
  await renderVaultList();
  showToast('All local PWA settings, keys, and snippets wiped.');
});

(async function initPwa() {
  populateSettingsForm();
  handleSharedParams();
  await renderVaultList();

  const nano = await detectBuiltInAiAvailability();
  els.pwaNanoStatus.textContent = nano.available
    ? `On-Device Gemini Nano: Ready (${nano.apiType})`
    : `On-Device Gemini Nano: ${nano.status} (Free Gemini API available as fallback)`;

  if ('serviceWorker' in navigator && globalThis.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
