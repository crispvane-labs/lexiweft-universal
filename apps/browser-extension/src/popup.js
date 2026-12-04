/**
 * PlainPage — Adaptive Reader for Gemini™ (Zero-PII)
 * PlainPage Toolbar Popup Controller
 */
import { ext } from './browser-adapter.js';
import { patternToOriginPermissions, normalizeRulePattern, validateWhitelistCandidate } from '../core/site-rules.js';

const powerSwitch = document.getElementById('powerSwitch');
const powerLabel = document.getElementById('powerLabel');
const safetyCard = document.getElementById('safetyCard');
const statusBadge = document.getElementById('statusBadge');
const hostText = document.getElementById('hostText');
const statusDetail = document.getElementById('statusDetail');
const convertBtn = document.getElementById('convertBtn');
const actionFeedback = document.getElementById('actionFeedback');
const whitelistBtn = document.getElementById('whitelistBtn');
const blacklistBtn = document.getElementById('blacklistBtn');
const openOptionsBtn = document.getElementById('openOptionsBtn');
const openVaultBtn = document.getElementById('openVaultBtn');
const autoRunState = document.getElementById('autoRunState');
const engineState = document.getElementById('engineState');

let currentState = null;

function extractHost(url) {
  try {
    return new URL(url).hostname || url;
  } catch {
    return 'Restricted page';
  }
}

function renderState(state) {
  currentState = state;
  const { settings, tab, access, tabStatus, nano } = state;

  powerSwitch.checked = Boolean(settings.enabled);
  powerLabel.textContent = settings.enabled ? 'ON' : 'OFF';

  const host = tab?.url ? extractHost(tab.url) : 'No active webpage';
  hostText.textContent = host;

  safetyCard.classList.remove('hard-block', 'is-off');
  const decision = access?.decision || 'MANUAL_ONLY';

  if (decision === 'HARD_BLOCK') {
    safetyCard.classList.add('hard-block');
    statusBadge.textContent = 'SAFE BLOCK';
    statusDetail.textContent = access.safety?.reason || 'Restricted banking, dark web, or high-risk website. Extension disabled.';
    convertBtn.disabled = true;
    whitelistBtn.disabled = true;
    blacklistBtn.disabled = true;
  } else if (!settings.enabled || decision === 'EXTENSION_OFF') {
    safetyCard.classList.add('is-off');
    statusBadge.textContent = 'OFF';
    statusDetail.textContent = 'Extension is turned off globally. Flip the switch above to re-enable.';
    convertBtn.disabled = true;
    whitelistBtn.disabled = false;
    blacklistBtn.disabled = false;
  } else if (decision === 'USER_BLACKLISTED') {
    statusBadge.textContent = 'BLACKLISTED';
    statusDetail.textContent = `Blocked by your Blacklist rule (${access.matchedRule}).`;
    convertBtn.disabled = true;
    whitelistBtn.disabled = false;
    blacklistBtn.disabled = true;
  } else if (decision === 'USER_WHITELISTED') {
    statusBadge.textContent = settings.autoRunWhitelisted ? 'WHITELIST AUTO' : 'WHITELISTED';
    statusDetail.textContent = settings.autoRunWhitelisted
      ? 'Whitelisted with Auto-Run active on this site.'
      : 'Whitelisted site. Ready for 1-click conversion.';
    convertBtn.disabled = false;
    whitelistBtn.disabled = true;
    blacklistBtn.disabled = false;
  } else {
    statusBadge.textContent = 'READY';
    statusDetail.textContent = 'Click Convert This Page to adapt prose to your profile.';
    convertBtn.disabled = false;
    whitelistBtn.disabled = false;
    blacklistBtn.disabled = false;
  }

  const isConverted = Boolean(tabStatus?.converted);
  convertBtn.textContent = isConverted ? 'Restore Original Page' : 'Convert This Page';
  autoRunState.textContent = `Auto-Run: ${settings.autoRunWhitelisted ? 'ON' : 'OFF'}`;

  const engineLabel = settings.engineMode === 'local-only'
    ? `Local (${nano?.available ? 'Nano Ready' : 'Unavailable'})`
    : settings.engineMode === 'cloud-free'
      ? 'Free Gemini API'
      : nano?.available
        ? 'Auto (Nano Ready)'
        : 'Auto (Free Gemini API)';
  engineState.textContent = engineLabel;
}

async function loadPopup() {
  const res = await ext.runtime.sendMessage({ type: 'GET_STATE_FOR_TAB' });
  if (res?.ok) {
    renderState(res);
  }
}

powerSwitch.addEventListener('change', async () => {
  const res = await ext.runtime.sendMessage({ type: 'TOGGLE_POWER' });
  if (res?.ok) {
    await loadPopup();
    actionFeedback.textContent = res.settings.enabled ? 'Extension enabled.' : 'Extension turned off.';
  }
});

convertBtn.addEventListener('click', async () => {
  if (!currentState) return;
  const { settings } = currentState;

  if (settings.engineMode === 'cloud-free' && (!settings.cloudConsentAccepted || !settings.geminiApiKey)) {
    actionFeedback.textContent = 'Configure free Gemini API key & consent in Settings first.';
    ext.runtime.openOptionsPage();
    return;
  }

  convertBtn.disabled = true;
  actionFeedback.textContent = currentState.tabStatus?.converted ? 'Restoring original...' : 'Adapting webpage...';
  const res = await ext.runtime.sendMessage({ type: 'TRIGGER_CONVERT_ACTIVE' });
  if (!res?.ok) {
    actionFeedback.textContent = res?.error || 'Could not convert this tab.';
  } else {
    actionFeedback.textContent = res.action === 'restored' ? 'Original text restored.' : 'Adaptation running in page.';
  }
  await loadPopup();
});

whitelistBtn.addEventListener('click', async () => {
  const url = currentState?.tab?.url;
  if (!url) return;
  const host = extractHost(url);
  const check = validateWhitelistCandidate(host);
  if (!check.valid) {
    actionFeedback.textContent = check.reason;
    return;
  }

  const origins = patternToOriginPermissions(check.normalized);
  if (currentState.settings.autoRunWhitelisted && origins.length > 0 && ext.raw?.permissions?.request) {
    try {
      await ext.permissions.request({ origins });
    } catch {
      // Continue saving whitelist rule even if host auto-run permission is declined
    }
  }

  const res = await ext.runtime.sendMessage({ type: 'ADD_WHITELIST', pattern: check.normalized });
  actionFeedback.textContent = res?.ok ? `Whitelisted ${res.added}` : (res?.error || 'Failed to whitelist.');
  await loadPopup();
});

blacklistBtn.addEventListener('click', async () => {
  const url = currentState?.tab?.url;
  if (!url) return;
  const host = normalizeRulePattern(extractHost(url));
  const res = await ext.runtime.sendMessage({ type: 'BLACKLIST_CURRENT_TAB' });
  actionFeedback.textContent = res?.ok ? `Blacklisted ${host}` : (res?.error || 'Failed to blacklist.');
  await loadPopup();
});

openOptionsBtn.addEventListener('click', () => {
  ext.runtime.openOptionsPage();
});

openVaultBtn.addEventListener('click', () => {
  const url = ext.runtime.getURL('src/options.html#vaultSection');
  ext.tabs.create({ url });
});

loadPopup().catch(() => {
  actionFeedback.textContent = 'Unable to inspect active tab.';
});
