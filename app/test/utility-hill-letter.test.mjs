// A94 (Tony 2026-12-27, after the first real Domination match: the scoreboard says A, B, C but no control point does):
// an armed phone station fills its screen with the game view, with the letter MC sends (the one the HUD shows), the
// game's name and the state. An older MC sends neither, and the view names a control point. The harness is `utility-hill-clock.test.mjs`'s: the REAL `utility.js` in `?stage`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEl } from './_helpers.mjs';
import { parseStationConfig } from '../src/stationconfig.js';

const elements = new Map();
function elFor(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); }
global.document = { getElementById: elFor, querySelectorAll: () => [], documentElement: { dataset: {} }, activeElement: null };
global.window = {};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
const store = new Map();
global.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
global.location = { search: '?stage', href: 'http://stage/?stage', replace() {} };
const realSetInterval = global.setInterval, realSetTimeout = global.setTimeout;
global.setInterval = (fn, ms, ...a) => { const t = realSetInterval(fn, ms, ...a); t.unref?.(); return t; };
global.setTimeout = (fn, ms, ...a) => { const t = realSetTimeout(fn, ms, ...a); t.unref?.(); return t; };

await import('../src/utility.js');
for (const t0 = Date.now(); !window.brxUtility && Date.now() - t0 < 5000;) await new Promise(r => realSetTimeout(r, 5));
const api = window.brxUtility;
assert.ok(api, 'utility.js did not publish window.brxUtility');

const hill = { kind: 'control', team: 255, id: 12, threshold: -78, game: 3, valid_ids: [11, 12, 13] };
const screen = () => ({ title: elFor('gtitle').textContent, letter: elFor('gletter').hidden ? '' : elFor('gletter').textContent, state: elFor('gstate').textContent });

test('the parse keeps a control station\'s mode and letter, and nothing else\'s', () => {
  const p = b => { const c = parseStationConfig(b); return [c.mode, c.letter]; };
  assert.deepEqual(p({ ...hill, mode: 'domination', letter: 'B' }), ['domination', 'B']);
  assert.deepEqual(p({ ...hill, mode: 'koth', letter: 'B' }), ['koth', null]);
  assert.deepEqual(p(hill), [null, null], 'an older MC');
  assert.deepEqual(p({ ...hill, mode: 'domination', letter: '<b>' }), ['domination', null]);
  assert.deepEqual(p({ ...hill, kind: 'respawn', mode: 'domination', letter: 'B' }), [null, null]);
});

test('Domination shows the letter and the game; KOTH the game only; an older MC the screen as before', async () => {
  await api.applyStationConfig({ ...hill, mode: 'domination', letter: 'B' });
  assert.deepEqual(screen(), { title: 'DOMINATION', letter: 'B', state: 'WAITING' });
  assert.equal(document.documentElement.dataset.view, 'game');
  await api.applyStationConfig({ ...hill, game: 4, mode: 'koth' });
  assert.deepEqual(screen(), { title: 'KING OF THE HILL', letter: '', state: 'WAITING' });
  await api.applyStationConfig({ ...hill, game: 5 });
  assert.deepEqual(screen(), { title: 'CONTROL POINT', letter: '', state: 'WAITING' });
});

test('a renamed hill repaints without restarting its advert, and a cleared one drops the letter', async () => {
  await api.applyStationConfig({ ...hill, game: 6, mode: 'domination', letter: 'B' });
  const before = api.diag().log.filter(l => /pretending to advertise/.test(l)).length;
  await api.applyStationConfig({ ...hill, game: 6, mode: 'domination', letter: 'A' });
  assert.equal(screen().letter, 'A');
  assert.equal(api.diag().log.filter(l => /pretending to advertise/.test(l)).length, before, 'the advert restarted');
  await api.clearedByMc();
  assert.equal(document.documentElement.dataset.view, 'setup', 'a cleared station goes back to the setup view');
  assert.equal(elFor('game').hidden, true);
});
