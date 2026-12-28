// A94 (Tony 2026-12-27: CONTESTED flickered): a player whose signal wavers at the edge of the ring must not make the
// station's shown state switch faster than about once a second. The real Presence and ControlPoint, the real view model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Presence, encodeUuid, PLAYER_STATE } from '../src/beacon.js';
import { ControlPoint } from '../src/control.js';
import { gameModel, heldModel } from '../src/utility-game.js';

const THR = -78;
const gens = {
  noise: (t, r) => THR + (r() - 0.5) * 24,
  'in and out every 4 s': t => (Math.floor(t / 4000) % 2 ? THR - 12 : THR + 6),
  'in and out every 2 s': t => (Math.floor(t / 2000) % 2 ? THR - 12 : THR + 6),
};
const base = { kind: 'control', game: { mode: 'domination', letter: 'B' }, STATION_TEAM_ANY: 255, stationTeam: 255, contested: false, ended: false,
  startsInMs: null, untouched: false, held: '', pup: null, advertising: true, canAdvertise: true, linked: true, follows: null, battery: 80, id: 1, warn: '',
  teamKey: t => ['red', 'blue'][t], teamName: t => ['RED', 'BLUE'][t] };

let clock = 1_000_000;
for (const [name, gen] of Object.entries(gens)) {
  test(`the shown state holds at least about a second: ${name}`, () => {
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const presence = new Presence({ defaultThreshold: THR, dwellMs: 800 }), point = new ControlPoint();
    const changes = [], raw = [];
    let shown = null, last = null;
    clock += 1_000_000;
    for (let t = 0; t < 120_000; t += 250) {
      const now = clock + t;
      const hear = (id, team, rssi) => presence.observe([encodeUuid({ role: 'player', id, team, state: PLAYER_STATE.alive, kind: 0 })], rssi, now);
      hear(1, 1, -55); hear(2, 0, gen(t, r)); presence.tick(now); point.update(presence.players(), now);
      const v = point.advert(), heldBy = v.state & 1 ? v.team : null, rival = point.lead != null && point.lead !== v.team ? point.lead : null;
      const m = gameModel({ ...base, holderT: v.team !== 255 && v.value > 0 ? v.team : heldBy, heldBy, rival, value: v.value, dir: point.dir, contested: point.contested });
      const h = heldModel(m, now);
      if (last !== null && m.state !== last) raw.push(now);
      if (shown !== null && h.state !== shown) changes.push(now);
      last = m.state; shown = h.state;
    }
    const gaps = changes.slice(1).map((c, i) => c - changes[i]);
    assert.ok(gaps.every(g => g >= 1000), `a shown state lasted ${Math.min(...gaps)} ms (${changes.length} changes; unheld ${raw.length})`);
  });
}

test('MATCH OVER and the start of a match never wait for the hold', () => {
  const m = (state, gameId = 1) => ({ kind: 'control', title: 'DOMINATION', letter: 'B', tone: 'blue', rest: 'none', state, health: '', warn: '', gameId,
    fixed: state === 'WAITING' || state === 'MATCH OVER' });
  const t = clock + 10_000_000;
  assert.equal(heldModel(m('BLUE HOLDS'), t).state, 'BLUE HOLDS');
  assert.equal(heldModel(m('MATCH OVER'), t + 100).state, 'MATCH OVER');
  assert.equal(heldModel(m('WAITING'), t + 200).state, 'WAITING');
  assert.equal(heldModel(m('BLUE TAKING'), t + 300).state, 'BLUE TAKING');
  assert.equal(heldModel(m('RED HOLDS', 2), t + 400).state, 'RED HOLDS', 'another game never shows the last one');
});
