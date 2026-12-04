import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRulePattern,
  matchesPattern,
  patternToOriginPermissions,
  evaluateSiteAccess,
  validateWhitelistCandidate
} from '../core/site-rules.js';

test('normalizeRulePattern handles URLs, wildcards, and rejects overly broad patterns', () => {
  assert.equal(normalizeRulePattern('https://ArXiv.org/html/'), 'arxiv.org/html');
  assert.equal(normalizeRulePattern('*.edu.au'), '*.edu.au');
  assert.equal(normalizeRulePattern('*'), null);
  assert.equal(normalizeRulePattern('*.*'), null);
  assert.equal(normalizeRulePattern('   '), null);
});

test('matchesPattern matches subdomains, wildcards, and path prefixes accurately', () => {
  assert.equal(matchesPattern('https://www.nature.com/articles/s41586', 'nature.com'), true);
  assert.equal(matchesPattern('https://library.example.edu.au/search', '*.edu.au'), true);
  assert.equal(matchesPattern('https://arxiv.org/html/2405.001', 'arxiv.org/html'), true);
  assert.equal(matchesPattern('https://arxiv.org/abs/2405.001', 'arxiv.org/html'), false);
});

test('Blacklist overrides Whitelist and Master Power Off disables auto-run and execution', () => {
  const settings = {
    enabled: true,
    whitelist: ['*.edu.au', 'arxiv.org'],
    blacklist: ['portal.example.edu.au'],
    autoRunWhitelisted: true
  };

  const blacklisted = evaluateSiteAccess('https://portal.example.edu.au/dashboard', settings);
  assert.equal(blacklisted.allowed, false);
  assert.equal(blacklisted.autoRun, false);
  assert.equal(blacklisted.decision, 'USER_BLACKLISTED');

  const whitelisted = evaluateSiteAccess('https://research.example.edu.au/paper', settings);
  assert.equal(whitelisted.allowed, true);
  assert.equal(whitelisted.autoRun, true);
  assert.equal(whitelisted.decision, 'USER_WHITELISTED');

  const powerOff = evaluateSiteAccess('https://research.example.edu.au/paper', { ...settings, enabled: false });
  assert.equal(powerOff.allowed, false);
  assert.equal(powerOff.autoRun, false);
  assert.equal(powerOff.decision, 'EXTENSION_OFF');
});

test('patternToOriginPermissions and validateWhitelistCandidate enforce least privilege & safety', () => {
  const origins = patternToOriginPermissions('arxiv.org/html');
  assert.deepEqual(origins, [
    'https://arxiv.org/*',
    'https://*.arxiv.org/*',
    'http://arxiv.org/*',
    'http://*.arxiv.org/*'
  ]);

  assert.equal(validateWhitelistCandidate('commbank.com.au').valid, false);
  assert.equal(validateWhitelistCandidate('arxiv.org').valid, true);
});
