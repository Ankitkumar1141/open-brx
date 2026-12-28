// A94: the full-screen game view of an armed station (utility.html #game). Once Mission Control has armed the phone, a
// running player must read it from across a field, so the setup screen is replaced by one owner-coloured screen with the
// hill's letter, the state and the capture progress. `gameModel` is pure; `paintGame` writes it to the page.
// The view shows only what the station knows: its own point and item, never a team score.
import { WEAPON_BOXES } from './weapon-boxes.js';

const HILL_TITLE = { koth: 'KING OF THE HILL', domination: 'DOMINATION' };
const KIND_TITLE = { respawn: 'RESPAWN', powerup: 'POWERUP', extraction: 'EXTRACTION', bomb: 'BOMB SITE', control: 'CONTROL POINT' };
const BATTERY_LOW = 20;
const CALM_AFTER_MS = 120000;   // an unchanged screen dims after this long (burn-in, and the night field)

/** @param {{ kind: string, game: ?{mode?: ?string, letter?: ?string}, teamKey: (tid: number) => string,
 *   teamName: (tid: number) => string, STATION_TEAM_ANY: number, stationTeam: number, holderT: ?number, heldBy: ?number,
 *   rival: ?number, rival2?: ?number, value: number, dir: number, contested: boolean, ended: boolean, startsInMs: ?number, untouched: boolean,
 *   held: string, pup: ?{state: string, name: string, line: string, next: string, ring: number,
 *   item?: string, weapon?: string, refill?: number}, gameId?: ?number,
 *   advertising: boolean, canAdvertise: boolean, linked: boolean, follows: ?number, battery: ?number, id: number,
 *   warn: string }} s */
export function gameModel(s) {
  const m = { tone: 'neutral', rest: 'none', letter: '', title: KIND_TITLE[s.kind] || s.kind.toUpperCase(), state: '', sub: '', big: '', fill: 0, stripes: false,
    art: /** @type {?{type: string, id: string}} */ (null), fixed: false, gameId: s.gameId ?? 0 };
  const key = t => s.teamKey(t), name = t => s.teamName(t);
  if (s.kind === 'control') {
    m.letter = (s.game && s.game.letter) || '';
    m.title = (s.game && s.game.mode && HILL_TITLE[s.game.mode]) || KIND_TITLE.control;
    const owner = s.heldBy, holder = s.holderT;
    if (s.ended) {
      m.tone = 'over'; m.state = 'MATCH OVER'; m.fixed = true;
      m.sub = owner == null ? 'NEUTRAL' : `${name(owner)} HOLDS`;
      m.rest = owner == null ? 'none' : key(owner); m.big = s.held;
    } else if (s.startsInMs != null) {
      m.state = 'WAITING'; m.fixed = true; m.sub = s.startsInMs > 0 ? `STARTS IN ${clock(s.startsInMs)}` : '';
    } else if (s.contested) {
      // nobody has any of it: both stripes are the teams in the ring, the lower team id first, so they never swap places
      const [a, b] = holder != null || s.rival2 == null || s.rival == null ? [holder, s.rival] : [Math.min(s.rival, s.rival2), Math.max(s.rival, s.rival2)];
      m.tone = a == null ? 'neutral' : key(a); m.stripes = true; m.state = 'CONTESTED';
      m.rest = b == null ? 'none' : key(b); m.fill = 100;
      // the stripes are the contest, not progress: a part capture still names its figure
      if (s.value > 0 && s.value < 100) m.sub = `${s.value}%`;
    } else if (holder == null) {
      m.state = s.untouched ? 'WAITING' : 'NEUTRAL';
    } else {
      m.tone = key(holder); m.fill = s.value;
      const moving = s.dir !== 0 && s.value < 100;
      if (owner != null) m.state = s.dir < 0 ? `${name(owner)} LOSING` : `${name(owner)} HOLDS`;
      // dir 0 with nobody converting it (abandoned, decay delay): it is not being taken
      else m.state = s.dir < 0 ? `${name(holder)} FADING` : s.dir > 0 ? `${name(holder)} TAKING` : `${name(holder)} PAUSED`;
      if (owner == null || s.dir < 0 || (moving && s.value > 0)) m.sub = `${s.value}%`;
      if (owner != null && s.dir === 0 && s.value >= 100) m.sub = '';
      if (s.rival != null) m.rest = key(s.rival);
    }
  } else if (s.kind === 'powerup' && s.pup) {
    m.title = s.pup.name;
    m.state = s.pup.line; m.big = s.pup.next; 
    m.art = heroArt(s.pup);
    if (s.pup.state === 'available') { m.tone = 'item'; m.fill = 100; }
    else if (s.pup.state === 'claiming') { m.tone = 'item'; m.fill = Math.round(s.pup.ring * 100); m.state = 'CLAIMING'; m.sub = s.pup.line; }
    else { m.tone = 'over'; if (m.art) m.fill = Math.round((s.pup.refill || 0) * 100); }
  } else {
    m.tone = s.stationTeam === s.STATION_TEAM_ANY ? 'any' : key(s.stationTeam);
    m.title = KIND_TITLE[s.kind] || s.kind.toUpperCase();
    m.state = s.advertising ? 'READY' : 'NOT READY';
    m.sub = s.stationTeam === s.STATION_TEAM_ANY ? 'ANY TEAM' : `${name(s.stationTeam)} ONLY`;
    m.fill = s.advertising ? 100 : 0;
  }
  // A quiet line for the host, and a loud bar only when something needs them.
  const health = [s.follows != null ? `FOLLOWS GAME ${s.follows}` : s.linked ? 'MC LINKED' : 'MC OFFLINE',
    s.battery != null ? `BATTERY ${s.battery}%` : '', `STATION ${s.id}`].filter(Boolean).join(' · ');
  const warn = !s.canAdvertise ? 'THIS PHONE CANNOT ADVERTISE' : !s.advertising ? 'NOT ON AIR · PLAYERS CANNOT SEE IT'
    : s.warn ? s.warn : s.battery != null && s.battery <= BATTERY_LOW ? `BATTERY LOW · ${s.battery}%` : '';
  return { ...m, kind: s.kind, health, warn };
}
/** The pickup's picture: the weapon's own art, or the overshield's or the ammo's shape. A weapon with no cut-out has
 *  none, and the screen stays the text layout. */
function heroArt(pup) {
  if (pup.item === 'overshield' || pup.item === 'ammo') return { type: pup.item, id: '' };
  return pup.item === 'weapon' && pup.weapon && Object.hasOwn(WEAPON_BOXES, pup.weapon) ? { type: 'weapon', id: pup.weapon } : null;
}
/** The other team of a two-team contest. With three teams in the ring no pair is right, and the pair would change with
 *  each step over the edge, so there is none.
 *  @param {number[]} inRing @param {?number} rival @returns {?number} */
export function secondRival(inRing, rival) {
  return inRing.length === 2 ? inRing.find(t => t !== rival) ?? null : null;
}
const clock = ms => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

const HOLD_MS = 1000;
let _sig = '', _sigAt = 0, _shown = null, _shownAt = 0;
/** A player on the edge of the ring can flip a hill between CONTESTED, TAKING and FADING several times a second. The view
 *  holds a live state at least HOLD_MS; the point, its score and its advert are untouched. The start and the end of a
 *  match, another hill and the health line never wait. */
export function heldModel(m, now) {
  const live = x => x.kind === 'control' && !x.fixed;   // before the start and after the end
  const key = x => `${x.title}|${x.letter}|${x.tone}|${x.rest}|${x.state}`;
  if (_shown && key(m) !== key(_shown) && now - _shownAt < HOLD_MS && live(m) && live(_shown) && m.letter === _shown.letter && m.title === _shown.title && m.gameId === _shown.gameId) {
    return { ..._shown, health: m.health, warn: m.warn };
  }
  if (!_shown || key(m) !== key(_shown)) _shownAt = now;
  _shown = m;
  return m;
}
/** Write the model to #game. `$` is utility.js's getElementById. */
export function paintGame(m, $, now = Date.now()) {
  const root = $('game'); if (!root) return;
  m = heldModel(m, now);
  const set = (id, text) => { const e = $(id); if (!e) return; if (e.textContent !== text) e.textContent = text; e.hidden = !text; };
  set('gletter', m.letter); set('gtitle', m.title); set('gstate', m.state); set('gsub', m.sub); set('gbig', m.big);
  set('ghealth', m.health); set('gwarn', m.warn);
  root.dataset.kind = m.kind; root.dataset.tone = m.tone; root.dataset.rest = m.rest; root.dataset.letter = m.letter ? '1' : '0';
  root.dataset.stripes = m.stripes ? '1' : '0';
  paintArt(root, $('gart'), m.art, m.kind === 'powerup' ? m.state : '');
  root.style.setProperty('--fill', (m.fill / 100).toFixed(3));
  // a long line may take two balanced lines, sized by its longest half
  const words = m.state.split(' '), long = m.state.length > 12 && words.length > 1;
  root.style.setProperty('--len', String(Math.max(6, long ? Math.max(...words.map(w => w.length), Math.ceil(m.state.length / 2)) : m.state.length)));
  const sig = `${m.tone}|${m.state}|${m.warn}`;   // not the countdown: it ticks every second, and the calm dim would never come
  if (sig !== _sig) { _sig = sig; _sigAt = now; }
  root.dataset.calm = now - _sigAt > CALM_AFTER_MS ? '1' : '0';
}

let _art = '';
function paintArt(root, el, art, state) {
  root.dataset.art = art ? art.type : '';
  root.dataset.astate = !art ? '' : state === 'AVAILABLE' ? 'available' : state === 'CLAIMING' ? 'claiming' : 'taken';
  if (!el) return;
  el.hidden = !art;
  const id = art ? `${art.type}:${art.id}` : '';
  if (id === _art) return;
  _art = id;
  const box = art?.type === 'weapon' ? WEAPON_BOXES[art.id] : null;
  const set = (name, value) => el.style.setProperty(name, value);   // '' removes it
  const [x, y, w, h, aspect] = box || [];
  set('--bx', box ? String(x) : ''); set('--by', box ? String(y) : ''); set('--bw', box ? String(w) : ''); set('--bh', box ? String(h) : '');
  set('--ar', box ? String((w * aspect) / h) : '');
  // urls resolve against the page, not the stylesheet
  set('--mask', box ? `url("assets/weapons/mask/${art?.id}.png")` : '');
  set('--photo', box ? `url("assets/weapons/${art?.id}.jpg")` : '');
}
