/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Shared Lexiweft Studio Local Folder Storage Helper (File System Access API + IndexedDB Handle Persistence)
 * Defaults folder picker to the OS Documents directory (startIn: 'documents') and automatically
 * creates/uses the "Lexiweft Studio" subfolder without hardcoding any OS usernames or paths.
 */

export const STUDIO_SUBFOLDER_NAME = 'Lexiweft Studio';
const IDB_DB_NAME = 'lexiweft_studio_fs_v1';
const IDB_STORE_NAME = 'handles';
const IDB_HANDLE_KEY = 'studio_root_dir';

/**
 * Builds a clean, collision-safe Markdown filename for a saved snippet.
 * @param {string} title
 * @returns {string}
 */
export function buildStudioMarkdownBasename(title) {
  const datePart = new Date().toISOString().slice(0, 10);
  const slug = String(title || 'adapted-article')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'adapted-article';
  return `${datePart}-${slug}.md`;
}

/**
 * Formats an adapted snippet as a portable, zero-PII Markdown document (never includes API keys).
 * @param {object} snippet
 * @returns {string}
 */
export function formatStudioSnippetMarkdown(snippet) {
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

export function supportsDirectoryPicker(win = globalThis) {
  return Boolean(win && typeof win.showDirectoryPicker === 'function');
}

function openHandleDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function loadSavedStudioDirHandle() {
  const db = await openHandleDb();
  if (!db) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readonly');
    const req = tx.objectStore(IDB_STORE_NAME).get(IDB_HANDLE_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveStudioDirHandle(handle) {
  const db = await openHandleDb();
  if (!db) return false;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    tx.objectStore(IDB_STORE_NAME).put(handle, IDB_HANDLE_KEY);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSavedStudioDirHandle() {
  const db = await openHandleDb();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    tx.objectStore(IDB_STORE_NAME).delete(IDB_HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Formats a human-readable display label for a chosen root directory handle.
 * @param {FileSystemDirectoryHandle|null} handle
 * @returns {string}
 */
export function describeStudioFolder(handle) {
  if (!handle || !handle.name) {
    return `Default: Documents / ${STUDIO_SUBFOLDER_NAME} (select Documents once on first save)`;
  }
  if (handle.name === STUDIO_SUBFOLDER_NAME) {
    return `${STUDIO_SUBFOLDER_NAME}/`;
  }
  return `${handle.name} / ${STUDIO_SUBFOLDER_NAME}/`;
}

/**
 * Opens the native OS folder picker defaulting to the user's Documents folder
 * (or the currently chosen handle when switching), creates the "Lexiweft Studio"
 * subfolder inside it, and persists the handle in IndexedDB.
 */
export async function pickStudioSaveFolder({ startIn = 'documents', win = globalThis } = {}) {
  if (!supportsDirectoryPicker(win)) {
    return { ok: false, unsupported: true, error: 'Folder picker is unavailable in this browser; using Downloads/Lexiweft Studio fallback.' };
  }
  try {
    const picked = await win.showDirectoryPicker({
      id: 'lexiweft-studio',
      mode: 'readwrite',
      startIn
    });
    const studioDir = picked.name === STUDIO_SUBFOLDER_NAME
      ? picked
      : await picked.getDirectoryHandle(STUDIO_SUBFOLDER_NAME, { create: true });
    await saveStudioDirHandle(picked);
    return {
      ok: true,
      rootHandle: picked,
      studioDirHandle: studioDir,
      label: describeStudioFolder(picked)
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return { ok: false, cancelled: true, error: 'Folder selection cancelled.' };
    }
    return { ok: false, error: err?.message || 'Could not access the selected folder.' };
  }
}

/**
 * Ensures readwrite permission on a persisted FileSystemDirectoryHandle.
 */
export async function ensureDirWritePermission(handle) {
  if (!handle) return false;
  if (typeof handle.queryPermission === 'function') {
    const current = await handle.queryPermission({ mode: 'readwrite' });
    if (current === 'granted') return true;
  }
  if (typeof handle.requestPermission === 'function') {
    const req = await handle.requestPermission({ mode: 'readwrite' });
    return req === 'granted';
  }
  return true;
}

/**
 * Writes a snippet Markdown file inside <rootHandle>/Lexiweft Studio/<YYYY-MM-DD>-<slug>.md
 * (or directly inside rootHandle if it is already named "Lexiweft Studio").
 */
export async function writeSnippetToDirectoryHandle(rootHandle, snippet) {
  const studioDir = rootHandle.name === STUDIO_SUBFOLDER_NAME
    ? rootHandle
    : await rootHandle.getDirectoryHandle(STUDIO_SUBFOLDER_NAME, { create: true });

  const baseName = buildStudioMarkdownBasename(snippet?.title);
  const markdown = formatStudioSnippetMarkdown(snippet);
  const fileHandle = await studioDir.getFileHandle(baseName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(markdown);
  await writable.close();

  return {
    ok: true,
    filename: `${describeStudioFolder(rootHandle)}${baseName}`,
    basename: baseName
  };
}
