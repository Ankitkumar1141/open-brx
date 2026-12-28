// F729: an operator-named address (typed or scanned, `mc_auto` false) keeps priority for 20 s, then discovery runs
// beside it. And the F443 MC-link lock holds only for a station really in play: `mcArmed` persists across sessions.
// The stored state is a station that ended a match in an earlier session, booted through the real utility.js, with the
// real sweep over a fake WebSocket and a mocked clock. A socket to DEAD never opens (as with a proxy that takes the
// TCP connection and answers nothing); one to LIVE opens at once.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { makeEl, flush } from './_helpers.mjs';
import { makeEnvelope, encode } from '../src/transport/envelope.js';
import { encodeUuid, PLAYER_STATE } from '../src/beacon.js';

const elements = new Map();
function elFor(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); }

global.document = { getElementById: elFor, querySelectorAll: () => [], documentElement: { dataset: {}, style: { setProperty() {} } }, activeElement: null };
global.window = {};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
const DEAD = 'ws://10.0.0.9:8766/ws', LIVE = 'ws://192.168.0.3:8766/ws';
const store = new Map([['brx.utility', JSON.stringify({ kind: 'control', team: 1, id: 1, thrV: 2, mc: DEAD, mc_auto: false,
  mcArmed: { game: 4, at: 1 }, hillEndsAt: 1000, mcLastBoundAt: Date.now() - 3 * 3600 * 1000 })]]);
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
};
global.location = { search: '', href: 'http://localhost/utility.html', replace() {} };

const up = new Set([LIVE]);
const sockets = [];
class FakeWebSocket {
  constructor(url) {
    this.url = url; this.readyState = 0; this.onopen = this.onmessage = this.onerror = this.onclose = null; sockets.push(this);
    if (up.has(url)) setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; if (this.onopen) this.onopen(); } }, 20);
  }
  send() {}
  close() { this.readyState = 3; }
}
Object.defineProperty(global, 'WebSocket', { value: FakeWebSocket, configurable: true, writable: true });

const realSetTimeout = global.setTimeout;
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });

await import('../src/utility.js');
for (let i = 0; i < 1000 && !global.window?.brxUtility?.transport; i++) await new Promise(r => realSetTimeout(r, 5));
const api = global.window.brxUtility;
assert.ok(api && api.transport, 'utility.js did not boot and dial the stored address');
global.window.Capacitor = { isNativePlatform: () => true };   // set after boot: discovery is native only

async function advance(ms) {
  for (let t = 0; t < ms; t += 100) { mock.timers.tick(100); await flush(); }
}
const searched = () => api.log.filter(l => /searching this Wi-Fi/.test(l)).length;
function type(url) { elFor('mcUrl').value = url; elFor('btnMc').onclick(); }
function welcome(url) {
  const s = sockets.findLast(x => x.url === url && x.readyState === 1);
  s.onmessage({ data: encode(makeEnvelope('welcome', { session_id: 's1', server_t: Date.now(), seq_hi: 0 })) });
}
function stop() { if (api.sweeper) api.sweeper.stop(); }

test('boot: a named address with no welcome for 20 s lets discovery join another MC, despite a match ended last session', async () => {
  assert.equal(api.transport.url, DEAD);
  await advance(19000);
  assert.equal(api.transport.url, DEAD, 'the named address has 20 s to itself');
  assert.equal(searched(), 0);
  assert.ok(!sockets.some(s => s.url === LIVE), 'no probe either');
  await advance(9000);
  assert.equal(searched(), 1, 'one line says why');
  assert.equal(api.transport.url, LIVE);
  welcome(LIVE);
  await flush();
  assert.equal(api.transport.state, 'bound', 'the station joins it');
  assert.equal(api.settings.mc, LIVE);
  stop();
});

test('a typed address is dialled on a station whose match is over', async () => {
  const typed = 'ws://10.0.0.55:8766/ws';
  api.settings.mcArmed = { game: 4 }; api.settings.mcLastBoundAt = Date.now() - 1000;   // recent, but the hill ended
  api.settings.hillEndsAt = 1000;
  type(typed);
  assert.equal(api.transport.url, typed);
  assert.equal(api.settings.mc, typed);
  stop();
});

test('a typed address is dialled on a station whose arming is stale', async () => {
  const typed = 'ws://10.0.0.56:8766/ws';
  api.settings.hillEndsAt = null; api.settings.mcLastBoundAt = Date.now() - 3 * 3600 * 1000;
  type(typed);
  assert.equal(api.transport.url, typed);
  stop();
});

test('in a live match with a recent bind, a typed address is refused and no search starts', async () => {
  const held = api.transport.url;
  api.settings.hillEndsAt = null; api.settings.mcLastBoundAt = Date.now();
  type('ws://10.0.0.57:8766/ws');
  assert.equal(api.transport.url, held);
  assert.equal(api.settings.mc, held);
  const before = searched(), probes = sockets.filter(s => s.url === LIVE).length;
  await advance(60000);
  assert.ok(searched() <= before, 'no new search');   // the log is a ring: an old line may have left it
  assert.equal(sockets.filter(s => s.url === LIVE).length, probes);
  stop();
});

test('a named MC that answers within the 20 s wins: no search', async () => {
  const late = 'ws://10.0.0.58:8766/ws';
  api.settings.mcArmed = null; api.settings.mcLastBoundAt = 0;
  const before = searched();
  type(late);
  await advance(12000);
  up.add(late);                        // MC comes up, and its next redial opens and is welcomed
  const sock = async () => {
    for (let i = 0; i < 200; i++) {
      const s = sockets.findLast(x => x.url === late && x.readyState === 1);
      if (s) return s;
      await advance(100);
    }
    assert.fail('the named address was not redialled');
  };
  const s = await sock();
  assert.ok(s);
  welcome(late);
  await advance(20000);
  assert.equal(searched(), before);
  assert.equal(api.transport.url, late);
  stop();
});

test('a tamper lock keeps discovery off another MC, and a refusal by the named MC does not', async () => {
  const named = 'ws://10.0.0.59:8766/ws';
  api.settings.mcLastBoundAt = 0;
  type(named);
  api.settings.mcLastBoundAt = 0;   // the drop from the last MC stamped it
  api.settings.mcArmed = { game: 5 }; api.settings.lockUntil = Date.now() + 10 * 60000;
  const before = searched();
  await advance(30000);
  assert.equal(searched(), before, 'the lock holds: no search');
  api.settings.lockUntil = 0;
  up.add(named);
  let s = null;
  for (let i = 0; i < 400 && !s; i++) { await advance(100); s = sockets.findLast(x => x.url === named && x.readyState === 1); }
  s.onclose({ code: 4003, reason: 'gun or node in use' });
  assert.equal(api.transport.state, 'rejected', 'control: the named MC refused us');
  up.delete(named);
  const joins = () => api.log.filter(l => l.includes('CONNECTING ' + LIVE)).length, was = joins();
  await advance(40000);
  assert.ok(joins() > was, 'the other MC is dialled');
  stop();
});

/** A player in this match, heard on the air for one tick. */
async function hearLivePlayer() {
  const adv = encodeUuid({ role: 'player', id: 7, team: 0, state: PLAYER_STATE.alive | PLAYER_STATE.live, game: 5 });
  api.presence.observe([adv], -50, Date.now());
  await advance(600);
}

test('a hill out of Wi-Fi for a long match stays locked while it hears live players, and frees 10 minutes after', async () => {
  if (api.transport) api.transport.close();
  Object.assign(api.settings, { kind: 'control', mcArmed: { game: 5 }, hillEndsAt: null, lockUntil: 0,
    mcLastBoundAt: Date.now() - 30 * 60000, liveHeardAt: 0 });
  await hearLivePlayer();
  assert.ok(api.settings.liveHeardAt > 0, 'control: the station noted the live player');
  const held = api.settings.mc, other = 'ws://10.0.0.60:8766/ws';
  type(other);
  assert.equal(api.settings.mc, held, 'a typed address is refused');
  api.joinFromMdns(other);
  assert.ok(!sockets.some(s => s.url === other), 'and discovery does not join it');
  await advance(11 * 60000);
  type(other);
  assert.equal(api.settings.mc, other);
  stop();
});

test('a finished hill match is not locked, even with a live player heard', async () => {
  Object.assign(api.settings, { mcArmed: { game: 5 }, hillEndsAt: 1000, mcLastBoundAt: Date.now() - 30 * 60000, liveHeardAt: 0 });
  await hearLivePlayer();
  const other = 'ws://10.0.0.61:8766/ws';
  type(other);
  assert.equal(api.settings.mc, other);
  stop();
});

/** Heard live in game 5 and then ended there, as a station that follows it knows; MC then armed game 6. */
async function followedEndThenArmed(kind) {
  api.pu.item = { kind: 'overshield', amount: 50, spawn_every_s: 60, first_at_s: 60, name: 'OVERSHIELD', color: '#3cf' };
  if (api.transport) api.transport.close();
  Object.assign(api.settings, { kind, live: true, game: 5, mcArmed: { game: 5 }, hillStartsAt: null, hillEndsAt: null, lockUntil: 0, mc_auto: true, mcLastBoundAt: Date.now(), liveHeardAt: 0 });
  const say = async (live, n) => { for (let i = 0; i < n; i++) {
    api.presence.observe([encodeUuid({ role: 'player', id: 7, team: 0, state: PLAYER_STATE.alive | (live ? PLAYER_STATE.live : 0), game: 5, scopeKinds: 7, scope: 0xffff })], -50, api.stationNow());
    api.tick(); await advance(300);
  } };
  await say(true, 4); await say(false, 4);
  assert.equal(api.statusBody()[kind].follows, true, 'setup: it follows game 5');
}
for (const kind of ['control', 'powerup']) {
  test(`review 2026-12-27: the end of the last game does not free a ${kind} station that MC armed for the next one`, async () => {
    await followedEndThenArmed(kind);
    const n = kind === 'control' ? 1 : 2, free = `ws://10.0.1.${n}:8766/ws`, other = `ws://10.0.2.${n}:8766/ws`;
    api.joinFromMdns(free);
    assert.ok(sockets.some(s => s.url === free), 'CONTROL: game 5 is over and nothing else is armed, so it may join');
    api.transport.close(); stop();
    Object.assign(api.settings, { game: 6, mcArmed: { game: 6 }, hillStartsAt: api.stationNow() + 30_000, hillEndsAt: null, mcLastBoundAt: Date.now() });
    const held = api.settings.mc;
    api.joinFromMdns(other);
    assert.ok(!sockets.some(s => s.url === other), 'discovery does not take it to another MC');
    type(other);
    assert.equal(api.settings.mc, held, 'and the link lock holds');
    stop();
  });
}

test('review 2026-12-27: an open range edit does not let discovery join another MC in play; a typed address still works', async () => {
  if (api.transport) api.transport.close();
  Object.assign(api.settings, { kind: 'control', game: 9, mcArmed: { game: 9 }, hillStartsAt: null, hillEndsAt: null, lockUntil: 0, mc_auto: true, mcLastBoundAt: Date.now(), liveHeardAt: 0 });
  api.openRangeEdit();
  assert.equal(api.rangeEditing, true);
  const other = 'ws://10.0.0.64:8766/ws', typed = 'ws://10.0.0.65:8766/ws';
  api.joinFromMdns(other);
  assert.ok(!sockets.some(s => s.url === other), 'the open window (or a camera scan that holds it) is for the operator only');
  type(typed);
  assert.equal(api.settings.mc, typed, 'the operator can still name an address');
  stop();
});
