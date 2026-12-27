// F728: a plugin that `cap sync ios` silently leaves out must fail the iOS setup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { missingIosPlugins, REPLACED_ON_IOS } from '../scripts/check-ios-plugins.mjs';

function app(plugins, listed) {
  const dir = mkdtempSync(path.join(tmpdir(), 'brx-ios-plugins-'));
  const put = (file, body) => { mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); writeFileSync(path.join(dir, file), body); };
  put('package.json', JSON.stringify({ dependencies: Object.fromEntries(Object.keys(plugins).map(n => [n, '*'])) }));
  for (const [name, capacitor] of Object.entries(plugins)) put(`node_modules/${name}/package.json`, JSON.stringify({ name, capacitor }));
  put('ios/App/CapApp-SPM/Package.swift', listed.map(n => `        .package(name: "X", path: "../../../${n.startsWith('plugins/') ? n : `node_modules/${n}`}"),`).join('\n'));
  return dir;
}
const check = (t, plugins, listed, replaced = {}) => {
  const dir = app(plugins, listed);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return missingIosPlugins(dir, replaced);
};
const ios = { ios: { src: 'ios' } };

test('F728: a plugin that declares iOS and is not in Package.swift fails', t => {
  assert.deepEqual(check(t, { '@scope/a': ios, b: ios }, ['@scope/a']), ['b declares iOS but is not in CapApp-SPM/Package.swift']);
});

test('F728: a local plugin is listed by its plugins/ path, as cap sync writes it', t => {
  assert.deepEqual(check(t, { 'brx-x': ios }, ['plugins/brx-x']), []);
});

test('F728: an Android-only plugin and a plain library need no entry', t => {
  assert.deepEqual(check(t, { net: { android: { src: 'android' } }, lib: undefined }, []), []);
});

test('F728: a replaced plugin passes only with its stand-in declared and listed', t => {
  const replaced = { old: 'stand-in' };
  assert.deepEqual(check(t, { old: ios, 'stand-in': ios }, ['stand-in'], replaced), []);
  assert.equal(check(t, { old: ios, 'stand-in': ios }, [], replaced).length, 2);   // its own line, and the replacement's
  assert.equal(check(t, { old: ios }, [], replaced).length, 1);
  assert.equal(check(t, { old: ios, 'stand-in': { android: {} } }, [], replaced).length, 1, 'a stand-in that lost capacitor.ios');
});

test('F728: this app declares every stand-in, and ios-setup.sh runs the check after cap sync', () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const standIn of Object.values(REPLACED_ON_IOS)) {
    assert.equal(JSON.parse(read('package.json')).dependencies[standIn], `file:plugins/${standIn}`);
  }
  const setup = read('scripts/ios-setup.sh');
  assert.ok(setup.indexOf('node scripts/check-ios-plugins.mjs') > setup.indexOf('npx cap sync ios'));
});

test('F728: the stand-in registers the JS name that capacitor-zeroconf calls', () => {
  const swift = readFileSync(new URL('../plugins/brx-bonjour/ios/Sources/BrxBonjourPlugin/BrxBonjourPlugin.swift', import.meta.url), 'utf8');
  assert.match(swift, /jsName = "ZeroConf"/);
  assert.match(swift, /CAPPluginMethod\(name: "watch", returnType: CAPPluginReturnCallback\)/);
});
