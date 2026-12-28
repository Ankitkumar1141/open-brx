// F731: a gun that never answers `$SPAWN` shows the power-cycle screen about 2 s after the write, not after F272's 12 s.
// The gun here is a small model on a mocked clock: it answers a delivered `$SPAWN` and `$LIFE` read, or it hangs, and the
// link can be late. `run` moves the clock in 50 ms steps with the app's 250 ms engine tick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { flush, mkStorage } from './_helpers.mjs';
import { Engine, PROBE_LIFE, SPAWN_NET_MS, SPAWN_NET_PROBES, GUN_PROBE_REPLY_MS, GUN_SILENT_MS } from '../src/engine.js';

const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../mcp/brx_mcp/mc/golden_bundle.json', import.meta.url))));
const GUN = { name: 'GUN-A-3D4F', basename: 'GUN-A', tail: '3D4F' };
const NET_WHY = 'gun liveness probe (spawn)';
const LOCK_BY = SPAWN_NET_MS + GUN_PROBE_REPLY_MS;

function rig({ store = mkStorage() } = {}) {
  const h = { t: 1_000_000, skew: 0, timers: [], writes: [], logs: [], locks: [], everLocked: false, store,
    // the gun and the link: `answerMs` per answer, `lose(frame)` drops one notification, `writeMs` holds a write back, `settleMs` is the rest of a long write,
    // `late` = the plugin's write answers come late, `ok(why)` = what the link reports for a write
    gun: { hung: false, answerMs: 120, lose: () => false }, link: { up: true, writeMs: 0, settleMs: 0, late: 0, ok: () => true } };
  const at = (ms, fn) => h.timers.push({ at: h.t + ms, fn });
  const answer = frame => { if (!h.gun.hung) at(h.gun.answerMs, () => { if (h.link.up && !h.gun.lose(frame)) h.eng.feedFrame(frame); }); };
  const pools = () => `$HP,${h.eng.maxHp},${h.eng.maxArmor},0,*`;
  h.writer = (frames, why, options = {}) => new Promise(resolve => at(h.link.writeMs, () => {
    if (options.shouldSend && !options.shouldSend()) { resolve(null); return; }
    const ok = h.link.up && h.link.ok(why);
    if (options.onStart) options.onStart();
    if (ok) for (const f of frames) {
      h.writes.push({ at: h.t, f, why });
      if (options.onFrameSent) options.onFrameSent(f);
      if (f.startsWith('$SPAWN,')) { answer(`$LCD,${h.eng.maxHp},${h.eng.maxArmor},0,0,32,192,*`); }
      if (f === PROBE_LIFE) answer(pools());
    }
    if (options.onOutcome) options.onOutcome({ ok, kind: ok ? 'sent' : 'ble', error: null, faults: [], late: h.link.late });
    if (h.link.settleMs) at(h.link.settleMs, () => resolve(ok)); else resolve(ok);
  }));
  h.engine = () => {
    const eng = new Engine({ writer: h.writer, emit: () => {}, report: () => {}, now: () => h.t + h.skew, wallNow: () => h.t, synced: () => true, clockOffset: () => h.skew,
      storage: store, log: m => h.logs.push(m), delay: (ms, fn) => at(ms, fn), rng: () => 0 });
    eng.onGunLock = lock => h.locks.push({ at: h.t, lock });
    return eng;
  };
  h.eng = h.engine();
  h.step = async (ms, { tick = true } = {}) => {
    h.t += ms;
    if (tick) h.eng.tick();
    for (;;) {
      const due = h.timers.filter(x => x.at <= h.t).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      h.timers.splice(h.timers.indexOf(due), 1); due.fn(); await flush();
    }
    await flush();
    if (h.eng.state().gunLocked) h.everLocked = true;
  };
  h.run = async ms => { for (let left = ms; left > 0; left -= 50) await h.step(50, { tick: h.t % 250 === 200 }); };
  h.spawnAt = () => h.writes.filter(w => w.f.startsWith('$SPAWN,')).at(-1)?.at;
  h.netProbes = () => h.writes.filter(w => w.why === NET_WHY).length;
  const team = { team_id: 'blue', name: 'BLUE', color: 'blue', tid: 1 };
  const player = { player_id: 'p1', player_num: 7, display: 'QUILL', team_id: 'blue', loadout: { weapons: [{ weapon_id: 'assault_rifle' }] }, voice: 'male' };
  const config = { config_id: golden.config_id, mode: 'ffa', environment: 'outdoor', night: false, time_limit_s: 1800,
    respawn: { type: 'auto', delay_s: 8 }, scoring: { frag_limit: 25, win_by: 'kills' }, health: { max_hp: 45, max_armor: 70 }, teams: [team] };
  h.push = () => {
    h.eng.onMcMessage({ kind: 'assign', body: { player, team, roster: [player] } });
    h.eng.onMcMessage({ kind: 'config', body: { config, frames: { ...golden, player_id: 'p1' }, roster: [player] } });
  };
  h.arm = async (countdownS = 5) => {
    h.eng.onBleConnected(GUN); h.push();
    h.eng.onMcMessage({ kind: 'start', body: { match_id: 'm1', go_live_t: h.t + countdownS * 1000, config_id: golden.config_id, seq: 1, countdown_s: countdownS } });
    await h.run(countdownS * 1000 - 500);
  };
  h.live = async () => { await h.arm(); await h.run(4000); assert.equal(h.eng.phase, 'live'); assert.equal(h.everLocked, false, 'control: a healthy start shows no screen'); };
  return h;
}

test('F731: a gun that never answers `$SPAWN` shows the power-cycle screen about 2 s after it', async () => {
  const h = rig(); await h.arm();
  h.gun.hung = true;
  await h.run(1000 + LOCK_BY - 550);   // go-live is 500 ms away
  assert.ok(h.spawnAt(), 'control: the burst went out');
  assert.equal(h.everLocked, false, 'not before the first silent read had its second');
  await h.run(700);
  assert.equal(h.eng.state().gunLocked, true);
  const took = h.locks[0].at - h.spawnAt();
  assert.ok(took >= LOCK_BY && took <= LOCK_BY + 750, `the verdict came ${took} ms after $SPAWN`);
  assert.equal(h.netProbes(), 2, 'two reads of its own');
  assert.equal(h.locks.length, 1, 'F695: the evidence is saved');
  assert.equal(h.eng.statusBody().gun_locked, true);
  assert.equal(h.eng.state().gunRecovery, null, 'the existing power-cycle screen');
  await h.run(20000);
  assert.equal(h.locks.length, 1, 'one verdict per lock');
});

test('F731: a healthy gun sees no extra read and no screen, at go-live and at every respawn', async () => {
  const h = rig(); h.gun.answerMs = 240;   // slower than the slowest field answer (213 ms)
  await h.live();
  for (let i = 0; i < 3; i++) { h.eng._death(false); await h.run(12000); assert.equal(h.eng.alive, true); }
  assert.equal(h.locks.length, 0); assert.equal(h.netProbes(), 0);
  const g = rig(); g.link.settleMs = 600;   // the gun answers while the rest of the burst is still going out
  await g.live(); assert.equal(g.netProbes(), 0, 'an answer before the write settles counts');
});

test('F731: one lost notification, or every one of the first second, is not a lock', async () => {
  for (const lostMs of [150, SPAWN_NET_MS - 10]) {
    const h = rig(); await h.arm();
    h.gun.lose = () => h.t - h.spawnAt() <= lostMs;
    await h.run(6000);
    assert.equal(h.eng.phase, 'live'); assert.equal(h.everLocked, false, `answers lost for ${lostMs} ms`);
    assert.ok(h.netProbes() <= 1);
  }
});

test('F731: the clocks run from the delivered write, so a queue that is only late shows no screen', async () => {
  const h = rig(); await h.arm();
  h.link.writeMs = 3000;   // every write waits 3 s on the phone
  await h.run(12000);
  assert.ok(h.spawnAt(), 'control: the burst went out in the end');
  assert.equal(h.locks.length, 0);
  const g = rig(); await g.arm(); g.gun.hung = true; g.link.writeMs = 500;
  await g.run(5000);
  assert.ok(g.locks[0].at - g.spawnAt() >= LOCK_BY + 500, 'a hung gun gets its full time from the delivery, not from the queue');
});

test('F731: a read whose write answer came late proves nothing, and after its tries F272 decides', async () => {
  const h = rig(); await h.arm();
  h.gun.hung = true; h.link.late = 1;   // the native-to-JS channel is behind: the gun's answers are behind too
  await h.run(6500);
  assert.equal(h.everLocked, false, 'no fast verdict on a backed-up channel');
  assert.equal(h.netProbes(), SPAWN_NET_PROBES, 'bounded');
  await h.run(8000);
  assert.equal(h.eng.state().gunLocked, true, 'F272 still finds the hung gun');
  assert.equal(h.eng.gunLocked.spawn, undefined);
});

test('F731: a late answer takes the screen away by itself, and the life goes on', async () => {
  const h = rig(); await h.arm();
  h.gun.answerMs = 3500;
  await h.run(3200);
  assert.equal(h.eng.state().gunLocked, true, 'control: 3.5 s late is past the verdict');
  await h.run(1500);
  assert.equal(h.eng.state().gunLocked, false);
  assert.equal(h.eng.statusBody().gun_locked, undefined, 'MC clears its row too');
  assert.notEqual(h.eng.moment && h.eng.moment.kind, 'gun_locked');
  assert.equal(h.eng.alive, true); assert.equal(h.eng.deaths, 0);
  h.gun.answerMs = 120; await h.run(30000);
  assert.equal(h.eng.state().gunLocked, false, 'and it stays away');
});

test('F731: a frame does not end a lock whose link already dropped, nor an F272 lock', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; await h.run(3200);
  assert.equal(h.eng.state().gunLocked, true);
  h.eng.onBleDropped(); h.eng.feedFrame('$VOLTS,8101,3789,82,48,*');
  assert.equal(h.eng.state().gunLocked, true, 'the power cycle has begun: only the recovery head ends it');
  const g = rig(); await g.live(); g.gun.hung = true; await g.run(GUN_SILENT_MS + 6000);
  assert.equal(g.eng.state().gunLocked, true);
  g.eng.feedFrame('$VOLTS,8101,3789,82,48,*');
  assert.equal(g.eng.state().gunLocked, true, 'F272 keeps its own rule');
});

test('F731: a link that drops with the spawn, before or after it lands, is a link loss and not a lock', async () => {
  for (const [writeMs, dropAfter] of [[0, 0], [0, 1500], [400, 0]]) {
    const h = rig(); await h.arm(); h.gun.hung = true; h.link.writeMs = writeMs;
    await h.run(550);
    await h.run(dropAfter || 50);
    h.link.up = false; h.eng.onBleDropped();
    await h.run(5000);
    assert.equal(h.everLocked, false, `write ${writeMs}, drop ${dropAfter}`);
    h.link.up = true; h.link.writeMs = 0; h.eng.onBleConnected(GUN);   // still silent: F272 judges it afresh
    await h.run(7000);
    assert.equal(h.locks.length, 0, 'the old spawn is not judged again on the new link');
  }
});

test('F731: a respawn `$SPAWN` with no answer is judged the same way', async () => {
  const h = rig(); await h.live();
  h.eng._death(false); await h.run(6000);
  h.gun.hung = true; await h.run(2000 + LOCK_BY + 700);
  assert.equal(h.eng.alive, true); assert.equal(h.eng.state().gunLocked, true);
  assert.ok(h.locks[0].at - h.spawnAt() <= LOCK_BY + 600, 'timed from the respawn burst');
});

test('F731: a webview that froze asks again after it wakes, and judges only that read', async () => {
  const h = rig(); await h.arm();
  h.gun.lose = () => h.t - h.spawnAt() < 1300;   // the first answers are lost, so the net's own read goes out
  for (let i = 0; i < 100 && !h.netProbes(); i++) await h.run(50);
  // an iPhone screen lock: no tick, no timer and no frame for 8 s, then the tick runs before the queued notification
  await h.step(8000);
  await h.run(4000);
  assert.equal(h.locks.length, 0, 'a clock that jumped is not a silent gun');
  // and a gun that really hangs is still found after the freeze
  const g = rig(); await g.arm(); g.gun.hung = true;
  for (let i = 0; i < 100 && !g.netProbes(); i++) await g.run(50);
  await g.step(8000); await g.run(2500);
  assert.equal(g.eng.state().gunLocked, true); assert.equal(g.netProbes(), 3, 'by new reads');
  // the wake-up backlog: the write answers and the gun's answers both reach JS 2 s late, so the new read is void too
  const b = rig(); await b.arm(); b.gun.lose = () => b.t - b.spawnAt() < 1300;
  for (let i = 0; i < 100 && !b.netProbes(); i++) await b.run(50);
  b.timers.length = 0; b.link.late = 1; b.gun.answerMs = 2000;
  b.t += 8000; b.eng.tick(); await flush(); await b.run(1900);
  assert.equal(b.locks.length, 0);
  b.link.late = 0; b.gun.answerMs = 120; await b.run(4000);
  assert.equal(b.locks.length, 0);
});

test('F731: a freeze after the second read starts the pair again, so a slow answer still counts', async () => {
  const h = rig(); await h.arm(); h.gun.lose = () => h.netProbes() < 3;
  while (h.netProbes() < 2 && h.t < 1_020_000) await h.run(50);
  h.gun.answerMs = 700; await h.step(8000); await h.run(6000);
  assert.equal(h.netProbes(), SPAWN_NET_PROBES, 'it asked again after the freeze, and the cap held'); assert.equal(h.locks.length, 0);
});

test('F731: the cap holds after a clock step voids a pair, and F272 finds the hang', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true;
  while (h.netProbes() < 2 && h.t < 1_020_000) await h.run(50);
  h.skew += 500; await h.run(16000);
  assert.equal(h.netProbes(), SPAWN_NET_PROBES);
  assert.equal(h.eng.state().gunLocked, true); assert.equal(h.eng.gunLocked.spawn, undefined);
});

test('F731: a void second read ends the pair, so the next read is not judged by the first one', async () => {
  const h = rig(); await h.arm(); h.gun.lose = () => h.netProbes() < 3; h.gun.answerMs = 700;
  while (h.netProbes() < 1 && h.t < 1_020_000) await h.run(50);
  h.link.late = 1; while (h.netProbes() < 2 && h.t < 1_020_000) await h.run(50);
  h.link.late = 0; await h.run(6000);
  assert.equal(h.netProbes(), 3, 'control: the third read went out'); assert.equal(h.locks.length, 0);
});

test('F731: an answer heard before the write settled still counts after a clock step back', async () => {
  const h = rig(); await h.arm(); h.link.settleMs = 400;
  while (!h.spawnAt() && h.t < 1_020_000) await h.run(50);
  await h.run(200); h.skew = -60000;
  h.gun.hung = true; await h.run(3000);
  assert.equal(h.netProbes(), 0); assert.equal(h.locks.length, 0);
});

test('F731: a spawn answer and the first read both lost on the air is still a healthy gun', async () => {
  const h = rig(); await h.arm();
  h.gun.lose = () => h.netProbes() < 2;   // every notification until the second read
  await h.run(8000);
  assert.equal(h.netProbes(), 2, 'control: both reads went out'); assert.equal(h.locks.length, 0);
});

test('F731: a clock step inside the reply window does not shorten it', async () => {
  const h = rig(); await h.arm(); h.gun.answerMs = 1950;   // everything is late, but inside the real 2 s
  while (h.netProbes() < 2 && h.t < 1_020_000) await h.run(50);
  h.skew += 500; await h.run(6000);
  assert.equal(h.locks.length, 0);
});

test('F731: a clock step back leaves F272 its turn after three void reads', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; h.link.late = 1; await h.run(1800);
  h.skew = -60000; await h.run(16000);
  assert.equal(h.eng.state().gunLocked, true); assert.equal(h.eng.gunLocked.spawn, undefined);
});

test('F731: a clock sync that steps back holds nothing up', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; await h.run(700);
  assert.ok(h.eng._spawnNet, 'control: the check is open');
  h.skew = -60000; await h.run(3500);
  assert.equal(h.eng.state().gunLocked, true); assert.equal(h.eng.gunLocked.spawn, true);
});

test('F731: a spawn write the link reports lost is F416\'s, never this verdict\'s evidence', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; h.link.ok = why => !why.startsWith('spawn');
  await h.run(6000);
  assert.equal(h.spawnAt(), undefined, 'control: no $SPAWN was delivered');
  assert.equal(h.eng.phase, 'live'); assert.equal(h.everLocked, false);
});

test('F731: a restart in mid-match judges no old spawn, and a repeated start or a match end drops it', async () => {
  const h = rig(); await h.live();
  h.eng = h.engine(); h.eng.onBleConnected(GUN); await h.run(6000);
  assert.equal(h.eng.phase, 'live'); assert.equal(h.everLocked, false); assert.equal(h.netProbes(), 0);
  const g = rig(); await g.arm(); g.gun.hung = true; await g.run(1200);
  g.eng.onMcMessage({ kind: 'control', body: { cmd: 'recall' } }); await g.run(5000);
  assert.equal(g.everLocked, false, 'the match is over');
});

test('F731: a try-out is never judged', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; h.eng.tutorial = { id: 't' };
  await h.run(5000);
  assert.equal(h.everLocked, false); assert.equal(h.netProbes(), 0);
});

test('F731: the power cycle recovers through the existing F272 path', async () => {
  const h = rig(); await h.arm(); h.gun.hung = true; await h.run(3200);
  assert.equal(h.eng.state().gunLocked, true);
  h.link.up = false; h.eng.onBleDropped(); await h.run(3000);
  assert.equal(h.eng.state().gunLocked, true, 'the instruction stays through the drop');
  h.link.up = true; h.gun.hung = false; h.eng.onBleConnected(GUN); await h.run(1500);
  assert.equal(h.eng.state().gunLocked, false); assert.equal(h.eng.state().downReason, 'gun_recovery');
  await h.run(12000);
  assert.equal(h.eng.alive, true); assert.equal(h.locks.length, 1);
});
