// F729: a utility phone that remembered an address by itself (`settings.mc_auto`) must not sit on the redial of a dead
// host while the sweep keeps finding the live MC. The real utility.js and Transport, a fake WebSocket, a mocked clock.
// A socket to DEAD_HOST never opens; a socket to any other host opens only when a test says so.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { makeEl, flush } from './_helpers.mjs';

const elements = new Map();
function elFor(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); }

global.document = { getElementById: elFor, querySelectorAll: () => [], documentElement: { dataset: {} }, activeElement: null };
global.window = {};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
const store = new Map();
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
};
global.location = { search: '', href: 'http://localhost/utility.html', replace() {} };

const sockets = [];
class FakeWebSocket {
  constructor(url) { this.url = url; this.readyState = 0; this.onopen = this.onmessage = this.onerror = this.onclose = null; sockets.push(this); }
  send() {}
  close() { this.readyState = 3; }
  open() { this.readyState = 1; if (this.onopen) this.onopen(); }
}
Object.defineProperty(global, 'WebSocket', { value: FakeWebSocket, configurable: true, writable: true });

const realSetInterval = global.setInterval, realSetTimeout = global.setTimeout;
global.setInterval = (...a) => { const h = realSetInterval(...a); h.unref?.(); return h; };
global.setTimeout = (...a) => { const h = realSetTimeout(...a); h.unref?.(); return h; };

await import('../src/utility.js');
for (const t0 = Date.now(); !global.window?.brxUtility && Date.now() - t0 < 5000;) {
  await new Promise(r => realSetTimeout(r, 5));
}
const api = global.window.brxUtility;
assert.ok(api, 'utility.js did not publish window.brxUtility: module load itself failed');

const DEAD = 'ws://10.0.0.9:8766/ws', LIVE = 'ws://10.0.0.77:8766/ws', OTHER = 'ws://10.0.0.88:8766/ws';
/** Move the mocked clock on in small steps, letting the sweep's promises run between them. */
async function advance(ms) {
  for (let t = 0; t < ms; t += 100) { mock.timers.tick(100); await flush(); }
}
/** The start of a session that remembered DEAD by itself: the redial of that address is running. */
function bootOnDeadAddress() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  sockets.length = 0;
  api.settings.mc = DEAD; api.settings.mc_auto = true; api.settings.mcArmed = null; api.settings.live = false;
  api.connectMc(DEAD, { trusted: false });
}
function end() {
  if (api.sweeper) api.sweeper.stop();
  if (api.transport) api.transport.close();
  mock.timers.reset();
}
const sweepFinds = url => api.startLanSweep({ sweep: async () => url });   // the shipped 4 s / 30 s timing
const dialledTo = url => sockets.some(s => s.url === url);

test('the first sweep hit replaces a remembered address that has not answered', async () => {
  bootOnDeadAddress();
  try {
    sweepFinds(LIVE);
    await advance(4500);
    assert.equal(api.transport.url, LIVE, 'the MC the sweep found is dialled at the first round');
    assert.ok(dialledTo(LIVE));
  } finally { end(); }
});

test('the sweep puts the phone`s own /24 first', async () => {
  bootOnDeadAddress();
  try {
    let planned = null;
    api.startLanSweep({ wifiInfo: async () => ({ wifi: true, ipv4: '10.20.30.40' }), sweep: async o => { planned ??= o.subnets; return null; } });
    await advance(4500);
    assert.equal(planned && planned[0], '10.20.30');
  } finally { end(); }
});

test('a dial that only just started is left alone', async () => {
  bootOnDeadAddress();
  try {
    api.startLanSweep({ firstDelayMs: 500, sweep: async () => LIVE });
    await advance(1000);
    assert.equal(api.transport.url, DEAD, 'a dial gets time to open its socket before a hit may cut it');
  } finally { end(); }
});

test('a socket that is open and waiting for the welcome is not cut', async () => {
  bootOnDeadAddress();
  try {
    sockets.at(-1).open();                        // the remembered host answered: the welcome is still to come
    sweepFinds(LIVE);
    await advance(4500);
    assert.equal(api.transport.url, DEAD);
    assert.ok(!dialledTo(LIVE));
  } finally { end(); }
});

test('two MCs: the hit just dialled is not swapped out before it can answer', async () => {
  bootOnDeadAddress();
  try {
    sweepFinds(LIVE);
    await advance(4500);
    assert.equal(api.transport.url, LIVE, 'control: the first hit took over');
    api.sweeper.stop();
    api.startLanSweep({ firstDelayMs: 500, sweep: async () => OTHER });
    await advance(1000);
    assert.equal(api.transport.url, LIVE, 'no flapping between two MCs');
  } finally { end(); }
});

test('a hit that never welcomes gives the dial back to the remembered address', async () => {
  bootOnDeadAddress();
  try {
    sweepFinds(LIVE);
    await advance(4500);
    assert.equal(api.transport.url, LIVE, 'control: the hit took over');
    api.sweeper.stop();
    await advance(10500);                         // the welcome window of that dial runs out
    assert.equal(api.transport.url, DEAD);
  } finally { end(); }
});

test('a clock that steps back does not freeze the age of the dial', async () => {
  bootOnDeadAddress();
  try {
    mock.timers.setTime(1000);
    assert.equal(api.transport.silentMs, 0);
    await advance(3500);
    assert.ok(api.transport.silentMs >= 3000);
  } finally { end(); }
});

test('mDNS does not replace an address the operator typed', async () => {
  bootOnDeadAddress();
  try {
    api.settings.mc_auto = false;
    await advance(3500);
    api.joinFromMdns(LIVE);
    assert.equal(api.transport.url, DEAD);
    api.settings.mc_auto = true;
    api.joinFromMdns(LIVE);
    assert.equal(api.transport.url, LIVE, 'control: an automatic address gives way');
  } finally { end(); }
});

test('a socket that is never welcomed stops counting as an answer, even if it never closes', async () => {
  bootOnDeadAddress();
  try {
    sockets.at(-1).open();                        // upgraded, then nothing: the fake close() fires no onclose
    api.startLanSweep({ firstDelayMs: 9000, sweep: async () => LIVE });
    await advance(9500);
    assert.equal(api.transport.url, LIVE);
  } finally { end(); }
});

test('mDNS does not cut a socket that is open and waiting for the welcome', async () => {
  bootOnDeadAddress();
  try {
    sockets.at(-1).open();
    await advance(3500);
    api.joinFromMdns(LIVE);
    assert.equal(api.transport.url, DEAD);
  } finally { end(); }
});

test('an address the operator typed still wins', async () => {
  bootOnDeadAddress();
  try {
    api.settings.mc_auto = false;                  // typed, scanned or tapped: never the sweep's to replace
    sweepFinds(LIVE);
    await advance(40000);
    assert.equal(api.transport.url, DEAD);
    assert.ok(!dialledTo(LIVE));
  } finally { end(); }
});
