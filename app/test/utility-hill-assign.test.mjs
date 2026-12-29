// Bench 2026-12-29: a hill phone that MC assigned between two games showed MATCH OVER / NEUTRAL before the next push.
// Between games MC's station_config carries `ends_in_ms: 0` (the last match's END), and re-sends it at every hello. A hill
// with no part in that game shows WAITING. SCREEN only: the point still ends and freezes, so the follower and the tally
// are what they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEl } from './_helpers.mjs';
import { encodeUuid } from '../src/beacon.js';

const elements = new Map();
function elFor(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); }
global.document = { getElementById: elFor, querySelectorAll: () => [], documentElement: { dataset: {} }, activeElement: null };
global.window = {};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
const store = new Map();
global.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
let replaced = 0;
global.location = { search: '?stage', href: 'http://stage/?stage', replace() { replaced++; } };
const realSetInterval = global.setInterval, realSetTimeout = global.setTimeout, intervals = [];
global.setInterval = (...a) => { const h = realSetInterval(...a); h.unref?.(); intervals.push(h); return h; };
global.setTimeout = (...a) => { const h = realSetTimeout(...a); h.unref?.(); return h; };

/** Load utility.js as an app start does: it reads its saved settings, point and follower. */
let loads = 0, api;
async function load() {
  for (const h of intervals.splice(0)) clearInterval(h);   // the old instance must not write over the new one
  delete global.window.brxUtility;
  await import(`../src/utility.js?load=${++loads}`);
  for (const t0 = Date.now(); !global.window.brxUtility && Date.now() - t0 < 5000;) await new Promise(r => realSetTimeout(r, 5));
  api = global.window.brxUtility;
  assert.ok(api, 'utility.js did not publish window.brxUtility');
  api.useStationClock(() => T);
}
let T = Date.now() + 1_000_000;
await load();

const RED = 0;
const HILL = { kind: 'control', team: 255, id: 9 };
const RECAP = { ends_in_ms: 0, end_age_ms: 40_000 };
const advert = p => [encodeUuid({ role: 'player', id: p.id, team: p.team ?? RED, state: 1 | (p.live ? 128 : 0), game: p.game, scopeKinds: 1, scope: 1 << 9 })];
/** `ms` of 250 ms station ticks (each runs `controlTick`), every player in `players` heard strongly on each one. */
function stand(ms, players) {
  for (let k = 0; k < ms; k += 250) { T += 250; for (const p of players) api.onSighting(advert(p), -50, T); api.tick(); }
}
/** A phone with no assignment and no memory, as a first start. */
async function fresh() { store.clear(); T += 60_000; await load(); }
function screen() {
  api.render();
  return { state: elFor('gstate').textContent, pct: elFor('cpct').textContent, held: elFor('ctally').textContent };
}
const WAITING = { state: 'WAITING', pct: '', held: '' };
const assertWaiting = why => assert.deepEqual(screen(), WAITING, why);
const assertOver = why => { const s = screen(); assert.deepEqual([s.state, s.pct], ['MATCH OVER', 'MATCH OVER'], why); };
const pointState = () => ({ owner: api.point.owner, holdMs: { ...api.point.holdMs }, progress: api.point.progress });

test('newly assigned between games: WAITING, also on the re-send and after a reload', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 30, ...RECAP });
  assertWaiting('newly assigned');
  await api.applyStationConfig({ ...HILL, game: 30, ...RECAP });   // every hello and lock change re-sends it
  assertWaiting('the re-send');
  await load();
  assertWaiting('the flag survives a reload');
});

test('the waiting hill is still frozen: a present player changes no owner and no hold time', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 30, ...RECAP });
  const before = pointState();
  stand(15_000, [{ id: 3, game: 30 }]);
  assert.deepEqual(pointState(), before);
  assertWaiting('still waiting');
  await api.applyStationConfig({ ...HILL, game: 30 });   // CONTROL: unfrozen, the same player does count
  stand(3000, [{ id: 3, game: 30 }]);
  assert.ok(api.point.progress > before.progress, 'the player counts on a live hill');
});

test('a straggler of game 30, then game 31: the hill follows 31', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 30, ...RECAP });
  stand(2000, [{ id: 3, game: 30, live: true }]);
  await api.applyStationConfig({ ...HILL, game: 31 });
  stand(2000, [{ id: 4, game: 31, live: true }]);
  assert.equal(api.statusBody().control.game, 31);
});

test('an arming left from an earlier session (game 40), then an END for 41: WAITING', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 40 });
  await load();
  await api.applyStationConfig({ ...HILL, game: 41, ...RECAP });
  assertWaiting('it had no part in game 41');
});

test('a real match end shows MATCH OVER, also after a reload', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 31, starts_in_ms: 0, ends_in_ms: 60_000 });
  stand(12_000, [{ id: 3, game: 31 }]);
  await api.applyStationConfig({ ...HILL, game: 31, ends_in_ms: 0 });
  assertOver('the match ended');
  await api.applyStationConfig({ ...HILL, game: 31, ...RECAP });
  assertOver('a re-send keeps it');
  await load();
  assertOver('after a reload');
  await api.applyStationConfig({ ...HILL, id: 10, game: 31, ...RECAP });   // a new assignment
  assertWaiting('another station');
});

test('a later match on the SAME byte, out of MC range, shows its own MATCH OVER', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 30, ...RECAP });
  assertWaiting('setup');
  stand(12_000, [{ id: 3, game: 30, live: true }]);   // a match on byte 30: the hill follows it
  stand(1000, [{ id: 3, game: 30, live: false }]);    // its whistle
  assertOver('the real end');
});

test('a hill that follows game 61 had its part in it, though MC armed it with 60: MATCH OVER', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 60 });
  stand(12_000, [{ id: 3, game: 61, live: true }]);
  await api.applyStationConfig({ ...HILL, game: 61, ...RECAP });
  assertOver('its own match');
});

test('an END for another game leaves the recap of the match this hill followed', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 60 });
  stand(12_000, [{ id: 3, game: 61, live: true }]);
  stand(1000, [{ id: 3, game: 61, live: false }]);
  assertOver('setup: its match ended');
  await api.applyStationConfig({ ...HILL, game: 62, ...RECAP });
  assertOver('the END of 62 is not its match');
});

test('a config without an END ends the wait, so the next END is real', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 33, ...RECAP });
  assertWaiting('setup');
  await api.applyStationConfig({ ...HILL, game: 33 });   // the next push, on the same byte
  await api.applyStationConfig({ ...HILL, game: 33, starts_in_ms: 0, ends_in_ms: 60_000 });
  await api.applyStationConfig({ ...HILL, game: 33, ...RECAP });
  assertOver('its own END');
});

test('Domination ends, MC re-sends END with the next draft\'s mode: HELD stays the owned time', async () => {
  await fresh();
  const dom = { ...HILL, game: 50, mode: 'domination', letter: 'A', capture_s: 10, net_cap: 1 };
  await api.applyStationConfig({ ...dom, starts_in_ms: 0, ends_in_ms: 600_000 });
  stand(12_000, [{ id: 3, game: 50 }]);
  api.presence.players = () => [];
  stand(48_000, []);
  await api.applyStationConfig({ ...dom, ends_in_ms: 0 });
  stand(1000, []);   // the whistle's last step
  const owned = screen().held;
  assert.match(owned, /^HELD · RED 0:(4|5)\d$/, 'setup: the owned time');
  await api.applyStationConfig({ ...dom, mode: 'koth', ends_in_ms: 0 });
  assert.equal(screen().held, owned);
  await load();
  assert.equal(screen().held, owned, 'after a reload');
});

/** Release the phone while the BLE stop is still in flight; `during` runs in that gap. */
async function releaseWith(during) {
  let done;
  api.plugins.beacon = { isSupported: async () => ({ advertising: true }), start: async () => {}, stop: () => new Promise(r => { done = r; }) };
  const releasing = api.exitToHud({ released: true });
  for (let n = 0; n < 200 && !done; n++) await new Promise(r => realSetTimeout(r, 5));
  assert.ok(done, 'setup: the stop is in flight');
  await during();
  done();
  await releasing;
}

test('a release clears the arming, so the same hill assigned again between games waits', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 35, starts_in_ms: 0, ends_in_ms: 60_000 });
  await api.applyStationConfig({ ...HILL, game: 35, ...RECAP });
  assertOver('setup: it played');
  const was = replaced;
  await releaseWith(async () => {});
  assert.equal(api.settings.mcArmed, null);
  assert.equal(replaced, was + 1, 'it left for the HUD');
  store.delete('brx.role');
  await load();
  await api.applyStationConfig({ ...HILL, game: 35, ...RECAP });
  assertWaiting('a new assignment after the release');
});

test('a new assignment while the release awaits the BLE stop keeps the arming and the phone stays', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 36 });
  const was = replaced;
  await releaseWith(async () => { await api.applyStationConfig({ ...HILL, id: 10, game: 36 }); });
  assert.equal(api.settings.mcArmed?.game, 36);
  assert.equal(replaced, was, 'it left for the HUD anyway');
});

test('the SAME assignment again while the release awaits the BLE stop puts the advert back on air', async () => {
  await fresh();
  await api.applyStationConfig({ ...HILL, game: 37 });
  assert.equal(api.settings.live, true, 'setup: on air');
  await releaseWith(async () => { await api.applyStationConfig({ ...HILL, game: 37 }); });
  assert.equal(api.settings.mcArmed?.game, 37);
  assert.equal(api.settings.live, true, 'armed, but its advert is off');
});
