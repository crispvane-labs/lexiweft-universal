/**
 * PlainPage Universal — Site Access & Precedence Rules Engine
 * Precedence: Hard Safety Block > Master Power Off > User Blacklist > User Whitelist > Manual Click.
 * Zero-PII shared core module.
 */
import { evaluateUrlSafety, inspectDomRiskSignals } from './safety-guard.js';

/**
 * Normalizes a user-supplied domain, wildcard (*.example.edu), or domain/path rule.
 * Rejects empty, overly broad (*), or malformed entries.
 * @param {string} raw
 * @returns {string|null}
 */
export function normalizeRulePattern(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let value = raw.trim().toLowerCase();
  if (!value) return null;

  value = value.replace(/^https?:\/\//, '');
  value = value.split('#')[0].split('?')[0];
  value = value.replace(/\/+$/, '');

  if (!value || value === '*' || value === '*.*' || value === '/*') {
    return null;
  }

  const slashIdx = value.indexOf('/');
  const hostPart = slashIdx >= 0 ? value.slice(0, slashIdx) : value;
  const pathPart = slashIdx >= 0 ? value.slice(slashIdx) : '';

  if (!hostPart || hostPart === '*' || hostPart.includes('..') || /\s/.test(hostPart)) {
    return null;
  }

  if (hostPart.startsWith('*.')) {
    const bare = hostPart.slice(2);
    if (!bare || !bare.includes('.') || bare.includes('*')) return null;
    return `${hostPart}${pathPart}`;
  }

  if (hostPart.includes('*')) return null;
  if (!hostPart.includes('.') && hostPart !== 'localhost') return null;

  return `${hostPart}${pathPart}`;
}

/**
 * Checks if a URL matches a normalized site rule pattern.
 * Supports exact host, subdomain match, wildcard (*.edu.au), and optional path prefix.
 * @param {string} urlString
 * @param {string} rawPattern
 * @returns {boolean}
 */
export function matchesPattern(urlString, rawPattern) {
  const pattern = normalizeRulePattern(rawPattern);
  if (!pattern || !urlString) return false;

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const pathname = parsed.pathname.toLowerCase() || '/';

  const slashIdx = pattern.indexOf('/');
  const ruleHost = slashIdx >= 0 ? pattern.slice(0, slashIdx) : pattern;
  const rulePath = slashIdx >= 0 ? pattern.slice(slashIdx) : '';

  let hostMatch = false;
  if (ruleHost.startsWith('*.')) {
    const base = ruleHost.slice(2);
    hostMatch = host === base || host.endsWith(`.${base}`);
  } else {
    hostMatch = host === ruleHost || host.endsWith(`.${ruleHost}`);
  }

  if (!hostMatch) return false;
  if (!rulePath) return true;

  return pathname === rulePath || pathname.startsWith(`${rulePath}/`) || pathname.startsWith(rulePath);
}

/**
 * Converts a normalized whitelist pattern into least-privilege MV3 optional host permission patterns.
 * @param {string} rawPattern
 * @returns {string[]}
 */
export function patternToOriginPermissions(rawPattern) {
  const pattern = normalizeRulePattern(rawPattern);
  if (!pattern) return [];

  const slashIdx = pattern.indexOf('/');
  const hostPart = slashIdx >= 0 ? pattern.slice(0, slashIdx) : pattern;
  const normalizedHost = hostPart.startsWith('*.') ? hostPart : `*.${hostPart}`;
  const exactHost = hostPart.startsWith('*.') ? hostPart.slice(2) : hostPart;

  if (exactHost === 'localhost') {
    return ['http://localhost/*', 'https://localhost/*'];
  }

  return [
    `https://${exactHost}/*`,
    `https://${normalizedHost}/*`,
    `http://${exactHost}/*`,
    `http://${normalizedHost}/*`
  ];
}

/**
 * Evaluates full access status for a given URL, settings object, and optional DOM signals.
 * @param {string} urlString
 * @param {object} settings
 * @param {Document|object|null} domRiskSignals
 */
export function evaluateSiteAccess(urlString, settings = {}, domRiskSignals = null) {
  const urlSafety = evaluateUrlSafety(urlString);
  if (urlSafety.blocked) {
    return Object.freeze({
      allowed: false,
      autoRun: false,
      decision: 'HARD_BLOCK',
      safety: urlSafety,
      matchedRule: null
    });
  }

  const domSafety = inspectDomRiskSignals(domRiskSignals);
  if (domSafety.blocked) {
    return Object.freeze({
      allowed: false,
      autoRun: false,
      decision: 'HARD_BLOCK',
      safety: domSafety,
      matchedRule: null
    });
  }

  if (settings.enabled === false) {
    return Object.freeze({
      allowed: false,
      autoRun: false,
      decision: 'EXTENSION_OFF',
      safety: urlSafety,
      matchedRule: null
    });
  }

  const blacklist = Array.isArray(settings.blacklist) ? settings.blacklist : [];
  for (const rule of blacklist) {
    if (matchesPattern(urlString, rule)) {
      return Object.freeze({
        allowed: false,
        autoRun: false,
        decision: 'USER_BLACKLISTED',
        safety: urlSafety,
        matchedRule: normalizeRulePattern(rule)
      });
    }
  }

  const whitelist = Array.isArray(settings.whitelist) ? settings.whitelist : [];
  for (const rule of whitelist) {
    if (matchesPattern(urlString, rule)) {
      return Object.freeze({
        allowed: true,
        autoRun: Boolean(settings.autoRunWhitelisted),
        decision: 'USER_WHITELISTED',
        safety: urlSafety,
        matchedRule: normalizeRulePattern(rule)
      });
    }
  }

  return Object.freeze({
    allowed: true,
    autoRun: false,
    decision: 'MANUAL_ONLY',
    safety: urlSafety,
    matchedRule: null
  });
}

/**
 * Validates a candidate pattern for adding to Whitelist, blocking any Hard Safety Guard matches upfront.
 * @param {string} rawPattern
 */
export function validateWhitelistCandidate(rawPattern) {
  const normalized = normalizeRulePattern(rawPattern);
  if (!normalized) {
    return { valid: false, normalized: null, reason: 'Enter a domain or wildcard such as arxiv.org or *.edu.au.' };
  }
  const hostForCheck = normalized.startsWith('*.') ? normalized.slice(2) : normalized;
  const safety = evaluateUrlSafety(`https://${hostForCheck}`);
  if (safety.blocked) {
    return {
      valid: false,
      normalized: null,
      reason: `Cannot whitelist restricted site: ${safety.reason}`
    };
  }
  return { valid: true, normalized, reason: null };
}
