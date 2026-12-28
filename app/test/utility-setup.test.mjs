import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reachStep, reachWord, setupModel } from '../src/utility-setup.js';

test('each tap of the radius stepper changes the word, to the ends', () => {
  let dbm = -74;
  const words = [reachWord(dbm)];
  for (const wider of [false, false, true, true, true, true]) { dbm = reachStep(dbm, wider); words.push(reachWord(dbm)); }
  assert.deepEqual(words, ['NORMAL', 'TIGHT', 'VERY TIGHT', 'TIGHT', 'NORMAL', 'WIDE', 'VERY WIDE']);
  assert.equal(reachWord(reachStep(-70, true)), 'WIDE', 'off a stop, the word still changes');
  assert.equal(reachStep(-92, true), -92);
  assert.equal(reachStep(-54, false), -54);
});

test('the next step follows the link and how the station started', () => {
  const base = { id: 1, teamName: 'BLUE', kindLabel: 'RESPAWN STATION', canAdvertise: true, live: false, linked: true };
  assert.match(setupModel(base).next, /ASSIGN \+ ARM/);
  assert.match(setupModel({ ...base, linked: false }).next, /same Wi-Fi/);
  assert.match(setupModel({ ...base, linked: false, form: true }).next, /type the address/);
  assert.match(setupModel({ ...base, live: true }).next, /Players may ignore it/);
  assert.equal(setupModel({ ...base, live: true }).sub, 'STATION 1 · BLUE · STARTED BY HAND');
  assert.match(setupModel({ ...base, canAdvertise: false }).next, /cannot advertise/);
  assert.equal(setupModel({ ...base, notice: 'The camera did not open.', qr: true }).next, 'The camera did not open.');
});
