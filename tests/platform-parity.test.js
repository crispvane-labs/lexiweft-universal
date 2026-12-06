/**
 * Lexiweft Universal — Cross-Platform Manifest, SDK & Staged Asset Parity Suite
 * Verifies version, bundle ID, store compliance, Android API 36 / 16 KB page-size,
 * WebView security hardening, and byte-for-byte native web-pwa staging.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function walkFiles(dirPath, predicate = () => true) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, predicate));
    } else if (entry.isFile() && predicate(fullPath)) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function hashDirectoryTree(dirPath) {
  const digestMap = {};
  for (const filePath of walkFiles(dirPath)) {
    const rel = path.relative(dirPath, filePath).split(path.sep).join('/');
    const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
    digestMap[rel] = hash;
  }
  return digestMap;
}

test('Cross-platform version (0.1.0) and bundle-ID (app.lexiweft.universal) parity across all 6 targets', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.version, '0.1.0');

  const chromium = readJson('apps/browser-extension/manifests/manifest.chromium.json');
  const firefox = readJson('apps/browser-extension/manifests/manifest.firefox.json');
  const safari = readJson('apps/browser-extension/manifests/manifest.safari.json');

  for (const [label, manifest] of [
    ['chromium', chromium],
    ['firefox', firefox],
    ['safari', safari]
  ]) {
    assert.equal(manifest.manifest_version, 3, `${label}: manifest_version must be 3`);
    assert.equal(manifest.version, pkg.version, `${label}: version mismatch`);
    assert.equal(manifest.name, chromium.name, `${label}: name mismatch`);
    assert.equal(manifest.short_name, chromium.short_name, `${label}: short_name mismatch`);
    assert.equal(manifest.description, chromium.description, `${label}: description mismatch`);
    assert.ok(manifest.description.length <= 132, `${label}: description exceeds 132 chars`);
    assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage'], `${label}: permissions drift`);
    assert.deepEqual(
      manifest.optional_host_permissions,
      ['https://*/*', 'http://*/*'],
      `${label}: optional_host_permissions drift`
    );
    assert.equal(
      manifest.content_security_policy?.extension_pages,
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://generativelanguage.googleapis.com; object-src 'none'; base-uri 'none'; form-action 'none';",
      `${label}: strict extension_pages CSP required`
    );
    assert.equal(
      'web_accessible_resources' in manifest,
      false,
      `${label}: extension pages must not be exposed via web_accessible_resources`
    );
  }

  const androidGradle = readText('apps/android/app/build.gradle.kts');
  assert.match(androidGradle, /namespace\s*=\s*"app\.lexiweft\.universal"/);
  assert.match(androidGradle, /applicationId\s*=\s*"app\.lexiweft\.universal"/);
  assert.match(androidGradle, /versionName\s*=\s*"0\.1\.0"/);

  const harmonyApp = readJson('apps/harmonyos/AppScope/app.json5');
  assert.equal(harmonyApp.app?.bundleName, 'app.lexiweft.universal');
  assert.equal(harmonyApp.app?.versionName, '0.1.0');

  const appleScript = readText('apps/apple/convert-safari-extension.sh');
  assert.match(appleScript, /--bundle-identifier\s+"app\.lexiweft\.universal"/);
});

test('Store, OS, SDK API-36, 16 KB page-size, and WebView hardening invariants', () => {
  const chromium = readJson('apps/browser-extension/manifests/manifest.chromium.json');
  assert.equal('author' in chromium, false, 'CWS manifest must omit deprecated author key');
  assert.equal(chromium.incognito, 'split');
  assert.equal(chromium.background?.service_worker, 'src/background.js');
  assert.equal(chromium.background?.type, 'module');

  const firefox = readJson('apps/browser-extension/manifests/manifest.firefox.json');
  assert.deepEqual(firefox.background?.scripts, ['src/background.js']);
  assert.equal(firefox.browser_specific_settings?.gecko?.id, 'lexiweft-reader@example.org');
  assert.equal(firefox.browser_specific_settings?.gecko?.strict_min_version, '128.0');
  assert.equal(firefox.browser_specific_settings?.gecko_android?.strict_min_version, '128.0');
  assert.deepEqual(firefox.browser_specific_settings?.gecko?.data_collection_permissions?.required, ['none']);

  const safari = readJson('apps/browser-extension/manifests/manifest.safari.json');
  assert.equal('open_in_tab' in (safari.options_ui || {}), false);
  assert.equal('persistent' in (safari.background || {}), false);

  const androidGradle = readText('apps/android/app/build.gradle.kts');
  assert.match(androidGradle, /compileSdk\s*=\s*36/);
  assert.match(androidGradle, /targetSdk\s*=\s*36/);
  assert.match(androidGradle, /minSdk\s*=\s*26/);
  assert.match(androidGradle, /isMinifyEnabled\s*=\s*true/);
  assert.match(androidGradle, /isShrinkResources\s*=\s*true/);
  assert.equal(androidGradle.includes('com.google.android.gms'), false, 'Zero-GMS Android invariant violated');
  assert.equal(androidGradle.toLowerCase().includes('firebase'), false, 'Zero-Firebase Android invariant violated');

  const nativeSoFiles = walkFiles(path.join(ROOT, 'apps', 'android'), (f) => f.endsWith('.so'));
  assert.deepEqual(nativeSoFiles, [], 'Android app must remain pure Kotlin with zero native .so libraries');

  const androidManifest = readText('apps/android/app/src/main/AndroidManifest.xml');
  assert.match(androidManifest, /android:allowBackup="false"/);
  assert.match(androidManifest, /android:usesCleartextTraffic="false"/);

  const mainActivity = readText('apps/android/app/src/main/kotlin/app/lexiweft/universal/MainActivity.kt');
  assert.match(mainActivity, /settings\.allowFileAccess\s*=\s*false/);
  assert.match(mainActivity, /settings\.allowContentAccess\s*=\s*false/);
  assert.match(mainActivity, /WebSettings\.MIXED_CONTENT_NEVER_ALLOW/);

  const harmonyModule = readJson('apps/harmonyos/entry/src/main/module.json5');
  assert.deepEqual(harmonyModule.module?.deviceTypes, ['phone', 'tablet', '2in1']);
  assert.deepEqual(
    (harmonyModule.module?.requestPermissions || []).map((p) => p.name),
    ['ohos.permission.INTERNET']
  );

  const harmonyIndex = readText('apps/harmonyos/entry/src/main/ets/pages/Index.ets');
  assert.match(harmonyIndex, /\.fileAccess\(false\)/);
  assert.match(harmonyIndex, /\$rawfile\('web-pwa\/index\.html'\)/);
});

test('Staged web-pwa assets match dist/web-pwa byte-for-byte across Android, HarmonyOS, and Service Worker APP_SHELL', () => {
  const distPwaDir = path.join(ROOT, 'dist', 'web-pwa');
  const androidPwaDir = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'web-pwa');
  const harmonyPwaDir = path.join(ROOT, 'apps', 'harmonyos', 'entry', 'src', 'main', 'resources', 'rawfile', 'web-pwa');

  const distHashes = hashDirectoryTree(distPwaDir);
  const androidHashes = hashDirectoryTree(androidPwaDir);
  const harmonyHashes = hashDirectoryTree(harmonyPwaDir);

  assert.ok(Object.keys(distHashes).length >= 14, 'dist/web-pwa must contain full PWA + shared core files');
  for (const requiredRel of [
    'index.html',
    'app.js',
    'sw.js',
    'manifest.webmanifest',
    'core/safety-lists/safety-data.js'
  ]) {
    assert.ok(requiredRel in distHashes, `dist/web-pwa missing required asset ${requiredRel}`);
  }

  assert.deepEqual(androidHashes, distHashes, 'Android staged assets/web-pwa drifted from dist/web-pwa');
  assert.deepEqual(harmonyHashes, distHashes, 'HarmonyOS staged rawfile/web-pwa drifted from dist/web-pwa');

  const swSource = fs.readFileSync(path.join(distPwaDir, 'sw.js'), 'utf8');
  const shellMatch = swSource.match(/const\s+APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(shellMatch, 'APP_SHELL array must exist in dist/web-pwa/sw.js');
  const shellEntries = Array.from(shellMatch[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  assert.ok(shellEntries.length >= 14, 'APP_SHELL must list offline shell and core assets');
  for (const entry of shellEntries) {
    if (entry === './') continue;
    const rel = entry.replace(/^\.\//, '');
    assert.ok(rel in distHashes, `APP_SHELL entry "${entry}" is missing from dist/web-pwa`);
  }
});

test('Deterministic dist/SHA256SUMS.txt manifest matches all built ZIP archives and store PNGs', () => {
  const sumsPath = path.join(ROOT, 'dist', 'SHA256SUMS.txt');
  assert.ok(fs.existsSync(sumsPath), 'dist/SHA256SUMS.txt must exist after package_all.py');

  const lines = fs
    .readFileSync(sumsPath, 'utf8')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean);
  assert.ok(lines.length >= 3, 'SHA256SUMS.txt must list all built release ZIP archives');

  const parsedEntries = [];
  for (const line of lines) {
    const match = /^([0-9a-f]{64})  (.+)$/.exec(line);
    assert.ok(match, `Invalid SHA256SUMS.txt line format: ${line}`);
    const [, expectedHash, relPath] = match;
    assert.equal(path.isAbsolute(relPath), false, `SHA256SUMS.txt must use relative paths only: ${relPath}`);
    const absPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(absPath), `Listed artifact missing on disk: ${relPath}`);
    const actualHash = crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
    assert.equal(actualHash, expectedHash, `SHA-256 mismatch for ${relPath}`);
    parsedEntries.push(relPath);
  }

  const sortedEntries = [...parsedEntries].sort();
  assert.deepEqual(parsedEntries, sortedEntries, 'SHA256SUMS.txt entries must be deterministically sorted');

  const expectedRequired = [
    'dist/lexiweft-chromium-0.1.0.zip',
    'dist/lexiweft-firefox-0.1.0.zip',
    'dist/lexiweft-public-pages-0.1.0.zip',
    'dist/lexiweft-safari-0.1.0.zip',
    'dist/lexiweft-source-0.1.0.zip',
    'dist/lexiweft-web-pwa-0.1.0.zip'
  ];
  const storeAssetsDir = path.join(ROOT, 'store-assets');
  if (fs.existsSync(storeAssetsDir)) {
    for (const filePath of walkFiles(storeAssetsDir, (f) => f.endsWith('.png'))) {
      expectedRequired.push(path.relative(ROOT, filePath).split(path.sep).join('/'));
    }
  }
  for (const rel of expectedRequired) {
    assert.ok(parsedEntries.includes(rel), `SHA256SUMS.txt missing required artifact: ${rel}`);
  }
});

test('Apple Safari host app wires standalone Universal Snippet Vault for App Store Guideline 4.2', () => {
  const convertScript = readText('apps/apple/convert-safari-extension.sh');
  assert.match(convertScript, /Shared \(App\)/);
  assert.match(convertScript, /isScrollEnabled = true/);
  assert.match(convertScript, /resizable="YES"/);
  assert.match(convertScript, /safari-ext-banner/);
  assert.match(convertScript, /globalThis\.show\s*=/);

  const generatedAppDir = path.join(ROOT, 'apps', 'apple', 'generated-xcode', 'Lexiweft Studio');
  if (!fs.existsSync(generatedAppDir)) return;

  const mainHtml = fs.readFileSync(
    path.join(generatedAppDir, 'Shared (App)', 'Resources', 'Base.lproj', 'Main.html'),
    'utf8'
  );
  assert.ok(mainHtml.includes('id="panelReader"'), 'Apple Main.html missing #panelReader');
  assert.ok(mainHtml.includes('id="panelVault"'), 'Apple Main.html missing #panelVault');
  assert.ok(mainHtml.includes('id="panelSettings"'), 'Apple Main.html missing #panelSettings');
  assert.ok(mainHtml.includes('safari-ext-banner'), 'Apple Main.html missing Safari extension status banner');
  assert.ok(mainHtml.includes('Content-Security-Policy'), 'Apple Main.html missing strict CSP');

  const styleCss = fs.readFileSync(path.join(generatedAppDir, 'Shared (App)', 'Resources', 'Style.css'), 'utf8');
  assert.ok(styleCss.includes('.safari-ext-banner'), 'Apple Style.css missing .safari-ext-banner rules');
  assert.ok(styleCss.includes('.pwa-shell'), 'Apple Style.css missing PWA layout styles');

  const scriptJs = fs.readFileSync(path.join(generatedAppDir, 'Shared (App)', 'Resources', 'Script.js'), 'utf8');
  assert.ok(scriptJs.includes('globalThis.show = function show'), 'Apple Script.js missing Safari show() bridge');
  assert.ok(scriptJs.includes('resolveSafeWebStorage'), 'Apple Script.js missing file://-safe storage helper');

  const viewController = fs.readFileSync(path.join(generatedAppDir, 'Shared (App)', 'ViewController.swift'), 'utf8');
  assert.ok(viewController.includes('isScrollEnabled = true'), 'ViewController.swift must allow iOS scrolling');
  assert.equal(viewController.includes('NSApp.terminate'), false, 'ViewController.swift must not quit host Vault on open-preferences');

  const storyboard = fs.readFileSync(
    path.join(generatedAppDir, 'macOS (App)', 'Base.lproj', 'Main.storyboard'),
    'utf8'
  );
  assert.ok(storyboard.includes('resizable="YES"'), 'macOS storyboard window must be resizable');
  assert.ok(storyboard.includes('width="980" height="700"'), 'macOS storyboard window must use workspace dimensions');
});

test('Least-privilege Zero-PII CI workflow enforces reproducible builds and PII gates', () => {
  const ciYaml = readText('.github/workflows/ci.yml');
  assert.match(ciYaml, /permissions:\s*\n\s*contents:\s*read/);
  assert.match(ciYaml, /persist-credentials:\s*false/);
  assert.equal(ciYaml.includes('pull_request_target'), false, 'CI must not use privileged pull_request_target');
  assert.equal(ciYaml.includes('secrets.'), false, 'Zero-secret CI workflow must not reference secrets');
  assert.ok(ciYaml.includes('package_all.py'), 'CI must run deterministic package_all.py');
  assert.ok(ciYaml.includes('shasum -a 256 -c dist/SHA256SUMS.txt'), 'CI must verify dist/SHA256SUMS.txt');
  assert.ok(ciYaml.includes('npm test'), 'CI must run npm test');
  assert.ok(ciYaml.includes('audit_pii.py --channel all'), 'CI must run audit_pii.py --channel all');
  assert.ok(ciYaml.includes('audit_pii.py --channel cws'), 'CI must run audit_pii.py --channel cws');
  assert.ok(ciYaml.includes('audit_pii.py --channel zero-pii'), 'CI must run audit_pii.py --channel zero-pii');
});

test('Android 16 adaptive/monochrome vector launcher icon and strict OS network_security_config invariants', () => {
  const androidManifest = readText('apps/android/app/src/main/AndroidManifest.xml');
  assert.match(androidManifest, /android:icon="@mipmap\/ic_launcher"/);
  assert.match(androidManifest, /android:roundIcon="@mipmap\/ic_launcher_round"/);
  assert.match(androidManifest, /android:networkSecurityConfig="@xml\/network_security_config"/);

  const netSec = readText('apps/android/app/src/main/res/xml/network_security_config.xml');
  assert.match(netSec, /<base-config\s+cleartextTrafficPermitted="false">/);
  assert.match(netSec, /<trust-anchors\s*\/>/);
  assert.match(netSec, /<domain\s+includeSubdomains="false">generativelanguage\.googleapis\.com<\/domain>/);
  assert.match(netSec, /<domain\s+includeSubdomains="false">appassets\.androidplatform\.net<\/domain>/);

  for (const iconXmlPath of [
    'apps/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    'apps/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml'
  ]) {
    const iconXml = readText(iconXmlPath);
    assert.ok(iconXml.includes('@drawable/ic_launcher_background'), `${iconXmlPath} missing background`);
    assert.ok(iconXml.includes('@drawable/ic_launcher_foreground'), `${iconXmlPath} missing foreground`);
    assert.ok(iconXml.includes('@drawable/ic_launcher_monochrome'), `${iconXmlPath} missing monochrome`);
  }

  for (const vecPath of [
    'apps/android/app/src/main/res/drawable/ic_launcher_background.xml',
    'apps/android/app/src/main/res/drawable/ic_launcher_foreground.xml',
    'apps/android/app/src/main/res/drawable/ic_launcher_monochrome.xml'
  ]) {
    const vecXml = readText(vecPath);
    assert.ok(vecXml.includes('android:width="108dp"'), `${vecPath} must use 108dp adaptive icon width`);
    assert.ok(vecXml.includes('android:height="108dp"'), `${vecPath} must use 108dp adaptive icon height`);
  }

  const mainActivity = readText('apps/android/app/src/main/kotlin/app/lexiweft/universal/MainActivity.kt');
  assert.ok(mainActivity.includes('ALLOWED_WEBVIEW_HOSTS'), 'MainActivity.kt must enforce WebView host allowlist');
  assert.ok(mainActivity.includes('generativelanguage.googleapis.com'), 'MainActivity.kt missing Gemini host allowlist');
});

test('Opt-in Git pre-commit Zero-PII hook installer supports install, status, non-clobber, and uninstall', () => {
  const installer = path.join(ROOT, 'compliance', 'scripts', 'install_git_hooks.py');
  assert.ok(fs.existsSync(installer), 'install_git_hooks.py must exist');

  const tmpGitDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-hook-'));
  const runHookCli = (args) =>
    execFileSync('python3', ['-B', installer, '--git-dir', tmpGitDir, ...args], {
      encoding: 'utf8'
    }).trim();

  try {
    assert.equal(runHookCli(['--status']), 'STATUS: NOT_INSTALLED');

    const installOut = runHookCli(['--install']);
    assert.match(installOut, /^INSTALLED:/);
    assert.equal(runHookCli(['--status']), 'STATUS: INSTALLED');

    const hookPath = path.join(tmpGitDir, 'hooks', 'pre-commit');
    const hookText = fs.readFileSync(hookPath, 'utf8');
    assert.ok(hookText.includes('LEXIWEFT_ZERO_PII_PRE_COMMIT_HOOK_V1'));
    assert.ok(hookText.includes('audit_pii.py" --channel all'));
    assert.equal(hookText.includes('/' + 'Users' + '/'), false, 'Hook must not embed local home paths');
    assert.ok((fs.statSync(hookPath).mode & 0o111) !== 0, 'Hook must be executable');

    const uninstallOut = runHookCli(['--uninstall']);
    assert.match(uninstallOut, /^UNINSTALLED:/);
    assert.equal(fs.existsSync(hookPath), false);
    assert.equal(runHookCli(['--status']), 'STATUS: NOT_INSTALLED');

    // Non-clobber protection for custom user hooks
    const customHook = '#!/bin/sh\necho custom-user-hook\n';
    fs.writeFileSync(hookPath, customHook, 'utf8');
    assert.throws(() => runHookCli(['--install']), 'Must refuse overwriting foreign pre-commit hook without --force');
    assert.equal(fs.readFileSync(hookPath, 'utf8'), customHook);
  } finally {
    fs.rmSync(tmpGitDir, { recursive: true, force: true });
  }
});

test('WCAG 2.2 AA landmarks, meta descriptions, and zero orphaned form controls across all HTML UIs', () => {
  const htmlFiles = [
    'apps/web-pwa/index.html',
    'apps/browser-extension/src/options.html',
    'apps/browser-extension/src/popup.html'
  ];

  for (const relPath of htmlFiles) {
    const html = readText(relPath);
    assert.match(html, /<html\s+lang="en">/i, `${relPath} must declare lang="en"`);
    assert.match(html, /<meta\s+name="description"\s+content="[^"]+"/i, `${relPath} missing meta description`);
    const iconMatch = /<link\s+rel="icon"\s+type="image\/png"\s+href="([^"]+\.png)"/i.exec(html);
    assert.ok(iconMatch, `${relPath} missing explicit PNG <link rel="icon">`);
    const iconAbs = path.resolve(path.dirname(path.join(ROOT, relPath)), iconMatch[1]);
    assert.ok(fs.existsSync(iconAbs), `${relPath} icon href "${iconMatch[1]}" missing on disk`);
    assert.match(html, /<main\b/i, `${relPath} missing <main> landmark`);

    const labelForIds = new Set(Array.from(html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/gi)).map((m) => m[1]));
    const wrappedLabelBlocks = Array.from(html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)).map((m) => m[0]);
    const wrappedIds = new Set(
      wrappedLabelBlocks.flatMap((blk) => Array.from(blk.matchAll(/\bid="([^"]+)"/gi)).map((m) => m[1]))
    );

    const controlTags = Array.from(html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi));
    for (const [, tagName, attrs] of controlTags) {
      if (tagName.toLowerCase() === 'input' && /\btype="hidden"/i.test(attrs)) continue;
      const idMatch = /\bid="([^"]+)"/i.exec(attrs);
      const id = idMatch ? idMatch[1] : null;
      const hasAria = /\baria-label(?:ledby)?="[^"]+"/i.test(attrs);
      const hasLabel = Boolean(id && (labelForIds.has(id) || wrappedIds.has(id)));
      assert.ok(hasAria || hasLabel, `${relPath}: orphaned <${tagName}> control (id=${id || 'none'})`);
    }
  }
});

test('Strict zero-exfiltration Content Security Policy enforced across all manifests and HTML UIs', () => {
  const requiredDirectives = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self' https://generativelanguage.googleapis.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ];

  for (const manifestRel of [
    'apps/browser-extension/manifests/manifest.chromium.json',
    'apps/browser-extension/manifests/manifest.firefox.json',
    'apps/browser-extension/manifests/manifest.safari.json'
  ]) {
    const manifest = readJson(manifestRel);
    const csp = manifest.content_security_policy?.extension_pages || '';
    for (const directive of requiredDirectives) {
      assert.ok(csp.includes(directive), `${manifestRel}: missing CSP directive "${directive}"`);
    }
    assert.equal(csp.includes('unsafe-inline'), false, `${manifestRel}: unsafe-inline forbidden`);
    assert.equal(csp.includes('unsafe-eval'), false, `${manifestRel}: unsafe-eval forbidden`);
    assert.equal('web_accessible_resources' in manifest, false, `${manifestRel}: web_accessible_resources forbidden`);
  }

  const htmlTargets = [
    'apps/web-pwa/index.html',
    'apps/browser-extension/src/options.html',
    'apps/browser-extension/src/popup.html'
  ];
  const appleMainRel = 'apps/apple/generated-xcode/Lexiweft Studio/Shared (App)/Resources/Base.lproj/Main.html';
  if (fs.existsSync(path.join(ROOT, appleMainRel))) {
    htmlTargets.push(appleMainRel);
  }

  for (const htmlRel of htmlTargets) {
    const html = readText(htmlRel);
    const cspMatch = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i.exec(html);
    assert.ok(cspMatch, `${htmlRel}: missing <meta http-equiv="Content-Security-Policy">`);
    const csp = cspMatch[1];
    for (const directive of requiredDirectives) {
      assert.ok(csp.includes(directive), `${htmlRel}: missing <meta> CSP directive "${directive}"`);
    }
    if (htmlRel === 'apps/web-pwa/index.html') {
      assert.ok(csp.includes("worker-src 'self'"), `${htmlRel}: missing worker-src 'self'`);
      assert.ok(csp.includes("manifest-src 'self'"), `${htmlRel}: missing manifest-src 'self'`);
    }
    for (const forbidden of ['unsafe-inline', 'unsafe-eval', 'frame-ancestors', 'report-uri', 'sandbox']) {
      assert.equal(csp.includes(forbidden), false, `${htmlRel}: forbidden <meta> CSP token "${forbidden}"`);
    }
  }
});

test('CI supply-chain security pins all GitHub Actions to 40-char SHAs and enforces Android API 36 binary audit', () => {
  const workflowsDir = path.join(ROOT, '.github', 'workflows');
  const workflowFiles = walkFiles(workflowsDir, (f) => f.endsWith('.yml') || f.endsWith('.yaml'));
  assert.ok(workflowFiles.length >= 1, 'Expected at least one GitHub Actions workflow');

  let totalUses = 0;
  for (const wfPath of workflowFiles) {
    const rel = path.relative(ROOT, wfPath).split(path.sep).join('/');
    const yaml = fs.readFileSync(wfPath, 'utf8');
    const usesMatches = Array.from(yaml.matchAll(/^\s*(?:-\s*)?uses:\s*(.+)$/gm)).map((m) => m[1].trim());
    totalUses += usesMatches.length;

    for (const target of usesMatches) {
      assert.match(
        target,
        /^actions\/[a-z0-9-]+@[0-9a-f]{40}\s+#\s*v\d+\.\d+\.\d+$/,
        `${rel}: action "${target}" must be an official actions/* pinned to a 40-char SHA with version comment`
      );
    }

    const checkoutCount = usesMatches.filter((u) => u.startsWith('actions/checkout@')).length;
    const noPersistCount = (yaml.match(/persist-credentials:\s*false/g) || []).length;
    assert.equal(noPersistCount, checkoutCount, `${rel}: every actions/checkout must set persist-credentials: false`);
  }
  assert.ok(totalUses >= 7, `Expected >= 7 SHA-pinned uses steps across CI jobs, found ${totalUses}`);

  const ciYaml = readText('.github/workflows/ci.yml');
  assert.match(ciYaml, /^\s*verify-android-api36-zero-pii:/m, 'ci.yml missing verify-android-api36-zero-pii job');
  assert.ok(ciYaml.includes('"platforms;android-36"'), 'ci.yml must provision Android API 36 platform');
  assert.ok(
    ciYaml.includes('./apps/android/gradlew -p apps/android --no-daemon assembleDebug bundleRelease'),
    'ci.yml must run Android Gradle assembleDebug bundleRelease'
  );
  assert.ok(ciYaml.includes(".endswith('.so')"), 'ci.yml must verify 0 native .so files for 16 KB page-size parity');
  assert.ok(ciYaml.includes('audit_pii.py --channel all'), 'ci.yml must run audit_pii.py binary Zero-PII scan');
});

test('Web App Manifest enforces explicit share_target enctype and separate any/maskable icon descriptors', () => {
  const srcManifest = readJson('apps/web-pwa/manifest.webmanifest');
  const distManifest = readJson('dist/web-pwa/manifest.webmanifest');
  assert.deepEqual(distManifest, srcManifest, 'dist/web-pwa/manifest.webmanifest drifted from source');

  assert.equal(srcManifest.share_target?.method, 'GET');
  assert.equal(srcManifest.share_target?.enctype, 'application/x-www-form-urlencoded');

  assert.ok(Array.isArray(srcManifest.icons) && srcManifest.icons.length === 4, 'Expected 4 dedicated icon entries');
  const seenPairs = new Set();
  for (const icon of srcManifest.icons) {
    assert.equal(typeof icon.purpose, 'string');
    assert.equal(icon.purpose.includes(' '), false, `Icon purpose must not combine tokens: ${icon.purpose}`);
    seenPairs.add(`${icon.sizes}:${icon.purpose}`);
    const relIcon = path.join('apps', 'web-pwa', icon.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(path.join(ROOT, relIcon)), `Manifest icon missing on disk: ${relIcon}`);
  }

  for (const required of ['192x192:any', '192x192:maskable', '512x512:any', '512x512:maskable']) {
    assert.ok(seenPairs.has(required), `Web App Manifest missing required icon entry ${required}`);
  }
});

test('Android 16 predictive back, BadParcelable-safe share bounds, and popup lockdown invariants', () => {
  const androidManifest = readText('apps/android/app/src/main/AndroidManifest.xml');
  assert.match(androidManifest, /android:enableOnBackInvokedCallback="true"/);

  const mainActivity = readText('apps/android/app/src/main/kotlin/app/lexiweft/universal/MainActivity.kt');
  assert.ok(mainActivity.includes('import androidx.activity.OnBackPressedCallback'));
  assert.ok(mainActivity.includes('onBackPressedDispatcher.addCallback'));
  assert.ok(mainActivity.includes('backCallback.isEnabled = view.canGoBack()'));
  assert.match(mainActivity, /MAX_SHARED_TITLE_CHARS\s*=\s*300/);
  assert.match(mainActivity, /MAX_SHARED_URL_CHARS\s*=\s*2_048/);
  assert.match(mainActivity, /MAX_SHARED_TEXT_CHARS\s*=\s*24_000/);
  assert.ok(mainActivity.includes('runCatching { source.getStringExtra(key) }'));
  assert.match(mainActivity, /settings\.javaScriptCanOpenWindowsAutomatically\s*=\s*false/);
  assert.match(mainActivity, /settings\.setSupportMultipleWindows\(false\)/);
  assert.ok(mainActivity.includes('override fun onDestroy()'));
});

test('Apple WKWebView and HarmonyOS ArkWeb enforce force-cast-free bridge, popup lockdown, and local-only navigation allowlists', () => {
  const convertScript = readText('apps/apple/convert-safari-extension.sh');
  assert.ok(convertScript.includes('guard let action = message.body as? String, action == "open-preferences" else'));
  assert.ok(convertScript.includes('javaScriptCanOpenWindowsAutomatically = false'));
  assert.ok(convertScript.includes('decidePolicyFor navigationAction: WKNavigationAction'));
  assert.ok(convertScript.includes('url.isFileURL'));
  assert.ok(convertScript.includes('decisionHandler(.cancel)'));

  const swiftApp = readText('apps/apple/LexiweftStudioApp.swift');
  assert.equal(swiftApp.includes('as!'), false, 'LexiweftStudioApp.swift must not use Swift force-casts');
  assert.ok(swiftApp.includes('WKNavigationDelegate'));
  assert.ok(swiftApp.includes('javaScriptCanOpenWindowsAutomatically = false'));
  assert.ok(swiftApp.includes('webView.navigationDelegate = delegate'));
  assert.ok(swiftApp.includes('decidePolicyFor navigationAction: WKNavigationAction'));
  assert.ok(swiftApp.includes('url.isFileURL'));
  assert.ok(swiftApp.includes('decisionHandler(.cancel)'));

  const generatedVcPath = path.join(
    ROOT,
    'apps',
    'apple',
    'generated-xcode',
    'Lexiweft Studio',
    'Shared (App)',
    'ViewController.swift'
  );
  if (fs.existsSync(generatedVcPath)) {
    const generatedVc = fs.readFileSync(generatedVcPath, 'utf8');
    assert.equal(generatedVc.includes('as!'), false, 'Generated ViewController.swift must not contain as! force-casts');
    assert.ok(generatedVc.includes('guard let action = message.body as? String, action == "open-preferences" else'));
    assert.ok(generatedVc.includes('javaScriptCanOpenWindowsAutomatically = false'));
    assert.ok(generatedVc.includes('decidePolicyFor navigationAction: WKNavigationAction'));
    assert.ok(generatedVc.includes('url.isFileURL'));
    assert.ok(generatedVc.includes('decisionHandler(.cancel)'));
  }

  const harmonyIndex = readText('apps/harmonyos/entry/src/main/ets/pages/Index.ets');
  assert.match(harmonyIndex, /\.fileAccess\(false\)/);
  assert.match(harmonyIndex, /\.multiWindowAccess\(false\)/);
  assert.ok(harmonyIndex.includes('.onLoadIntercept('));
  assert.ok(harmonyIndex.includes("lower.startsWith('resource://rawfile/')"));
  assert.ok(harmonyIndex.includes("lower.startsWith('blob:')"));
});

test('Minimal release archive hygiene excludes build-time core/safety-lists/*.json from unpacked and staged bundles', () => {
  const sourceListsDir = path.join(ROOT, 'core', 'safety-lists');
  for (const jsonName of ['banks-au.json', 'banks-global.json', 'high-risk-portals.json', 'threat-hashes.json']) {
    assert.ok(fs.existsSync(path.join(sourceListsDir, jsonName)), `Canonical source ${jsonName} missing`);
  }

  const runtimeTargets = [
    path.join(ROOT, 'dist', 'chromium-unpacked'),
    path.join(ROOT, 'dist', 'firefox-unpacked'),
    path.join(ROOT, 'dist', 'safari-unpacked'),
    path.join(ROOT, 'dist', 'web-pwa'),
    path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'web-pwa'),
    path.join(ROOT, 'apps', 'harmonyos', 'entry', 'src', 'main', 'resources', 'rawfile', 'web-pwa')
  ];
  const appleExtRes = path.join(
    ROOT,
    'apps',
    'apple',
    'generated-xcode',
    'Lexiweft Studio',
    'Shared (Extension)',
    'Resources'
  );
  if (fs.existsSync(appleExtRes)) {
    runtimeTargets.push(appleExtRes);
  }

  for (const targetDir of runtimeTargets) {
    const relTarget = path.relative(ROOT, targetDir).split(path.sep).join('/');
    const safetyDir = path.join(targetDir, 'core', 'safety-lists');
    assert.ok(fs.existsSync(path.join(safetyDir, 'safety-data.js')), `${relTarget} missing compiled safety-data.js`);
    const leakedJson = walkFiles(safetyDir, (f) => f.endsWith('.json'));
    assert.deepEqual(leakedJson, [], `${relTarget} must not ship build-time safety-lists JSON files`);
  }
});

test('5 Dec 2026 Master Plan, EU CRA SECURITY.md, CycloneDX SBOM, PrivacyInfo.xcprivacy, APP 1.7-1.9 ADM, and dual-target invariants', () => {
  const securityMd = readText('SECURITY.md');
  assert.ok(securityMd.includes('Private Vulnerability Reporting'), 'SECURITY.md missing Private Vulnerability Reporting');
  assert.ok(securityMd.includes('Cyber Resilience Act'), 'SECURITY.md missing EU CRA reference');
  assert.ok(securityMd.includes('24 hours') && securityMd.includes('72 hours'), 'SECURITY.md missing CRA 24h/72h timelines');

  const noticesMd = readText('THIRD_PARTY_NOTICES.md');
  assert.ok(noticesMd.includes('compliance/sbom.cdx.json'), 'THIRD_PARTY_NOTICES.md missing SBOM reference');

  const sbom = readJson('compliance/sbom.cdx.json');
  assert.equal(sbom.bomFormat, 'CycloneDX');
  assert.equal(sbom.specVersion, '1.5');
  assert.equal(sbom.metadata?.component?.name, 'lexiweft-universal');
  assert.equal(sbom.metadata?.component?.version, '0.1.0');
  assert.equal('timestamp' in (sbom.metadata || {}), false, 'SBOM must omit volatile timestamps for determinism');
  assert.equal(Array.isArray(sbom.components) && sbom.components.length, 4, 'SBOM must list all 4 AndroidX runtime libraries');
  for (const comp of sbom.components) {
    assert.match(comp.purl, /^pkg:maven\/androidx\./);
    assert.equal(comp.licenses?.[0]?.license?.id, 'Apache-2.0');
    assert.ok(noticesMd.includes(comp.purl), `THIRD_PARTY_NOTICES.md missing SBOM component ${comp.purl}`);
  }

  const privacyManifest = readText('apps/apple/PrivacyInfo.xcprivacy');
  for (const requiredKey of [
    '<key>NSPrivacyTracking</key>',
    '<false/>',
    '<key>NSPrivacyTrackingDomains</key>',
    '<key>NSPrivacyCollectedDataTypes</key>',
    '<key>NSPrivacyAccessedAPITypes</key>'
  ]) {
    assert.ok(privacyManifest.includes(requiredKey), `apps/apple/PrivacyInfo.xcprivacy missing ${requiredKey}`);
  }

  const generatedAppleDir = path.join(ROOT, 'apps', 'apple', 'generated-xcode', 'Lexiweft Studio');
  if (fs.existsSync(generatedAppleDir)) {
    for (const sub of ['Shared (App)', 'Shared (Extension)']) {
      const copiedManifest = path.join(generatedAppleDir, sub, 'Resources', 'PrivacyInfo.xcprivacy');
      assert.ok(fs.existsSync(copiedManifest), `Missing synced ${sub}/Resources/PrivacyInfo.xcprivacy`);
      assert.equal(fs.readFileSync(copiedManifest, 'utf8'), privacyManifest, `${sub} PrivacyInfo.xcprivacy drifted`);
    }
  }

  const privacyMd = readText('docs/PRIVACY.md');
  assert.ok(privacyMd.includes('5 December 2026'), 'docs/PRIVACY.md missing 5 December 2026 date');
  assert.ok(privacyMd.includes('APP 1.7'), 'docs/PRIVACY.md missing APP 1.7-1.9 ADM disclosure');
  assert.ok(privacyMd.includes('10 December 2026'), 'docs/PRIVACY.md missing 10 December 2026 ADM effective date');
  assert.ok(privacyMd.includes('PrivacyInfo.xcprivacy'), 'docs/PRIVACY.md missing Apple PrivacyInfo.xcprivacy note');
  assert.ok(privacyMd.includes('SB 2420') && privacyMd.includes('AB 1043'), 'docs/PRIVACY.md missing OS age-signal API review');

  const trademarkMd = readText('docs/TRADEMARK_AND_IP_NOTICE.md');
  assert.ok(trademarkMd.includes('5 December 2026'), 'docs/TRADEMARK_AND_IP_NOTICE.md missing 5 December 2026 date');
  assert.ok(trademarkMd.includes('MIT License'), 'docs/TRADEMARK_AND_IP_NOTICE.md must scope MIT License away from brand assets');

  const masterPlan = readText('docs/ARCHITECTURE_PLAN.md');
  for (const marker of [
    '5 December 2026',
    'Phase 1',
    'Phase 2',
    'Phase 3',
    'Phase 4',
    'Phase 5',
    'Nice Class 9',
    'Nice Class 42',
    'TM Headstart',
    '--store-attribution',
    'CycloneDX 1.5',
    'Closed Testing',
    '16–20',
    '10% -> 25% -> 50% -> 100%',
    'EU CRA Art. 14',
    'Touch ID required'
  ]) {
    assert.ok(masterPlan.includes(marker), `docs/ARCHITECTURE_PLAN.md missing required workflow gate "${marker}"`);
  }

  const packagerPy = readText('compliance/scripts/package_all.py');
  assert.ok(packagerPy.includes('def write_cyclonedx_sbom'), 'package_all.py missing write_cyclonedx_sbom');
  assert.ok(packagerPy.includes('--store-attribution'), 'package_all.py missing --store-attribution dual-target flag');
  assert.ok(packagerPy.includes('def build_cws_attributed_target'), 'package_all.py missing build_cws_attributed_target');
  assert.ok(packagerPy.includes('"-cws-attributed-" not in p.name'), 'SHA256SUMS.txt must exclude untracked attributed ZIPs');
});

test('Pre-submission multi-jurisdiction trademark clearance report documents Class 9/42, collisions, and 3 coined candidates', () => {
  const report = readText('docs/TRADEMARK_CLEARANCE_REPORT.md');
  for (const marker of [
    '5 December 2026',
    'Nice Class 9',
    'Nice Class 42',
    'Section 41',
    'TM Headstart',
    'Plainpage: Clean Reader Mode',
    'Page Vault',
    '165 571 942',
    'Lexiweft',
    'Tomeweft',
    'Syllavex',
    '## 7. Pre-Submission Release-Candidate (RC) Delta Check',
    'Nice Class 26'
  ]) {
    assert.ok(report.includes(marker), `docs/TRADEMARK_CLEARANCE_REPORT.md missing required marker "${marker}"`);
  }

  assert.ok(
    readText('docs/ARCHITECTURE_PLAN.md').includes('docs/TRADEMARK_CLEARANCE_REPORT.md'),
    'docs/ARCHITECTURE_PLAN.md must link docs/TRADEMARK_CLEARANCE_REPORT.md'
  );
  assert.ok(
    readText('compliance/COMPLIANCE_CHECKLIST.md').includes('docs/TRADEMARK_CLEARANCE_REPORT.md'),
    'compliance/COMPLIANCE_CHECKLIST.md must link docs/TRADEMARK_CLEARANCE_REPORT.md'
  );
  assert.ok(
    readText('README.md').includes('docs/TRADEMARK_CLEARANCE_REPORT.md'),
    'README.md must link docs/TRADEMARK_CLEARANCE_REPORT.md'
  );
});

test('Rebrand completeness: zero active PlainPage identifiers remain outside historical clearance provenance', () => {
  const excluded = new Set([
    'docs/TRADEMARK_CLEARANCE_REPORT.md',
    'compliance/scripts/audit_pii.py',
    'compliance/scripts/install_git_hooks.py',
    'tests/platform-parity.test.js'
  ]);
  const binaryExts = new Set(['.png', '.jar', '.zip', '.apk', '.aab', '.ico', '.icns']);
  const skipDirs = new Set(['.git', 'dist', 'store-assets', 'node_modules', 'generated-xcode', 'build', '.gradle', '__pycache__']);
  const offenders = [];

  function scanDir(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue;
        scanDir(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        const full = path.join(dir, entry.name);
        const rel = path.relative(ROOT, full).split(path.sep).join('/');
        if (excluded.has(rel) || binaryExts.has(path.extname(rel).toLowerCase())) continue;
        const text = fs.readFileSync(full, 'utf8');
        if (text.toLowerCase().includes('plain' + 'page')) {
          offenders.push(rel);
        }
      }
    }
  }

  scanDir(ROOT);
  assert.deepEqual(offenders, [], `Found stray retired brand references in: ${offenders.join(', ')}`);

  const chromium = readJson('apps/browser-extension/manifests/manifest.chromium.json');
  const firefox = readJson('apps/browser-extension/manifests/manifest.firefox.json');
  assert.equal(chromium.commands?.['convert-or-restore']?.suggested_key?.default, 'Alt+Shift+L');
  assert.equal(firefox.commands?.['convert-or-restore']?.suggested_key?.default, 'Alt+Shift+L');
});

test('Repo-native strict RC audit gate (npm run audit:rc) passes JSON report and blocks synthetic MV3/iOS violations', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.scripts?.['audit:rc'], 'python3 -B compliance/scripts/audit_rc_strict.py');

  const ciYaml = readText('.github/workflows/ci.yml');
  assert.ok(ciYaml.includes('python3 -B compliance/scripts/audit_rc_strict.py'), 'ci.yml must invoke audit_rc_strict.py');
  assert.ok(ciYaml.includes('audit_rc_strict.py --target android'), 'ci.yml Android job must run --target android');

  const auditScript = path.join(ROOT, 'compliance', 'scripts', 'audit_rc_strict.py');
  assert.ok(fs.existsSync(auditScript), 'compliance/scripts/audit_rc_strict.py must exist');

  const rawJson = execFileSync('python3', ['-B', auditScript, '--json'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  const report = JSON.parse(rawJson);
  assert.equal(report.status, 'pass', `Expected pass from audit_rc_strict.py, got: ${rawJson}`);
  assert.equal(report.error_count, 0);
  assert.equal(report.warning_count, 0);
  assert.deepEqual(report.gates_checked, ['github', 'cws', 'android', 'ios']);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-rc-neg-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'manifest.json'),
      JSON.stringify({
        manifest_version: 3,
        name: 'Bad Test Extension',
        version: '0.1.0',
        author: 'Deprecated Author',
        description: 'x'.repeat(140)
      }),
      'utf8'
    );

    let cwsFailed = false;
    try {
      execFileSync('python3', ['-B', auditScript, '--path', tmpDir, '--target', 'cws', '--json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      cwsFailed = true;
      const cwsReport = JSON.parse(err.stdout.toString('utf8'));
      assert.equal(cwsReport.status, 'fail');
      assert.ok(cwsReport.error_count >= 2, `Expected >=2 MV3 errors, got ${cwsReport.error_count}`);
    }
    assert.equal(cwsFailed, true, 'audit_rc_strict.py --target cws must reject invalid MV3 manifest');

    let iosFailed = false;
    try {
      execFileSync('python3', ['-B', auditScript, '--path', tmpDir, '--target', 'ios', '--json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      iosFailed = true;
      const iosReport = JSON.parse(err.stdout.toString('utf8'));
      assert.equal(iosReport.status, 'fail');
      assert.ok(iosReport.error_count >= 1, 'Expected missing PrivacyInfo.xcprivacy error');
    }
    assert.equal(iosFailed, true, 'audit_rc_strict.py --target ios must reject missing PrivacyInfo.xcprivacy');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Static zero-tracker public Privacy Policy & Support HTML bundle compiles deterministically with strict zero-JS CSP and zero drift', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.scripts?.pages, 'python3 -B compliance/scripts/build_public_pages.py');

  const publicDir = path.join(ROOT, 'dist', 'public-pages');
  const expectedFiles = ['index.html', 'privacy.html', 'support.html', 'legal.html', 'style.css', '_headers', 'icon-128.png'];
  for (const fname of expectedFiles) {
    assert.ok(fs.existsSync(path.join(publicDir, fname)), `Missing dist/public-pages/${fname}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'lexiweft-public-pages-0.1.0.zip')), 'Missing public-pages ZIP');

  const expectedCsp = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";
  for (const page of ['index.html', 'privacy.html', 'support.html', 'legal.html']) {
    const html = fs.readFileSync(path.join(publicDir, page), 'utf8');
    assert.match(html, /<html\s+lang="en">/i, `${page}: missing lang="en"`);
    assert.match(html, /<meta\s+name="description"\s+content="[^"]+"/i, `${page}: missing meta description`);
    assert.ok(html.includes(`content="${expectedCsp}"`), `${page}: missing strict zero-JS CSP`);
    assert.ok(html.includes('<main id="main-content"'), `${page}: missing <main id="main-content">`);
    assert.ok(html.includes('<nav class="site-nav" aria-label='), `${page}: missing semantic <nav>`);
    assert.ok(html.includes('aria-current="page"'), `${page}: missing active aria-current="page"`);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, `${page}: expected exactly one <h1>`);
    assert.equal(html.toLowerCase().includes('<script'), false, `${page}: must contain zero <script> tags`);
    assert.equal(/\sstyle="/i.test(html), false, `${page}: must avoid inline style attributes`);
    assert.equal(html.toLowerCase().includes('http://'), false, `${page}: must not contain insecure http:// URLs`);
    assert.equal(html.toLowerCase().includes('javascript:'), false, `${page}: must not contain javascript: URLs`);
  }

  const privacyHtml = fs.readFileSync(path.join(publicDir, 'privacy.html'), 'utf8');
  for (const marker of ['5 December 2026', 'APP 1.7', '10 December 2026', 'Limited Use', 'PrivacyInfo.xcprivacy', 'SB 2420', 'AB 1043']) {
    assert.ok(privacyHtml.includes(marker), `privacy.html drifted: missing "${marker}"`);
  }

  const supportHtml = fs.readFileSync(path.join(publicDir, 'support.html'), 'utf8');
  for (const marker of ['Private Vulnerability Reporting', 'Cyber Resilience Act', '24 hours', '72 hours', '<table>']) {
    assert.ok(supportHtml.includes(marker), `support.html drifted: missing "${marker}"`);
  }

  const legalHtml = fs.readFileSync(path.join(publicDir, 'legal.html'), 'utf8');
  for (const marker of ['MIT License', 'Australian Consumer Law', 'app.lexiweft.universal']) {
    assert.ok(legalHtml.includes(marker), `legal.html drifted: missing "${marker}"`);
  }

  // Determinism check: rebuild into a temp dir and compare byte-for-byte SHA-256
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-pages-det-'));
  try {
    execFileSync(
      'python3',
      ['-B', path.join(ROOT, 'compliance', 'scripts', 'build_public_pages.py'), '--out-dir', tmpOut, '--no-zip'],
      { cwd: ROOT, encoding: 'utf8' }
    );
    assert.deepEqual(hashDirectoryTree(tmpOut), hashDirectoryTree(publicDir), 'Public pages generator must be byte-for-byte deterministic');
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Deterministic store-reviewer source archive (lexiweft-source-0.1.0.zip) includes REVIEWER_BUILD_INSTRUCTIONS.md and excludes caches/dotfiles', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.scripts?.['package:amo-source'], 'python3 -B compliance/scripts/build_source_archive.py');

  const sourceZip = path.join(ROOT, 'dist', 'lexiweft-source-0.1.0.zip');
  assert.ok(fs.existsSync(sourceZip), 'Missing dist/lexiweft-source-0.1.0.zip; run npm run package');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-src-det-'));
  try {
    const tmpZip = path.join(tmpDir, 'lexiweft-source-0.1.0.zip');
    execFileSync(
      'python3',
      ['-B', path.join(ROOT, 'compliance', 'scripts', 'build_source_archive.py'), '--out', tmpZip],
      { cwd: ROOT, encoding: 'utf8' }
    );
    const hashBuilt = crypto.createHash('sha256').update(fs.readFileSync(sourceZip)).digest('hex');
    const hashTmp = crypto.createHash('sha256').update(fs.readFileSync(tmpZip)).digest('hex');
    assert.equal(hashTmp, hashBuilt, 'Reviewer source archive must be byte-for-byte deterministic');

    const namesJson = execFileSync(
      'python3',
      ['-B', '-c', 'import json, sys, zipfile; zf = zipfile.ZipFile(sys.argv[1]); print(json.dumps(zf.namelist()))', sourceZip],
      { encoding: 'utf8' }
    );
    const entries = JSON.parse(namesJson);
    for (const required of [
      'REVIEWER_BUILD_INSTRUCTIONS.md',
      'package.json',
      'core/safety-lists/banks-au.json',
      'apps/browser-extension/src/content-runtime.js',
      'compliance/scripts/package_all.py',
      'compliance/sbom.cdx.json'
    ]) {
      assert.ok(entries.includes(required), `Reviewer source archive missing required entry: ${required}`);
    }
    for (const entry of entries) {
      assert.equal(entry.startsWith('.') || entry.includes('/.'), false, `Dotfile leaked into source archive: ${entry}`);
      assert.equal(entry.startsWith('dist/') || entry.startsWith('store-assets/'), false, `Build artifact leaked: ${entry}`);
      assert.equal(entry.includes('generated-xcode') || entry.endsWith('.jar'), false, `Native cache/jar leaked: ${entry}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Dual-target Chrome Web Store attribution builder (--only-store-attribution) and audit_pii.py --channel store enforce strict isolation', () => {
  const pkg = readJson('package.json');
  assert.equal(
    pkg.scripts?.['package:cws-attributed'],
    'python3 -B compliance/scripts/package_all.py --only-store-attribution --store-attribution store-attribution.local.json'
  );
  assert.equal(
    pkg.scripts?.['audit:store'],
    'python3 -B compliance/scripts/audit_pii.py --channel store --store-attribution store-attribution.local.json'
  );

  const synthName = 'Example Store Publisher';
  const synthEmail = ['cws-publisher', 'lexiweft-store.invalid'].join('@');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-cws-attr-'));

  try {
    const cfgPath = path.join(tmpDir, 'store-attribution.local.json');
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({ publisherName: synthName, publisherEmail: synthEmail }, null, 2),
      'utf8'
    );

    execFileSync(
      'python3',
      [
        '-B',
        path.join(ROOT, 'compliance', 'scripts', 'package_all.py'),
        '--only-store-attribution',
        '--store-attribution',
        cfgPath,
        '--store-out-dir',
        tmpDir
      ],
      { cwd: ROOT, encoding: 'utf8' }
    );

    const attrZip = path.join(tmpDir, 'lexiweft-chromium-cws-attributed-0.1.0.zip');
    assert.ok(fs.existsSync(attrZip), 'Expected opt-in attributed CWS ZIP in isolated output dir');

    const inspectedJson = execFileSync(
      'python3',
      [
        '-B',
        '-c',
        [
          'import json, sys, zipfile',
          'zf = zipfile.ZipFile(sys.argv[1])',
          'out = {"manifest": json.loads(zf.read("manifest.json")), "files": {}, "stale_zero_pii": []}',
          'for n in ["LICENSE", "src/popup.js", "src/reader.js", "src/content.bundle.js", "core/safety-guard.js", "src/popup.css", "src/reader.css", "src/popup.html", "src/options.html", "src/reader.html"]:',
          '    out["files"][n] = zf.read(n).decode("utf-8")',
          'for n in zf.namelist():',
          '    if n.endswith((".js", ".css", ".html")) and "(Zero-PII" in zf.read(n).decode("utf-8", "ignore"):',
          '        out["stale_zero_pii"].append(n)',
          'print(json.dumps(out))'
        ].join('\n'),
        attrZip
      ],
      { encoding: 'utf8' }
    );
    const inspected = JSON.parse(inspectedJson);
    assert.equal(inspected.manifest.manifest_version, 3);
    assert.equal('author' in inspected.manifest, false, 'Attributed manifest.json must still omit deprecated author key');
    assert.ok(inspected.manifest.description.length <= 132);
    assert.deepEqual(inspected.stale_zero_pii, [], 'Attributed CWS ZIP must not retain stale (Zero-PII markers');

    const expectedCodeHeader = `/* Developer: ${synthName} <${synthEmail}> */`;
    const expectedHtmlHeader = `<!-- Lexiweft — Adaptive Reader for Gemini™ | Developer: ${synthName} <${synthEmail}> -->`;
    assert.ok(inspected.files['LICENSE'].includes(`${synthName} <${synthEmail}>`), 'LICENSE missing publisher copyright');
    for (const codeRel of ['src/popup.js', 'src/reader.js', 'src/content.bundle.js', 'core/safety-guard.js', 'src/popup.css', 'src/reader.css']) {
      assert.ok(inspected.files[codeRel].startsWith(expectedCodeHeader), `${codeRel} missing Developer header comment`);
    }
    for (const htmlRel of ['src/popup.html', 'src/options.html', 'src/reader.html']) {
      assert.ok(inspected.files[htmlRel].startsWith(expectedHtmlHeader), `${htmlRel} missing HTML Developer header comment`);
      assert.ok(inspected.files[htmlRel].includes(`mailto:${synthEmail}`), `${htmlRel} missing clickable mailto footer link`);
    }

    const storeAuditOut = execFileSync(
      'python3',
      [
        '-B',
        path.join(ROOT, 'compliance', 'scripts', 'audit_pii.py'),
        '--channel',
        'store',
        '--store-attribution',
        cfgPath,
        '--attributed-dir',
        tmpDir
      ],
      { cwd: ROOT, encoding: 'utf8' }
    );
    assert.ok(storeAuditOut.includes('PASS (store):'), `Unexpected store audit output: ${storeAuditOut}`);

    // Guard: --store-attribution must never be accepted on Zero-PII channels
    let rejectedWeakening = false;
    try {
      execFileSync(
        'python3',
        [
          '-B',
          path.join(ROOT, 'compliance', 'scripts', 'audit_pii.py'),
          '--channel',
          'all',
          '--store-attribution',
          cfgPath
        ],
        { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
    } catch {
      rejectedWeakening = true;
    }
    assert.equal(rejectedWeakening, true, 'audit_pii.py must reject --store-attribution on --channel all');

    // Guard: audit_rc_strict.py blocks unallowed email without --allow-contact and passes with it
    const rcScript = path.join(ROOT, 'compliance', 'scripts', 'audit_rc_strict.py');
    let blockedWithoutAllow = false;
    try {
      execFileSync('python3', ['-B', rcScript, '--path', attrZip, '--target', 'cws', '--json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      blockedWithoutAllow = true;
      const failReport = JSON.parse(err.stdout.toString('utf8'));
      assert.equal(failReport.status, 'fail');
      assert.ok(
        failReport.findings.some((f) => f.category === 'pii-email'),
        'Expected pii-email error when --allow-contact is omitted'
      );
    }
    assert.equal(blockedWithoutAllow, true, 'audit_rc_strict.py must fail attributed ZIP without --allow-contact');

    const passJson = execFileSync(
      'python3',
      ['-B', rcScript, '--path', attrZip, '--target', 'cws', '--allow-contact', synthEmail, '--json'],
      { encoding: 'utf8' }
    );
    const passReport = JSON.parse(passJson);
    assert.equal(passReport.status, 'pass');
    assert.equal(passReport.error_count, 0);
    assert.equal(passReport.warning_count, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Offline Android 16 bundletool AAB compressed download size, split APK, and 16 KB gate (npm run audit:android-size)', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.scripts?.['audit:android-size'], 'python3 -B compliance/scripts/verify_android_aab_size.py');

  const ciYaml = readText('.github/workflows/ci.yml');
  assert.ok(
    ciYaml.includes('python3 -B compliance/scripts/verify_android_aab_size.py'),
    'ci.yml Android job must invoke verify_android_aab_size.py'
  );

  const scriptPath = path.join(ROOT, 'compliance', 'scripts', 'verify_android_aab_size.py');
  assert.ok(fs.existsSync(scriptPath), 'compliance/scripts/verify_android_aab_size.py must exist');

  // Verify --skip-if-missing cleanly exits 0 when no AAB exists (CI Job 1 safety)
  const skipOut = execFileSync(
    'python3',
    ['-B', scriptPath, '--aab', path.join(os.tmpdir(), 'nonexistent-lexiweft-0.1.0.aab'), '--skip-if-missing', '--json'],
    { cwd: ROOT, encoding: 'utf8' }
  );
  const skipReport = JSON.parse(skipOut);
  assert.equal(skipReport.status, 'skipped');
  assert.equal(skipReport.reason, 'aab-not-built');

  // Run full bundletool check whenever local app-release.aab is present
  const liveOut = execFileSync('python3', ['-B', scriptPath, '--skip-if-missing', '--json'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  const liveReport = JSON.parse(liveOut);
  if (liveReport.status === 'skipped') return;

  assert.equal(liveReport.status, 'pass', `Expected bundletool pass, got: ${liveOut}`);
  assert.equal(liveReport.native_so_count, 0, 'Android AAB and split APKs must contain 0 native .so libraries');
  assert.equal(liveReport.abi_independent, true, 'All bundletool SDK/density split tiers must be ABI-independent');
  assert.equal(liveReport.pwa_asset_parity, true, 'AAB base/assets/web-pwa must match dist/web-pwa byte-for-byte');
  assert.equal(liveReport.manifest_verified, true, 'Compiled AndroidManifest.xml must pass API-36 & security checks');
  assert.ok(liveReport.compressed_download_min_bytes > 0, 'Expected positive compressed download MIN size');
  assert.ok(
    liveReport.compressed_download_max_bytes < 10 * 1024 * 1024,
    `Compressed Play OTA download MAX (${liveReport.compressed_download_max_bytes} B) exceeded 10 MiB budget`
  );
  assert.ok(
    liveReport.universal_apk_bytes > 0 && liveReport.universal_apk_bytes < 10 * 1024 * 1024,
    `Universal APK size (${liveReport.universal_apk_bytes} B) out of bounds`
  );
  assert.ok(liveReport.split_apk_count >= 10, `Expected split APKs from bundletool, got ${liveReport.split_apk_count}`);
});

test('Apple Xcode project registers PrivacyInfo.xcprivacy in App & Extension resource phases and syncs MARKETING_VERSION 0.1.0', () => {
  const pkg = readJson('package.json');
  const convertScript = readText('apps/apple/convert-safari-extension.sh');
  assert.ok(convertScript.includes('"path": "PrivacyInfo.xcprivacy"'), 'convert-safari-extension.sh must wire App PrivacyInfo.xcprivacy into project.xcproj');
  assert.ok(
    convertScript.includes('"path": "Resources/PrivacyInfo.xcprivacy"'),
    'convert-safari-extension.sh must wire Extension PrivacyInfo.xcprivacy into project.xcproj'
  );
  assert.ok(convertScript.includes('MARKETING_VERSION'), 'convert-safari-extension.sh must sync MARKETING_VERSION from package.json');

  const xcprojPath = path.join(
    ROOT,
    'apps',
    'apple',
    'generated-xcode',
    'Lexiweft Studio',
    'Lexiweft Studio.xcodeproj',
    'project.xcproj'
  );
  if (!fs.existsSync(xcprojPath)) return;

  const xcproj = fs.readFileSync(xcprojPath, 'utf8');
  assert.ok(xcproj.includes('"path": "PrivacyInfo.xcprivacy"'), 'project.xcproj missing App PrivacyInfo.xcprivacy membership');
  assert.ok(
    xcproj.includes('"path": "Resources/PrivacyInfo.xcprivacy"'),
    'project.xcproj missing Extension PrivacyInfo.xcprivacy membership'
  );
  assert.ok(
    xcproj.includes(`"MARKETING_VERSION": "${pkg.version}"`),
    `project.xcproj missing synced MARKETING_VERSION "${pkg.version}"`
  );
  assert.equal(xcproj.includes('"MARKETING_VERSION": "1.0"'), false, 'project.xcproj retained stale MARKETING_VERSION 1.0');
});

test('Consolidated RC verification dossier (docs/RC_VERIFICATION_REPORT.md) and Android vcsInfo Zero-PII exclusion are in place', () => {
  const androidGradle = readText('apps/android/app/build.gradle.kts');
  assert.match(androidGradle, /vcsInfo\.include\s*=\s*false/, 'Android release build must set vcsInfo.include = false to avoid embedding Git remotes in AAB');

  const dossier = readText('docs/RC_VERIFICATION_REPORT.md');
  for (const marker of [
    '5 December 2026',
    'app.lexiweft.universal',
    'dist/SHA256SUMS.txt',
    'bundletool 1.18.1',
    'vcsInfo.include = false',
    'PrivacyInfo.xcprivacy',
    'CycloneDX',
    'TRADEMARK_CLEARANCE_REPORT.md'
  ]) {
    assert.ok(dossier.includes(marker), `docs/RC_VERIFICATION_REPORT.md missing required verification marker "${marker}"`);
  }

  assert.ok(readText('README.md').includes('docs/RC_VERIFICATION_REPORT.md'), 'README.md must link docs/RC_VERIFICATION_REPORT.md');
});

test('CI git-log PII scan scopes to HEAD and multi-store submission kit stager (npm run package:store-kit) produces checksummed kit', () => {
  const ciYaml = readText('.github/workflows/ci.yml');
  assert.ok(
    ciYaml.includes("['git', 'log', '-p', 'HEAD']"),
    'ci.yml must scan git log -p HEAD so unrelated remote bot branches do not trigger false positives'
  );

  const pkg = readJson('package.json');
  assert.equal(pkg.scripts?.['package:store-kit'], 'python3 -B compliance/scripts/stage_store_kit.py');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexiweft-store-kit-'));
  try {
    execFileSync(
      'python3',
      ['-B', path.join(ROOT, 'compliance', 'scripts', 'stage_store_kit.py'), '--out-dir', tmpDir],
      { cwd: ROOT, encoding: 'utf8' }
    );
    for (const reqRel of [
      'chromium/lexiweft-chromium-0.1.0.zip',
      'firefox/lexiweft-firefox-0.1.0.zip',
      'firefox/lexiweft-source-0.1.0.zip',
      'safari/lexiweft-safari-0.1.0.zip',
      'web-pwa/lexiweft-web-pwa-0.1.0.zip',
      'public-pages/privacy.html',
      'public-pages/support.html',
      'SUBMISSION_GUIDE.md',
      'KIT_SHA256SUMS.txt'
    ]) {
      assert.ok(fs.existsSync(path.join(tmpDir, reqRel)), `Store submission kit missing ${reqRel}`);
    }
    execFileSync('shasum', ['-a', '256', '-c', 'KIT_SHA256SUMS.txt'], { cwd: tmpDir, encoding: 'utf8' });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CI SLSA build provenance job is public-tag gated, SHA-pinned, and scopes id-token/attestations write to that job only', () => {
  const ciYaml = readText('.github/workflows/ci.yml');
  const jobStart = ciYaml.indexOf('  attest-slsa-provenance:');
  assert.ok(jobStart > 0, 'ci.yml must define the attest-slsa-provenance job');

  const header = ciYaml.slice(0, ciYaml.indexOf('jobs:'));
  assert.match(header, /permissions:\s*\n\s*contents:\s*read\s*\n/, 'Workflow-level permissions must stay contents: read');
  assert.equal(header.includes('id-token'), false, 'id-token: write must never be granted workflow-wide');

  const jobBlock = ciYaml.slice(jobStart);
  assert.ok(
    jobBlock.includes("startsWith(github.ref, 'refs/tags/v')") && jobBlock.includes('github.event.repository.private == false'),
    'Attestation job must run only on public v* tag pushes'
  );
  assert.match(jobBlock, /id-token:\s*write/);
  assert.match(jobBlock, /attestations:\s*write/);
  assert.match(
    jobBlock,
    /uses:\s*actions\/attest-build-provenance@[0-9a-f]{40}\s+#\s*v\d+\.\d+\.\d+/,
    'attest-build-provenance must be pinned to a 40-char commit SHA'
  );
  assert.ok(jobBlock.includes('subject-checksums: dist/SHA256SUMS.txt'), 'Attestation subjects must come from dist/SHA256SUMS.txt');
});
