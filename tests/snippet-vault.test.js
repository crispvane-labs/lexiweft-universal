import test from 'node:test';
import assert from 'node:assert/strict';
import { createVaultStore } from '../core/snippet-vault.js';

function createMemoryAdapter() {
  const map = new Map();
  return {
    async getItem(key) { return map.has(key) ? map.get(key) : null; },
    async setItem(key, val) { map.set(key, val); },
    async removeItem(key) { map.delete(key); }
  };
}

test('Snippet Vault CRUD, search, safety URL filtering, export stripping API key, and wipe', async () => {
  const store = createVaultStore(createMemoryAdapter());

  const savedAcademic = await store.saveSnippet({
    title: 'Attention Paper Summary',
    sourceUrl: 'https://arxiv.org/html/1706.03762',
    originalText: 'Dense transformer prose.',
    adaptedText: 'Simple plain summary.',
    model: 'gemini-3.5-flash-lite',
    tags: ['AI', 'Research']
  });
  assert.equal(savedAcademic.sourceUrl, 'https://arxiv.org/html/1706.03762');

  // Hard-blocked banking URL must never be stored in snippet sourceUrl
  const savedBankUrl = await store.saveSnippet({
    title: 'Excerpt',
    sourceUrl: 'https://www.commbank.com.au/private',
    adaptedText: 'Plain text note.'
  });
  assert.equal(savedBankUrl.sourceUrl, '');

  const searchHits = await store.listSnippets('transformer');
  assert.equal(searchHits.length, 1);

  const exportedJson = await store.exportBundle({
    format: 'json',
    settings: {
      readerProfile: 'Library Studies',
      geminiApiKey: 'SECRET-KEY-MUST-NOT-EXPORT',
      whitelist: ['arxiv.org']
    }
  });
  assert.equal(exportedJson.includes('SECRET-KEY-MUST-NOT-EXPORT'), false);
  assert.ok(exportedJson.includes('Library Studies'));

  const md = await store.exportBundle({ format: 'markdown' });
  assert.ok(md.includes('## Attention Paper Summary'));

  const freshStore = createVaultStore(createMemoryAdapter());
  const imported = await freshStore.importBundle(exportedJson);
  assert.equal(imported.importedCount, 2);
  assert.equal(imported.settings.readerProfile, 'Library Studies');

  await freshStore.wipeAll();
  assert.deepEqual(await freshStore.listSnippets(), []);
});
