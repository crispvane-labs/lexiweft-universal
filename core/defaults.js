/**
 * Lexiweft Universal — Shared Defaults & Free-Tier Model Configuration
 * Zero-PII shared core module.
 */

export const BRAND_NAME = 'Lexiweft — Adaptive Reader for Gemini™';
export const SHORT_NAME = 'Lexiweft';
export const APP_VERSION = '0.1.0';

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Strictly ordered free-tier Gemini & open-weight Gemma fallback chain.
 * Lowest-latency high-throughput models run first for chunked webpage adaptation.
 */
export const FREE_GEMINI_MODEL_CHAIN = Object.freeze([
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemma-4-26b-a4b-it',
  'gemma-4-31b-it'
]);

/**
 * Paid-only or billing-only models that MUST NEVER be silently invoked.
 */
export const BLOCKED_PAID_MODELS = Object.freeze([
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
  'gemini-3.1-pro-preview',
  'gemini-2.5-pro',
  'gemini-ultra',
  'gemini-omni-1.2-flash',
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-2.5-pro-preview-tts',
  'lyria-3.5',
  'models/genie-4'
]);

export const UI_PROFILE_IDS = Object.freeze([
  'auto',
  'desktop',
  'touch',
  'foldable',
  'eink',
  'xr',
  'xr-glasses',
  'handheld'
]);

export const ENGINE_MODES = Object.freeze([
  'auto',
  'local-only',
  'cloud-free'
]);

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  engineMode: 'cloud-free',
  cloudConsentAccepted: false,
  cloudConsentTimestamp: null,
  geminiApiKey: '',
  preferredModel: 'gemini-3.5-flash-lite',
  readerProfile: '',
  customInstructions: '',
  whitelist: [],
  blacklist: [],
  autoRunWhitelisted: false,
  uiProfile: 'auto',
  restoreAllOnPowerOff: true,
  showFloatingPill: true,
  maxBlocksPerPass: 36
});

export const PROFILE_STARTER_CHIPS = Object.freeze([
  {
    id: 'undergrad-plain',
    label: 'Clear Plain English (Year 12 / Undergrad)',
    text: 'Reading level: clear everyday English (Year 12 to first-year undergraduate). Language: English. Background: curious general reader with no specialist background in this topic; explain technical terms in plain words.'
  },
  {
    id: 'research-policy',
    label: 'Research & Policy Brief Lens',
    text: 'Reading level: concise professional plain English. Language: English. Background: multidisciplinary policy or technical reader outside this specialist field. Keep evidence, methodology, and citation accuracy clear without dense academic filler.'
  },
  {
    id: 'esl-bilingual',
    label: 'Bilingual Support (Simple English + Key Terms)',
    text: 'Reading level: intermediate plain English (CEFR B2). Language: English. Explain idiomatic expressions and dense academic jargon simply while keeping key technical terminology visible in parentheses.'
  },
  {
    id: 'clinical-practitioner',
    label: 'Applied Practitioner Summary',
    text: 'Reading level: practical applied brief. Language: English. Profession: allied practitioner. Focus on practical implications, sample limitations, and plain-language definitions of statistical jargon.'
  }
]);

export const INSTRUCTION_STARTER_CHIPS = Object.freeze([
  {
    id: 'bullets-jargon',
    label: 'Define jargon + keep citations',
    text: 'Preserve all dates, measurements, sample sizes, and citation markers intact. Define specialist jargon briefly in parentheses on first mention. Keep paragraphs short (2-3 sentences).'
  },
  {
    id: 'takeaways-top',
    label: 'Key takeaways + direct tone',
    text: 'Use direct, neutral, active-voice sentences without hype. At the very first block, prefix a crisp 1-sentence summary of the main finding before adapting the paragraph.'
  },
  {
    id: 'eink-study',
    label: 'Study & E-Ink skimmable style',
    text: 'Convert long winding clauses into crisp short sentences optimized for calm reading on e-paper screens. Keep numbered points clear and preserve links.'
  },
  {
    id: 'glasses-glance',
    label: 'Ultra-concise glance mode',
    text: 'Condense each paragraph to its single sharpest fact or claim in 15-25 words while keeping critical numbers and source references.'
  }
]);
