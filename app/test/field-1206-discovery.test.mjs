// F696 (field 2026-12-06): phones on the travel router's 192.168.8.x never found MC by the sweep.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sweepPlan, localIpFrom, sweepOnNetworkUp, sweepForMc, DEFAULT_SUBNETS } from '../src/transport/discover.js';
import { McLink } from '../src/transport/mclink.js';
import { nativeWifiInfo, openWifiPanel } from '../src/transport/netsocket.js';

const android = { getPlatform: () => 'android', isPluginAvailable: n => n === 'BrxNet' };
const web = { getPlatform: () => 'web', isPluginAvailable: () => false };

test('F696: the travel router range is swept with no join and no address', () => {
  assert.ok(DEFAULT_SUBNETS.includes('192.168.8'));
  assert.ok(sweepPlan({}).subnets.includes('192.168.8'));
});

test('F696: BrxNet wifiInfo gives the sweep the phone\'s own /24, first, ahead of a stale remembered join', async () => {
  const plugin = { wifiInfo: async () => ({ wifi: true, ipv4: '192.168.8.137', ssid: 'Field', cellular: false }) };
  const info = await nativeWifiInfo({ capacitor: android, plugin });
  const plan = sweepPlan({ localIp: localIpFrom(info), joinUrl: 'ws://192.168.0.233:8766/ws' });
  assert.equal(plan.subnets[0], '192.168.8');
  assert.equal(plan.subnets[1], '192.168.0');
});

test('F696: the HUD sweep reads the address from its status source', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  let plan = null;
  await mc.sweepHud({ isBound: () => false, isOnline: () => true,
    getNetworkStatus: async () => ({ wifi: true, ipv4: '10.9.8.7', ssid: null, cellular: false }),
    joinUrl: () => null, remembered: () => '', wsFactory: () => null, isPaused: () => false, log: () => {},
    onFound: () => {}, sweep: async p => { plan = p; return null; } });
  assert.equal(plan.subnets[0], '10.9.8');
});

test('F696: a sweep asked for while one runs runs once more after it, with a fresh address', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  const plans = [];
  let ip = null, release;
  const first = new Promise(r => { release = r; });
  const opts = { isBound: () => false, isOnline: () => true,
    getNetworkStatus: async () => ({ wifi: !!ip, ipv4: ip, ssid: null, cellular: false }),
    joinUrl: () => null, remembered: () => '', wsFactory: () => null, isPaused: () => false, log: () => {},
    onFound: () => {}, sweep: async p => { plans.push(p.subnets[0]); if (plans.length === 1) await first; return null; } };
  const stops = [];
  opts.sweep = async p => { plans.push(p.subnets[0]); if (plans.length === 1) { await first; stops.push(p.shouldStop()); } return null; };
  const boot = mc.sweepHud(opts);              // the boot sweep, before the phone is on Wi-Fi
  await new Promise(r => setTimeout(r, 0));
  ip = '192.168.8.40';
  await mc.sweepHud(opts);                     // the network-up sweep, while the boot sweep still runs
  await mc.sweepHud(opts);                     // a second request folds into the same re-run
  release();
  await boot;
  assert.equal(plans.length, 1 + DEFAULT_SUBNETS.length - 1, 'the boot pass, then ONE round: the own subnet with each other range');
  assert.equal(plans[1], '192.168.8');
  assert.deepEqual(stops, [true], 'the new request stopped the running pass at its next check');
});

test('F696: wifiInfo is null off Android, with no plugin method, or when the call throws, and cleans its fields', async () => {
  assert.equal(await nativeWifiInfo({ capacitor: web, plugin: { wifiInfo: async () => ({ ipv4: '1.2.3.4' }) } }), null);
  assert.equal(await nativeWifiInfo({ capacitor: android, plugin: {} }), null);
  assert.equal(await nativeWifiInfo({ capacitor: android, plugin: { wifiInfo: async () => { throw new Error('x'); } } }), null);
  assert.deepEqual(await nativeWifiInfo({ capacitor: android, plugin: { wifiInfo: async () => ({ wifi: 1, ipv4: 7, ssid: '' }) } }),
    { wifi: true, ipv4: null, ssid: null, cellular: false });
});

test('F696: a network that comes back on Wi-Fi while unbound sweeps again; bound, down or cellular does not', () => {
  assert.equal(sweepOnNetworkUp({ up: true, connectionType: 'wifi', bound: false }), true);
  assert.equal(sweepOnNetworkUp({ up: true, connectionType: 'wifi', bound: true }), false);
  assert.equal(sweepOnNetworkUp({ up: false, connectionType: 'wifi', bound: false }), false);
  assert.equal(sweepOnNetworkUp({ up: true, connectionType: 'cellular', bound: false }), false);
});

test('F699: openWifiPanel calls the plugin on Android and reports false elsewhere or on a refusal', async () => {
  let calls = 0;
  assert.equal(await openWifiPanel({ capacitor: android, plugin: { openWifiPanel: async () => { calls++; } } }), true);
  assert.equal(calls, 1);
  assert.equal(await openWifiPanel({ capacitor: web, plugin: { openWifiPanel: async () => { calls++; } } }), false);
  assert.equal(await openWifiPanel({ capacitor: android, plugin: { openWifiPanel: async () => { throw new Error('no'); } } }), false);
  assert.equal(calls, 1);
});

test('F698: the preflight reports the held Wi-Fi by name, cellular as read, and keeps Capacitor\'s reading with no native one', async () => {
  const { wifiPreflight } = await import('../src/transport/discover.js');
  assert.deepEqual(wifiPreflight({ wifi: true, ipv4: '192.168.8.40', ssid: 'FieldNet', cellular: false }, false), { ssid: 'FieldNet', wifi_ip: '192.168.8.40', ssid_ok: true, cellular_off: true });
  assert.deepEqual(wifiPreflight({ wifi: false, ipv4: null, ssid: 'Old', cellular: true }, true), { ssid: null, wifi_ip: null, ssid_ok: false, cellular_off: false });
  assert.deepEqual(wifiPreflight(null, true), { ssid: null, wifi_ip: null, ssid_ok: true }, 'unknown cellular is left out, never true');
});

// Bench 2026-12-30: Android sent `network up (wifi)` every few seconds, and each one restarted the sweep at host 1.
const hudSweep = (over) => ({ isBound: () => false, isOnline: () => true,
  getNetworkStatus: async () => ({ ipv4: '192.168.0.40' }), joinUrl: () => null, remembered: () => '',
  wsFactory: () => null, isPaused: () => false, log: () => {}, onFound: () => {}, wait: async () => {}, ...over });

test('requests on the same network let one sweep reach host 254', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  const target = 'ws://192.168.0.254:8766/ws';
  let probes = 0, firstHost = 0, found = null;
  const opts = hudSweep({ onFound: url => { found = url; } });
  opts.wsFactory = url => {
    if (url === 'ws://192.168.0.1:8766/ws') firstHost++;
    if (++probes % 40 === 0 && probes <= 200) mc.sweepHud(opts);
    const ws = { close() {} };
    setImmediate(() => (url === target ? ws.onopen?.() : ws.onclose?.()));
    return ws;
  };
  opts.sweep = o => sweepForMc({ ...o, pacingMs: 0 });
  await mc.sweepHud(opts);
  assert.equal(found, target);
  assert.equal(firstHost, 1, 'no restart from host 1');
});

test('a request on the same network does not stop the pass, a new local address does', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  let ip = '192.168.0.40';
  const own = [], stops = [];
  const opts = hudSweep({ getNetworkStatus: async () => ({ ipv4: ip }) });
  opts.sweep = async p => {
    own.push(p.subnets[0]);
    if (own.length > 1) return null;
    await mc.sweepHud(opts);
    stops.push(p.shouldStop());
    ip = null; await mc.sweepHud(opts);         // Wi-Fi blinks: no address is not a new network
    stops.push(p.shouldStop());
    ip = '192.168.8.40'; await mc.sweepHud(opts);
    stops.push(p.shouldStop());
    return null;
  };
  await mc.sweepHud(opts);
  assert.deepEqual(stops, [false, false, true]);
  assert.deepEqual([...new Set(own)], ['192.168.0', '192.168.8']);
});

test('the own subnet takes turns with each other range, and every range is reached while requests repeat', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  const order = [];
  let waits = 0;
  const opts = hudSweep({ wait: async () => { waits++; order.push('wait'); } });
  opts.sweep = async p => {
    order.push(p.subnets.join('+'));
    if (!waits) await mc.sweepHud(opts);        // Android asks again during each pass
    assert.equal(p.shouldStop(), false);
    return null;
  };
  await mc.sweepHud(opts);
  const round = DEFAULT_SUBNETS.filter(sn => sn !== '192.168.0').map(sn => `192.168.0+${sn}`);
  assert.deepEqual(order, [...round, 'wait', ...round]);
});

test('a network reading that answers late, after a newer one, does not stop the new pass', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  let ip = '192.168.0.40', release;
  const own = [];
  const opts = hudSweep({ getNetworkStatus: async () => ({ ipv4: ip }) });
  let late;
  opts.sweep = async p => {
    own.push(p.subnets[0]);
    if (own.length === 1) {
      const gate = new Promise(r => { release = r; });
      late = mc.sweepHud({ ...opts, getNetworkStatus: async () => { await gate; return { ipv4: '192.168.0.40' }; } });
      ip = '192.168.8.40'; await mc.sweepHud(opts);
      return null;
    }
    if (own.length === 2) { release(); await late; assert.equal(p.shouldStop(), false, 'an old reading stopped it'); }
    return null;
  };
  await mc.sweepHud(opts);
  assert.equal(own[1], '192.168.8');
});

test('a hit on the old network is dropped when a request is still reading the new one, and the new one is swept', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  let ip = '192.168.0.40';
  const own = [], found = [];
  const opts = hudSweep({ getNetworkStatus: async () => ({ ipv4: ip }), onFound: url => found.push(url) });
  opts.sweep = async p => {
    own.push(p.subnets[0]);
    if (own.length > 1) return own.length === 2 ? 'ws://192.168.8.5:8766/ws' : null;
    ip = '192.168.8.40';
    const slow = (n, addr) => mc.sweepHud({ ...opts, getNetworkStatus: async () => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); return { ipv4: addr }; } });
    void slow(2, '192.168.0.40');
    setImmediate(() => { void slow(3, ip); void slow(4, null); });   // these start while the pass waits for the first reading
    return 'ws://192.168.0.5:8766/ws';
  };
  await mc.sweepHud(opts);
  assert.deepEqual(found, ['ws://192.168.8.5:8766/ws']);
  assert.deepEqual(own, ['192.168.0', '192.168.8']);
});

test('a new join hint on the same network does not stop the pass', async () => {
  const mc = new McLink({ policy: { sweep: 'hud' } });
  let hint = null, stop = null;
  const opts = hudSweep({ joinUrl: () => hint });
  opts.sweep = async p => {
    if (stop === null) { hint = 'ws://10.0.0.9:8786/ws'; await mc.sweepHud(opts); stop = p.shouldStop(); }
    return null;
  };
  await mc.sweepHud(opts);
  assert.equal(stop, false);
});
