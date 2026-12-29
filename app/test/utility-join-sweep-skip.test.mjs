// Field 2026-12-29: a sweep round ends at its first hit. A host on the phone's /24 that upgrades a websocket but never
// lets the phone join must not end every round, or a Mission Control later in the same /24 is never probed.
// Driven through the real utility.js: the real sweep over a fake WebSocket, and a mocked clock.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { makeEl, flush } from './_helpers.mjs';
import { makeEnvelope, encode } from '../src/transport/envelope.js';

const elements = new Map();
function elFor(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); }

global.document = { getElementById: elFor, querySelectorAll: () => [], documentElement: { dataset: {}, style: { setProperty() {} } }, activeElement: null };
global.window = {};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
const store = new Map();
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
};
global.location = { search: '', href: 'http://localhost/utility.html', replace() {} };

/** url -> what a server there does on the first frame (the hello). A url not here never opens. */
const servers = new Map();
const dialled = [];
class FakeWebSocket {
  constructor(url) {
    this.url = url; this.readyState = 0; this.onopen = this.onmessage = this.onerror = this.onclose = null; dialled.push(url);
    if (servers.has(url)) setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; if (this.onopen) this.onopen(); } }, 20);
  }
  send() { if (this.answered) return; this.answered = true; servers.get(this.url)?.(this); }
  close() { this.readyState = 3; }
}
Object.defineProperty(global, 'WebSocket', { value: FakeWebSocket, configurable: true, writable: true });
const welcomes = ws => ws.onmessage({ data: encode(makeEnvelope('welcome', { session_id: 's1', server_t: Date.now(), seq_hi: 0 })) });
const refuses = ws => ws.onclose({ code: 4001, reason: 'version' });
const saysNothing = () => {};

const realSetTimeout = global.setTimeout;
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });

await import('../src/utility.js');
for (let i = 0; i < 1000 && !global.window?.brxUtility; i++) await new Promise(r => realSetTimeout(r, 5));
const api = global.window.brxUtility;
assert.ok(api, 'utility.js did not publish window.brxUtility');

async function advance(ms) { for (let t = 0; t < ms; t += 100) { mock.timers.tick(100); await flush(); } }
const url = (net, host) => `ws://192.168.${net}.${host}:8766/ws`;
function reset() {
  api.sweeper?.stop();
  if (api.transport) api.transport.close();
  servers.clear();
  Object.assign(api.settings, { mc: '', mc_auto: true, mcArmed: null, live: false, mcLastBoundAt: 0, liveHeardAt: 0 });
}
const sweepOwn = net => api.startLanSweep({ firstDelayMs: 0, wifiInfo: async () => ({ wifi: true, ipv4: `192.168.${net}.20` }) });
/** Run until the phone is bound to `good`. @returns {Promise<number>} ms taken */
async function bindsTo(good, limit) {
  let ms = 0;
  for (; api.transport?.state !== 'bound' && ms < limit; ms += 100) await advance(100);
  assert.equal(api.transport?.url, good);
  assert.equal(api.transport.state, 'bound', `bound within ${limit / 1000} s`);
  assert.equal(api.settings.mc, good);
  return ms;
}

test('a swept .1 that refuses does not starve the MC at .254', async () => {
  reset();
  servers.set(url(91, 1), refuses); servers.set(url(91, 254), welcomes);
  sweepOwn(91);
  await bindsTo(url(91, 254), 60000);
});

test('a swept .1 that opens and never welcomes does not starve the MC at .254', async () => {
  reset();
  servers.set(url(92, 1), saysNothing); servers.set(url(92, 254), welcomes);
  sweepOwn(92);
  await bindsTo(url(92, 254), 180000);
});

test('the remembered .1 that refuses at boot does not starve the MC at .254', async () => {
  reset();
  servers.set(url(93, 1), refuses); servers.set(url(93, 254), welcomes);
  api.settings.mc = url(93, 1);
  api.connectMc(url(93, 1), { trusted: false });
  await advance(500);
  assert.equal(api.transport.state, 'rejected', 'control');
  sweepOwn(93);
  await bindsTo(url(93, 254), 90000);
});

test('the remembered .1 that opens and never welcomes does not starve the MC at .254', async () => {
  reset();
  servers.set(url(94, 1), saysNothing); servers.set(url(94, 254), welcomes);
  api.settings.mc = url(94, 1);
  api.connectMc(url(94, 1), { trusted: false });
  sweepOwn(94);
  await bindsTo(url(94, 254), 300000);
});

test('an address that gave no welcome is passed over for 2 minutes, then probed again', async () => {
  reset();
  const bad = url(95, 7);
  let skip = () => false;
  api.startLanSweep({ firstDelayMs: 0, sweep: async o => { skip = o.skip; return skip(bad) ? null : bad; } });
  servers.set(bad, saysNothing);
  await advance(500);
  assert.equal(api.transport.url, bad, 'control: dialled');
  assert.equal(skip(bad), false, 'not while it may still welcome');
  await advance(11000);
  assert.equal(skip(bad), true);
  await advance(121000);
  assert.equal(skip(bad), false);
});

test('a hit that the in-play lock refuses is passed over too, and is never dialled', async () => {
  reset();
  Object.assign(api.settings, { mc: url(96, 2), mcArmed: { game: 9 }, live: true, mcLastBoundAt: Date.now() });
  const other = url(96, 8);
  let skip = () => false;
  api.startLanSweep({ firstDelayMs: 0, sweep: async o => { skip = o.skip; return skip(other) ? null : other; } });
  await advance(500);
  assert.ok(!dialled.includes(other));
  assert.equal(skip(other), true);
  api.sweeper.stop();
});

test('a join forgets the passed-over addresses', async () => {
  reset();
  const bad = url(97, 7), good = url(97, 9);
  let skip = () => false;
  api.startLanSweep({ firstDelayMs: 0, sweep: async o => { skip = o.skip; return skip(bad) ? null : bad; } });
  servers.set(bad, refuses);
  await advance(500);
  assert.equal(skip(bad), true, 'control');
  servers.set(good, welcomes);
  api.connectMc(good, { trusted: false });
  await advance(500);
  assert.equal(api.transport.state, 'bound', 'control');
  assert.equal(skip(bad), false);
});
