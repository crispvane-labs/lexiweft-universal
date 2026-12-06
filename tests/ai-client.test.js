import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateFreeModelId,
  adaptBlocks,
  adaptWithGeminiFreeApi
} from '../core/ai-client.js';

test('validateFreeModelId enforces Free-First policy and rejects paid-only models', () => {
  assert.equal(validateFreeModelId('gemini-3.5-flash-lite'), 'gemini-3.5-flash-lite');
  assert.throws(() => validateFreeModelId('gemini-4-neon'), /Paid model/);
  assert.throws(() => validateFreeModelId('gemini-4-carbon'), /Paid model/);
  assert.throws(() => validateFreeModelId('gemini-4-argon'), /Paid model/);
  for (const paidMedia of ['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-pro-preview-tts']) {
    assert.throws(() => validateFreeModelId(paidMedia), /Paid model/);
  }
});

test('adaptWithGeminiFreeApi enforces Prominent Disclosure consent before any network call', async () => {
  let fetched = false;
  await assert.rejects(
    () =>
      adaptWithGeminiFreeApi({
        blocks: [{ id: 'b0', text: 'Sample academic paragraph.' }],
        settings: { cloudConsentAccepted: false, geminiApiKey: 'demo-key' },
        fetchImpl: async () => {
          fetched = true;
          throw new Error('Should not fetch');
        }
      }),
    /Prominent Disclosure consent/
  );
  assert.equal(fetched, false);
});

test('adaptWithGeminiFreeApi sends API key via header only and falls back across free chain on 429/503', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (calls.length === 1) {
      return { status: 429, ok: false, json: async () => ({}) };
    }
    if (calls.length === 2) {
      return { status: 503, ok: false, json: async () => ({}) };
    }
    return {
      status: 200,
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"blocks":[{"id":"b0","text":"Adapted text."}]}' }] } }]
      })
    };
  };

  const result = await adaptWithGeminiFreeApi({
    blocks: [{ id: 'b0', text: 'Dense academic prose.' }],
    settings: {
      cloudConsentAccepted: true,
      geminiApiKey: 'test-free-key',
      preferredModel: 'gemini-3.5-flash-lite'
    },
    fetchImpl: mockFetch
  });

  assert.equal(calls.length, 3);
  assert.equal(calls[0].url.includes('test-free-key'), false);
  assert.equal(calls[0].headers['x-goog-api-key'], 'test-free-key');
  assert.equal(result.model, 'gemini-4-hydrogen');
  assert.equal(result.adaptedMap.get('b0'), 'Adapted text.');
});

test('adaptWithGeminiFreeApi strips thinkingConfig when falling back to gemma-4 models', async () => {
  const payloads = [];
  const mockFetch = async (url, init) => {
    payloads.push({ url, body: JSON.parse(init.body) });
    if (url.includes('gemma-4-26b-a4b-it')) {
      return {
        status: 200,
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '{"blocks":[{"id":"b0","text":"Gemma output."}]}' }] } }]
        })
      };
    }
    return { status: 429, ok: false, json: async () => ({}) };
  };

  const result = await adaptWithGeminiFreeApi({
    blocks: [{ id: 'b0', text: 'Original.' }],
    settings: { cloudConsentAccepted: true, geminiApiKey: 'k' },
    fetchImpl: mockFetch
  });

  assert.equal(result.model, 'gemma-4-26b-a4b-it');
  const gemmaCall = payloads[payloads.length - 1];
  assert.equal(gemmaCall.body.generationConfig.thinkingConfig, undefined);
  assert.equal(gemmaCall.body.systemInstruction, undefined);
});

test('adaptBlocks prefers on-device Gemini Nano in auto mode when available', async () => {
  let destroyed = false;
  const mockAi = {
    LanguageModel: {
      availability: async () => 'available',
      create: async () => ({
        prompt: async () => '{"blocks":[{"id":"b0","text":"Local Nano result."}]}',
        destroy: () => { destroyed = true; }
      })
    }
  };

  const result = await adaptBlocks({
    blocks: [{ id: 'b0', text: 'Dense sentence.' }],
    settings: { engineMode: 'auto' },
    aiApis: mockAi
  });

  assert.equal(result.engine, 'local-nano');
  assert.equal(result.adaptedMap.get('b0'), 'Local Nano result.');
  assert.equal(destroyed, true);
});

test('adaptWithGeminiFreeApi falls back cleanly on malformed JSON and per-request timeout', async () => {
  let attempt = 0;
  const mockFetch = async (_url, init) => {
    attempt += 1;
    if (attempt === 1) {
      // Simulate hung first model that respects AbortSignal timeout
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new Error('Aborted due to timeout')), { once: true });
      });
    }
    if (attempt === 2) {
      // Simulate malformed non-JSON text from second model
      return {
        status: 200,
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Not valid JSON at all' }] } }]
        })
      };
    }
    return {
      status: 200,
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"blocks":[{"id":"b0","text":"Recovered on model 3."}]}' }] } }]
      })
    };
  };

  const result = await adaptWithGeminiFreeApi({
    blocks: [{ id: 'b0', text: 'Dense sentence.' }],
    settings: { cloudConsentAccepted: true, geminiApiKey: 'test-key', preferredModel: 'gemini-3.5-flash-lite' },
    timeoutMs: 25,
    fetchImpl: mockFetch
  });

  assert.equal(attempt, 3);
  assert.equal(result.model, 'gemini-4-hydrogen');
  assert.equal(result.adaptedMap.get('b0'), 'Recovered on model 3.');
});

test('adaptBlocks respects user abort without falling through to cloud API', async () => {
  let cloudCalled = false;
  const controller = new AbortController();
  const mockAi = {
    LanguageModel: {
      availability: async () => 'available',
      create: async () => ({
        prompt: async () => {
          controller.abort();
          throw new Error('Aborted');
        },
        destroy: () => {}
      })
    }
  };

  await assert.rejects(
    () =>
      adaptBlocks({
        blocks: [{ id: 'b0', text: 'Dense sentence.' }],
        settings: { engineMode: 'auto', cloudConsentAccepted: true, geminiApiKey: 'k' },
        signal: controller.signal,
        aiApis: mockAi,
        fetchImpl: async () => {
          cloudCalled = true;
          throw new Error('Should not call cloud after user cancel');
        }
      }),
    /cancelled by user/
  );
  assert.equal(cloudCalled, false);
});
