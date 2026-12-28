// A94 pickup heroes: the state word while a player claims, and which picture each item gets. A weapon's picture is its
// own art cut out by tools/weapon-masks.py: new art with no cut-out must fail here, not ship a blank screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { gameModel } from '../src/utility-game.js';
import { WEAPON_BOXES } from '../src/weapon-boxes.js';

const art = new URL('../www/assets/weapons/', import.meta.url);
const base = { kind: 'powerup', game: null, STATION_TEAM_ANY: 255, stationTeam: 255, contested: false, ended: false, startsInMs: null,
  untouched: false, held: '', advertising: true, canAdvertise: true, linked: true, follows: null, battery: 80, id: 12, warn: '',
  teamKey: () => 'any', teamName: () => '' };
const model = p => gameModel({ ...base, pup: { state: 'available', name: 'ROCKETS', line: 'AVAILABLE', next: '', ring: 0,
  item: 'weapon', weapon: 'rocket_launcher', refill: 0, ...p } });

test('every weapon art has a cut-out mask and a box', () => {
  const ids = readdirSync(art).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4)).sort();
  assert.deepEqual(Object.keys(WEAPON_BOXES).sort(), ids);
  for (const id of ids) assert.ok(existsSync(new URL(`mask/${id}.png`, art)), `no mask for ${id}`);
});

test('a claim says CLAIMING and keeps HOLD STILL under it', () => {
  const m = model({ state: 'claiming', line: 'HOLD STILL', ring: 0.6 });
  assert.equal(m.state, 'CLAIMING'); assert.equal(m.sub, 'HOLD STILL'); assert.equal(m.fill, 60);
});

test('a taken pickup fills with the time to the next drop', () => {
  assert.equal(model({ state: 'taken', line: 'TAKEN', next: 'NEXT 0:30', refill: 0.5 }).fill, 50);
});

test('each item kind gets its own picture; a weapon with no art gets the text layout', () => {
  assert.deepEqual(model({}).art, { type: 'weapon', id: 'rocket_launcher' });
  assert.equal(model({ item: 'overshield', weapon: '' }).art.type, 'overshield');
  assert.equal(model({ item: 'ammo', weapon: '' }).art.type, 'ammo');
  assert.equal(model({ weapon: 'not_a_weapon' }).art, null);
  assert.equal(model({ weapon: 'constructor' }).art, null);
});
