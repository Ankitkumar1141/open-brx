// A94: what the full-screen game view of an armed station says, state by state. Pure model (utility-game.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameModel } from '../src/utility-game.js';

const base = {
  kind: 'control', game: { mode: 'domination', letter: 'B' }, STATION_TEAM_ANY: 255, stationTeam: 255, holderT: null, heldBy: null, rival: null,
  value: 0, dir: 0, contested: false, ended: false, startsInMs: null, untouched: false, held: '', pup: null,
  teamKey: t => ['red', 'blue', 'yellow', 'purple'][t] || 'any', teamName: t => ['RED', 'BLUE', 'YELLOW', 'PURPLE'][t],
  advertising: true, canAdvertise: true, linked: true, follows: null, battery: 80, id: 12, warn: '',
};
const see = over => { const m = gameModel({ ...base, ...over }); return [m.tone, m.letter, m.state, m.sub, m.fill]; };

test('a hill: waiting, neutral, taking, held, losing, contested, over', () => {
  assert.deepEqual(see({ untouched: true }), ['neutral', 'B', 'WAITING', '', 0]);
  assert.deepEqual(see({ untouched: true, startsInMs: 8200 }), ['neutral', 'B', 'WAITING', 'STARTS IN 0:09', 0]);
  assert.deepEqual(see({}), ['neutral', 'B', 'NEUTRAL', '', 0]);
  assert.deepEqual(see({ holderT: 1, value: 45, dir: 1 }), ['blue', 'B', 'BLUE TAKING', '45%', 45]);
  assert.deepEqual(see({ holderT: 1, value: 45, dir: 0 }), ['blue', 'B', 'BLUE PAUSED', '45%', 45]);
  assert.deepEqual(see({ holderT: 1, heldBy: 1, value: 100 }), ['blue', 'B', 'BLUE HOLDS', '', 100]);
  assert.deepEqual(see({ holderT: 1, heldBy: 1, value: 60, dir: -1, rival: 0 }), ['blue', 'B', 'BLUE LOSING', '60%', 60]);
  const c = gameModel({ ...base, holderT: 1, rival: 0, contested: true, value: 55 });
  assert.deepEqual([c.state, c.tone, c.rest, c.stripes, c.sub], ['CONTESTED', 'blue', 'red', true, '55%']);
  const o = gameModel({ ...base, holderT: 1, heldBy: 1, value: 100, ended: true, held: 'HELD · BLU 3:03' });
  assert.deepEqual([o.state, o.sub, o.big, o.tone], ['MATCH OVER', 'BLUE HOLDS', 'HELD · BLU 3:03', 'over']);
});

test('KOTH names the game with no letter, and no screen carries a team score', () => {
  const m = gameModel({ ...base, game: { mode: 'koth' }, holderT: 0, heldBy: 0, value: 100 });
  assert.deepEqual([m.title, m.letter, m.state], ['KING OF THE HILL', '', 'RED HOLDS']);
  const shown = [m.title, m.letter, m.state, m.sub, m.big].join(' ');
  assert.doesNotMatch(shown, /\d/, 'a held hill shows no number, so no score');
});

test('respawn and powerup stations show their own key fact', () => {
  const r = gameModel({ ...base, kind: 'respawn', game: null, stationTeam: 1 });
  assert.deepEqual([r.title, r.state, r.sub, r.tone], ['RESPAWN', 'READY', 'BLUE ONLY', 'blue']);
  assert.equal(gameModel({ ...base, kind: 'respawn', game: null, advertising: false }).state, 'NOT READY');
  const pup = { state: 'taken', name: 'ROCKET', line: 'TAKEN', next: '0:42', ring: 0 };
  const p = gameModel({ ...base, kind: 'powerup', game: null, pup });
  assert.deepEqual([p.title, p.state, p.big, p.sub, p.tone], ['ROCKET', 'TAKEN', '0:42', '', 'over']);   // F425: never who
});

test('the health line is quiet, and only real trouble raises the bar', () => {
  const h = over => { const m = gameModel({ ...base, ...over }); return [m.health, m.warn]; };
  assert.deepEqual(h({}), ['MC LINKED · BATTERY 80% · STATION 12', '']);
  assert.deepEqual(h({ linked: false, battery: null }), ['MC OFFLINE · STATION 12', ''], 'an armed station needs no MC to play');
  assert.equal(h({ follows: 4 })[0], 'FOLLOWS GAME 4 · BATTERY 80% · STATION 12');
  assert.equal(h({ battery: 15 })[1], 'BATTERY LOW · 15%');
  assert.equal(h({ advertising: false })[1], 'NOT ON AIR · PLAYERS CANNOT SEE IT');
  assert.equal(h({ canAdvertise: false })[1], 'THIS PHONE CANNOT ADVERTISE');
  assert.equal(h({ warn: 'ID 12 USED TWICE · CHANGE ONE IN MC' })[1], 'ID 12 USED TWICE · CHANGE ONE IN MC');
});
