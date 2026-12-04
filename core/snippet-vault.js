/**
 * Lexiweft Universal — Offline-First Lexiweft Studio Snippet Library
 * Storage-adapter-agnostic store. Never exports API keys.
 * Zero-PII shared core module.
 */
import { evaluateUrlSafety } from './safety-guard.js';

export const VAULT_STORAGE_KEY = 'lexiweft_snippet_vault_v1';
export const VAULT_SCHEMA_VERSION = 1;

function generateId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `snip_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Creates a normalized snippet record with optional URL safety filtering.
 */
export function createSnippetRecord({
  id,
  title = '',
  sourceUrl = '',
  originalText = '',
  adaptedText = '',
  model = '',
  tags = [],
  createdAt
}) {
  let cleanSourceUrl = '';
  if (sourceUrl && typeof sourceUrl === 'string') {
    const safety = evaluateUrlSafety(sourceUrl);
    if (!safety.blocked) {
      cleanSourceUrl = sourceUrl.trim().slice(0, 500);
    }
  }

  return {
    id: id || generateId(),
    title: String(title || 'Adapted Excerpt').trim().slice(0, 180),
    sourceUrl: cleanSourceUrl,
    originalText: String(originalText || '').trim().slice(0, 12000),
    adaptedText: String(adaptedText || '').trim().slice(0, 12000),
    model: String(model || 'local').trim().slice(0, 80),
    tags: Array.isArray(tags)
      ? Array.from(new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))).slice(0, 10)
      : [],
    createdAt: createdAt || new Date().toISOString()
  };
}

/**
 * Storage-adapter-agnostic Universal Snippet Vault controller.
 * Adapter contract: async getItem(key), async setItem(key, val), async removeItem(key).
 */
export function createVaultStore(adapter) {
  async function loadAll() {
    const raw = await adapter.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  }

  async function persistAll(items) {
    await adapter.setItem(VAULT_STORAGE_KEY, items);
  }

  return {
    async listSnippets(query = '') {
      const all = await loadAll();
      const q = String(query || '').trim().toLowerCase();
      if (!q) return all;
      return all.filter((item) =>
        (item.title || '').toLowerCase().includes(q) ||
        (item.adaptedText || '').toLowerCase().includes(q) ||
        (item.originalText || '').toLowerCase().includes(q) ||
        (Array.isArray(item.tags) && item.tags.some((t) => t.includes(q)))
      );
    },

    async saveSnippet(input) {
      const record = createSnippetRecord(input);
      if (!record.adaptedText && !record.originalText) {
        throw new Error('Cannot save an empty snippet.');
      }
      const all = await loadAll();
      const next = [record, ...all.filter((x) => x.id !== record.id)].slice(0, 500);
      await persistAll(next);
      return record;
    },

    async deleteSnippet(id) {
      const all = await loadAll();
      const next = all.filter((x) => x.id !== id);
      await persistAll(next);
      return next.length !== all.length;
    },

    async exportBundle({ format = 'json', settings = null } = {}) {
      const snippets = await loadAll();
      // Never export API keys or sensitive consent tokens
      const safeSettings = settings
        ? {
            readerProfile: String(settings.readerProfile || ''),
            customInstructions: String(settings.customInstructions || ''),
            whitelist: Array.isArray(settings.whitelist) ? settings.whitelist : [],
            blacklist: Array.isArray(settings.blacklist) ? settings.blacklist : [],
            autoRunWhitelisted: Boolean(settings.autoRunWhitelisted),
            uiProfile: String(settings.uiProfile || 'auto'),
            engineMode: String(settings.engineMode || 'auto')
          }
        : undefined;

      if (format === 'markdown') {
        const lines = ['# Lexiweft Studio — Saved Snippets', ''];
        for (const s of snippets) {
          lines.push(`## ${s.title}`);
          if (s.sourceUrl) lines.push(`- Source: ${s.sourceUrl}`);
          lines.push(`- Adapted (${s.model}) on ${s.createdAt}`);
          if (s.tags.length > 0) lines.push(`- Tags: ${s.tags.join(', ')}`);
          lines.push('', s.adaptedText, '');
          if (s.originalText) {
            lines.push('**Original:**', '', `> ${s.originalText.replace(/\n+/g, '\n> ')}`, '');
          }
          lines.push('---', '');
        }
        return lines.join('\n');
      }

      return JSON.stringify(
        {
          schemaVersion: VAULT_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          snippets,
          ...(safeSettings ? { settings: safeSettings } : {})
        },
        null,
        2
      );
    },

    async importBundle(jsonString) {
      const parsed = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.snippets)) {
        throw new Error('Invalid Snippet Vault bundle format.');
      }
      const existing = await loadAll();
      const map = new Map(existing.map((s) => [s.id, s]));
      let added = 0;

      for (const raw of parsed.snippets) {
        if (!raw || typeof raw !== 'object') continue;
        const clean = createSnippetRecord(raw);
        if (!clean.adaptedText && !clean.originalText) continue;
        if (!map.has(clean.id)) added += 1;
        map.set(clean.id, clean);
      }

      const merged = Array.from(map.values())
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 500);
      await persistAll(merged);

      // Explicitly ignore any geminiApiKey in imported bundles
      const importedSettings = parsed.settings && typeof parsed.settings === 'object'
        ? {
            readerProfile: typeof parsed.settings.readerProfile === 'string' ? parsed.settings.readerProfile : undefined,
            customInstructions: typeof parsed.settings.customInstructions === 'string' ? parsed.settings.customInstructions : undefined,
            whitelist: Array.isArray(parsed.settings.whitelist) ? parsed.settings.whitelist : undefined,
            blacklist: Array.isArray(parsed.settings.blacklist) ? parsed.settings.blacklist : undefined,
            autoRunWhitelisted: typeof parsed.settings.autoRunWhitelisted === 'boolean' ? parsed.settings.autoRunWhitelisted : undefined,
            uiProfile: typeof parsed.settings.uiProfile === 'string' ? parsed.settings.uiProfile : undefined
          }
        : null;

      return { importedCount: added, totalCount: merged.length, settings: importedSettings };
    },

    async wipeAll() {
      await adapter.removeItem(VAULT_STORAGE_KEY);
    }
  };
}

/**
 * Adapter backed by browser/chrome extension local storage.
 */
export function createExtensionStorageAdapter(storageArea) {
  return {
    async getItem(key) {
      const res = await storageArea.get(key);
      return res ? res[key] : null;
    },
    async setItem(key, val) {
      await storageArea.set({ [key]: val });
    },
    async removeItem(key) {
      await storageArea.remove(key);
    }
  };
}

/**
 * Adapter backed by Web localStorage (fallback for static PWA/WebView).
 */
export function createWebLocalAdapter(storage = globalThis.localStorage) {
  return {
    async getItem(key) {
      const val = storage.getItem(key);
      return val ? JSON.parse(val) : null;
    },
    async setItem(key, val) {
      storage.setItem(key, JSON.stringify(val));
    },
    async removeItem(key) {
      storage.removeItem(key);
    }
  };
}
