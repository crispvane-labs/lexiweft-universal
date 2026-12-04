/**
 * PlainPage Universal — Cross-Platform Display & Accessibility Profiles
 * Adapts spacing, contrast, animations, target sizes, and conciseness across 18+ targets.
 * Zero-PII shared core module.
 */

export const PLATFORM_PROFILES = Object.freeze({
  desktop: {
    id: 'desktop',
    label: 'Desktop (macOS / Windows / Linux / BSD / ChromeOS / GoogleBook)',
    minTargetPx: 36,
    reducedMotion: false,
    highContrastMono: false,
    glanceMode: false,
    dualPaneHint: false
  },
  touch: {
    id: 'touch',
    label: 'Touch & Tablet (iOS / iPadOS / Android / Fire OS / HarmonyOS)',
    minTargetPx: 44,
    reducedMotion: false,
    highContrastMono: false,
    glanceMode: false,
    dualPaneHint: false
  },
  foldable: {
    id: 'foldable',
    label: 'Foldable Dual-Pane (Original + Adapted Split)',
    minTargetPx: 44,
    reducedMotion: false,
    highContrastMono: false,
    glanceMode: false,
    dualPaneHint: true
  },
  eink: {
    id: 'eink',
    label: 'E-Ink Monochrome (Boox / Bigme — 0ms transitions, high contrast)',
    minTargetPx: 48,
    reducedMotion: true,
    highContrastMono: true,
    glanceMode: false,
    dualPaneHint: false
  },
  xr: {
    id: 'xr',
    label: 'Spatial Headset (Apple visionOS / Android XR Headsets)',
    minTargetPx: 52,
    reducedMotion: false,
    highContrastMono: false,
    glanceMode: false,
    dualPaneHint: true
  },
  'xr-glasses': {
    id: 'xr-glasses',
    label: 'Smart Glasses Glance Mode (Ultra-concise 2–3 bullets)',
    minTargetPx: 56,
    reducedMotion: true,
    highContrastMono: true,
    glanceMode: true,
    dualPaneHint: false
  },
  handheld: {
    id: 'handheld',
    label: 'Gaming Handheld (SteamOS / Steam Deck / Bazzite — D-Pad focus)',
    minTargetPx: 44,
    reducedMotion: false,
    highContrastMono: false,
    glanceMode: false,
    dualPaneHint: false
  }
});

/**
 * Auto-detects the best platform profile from runtime navigator/screen cues.
 * @param {object} env
 * @returns {string}
 */
export function detectPlatformProfile(env = globalThis) {
  const nav = env.navigator || {};
  const ua = String(nav.userAgent || '').toLowerCase();
  const maxTouchPoints = Number(nav.maxTouchPoints || 0);
  const width = Number(env.innerWidth || env.screen?.width || 1280);
  const height = Number(env.innerHeight || env.screen?.height || 800);

  if (ua.includes('boox') || ua.includes('bigme') || ua.includes('onyx') || ua.includes('eink')) {
    return 'eink';
  }
  if (ua.includes('visionos') || ua.includes('xros') || ua.includes('android xr')) {
    return 'xr';
  }
  if (ua.includes('steamos') || ua.includes('steam deck') || (width === 1280 && height === 800 && ua.includes('linux'))) {
    return 'handheld';
  }
  if (typeof env.matchMedia === 'function') {
    try {
      if (env.matchMedia('(horizontal-viewport-segments: 2)').matches) {
        return 'foldable';
      }
      if (env.matchMedia('(update: slow)').matches || env.matchMedia('(monochrome)').matches) {
        return 'eink';
      }
    } catch {
      // Ignore unsupported media queries
    }
  }
  if (maxTouchPoints > 0 && width <= 1024) {
    return 'touch';
  }
  return 'desktop';
}

/**
 * Returns resolved profile tokens for 'auto' or an explicit profile ID.
 * @param {string} preferredId
 * @param {object} env
 */
export function getProfileTokens(preferredId = 'auto', env = globalThis) {
  const resolvedId = preferredId && preferredId !== 'auto' && PLATFORM_PROFILES[preferredId]
    ? preferredId
    : detectPlatformProfile(env);
  return PLATFORM_PROFILES[resolvedId] || PLATFORM_PROFILES.desktop;
}
