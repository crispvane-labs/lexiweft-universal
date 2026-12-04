import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateUrlSafety, inspectDomRiskSignals, sha256Hex } from '../core/safety-guard.js';
import { evaluateSiteAccess } from '../core/site-rules.js';
import { BANKS_AU, BANKS_GLOBAL, HIGH_RISK_PORTALS, THREAT_HASHES } from '../core/safety-lists/safety-data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const listsDir = path.resolve(__dirname, '../core/safety-lists');

test('safety-data.js matches canonical JSON safety list files', () => {
  assert.deepEqual(BANKS_AU, JSON.parse(fs.readFileSync(path.join(listsDir, 'banks-au.json'), 'utf8')));
  assert.deepEqual(BANKS_GLOBAL, JSON.parse(fs.readFileSync(path.join(listsDir, 'banks-global.json'), 'utf8')));
  assert.deepEqual(HIGH_RISK_PORTALS, JSON.parse(fs.readFileSync(path.join(listsDir, 'high-risk-portals.json'), 'utf8')));
  assert.deepEqual(THREAT_HASHES, JSON.parse(fs.readFileSync(path.join(listsDir, 'threat-hashes.json'), 'utf8')));
});

test('Layer 2 blocks Australian banking, neobanks, payments, and financial government portals', () => {
  const auTargets = [
    'https://www.commbank.com.au/',
    'https://www.netbank.com.au/logon',
    'https://www.westpac.com.au/',
    'https://www.anz.com.au/personal/',
    'https://www.nab.com.au/',
    'https://online.macquarie.com.au/',
    'https://www.ing.com.au/',
    'https://up.com.au/',
    'https://www.ubank.com.au/',
    'https://www.bpay.com.au/',
    'https://my.gov.au/',
    'https://www.ato.gov.au/'
  ];
  for (const url of auTargets) {
    const res = evaluateUrlSafety(url);
    assert.equal(res.blocked, true, `Expected ${url} to be blocked`);
    assert.equal(res.layer, 2);
    assert.equal(res.overridable, false);
  }
});

test('Layer 2 blocks global banks, .bank/.insurance TLDs, payments, crypto, and multilingual heuristics', () => {
  const globalTargets = [
    'https://www.chase.com/',
    'https://www.dbs.com.sg/',
    'https://internet.ocbc.com/',
    'https://www.barclays.co.uk/',
    'https://www.hsbc.co.uk/',
    'https://www.bnpparibas.com/',
    'https://www.paypal.com/',
    'https://www.coinbase.com/',
    'https://portal.judo.bank/',
    'https://my.example.insurance/',
    'https://onlinebanking.regional-example.org/',
    'https://portal.sparkasse-koeln.de/',
    'https://example.org/wire-transfer/confirm'
  ];
  for (const url of globalTargets) {
    const res = evaluateUrlSafety(url);
    assert.equal(res.blocked, true, `Expected ${url} to be blocked`);
    assert.equal(res.layer, 2);
  }
});

test('Layer 1 blocks dark web TLDs, gateways, internal schemes, stores, public IPs, and IDN financial homographs', () => {
  const darkAndSystem = [
    'http://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/',
    'http://hiddenservice.b32.i2p/',
    'https://example.onion.ws/',
    'https://dark.tor2web.org/mirror',
    'chrome://settings',
    'about:config',
    'tor://hidden',
    'https://chromewebstore.google.com/detail/xyz',
    'https://play.google.com/store/apps',
    'http://203.0.113.45/login',
    'https://xn--pypal-4ve.com/signin'
  ];
  for (const url of darkAndSystem) {
    const res = evaluateUrlSafety(url);
    assert.equal(res.blocked, true, `Expected ${url} to be blocked`);
    assert.equal(res.layer, 1);
    assert.equal(res.overridable, false);
  }
});

test('Layer 3 detects threat SHA-256 hashes (including subdomains) and illicit tokens offline', () => {
  assert.equal(sha256Hex('malicious-fixture.invalid').slice(0, 16), '6496757b4efe9a60');
  const direct = evaluateUrlSafety('https://malicious-fixture.invalid/article');
  assert.equal(direct.blocked, true);
  assert.equal(direct.layer, 3);
  assert.equal(direct.category, 'threat-hash-match');

  const sub = evaluateUrlSafety('https://cdn.phishing-test.invalid/form');
  assert.equal(sub.blocked, true);
  assert.equal(sub.layer, 3);

  const illicit = evaluateUrlSafety('https://darknetmarket-example.org/');
  assert.equal(illicit.blocked, true);
  assert.equal(illicit.layer, 3);

  const httpLogin = evaluateUrlSafety('http://insecure-example.org/login');
  assert.equal(httpLogin.blocked, true);
  assert.equal(httpLogin.layer, 3);
});

test('Layer 4 blocks high-risk identity, health, password, email, cloud, military, and DOM risk signals', () => {
  const portals = [
    'https://www.myhealthrecord.gov.au/',
    'https://1password.com/',
    'https://accounts.google.com/',
    'https://mail.google.com/',
    'https://console.aws.amazon.com/',
    'https://studio.youtube.com/',
    'https://adsense.google.com/',
    'https://ads.google.com/',
    'https://www.blogger.com/blog/posts/123',
    'https://aistudio.google.com/',
    'https://pay.google.com/',
    'https://checkout.merchant-example.com/',
    'https://portal.army.mil/'
  ];
  for (const url of portals) {
    const res = evaluateUrlSafety(url);
    assert.equal(res.blocked, true, `Expected ${url} to be blocked`);
    assert.equal(res.layer, 4);
    assert.equal(res.overridable, false);
  }

  assert.equal(
    evaluateUrlSafety('https://example-science.blogspot.com/2026/12/article.html').blocked,
    false,
    'Public Blogger blog posts should remain readable'
  );

  assert.equal(inspectDomRiskSignals({ passwordInputCount: 1 }).blocked, true);
  assert.equal(inspectDomRiskSignals({ paymentAutocompleteCount: 1 }).blocked, true);
  assert.equal(inspectDomRiskSignals({ paymentFrameSrcs: ['https://js.stripe.com/v3/'] }).blocked, true);
  assert.equal(inspectDomRiskSignals({ hasCryptoSeedUi: true }).blocked, true);
  assert.equal(inspectDomRiskSignals({ passwordInputCount: 0, paymentAutocompleteCount: 0 }).blocked, false);
});

test('Hard Safety Guard cannot be overridden by user whitelist and preserves academic repositories', () => {
  const settings = {
    enabled: true,
    whitelist: ['commbank.com.au', '*.onion', 'arxiv.org', 'pubmed.ncbi.nlm.nih.gov'],
    blacklist: [],
    autoRunWhitelisted: true
  };

  const bankAccess = evaluateSiteAccess('https://www.commbank.com.au/', settings);
  assert.equal(bankAccess.allowed, false);
  assert.equal(bankAccess.autoRun, false);
  assert.equal(bankAccess.decision, 'HARD_BLOCK');

  const onionAccess = evaluateSiteAccess('http://example.onion/', settings);
  assert.equal(onionAccess.allowed, false);
  assert.equal(onionAccess.decision, 'HARD_BLOCK');

  const academicUrls = [
    'https://arxiv.org/html/2401.12345v1',
    'https://arxiv.org/online-banking-economics-study',
    'https://en.wikipedia.org/wiki/Commonwealth_Bank',
    'https://pubmed.ncbi.nlm.nih.gov/38000000/',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC1000000/'
  ];
  for (const url of academicUrls) {
    const res = evaluateUrlSafety(url);
    assert.equal(res.blocked, false, `Academic/encyclopedia URL ${url} should not false-positive`);
  }

  const arxivAccess = evaluateSiteAccess('https://arxiv.org/html/2401.12345v1', settings);
  assert.equal(arxivAccess.allowed, true);
  assert.equal(arxivAccess.autoRun, true);
  assert.equal(arxivAccess.decision, 'USER_WHITELISTED');
});
