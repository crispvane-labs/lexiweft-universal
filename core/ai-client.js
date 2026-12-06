/**
 * Lexiweft Universal — Free-First Hybrid AI Client (Chrome Built-in AI + Free-Tier Gemini API BYOK)
 * Never silently invokes paid models. Sends API key strictly via x-goog-api-key header.
 * Zero-PII shared core module.
 */
import {
  BLOCKED_PAID_MODELS,
  FREE_GEMINI_MODEL_CHAIN,
  GEMINI_API_BASE
} from './defaults.js';
import { buildAdaptationPrompt, parseAdaptationResponse } from './prompt-builder.js';

const FREE_MODEL_SET = new Set(FREE_GEMINI_MODEL_CHAIN);

/**
 * Validates that a model ID is an approved free-tier model and blocks paid-only models.
 * @param {string} modelId
 * @returns {string}
 */
export function validateFreeModelId(modelId) {
  const clean = String(modelId || '').trim();
  if (!clean) return FREE_GEMINI_MODEL_CHAIN[0];
  if (BLOCKED_PAID_MODELS.some((paid) => clean.includes(paid))) {
    throw new Error(`Paid model "${clean}" is blocked by Free-First policy.`);
  }
  if (!FREE_MODEL_SET.has(clean)) {
    throw new Error(`Model "${clean}" is not in the approved free-tier model chain.`);
  }
  return clean;
}

/**
 * Builds the ordered free fallback list starting with the user's preferred free model.
 * @param {string} preferredModel
 * @returns {string[]}
 */
export function resolveFreeFallbackChain(preferredModel) {
  const validPreferred = validateFreeModelId(preferredModel || FREE_GEMINI_MODEL_CHAIN[0]);
  return [validPreferred, ...FREE_GEMINI_MODEL_CHAIN.filter((m) => m !== validPreferred)];
}

/**
 * Probes Chrome Built-in AI (Gemini Nano) availability safely without throwing.
 * @param {object} aiApis
 * @returns {Promise<{ available: boolean, status: string, apiType: 'LanguageModel'|'Rewriter'|null }>}
 */
export async function detectBuiltInAiAvailability(aiApis = globalThis) {
  try {
    if (aiApis && aiApis.LanguageModel && typeof aiApis.LanguageModel.availability === 'function') {
      const status = await aiApis.LanguageModel.availability();
      return { available: status === 'available' || status === 'readily', status, apiType: 'LanguageModel' };
    }
    if (aiApis && aiApis.Rewriter && typeof aiApis.Rewriter.availability === 'function') {
      const status = await aiApis.Rewriter.availability();
      return { available: status === 'available' || status === 'readily', status, apiType: 'Rewriter' };
    }
  } catch {
    return { available: false, status: 'unavailable', apiType: null };
  }
  return { available: false, status: 'unavailable', apiType: null };
}

const DEFAULT_CLOUD_TIMEOUT_MS = 35_000;
const DEFAULT_LOCAL_TIMEOUT_MS = 45_000;

function createLinkedTimeoutSignal(userSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;

  const onUserAbort = () => {
    controller.abort(userSignal?.reason || new Error('Aborted by user'));
  };
  if (userSignal) {
    if (userSignal.aborted) {
      onUserAbort();
    } else {
      userSignal.addEventListener('abort', onUserAbort, { once: true });
    }
  }

  const timer = timeoutMs > 0
    ? setTimeout(() => {
        timedOut = true;
        controller.abort(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`));
      }, timeoutMs)
    : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      if (userSignal) userSignal.removeEventListener('abort', onUserAbort);
    }
  };
}

/**
 * Runs adaptation locally on-device using Chrome Built-in AI (Gemini Nano).
 */
export async function adaptWithBuiltInAi({
  blocks,
  settings,
  pageMeta = {},
  signal,
  onStatus,
  timeoutMs = DEFAULT_LOCAL_TIMEOUT_MS,
  aiApis = globalThis
}) {
  const probe = await detectBuiltInAiAvailability(aiApis);
  if (!probe.available) {
    throw new Error(`On-device Gemini Nano is currently ${probe.status}.`);
  }

  if (typeof onStatus === 'function') {
    onStatus({ stage: 'requesting', model: `Gemini Nano (${probe.apiType})` });
  }

  const promptData = buildAdaptationPrompt({
    blocks,
    readerProfile: settings.readerProfile,
    customInstructions: settings.customInstructions,
    pageTitle: pageMeta.title,
    pageLang: pageMeta.lang,
    uiProfile: settings.uiProfile
  });

  const linked = createLinkedTimeoutSignal(signal, timeoutMs);
  try {
    if (probe.apiType === 'LanguageModel' && aiApis.LanguageModel) {
      const session = await aiApis.LanguageModel.create({
        initialPrompts: [{ role: 'system', content: promptData.systemInstruction }],
        signal: linked.signal
      });
      try {
        const raw = await session.prompt(promptData.userPrompt, { signal: linked.signal });
        const parsed = parseAdaptationResponse(raw, promptData.expectedIds);
        return {
          engine: 'local-nano',
          model: 'Gemini Nano (On-Device)',
          ...parsed
        };
      } finally {
        if (typeof session.destroy === 'function') {
          session.destroy();
        }
      }
    }

    if (probe.apiType === 'Rewriter' && aiApis.Rewriter) {
      const rewriter = await aiApis.Rewriter.create({
        sharedContext: `${promptData.systemInstruction}\nProfile: ${settings.readerProfile || 'Plain English'}\nInstructions: ${settings.customInstructions || 'Clear and concise'}`,
        format: 'plain-text',
        signal: linked.signal
      });
      try {
        const adaptedMap = new Map();
        for (const block of blocks) {
          if (linked.signal.aborted) {
            throw new Error(linked.didTimeout() ? 'On-device Gemini Nano timed out.' : 'Adaptation cancelled by user.');
          }
          const rewritten = await rewriter.rewrite(block.text, { signal: linked.signal });
          adaptedMap.set(String(block.id), String(rewritten || block.text).trim());
        }
        return {
          engine: 'local-nano',
          model: 'Gemini Nano Rewriter (On-Device)',
          adaptedMap,
          summaryBullets: []
        };
      } finally {
        if (typeof rewriter.destroy === 'function') {
          rewriter.destroy();
        }
      }
    }
  } catch (err) {
    if (signal?.aborted) {
      throw new Error('Adaptation cancelled by user.');
    }
    if (linked.didTimeout()) {
      throw new Error(`On-device Gemini Nano timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    throw err;
  } finally {
    linked.cleanup();
  }

  throw new Error('No supported Built-in AI session API available.');
}

function buildGeminiRestPayload(modelId, promptData) {
  const isGemma = modelId.startsWith('gemma-');
  const generationConfig = {
    temperature: 0.25,
    maxOutputTokens: 4096
  };

  if (!isGemma) {
    generationConfig.responseMimeType = 'application/json';
    if (
      modelId === 'gemini-4-hydrogen' ||
      modelId.startsWith('gemini-3.5') ||
      modelId.startsWith('gemini-3.6') ||
      modelId.startsWith('gemini-3.8')
    ) {
      generationConfig.thinkingConfig = {
        thinkingLevel: modelId.includes('flash-lite') ? 'minimal' : 'low'
      };
    }
  }

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: isGemma
              ? `${promptData.systemInstruction}\n\n${promptData.userPrompt}`
              : promptData.userPrompt
          }
        ]
      }
    ],
    generationConfig
  };

  if (!isGemma) {
    body.systemInstruction = {
      parts: [{ text: promptData.systemInstruction }]
    };
  }

  return body;
}

/**
 * Calls Free-Tier Gemini Developer API with automatic fallback across FREE_GEMINI_MODEL_CHAIN.
 * Enforces Prominent Disclosure consent and header-only API key transmission.
 */
export async function adaptWithGeminiFreeApi({
  blocks,
  settings,
  pageMeta = {},
  signal,
  onStatus,
  timeoutMs = DEFAULT_CLOUD_TIMEOUT_MS,
  fetchImpl = globalThis.fetch
}) {
  if (!settings.cloudConsentAccepted) {
    throw new Error('Cloud Gemini API Prominent Disclosure consent has not been accepted yet. Enable consent in Settings or use On-Device mode.');
  }
  const apiKey = String(settings.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('No free Google AI Studio API key configured. Add your free-tier key in Settings.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch API is unavailable in this environment.');
  }

  const promptData = buildAdaptationPrompt({
    blocks,
    readerProfile: settings.readerProfile,
    customInstructions: settings.customInstructions,
    pageTitle: pageMeta.title,
    pageLang: pageMeta.lang,
    uiProfile: settings.uiProfile
  });

  const chain = resolveFreeFallbackChain(settings.preferredModel);
  const errors = [];

  for (const modelId of chain) {
    if (signal && signal.aborted) {
      throw new Error('Adaptation cancelled by user.');
    }

    if (typeof onStatus === 'function') {
      onStatus({ stage: 'requesting', model: modelId });
    }

    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(modelId)}:generateContent`;
    const payload = buildGeminiRestPayload(modelId, promptData);
    const linked = createLinkedTimeoutSignal(signal, timeoutMs);

    let response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(payload),
        signal: linked.signal
      });
    } catch (err) {
      linked.cleanup();
      if (signal && signal.aborted) {
        throw new Error('Adaptation cancelled by user.');
      }
      if (linked.didTimeout()) {
        errors.push(`${modelId}: timed out (${Math.round(timeoutMs / 1000)}s)`);
      } else {
        errors.push(`${modelId}: network error (${err && err.message ? err.message : 'failed'})`);
      }
      continue;
    }

    if (response.status === 401 || response.status === 403) {
      linked.cleanup();
      throw new Error('Gemini API key was rejected (HTTP 401/403). Verify your free Google AI Studio key in Settings.');
    }

    if (!response.ok) {
      linked.cleanup();
      errors.push(`${modelId}: HTTP ${response.status}`);
      continue;
    }

    try {
      const json = await response.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const text = parts.map((p) => p?.text || '').join('\n').trim();
      if (!text) {
        errors.push(`${modelId}: empty candidate output`);
        continue;
      }

      const parsed = parseAdaptationResponse(text, promptData.expectedIds);
      return {
        engine: 'cloud-free',
        model: modelId,
        ...parsed
      };
    } catch (parseErr) {
      errors.push(`${modelId}: invalid response (${parseErr?.message || 'parse error'})`);
      continue;
    } finally {
      linked.cleanup();
    }
  }

  const allRateLimited = errors.length > 0 && errors.every((e) => e.includes('429') || e.includes('503'));
  if (allRateLimited) {
    throw new Error(
      'All free-tier Gemini models reached temporary rate or daily quota limits (429/503). Free daily RPD quotas reset at midnight Pacific Time. You can switch to On-Device Gemini Nano mode or try again later.'
    );
  }
  throw new Error(`Free-tier Gemini models could not complete this request (${errors.join('; ')}).`);
}

/**
 * Primary hybrid adapter: routes based on engineMode ('cloud-free' | 'auto' | 'local-only').
 */
export async function adaptBlocks({
  blocks,
  settings,
  pageMeta = {},
  signal,
  onStatus,
  timeoutMs,
  fetchImpl = globalThis.fetch,
  aiApis = globalThis
}) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { engine: 'none', model: 'none', adaptedMap: new Map(), summaryBullets: [] };
  }

  const mode = settings.engineMode || 'cloud-free';

  if (mode === 'local-only') {
    return adaptWithBuiltInAi({ blocks, settings, pageMeta, signal, onStatus, timeoutMs, aiApis });
  }

  if (mode === 'auto') {
    const probe = await detectBuiltInAiAvailability(aiApis);
    if (probe.available) {
      try {
        return await adaptWithBuiltInAi({ blocks, settings, pageMeta, signal, onStatus, timeoutMs, aiApis });
      } catch (nanoErr) {
        if (signal?.aborted) {
          throw new Error('Adaptation cancelled by user.');
        }
        if (!settings.cloudConsentAccepted || !settings.geminiApiKey) {
          throw new Error(
            `On-device Gemini Nano failed (${nanoErr?.message || 'unknown error'}) and Free Gemini Cloud mode is not configured.`
          );
        }
      }
    }
  }

  return adaptWithGeminiFreeApi({ blocks, settings, pageMeta, signal, onStatus, timeoutMs, fetchImpl });
}

/**
 * Verifies free-tier Gemini API connectivity without storing or logging the key.
 */
export async function testGeminiFreeConnection({ apiKey, preferredModel, fetchImpl = globalThis.fetch }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    return { ok: false, message: 'Enter a free Google AI Studio API key first.' };
  }
  const model = validateFreeModelId(preferredModel || FREE_GEMINI_MODEL_CHAIN[0]);
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
        generationConfig: { maxOutputTokens: 16 }
      })
    });
    if (res.ok) {
      return { ok: true, message: `Connected cleanly to free-tier ${model}.` };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: 'Key rejected (HTTP 401/403). Check your Google AI Studio key.' };
    }
    return { ok: false, message: `Free-tier endpoint returned HTTP ${res.status} on ${model}.` };
  } catch (err) {
    return { ok: false, message: `Connection failed: ${err?.message || 'network error'}` };
  }
}
