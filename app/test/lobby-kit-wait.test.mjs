// F733 (bench 2026-12-29, 0.4.54): after an app restart the lobby said GUN DID NOT TAKE THE KIT for under half a
// second, because `headEcho` is null until the gun answers the head write. While the answer is still awaited the
// lobby says CHECKING GUN. A refusal stays red, and a gun that never answers reaches the red line when the wait ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Engine } from '../src/engine.js';
import { _statusLine } from '../src/hud/lobby.js';
import { mkStorage } from './_helpers.mjs';

const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../mcp/brx_mcp/mc/golden_bundle.json', import.meta.url))));
const GUN = { name: 'GUN-A-3D4F', basename: 'GUN-A', tail: '3D4F' };
const RED = /GUN DID NOT TAKE THE KIT|GUN NOT ANSWERING/;

/** A phone that joined a lobby, then the app was killed and started again on the same storage and relinked the gun. */
function restarted() {
  let clock = 1_000_000;
  const storage = mkStorage();
  const mk = () => new Engine({ writer: () => true, emit: () => {}, report: () => {}, now: () => clock, wallNow: () => clock,
    synced: () => true, storage, log: () => {}, delay: (ms, fn) => fn(), rng: () => 0 });
  const teams = [{ team_id: 'blue', name: 'BLUE', color: 'blue', tid: 1 }];
  const player = { player_id: 'p1', player_num: 7, display: 'REAPER', team_id: 'blue', loadout: { weapons: [{ weapon_id: 'assault_rifle' }] }, voice: 'male' };
  const config = { config_id: golden.config_id, mode: 'tdm', environment: 'outdoor', night: false, time_limit_s: 600,
    respawn: { type: 'auto', delay_s: 5 }, scoring: { frag_limit: 25, win_by: 'kills' }, health: { max_hp: 45, max_armor: 70 }, teams };
  const first = mk();
  first.onBleConnected(GUN);
  first.onMcMessage({ kind: 'assign', body: { player, team: teams[0], roster: [] } });
  first.onMcMessage({ kind: 'config', body: { config, frames: { ...golden, player_id: 'p1' }, roster: [] } });
  assert.equal(first.phase, 'lobby', 'setup: in the lobby');
  first._save();
  const eng = mk();
  eng.onBleConnected(GUN); eng.setHeadsetJoin({ state: 'joined', since: 20 });
  assert.equal(eng.phase, 'lobby', 'setup: the restart restored the lobby');
  assert.equal(eng.state().headEcho, null, 'setup: the gun has not answered yet');
  return { eng, step(ms) { for (let t = 0; t < ms; t += 250) { clock += 250; eng.tick(); } } };
}
const line = eng => _statusLine.call({ mcUrl: 'x' }, { ...eng.state(), wsState: 'bound' }, 'lobby');

test('F733: while the head answer is awaited the lobby says CHECKING GUN, never the red line', () => {
  const h = restarted();
  h.step(500);
  assert.doesNotMatch(line(h.eng), RED);
  assert.match(line(h.eng), /class="prog">CHECKING GUN…</);
});

test('F733: the answer clears CHECKING GUN', () => {
  const h = restarted();
  h.eng.feedFrame('$LCD,0,0,0,0,0,0,*');
  h.eng.feedFrame('$ALCD,30,100,0,90,0,*');
  assert.doesNotMatch(line(h.eng), RED);
  assert.doesNotMatch(line(h.eng), /CHECKING/);
});

test('F733: a gun that never answers reaches the red line when the echo window ends', () => {
  const h = restarted();
  h.step(25_000);
  assert.match(line(h.eng), /GUN DID NOT TAKE THE KIT · TELL THE HOST/);
  assert.doesNotMatch(line(h.eng), /CHECKING/);
});

test('F733: a refusal stays red', () => {
  const h = restarted();
  h.eng.feedFrame('$LCD,0,0,0,0,0,0,*');   // an answer, and no slot-0 ammo report
  h.step(25_000);
  assert.equal(h.eng.state().configRefused, true, 'setup: refused');
  assert.match(line(h.eng), /GUN DID NOT TAKE THE KIT/);
});
