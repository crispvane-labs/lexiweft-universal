/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Cloud-Adapted New-Tab Reader Controller
 * Fetches volatile job snapshot from background, runs cloud adaptation directly without
 * mutating the source webpage, and renders safe textContent-only DOM nodes.
 */
import { ext } from './browser-adapter.js';
import { adaptBlocks } from '../core/ai-client.js';
import { buildSafeNodesFromTokens, sanitizeHref } from '../core/dom-extractor.js';
import { getProfileTokens } from '../core/platform-profiles.js';
import {
  describeStudioFolder,
  ensureDirWritePermission,
  loadSavedStudioDirHandle,
  pickStudioSaveFolder,
  STUDIO_SUBFOLDER_NAME,
  supportsDirectoryPicker,
  writeSnippetToDirectoryHandle
} from './studio-fs.js';

const els = {
  modelBadge: document.getElementById('modelBadge'),
  articleTitle: document.getElementById('articleTitle'),
  sourceUrlLink: document.getElementById('sourceUrlLink'),
  copyUrlBtn: document.getElementById('copyUrlBtn'),
  cancelRetryBtn: document.getElementById('cancelRetryBtn'),
  saveSnippetBtn: document.getElementById('saveSnippetBtn'),
  openStudioFolderBtn: document.getElementById('openStudioFolderBtn'),
  copyTextBtn: document.getElementById('copyTextBtn'),
  printBtn: document.getElementById('printBtn'),
  openSettingsBtn: document.getElementById('openSettingsBtn'),
  statusBanner: document.getElementById('statusBanner'),
  statusText: document.getElementById('statusText'),
  progressMeta: document.getElementById('progressMeta'),
  summaryCard: document.getElementById('summaryCard'),
  summaryList: document.getElementById('summaryList'),
  articleBody: document.getElementById('articleBody')
};

let currentJob = null;
let currentSettings = null;
let activeController = null;
let isRunning = false;
let lastModelUsed = '';
let adaptedSectionsText = [];

function setStatus(message, { isError = false, progress = '' } = {}) {
  els.statusText.textContent = message;
  els.progressMeta.textContent = progress;
  els.statusBanner.classList.toggle('error', isError);
}

function renderSummaryBullets(bullets) {
  if (!Array.isArray(bullets) || bullets.length === 0) return;
  els.summaryList.replaceChildren();
  for (const item of bullets) {
    const li = document.createElement('li');
    li.textContent = item;
    els.summaryList.appendChild(li);
  }
  els.summaryCard.classList.remove('hidden');
}

function appendAdaptedBlock(blockMeta, adaptedText) {
  const allowedTags = new Set(['p', 'h2', 'h3', 'h4', 'blockquote', 'li']);
  const tag = allowedTags.has(blockMeta?.tag) ? blockMeta.tag : 'p';
  const el = document.createElement(tag === 'li' ? 'p' : tag);
  const safeNodes = buildSafeNodesFromTokens(adaptedText, blockMeta?.linkMap || [], document);
  el.append(...safeNodes);
  els.articleBody.appendChild(el);
  adaptedSectionsText.push(el.textContent || adaptedText);
}

async function runCloudConversion() {
  if (!currentJob || !currentSettings) return;
  if (activeController) {
    activeController.abort();
  }

  const controller = new AbortController();
  activeController = controller;
  isRunning = true;
  adaptedSectionsText = [];
  els.articleBody.replaceChildren();
  els.summaryCard.classList.add('hidden');
  els.cancelRetryBtn.textContent = 'Cancel';
  els.saveSnippetBtn.disabled = true;
  els.copyTextBtn.disabled = true;
  els.printBtn.disabled = true;

  const blockLookup = new Map((currentJob.blocks || []).map((b) => [b.id, b]));
  const chunks = Array.isArray(currentJob.chunks) ? currentJob.chunks : [];
  let summaryBullets = [];

  try {
    for (let i = 0; i < chunks.length; i += 1) {
      if (controller.signal.aborted) {
        throw new Error('Adaptation cancelled by user.');
      }

      setStatus(`Converting section ${i + 1} of ${chunks.length} in the cloud...`, {
        progress: `${i + 1} / ${chunks.length}`
      });

      const result = await adaptBlocks({
        blocks: chunks[i],
        settings: currentSettings,
        pageMeta: currentJob.pageMeta || {},
        signal: controller.signal,
        onStatus: (st) => {
          els.modelBadge.textContent = st.model;
          setStatus(`Using ${st.model} for section ${i + 1} of ${chunks.length}...`, {
            progress: `${i + 1} / ${chunks.length}`
          });
        }
      });

      lastModelUsed = result.model || lastModelUsed || 'cloud-free';
      els.modelBadge.textContent = `AI Adapted · ${lastModelUsed}`;

      if (summaryBullets.length === 0 && result.summaryBullets?.length > 0) {
        summaryBullets = result.summaryBullets;
        renderSummaryBullets(summaryBullets);
      }

      for (const block of chunks[i]) {
        const adaptedText = result.adaptedMap.get(block.id);
        if (adaptedText) {
          appendAdaptedBlock(blockLookup.get(block.id) || block, adaptedText);
        }
      }
    }

    isRunning = false;
    activeController = null;
    els.cancelRetryBtn.textContent = 'Re-Convert';
    const hasOutput = adaptedSectionsText.length > 0;
    els.saveSnippetBtn.disabled = !hasOutput;
    els.copyTextBtn.disabled = !hasOutput;
    els.printBtn.disabled = !hasOutput;
    setStatus(
      hasOutput
        ? `Completed cloud conversion (${adaptedSectionsText.length} blocks via ${lastModelUsed}). Original tab left untouched.`
        : 'Conversion finished with no adapted text returned.',
      { isError: !hasOutput, progress: `${chunks.length} / ${chunks.length}` }
    );
  } catch (err) {
    isRunning = false;
    activeController = null;
    els.cancelRetryBtn.textContent = 'Retry';
    const hasPartial = adaptedSectionsText.length > 0;
    els.saveSnippetBtn.disabled = !hasPartial;
    els.copyTextBtn.disabled = !hasPartial;
    els.printBtn.disabled = !hasPartial;
    if (!hasPartial) {
      const p = document.createElement('p');
      p.className = 'placeholder';
      p.textContent = 'No adapted text yet. Check your free Google AI Studio API key & consent in Settings, then click Retry.';
      els.articleBody.replaceChildren(p);
    }
    setStatus(err?.message || 'Cloud conversion failed.', { isError: true });
  }
}

els.copyUrlBtn.addEventListener('click', async () => {
  const url = currentJob?.pageMeta?.url || '';
  if (!url) return;
  try {
    await navigator.clipboard?.writeText(url);
    els.copyUrlBtn.textContent = 'Copied';
    setTimeout(() => { els.copyUrlBtn.textContent = 'Copy URL'; }, 1400);
  } catch {
    setStatus('Clipboard access unavailable in this context.', { isError: true });
  }
});

els.cancelRetryBtn.addEventListener('click', () => {
  if (isRunning && activeController) {
    activeController.abort();
    setStatus('Cancelling cloud conversion...', { isError: false });
    return;
  }
  runCloudConversion();
});

els.saveSnippetBtn.addEventListener('click', async () => {
  if (!currentJob || adaptedSectionsText.length === 0) return;
  els.saveSnippetBtn.textContent = 'Saving...';

  const originalText = (currentJob.blocks || [])
    .slice(0, 6)
    .map((b) => b.plainOriginalText || b.text)
    .join('\n\n');
  const payload = {
    title: currentJob.pageMeta?.title || 'Adapted Article',
    sourceUrl: currentJob.pageMeta?.url || '',
    originalText,
    adaptedText: adaptedSectionsText.join('\n\n'),
    model: lastModelUsed || 'cloud-free',
    tags: ['web', 'new-tab']
  };

  let wroteToCustomFolder = false;
  let savedFilename = '';

  if (supportsDirectoryPicker()) {
    try {
      let dirHandle = await loadSavedStudioDirHandle();
      if (!dirHandle) {
        const picked = await pickStudioSaveFolder({ startIn: 'documents' });
        if (picked.ok) {
          dirHandle = picked.rootHandle;
        }
      }
      if (dirHandle && (await ensureDirWritePermission(dirHandle))) {
        const written = await writeSnippetToDirectoryHandle(dirHandle, payload);
        if (written.ok) {
          wroteToCustomFolder = true;
          savedFilename = written.filename;
        }
      }
    } catch {
      wroteToCustomFolder = false;
    }
  }

  if (!wroteToCustomFolder && ext.raw?.permissions?.request) {
    try {
      await ext.permissions.request({ permissions: ['downloads'] });
    } catch {
      // Optional permission; vault storage still succeeds without downloads access
    }
  }

  const res = await ext.runtime.sendMessage({
    type: 'SAVE_SNIPPET',
    saveFile: !wroteToCustomFolder,
    payload
  });

  if (wroteToCustomFolder) {
    els.saveSnippetBtn.textContent = 'Saved to Studio Folder';
    setStatus(`Saved Markdown to ${savedFilename}`, { isError: false });
  } else if (res?.ok && res?.fileExport?.ok) {
    els.saveSnippetBtn.textContent = 'Saved to Studio & Downloads';
    setStatus(`Saved Markdown to Downloads / ${res.fileExport.filename}`, { isError: false });
  } else {
    els.saveSnippetBtn.textContent = res?.ok ? 'Saved' : 'Save Error';
  }
  setTimeout(() => { els.saveSnippetBtn.textContent = 'Save to Lexiweft Studio'; }, 2000);
});

els.openStudioFolderBtn.addEventListener('click', async () => {
  const existing = await loadSavedStudioDirHandle().catch(() => null);
  if (existing && supportsDirectoryPicker()) {
    const studioSub = existing.name === STUDIO_SUBFOLDER_NAME
      ? existing
      : await existing.getDirectoryHandle(STUDIO_SUBFOLDER_NAME, { create: true }).catch(() => existing);
    try {
      await globalThis.showDirectoryPicker({
        id: 'lexiweft-studio-browse',
        mode: 'read',
        startIn: studioSub || existing
      });
    } catch {
      // User dismissed the Finder folder sheet after viewing files
    }
    setStatus(`Viewing ${describeStudioFolder(existing)} in Finder sheet.`, { isError: false });
    return;
  }

  if (ext.raw?.permissions?.request) {
    try {
      const granted = await ext.permissions.request({ permissions: ['downloads'] });
      if (!granted) {
        setStatus('Downloads permission is required to open the Lexiweft Studio Finder folder.', { isError: true });
        return;
      }
    } catch {
      // Proceed if browser manages downloads permission automatically
    }
  }

  const res = await ext.runtime.sendMessage({ type: 'OPEN_STUDIO_FOLDER' });
  if (res?.ok) {
    setStatus(
      res.mode === 'default-folder'
        ? 'Opened Downloads in Finder. Save a converted article first to create the "Lexiweft Studio" subfolder.'
        : 'Opened the Lexiweft Studio folder in Finder.',
      { isError: false }
    );
  } else {
    setStatus(res?.error || 'Could not open the Lexiweft Studio folder.', { isError: true });
  }
});

els.copyTextBtn.addEventListener('click', async () => {
  if (adaptedSectionsText.length === 0) return;
  try {
    await navigator.clipboard?.writeText(adaptedSectionsText.join('\n\n'));
    els.copyTextBtn.textContent = 'Copied';
    setTimeout(() => { els.copyTextBtn.textContent = 'Copy Text'; }, 1400);
  } catch {
    // Ignore clipboard rejection
  }
});

els.printBtn.addEventListener('click', () => {
  globalThis.print?.();
});

els.openSettingsBtn.addEventListener('click', () => {
  ext.runtime.openOptionsPage();
});

async function initReader() {
  const params = new URLSearchParams(globalThis.location.search);
  const jobId = params.get('job');
  if (!jobId) {
    els.articleTitle.textContent = 'No webpage selected';
    setStatus('Click the Lexiweft toolbar button on any article tab to open a cloud-adapted view.', { isError: true });
    els.cancelRetryBtn.disabled = true;
    return;
  }

  const res = await ext.runtime.sendMessage({ type: 'GET_READER_JOB', jobId });
  if (!res?.ok || !res.job) {
    els.articleTitle.textContent = 'Reader session expired';
    setStatus(res?.error || 'This temporary reader snapshot expired. Click Convert again on the original webpage tab.', { isError: true });
    els.cancelRetryBtn.disabled = true;
    return;
  }

  currentJob = res.job;
  currentSettings = res.settings;

  const tokens = getProfileTokens(currentSettings?.uiProfile || 'auto', globalThis);
  document.documentElement.setAttribute('data-ui-profile', tokens.id);

  const pageTitle = currentJob.pageMeta?.title || 'Adapted Webpage';
  const sourceUrl = currentJob.pageMeta?.url || '';
  const safeHref = sanitizeHref(sourceUrl);

  document.title = `${pageTitle} — Lexiweft Reader`;
  els.articleTitle.textContent = pageTitle;
  els.sourceUrlLink.textContent = sourceUrl || 'Unknown URL';
  if (safeHref) {
    els.sourceUrlLink.setAttribute('href', safeHref);
  } else {
    els.sourceUrlLink.removeAttribute('href');
  }

  // Best-effort clipboard copy of the website address (falls back silently if browser requires click)
  if (sourceUrl && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(sourceUrl).catch(() => {});
  }

  await runCloudConversion();
}

initReader().catch((err) => {
  setStatus(err?.message || 'Unable to initialize Lexiweft Reader tab.', { isError: true });
});
