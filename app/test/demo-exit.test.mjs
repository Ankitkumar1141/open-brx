// The demo had no way out (bench 2026-12-29): an App Store reviewer on an iPhone has no keyboard and no reload.
// The idle button reads DEMO, and every demo screen carries an EXIT DEMO bar outside the HUD frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeEl } from './_helpers.mjs';
import { installDemoBar } from '../src/demobar.js';
import { _idle } from '../src/hud/lobby.js';

const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const APP = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

function rig(search, platform = 'web') {
  const classes = new Set(), els = { stage: makeEl('stage'), exitdemo: makeEl('exitdemo') };
  els.stage.classList = { add: c => classes.add(c), remove: c => classes.delete(c), toggle() {} };
  const went = [];
  let refits = 0;
  const on = installDemoBar({ doc: { getElementById: id => els[id] || null }, loc: { search, pathname: '/index.html', replace: u => went.push(u) },
    platform, refit: () => { refits++; } });
  return { on, classes, exit: els.exitdemo, went, get refits() { return refits; } };
}

test('a demo shows the bar, and EXIT DEMO goes to the normal start screen', () => {
  const r = rig('?demo');
  assert.equal(r.on, true);
  assert.deepEqual([...r.classes], ['demo']);
  assert.equal(r.refits, 1, 'the frame must scale again under the bar');
  r.exit.onclick();
  assert.deepEqual(r.went, ['/index.html'], 'the same page with no query');
});

test('every demo variant has the way out', () => {
  for (const q of ['?demo&kit', '?demo&kit&locked', '?demo&night']) assert.equal(rig(q).on, true, q);
});

test('no bar outside the demo, and none on the stage harness', () => {
  for (const q of ['', '?gun=GUN-A', '?demo&stage=live', '?stage']) {
    const r = rig(q);
    assert.equal(r.on, false, q);
    assert.deepEqual([...r.classes], [], q);
    assert.equal(r.exit.onclick, undefined, q);
  }
});

test('Android draws its status bar over the web view, so the bar goes under it', () => {
  assert.ok(rig('?demo', 'android').classes.has('osbar'));
  assert.ok(!rig('?demo', 'ios').classes.has('osbar'), 'the iPhone app hides the status bar');
});

test('the bar is outside the HUD frame, so it covers no play information, and the app installs it', () => {
  assert.match(HTML, /<div id="stage">\s*<div id="demobar">[\s\S]*?<button id="exitdemo"[^>]*>EXIT DEMO<\/button>[\s\S]*?<\/div>\s*<div id="frame"/);
  assert.match(HTML, /#demobar\{display:none\}/);
  assert.match(HTML, /#stage\.demo\{[^}]*padding-top:calc\(var\(--demo-top\) \+ 48px\)!important/);
  assert.match(APP, /installDemoBar\(/);
});

test('the start screen button reads DEMO', () => {
  const html = _idle.call({ _idleMcLine: () => '', _scanList: () => '', bluetoothOn: true, locationOn: true }, {});
  assert.match(html, /data-act="onDemo"><span class="unskew">DEMO<\/span>/);
  assert.doesNotMatch(html, /DESKTOP/);
});
