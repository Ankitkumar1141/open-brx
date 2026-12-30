// The launch page's facts: the feature inventory (site/launch/features.mjs) checked against its sources, and
// the numbers behind the work, counted from the repo. Nothing here is typed by hand, and a pattern that
// stops matching throws (the F40 rule of facts.mjs): a wrong number must fail the build, not ship.
import fs from 'node:fs';
import path from 'node:path';
import { GROUPS, STATES } from '../launch/features.mjs';
import { MILESTONES } from '../launch/milestones.mjs';

const FEATURE_LABEL = { played: 'Played', bench: 'Bench', software: 'New' };
// A round estimate from 27 December 2026, fixed on purpose. Do not count it again.
const COMMITS = 5200;

const reader = repo => {
  const cache = new Map();
  return rel => {
    if (!cache.has(rel)) {
      const p = path.join(repo, rel);
      if (!fs.existsSync(p)) throw new Error(`launch: ${rel} is gone, and the launch page cites it`);
      cache.set(rel, fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8') : '');
    }
    return cache.get(rel);
  };
};
const flat = s => s.replace(/\s+/g, ' ');

/** `path` or `path#words`: the file must exist, and hold the words. */
function checkSource(read, src, what) {
  const at = src.indexOf('#');
  const [file, words] = at < 0 ? [src, ''] : [src.slice(0, at), src.slice(at + 1)];
  const text = read(file);
  if (words && !flat(text).includes(flat(words))) throw new Error(`launch: "${what}" cites ${file}, which no longer says "${words}"`);
}

const pyList = (read, rel, name) => {
  const m = read(rel).match(new RegExp(`^${name}\\b[^=\\n]*=\\s*[\\[{]([\\s\\S]*?)^[\\]}]`, 'm'));
  if (!m) throw new Error(`launch: could not find ${name} in ${rel} (renamed?)`);
  return m[1];
};
const voiceKeys = read => [...pyList(read, 'mcp/brx_mcp/gameconfig.py', 'VOICE_PACKS').matchAll(/"([a-z_]+)":/g)].map(m => m[1]);
const atLeast = (n, min, what) => {
  if (!(n >= min)) throw new Error(`launch: counted ${n} ${what}, expected ${min} or more; the source changed shape`);
  return n;
};
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const inWords = n => WORDS[n] || String(n);

/** The numbers and names the inventory's text may use, as `{key}`. */
function values(read, sounds) {
  const weapons = JSON.parse(read('mcp/brx_mcp/mc/weapons.json')).weapons;
  const on = weapons.filter(w => !w.hidden);
  const perks = JSON.parse(read('mcp/brx_mcp/mc/perks.json')).perks.filter(p => !p.hidden && p.perk_id !== 'easy_reload');
  const types = 'mcp/brx_mcp/mc/types.py';
  return {
    starting: inWords(on.filter(w => !w.pickup_only).length),
    offWeapons: inWords(weapons.filter(w => w.hidden && w.role !== 'melee').length),
    perks: inWords(perks.length),
    perkNames: new Intl.ListFormat('en-GB').format(perks.map(p => p.name)),
    medals: inWords(atLeast((pyList(read, types, 'MEDALS').match(/"key":/g) || []).length, 5, 'medals')),
    awards: inWords(atLeast((pyList(read, types, 'AWARDS').match(/"key":/g) || []).length, 5, 'awards')).toLowerCase(),
    voices: String(atLeast(voiceKeys(read).length, 10, 'voices')),
    tools: inWords(atLeast((read('mcp/brx_mcp/server.py').match(/^@mcp\.tool/gm) || []).length, 5, 'MCP tools')),
    sounds: sounds.toLocaleString('en-US'),
  };
}

/** The inventory with its text filled in. Throws on a lost source or a state that features.md contradicts. */
export function features(repo, sounds, groups = GROUPS) {
  const read = reader(repo);
  const vals = values(read, sounds);
  const page = read('docs/platform/features.md').split('\n').filter(l => l.startsWith('| '));
  const fill = s => s.replace(/\{(\w+)\}/g, (_, k) => {
    if (vals[k] === undefined) throw new Error(`launch: features.mjs uses {${k}}, which nothing counts`);
    return vals[k];
  });
  return groups.map(g => ({ id: g.id, title: g.title, rows: g.rows.map(r => {
    const name = fill(r.name);
    if (!STATES.includes(r.state)) throw new Error(`launch: "${name}" has the unknown state "${r.state}"`);
    if (!r.src?.length) throw new Error(`launch: "${name}" cites no source`);
    for (const s of r.src) checkSource(read, s, name);
    if (r.same) {
      const row = page.find(l => l.startsWith(`| ${r.same} |`));
      if (!row) throw new Error(`launch: features.md has no "${r.same}" row`);
      const said = row.split('|')[3].match(/\*\*(\w+)\*\*/)?.[1];
      if (said !== FEATURE_LABEL[r.state]) throw new Error(`launch: "${name}" is ${r.state} here, and features.md says ${said}`);
    }
    return { name, text: fill(r.text), state: r.state, main: !!r.same, img: [r.img || []].flat() };
  }) }));
}

/** Test definitions in the source. A test that loops over cases counts once. */
function countTests(repo) {
  const count = (dir, file, def) => fs.readdirSync(path.join(repo, dir), { recursive: true })
    .filter(f => file.test(f) && !/(^|[\\/])(\.|node_modules[\\/])/.test(f))
    .reduce((n, f) => n + (fs.readFileSync(path.join(repo, dir, f), 'utf8').match(def) || []).length, 0);
  let n = count('mcp/tests', /test_\w+\.py$/, /^\s*(?:async )?def test_/gm);
  for (const d of ['app/test', 'webapp/mc/test', 'site/test', 'scripts/test']) n += count(d, /\.(test|spec)\.(mjs|js|ts|tsx)$/, /^\s*(?:test|it)(?:\.each)?[(`]/gm);
  return atLeast(n, 1000, 'tests');
}

/** The weapons that are switched on, with the numbers a player feels. Pickups last. */
export function balance(repo) {
  const on = JSON.parse(reader(repo)('mcp/brx_mcp/mc/weapons.json')).weapons.filter(w => !w.hidden && w.role !== 'melee');
  const row = w => {
    for (const k of ['name', 'htk', 'ttk_ms', 'mag', 'reload_ms']) if (w[k] === undefined) throw new Error(`launch: ${w.weapon_id} has no ${k}`);
    return { name: w.name, htk: w.htk, ttk: w.ttk_ms, mag: w.mag, reload: w.reload_ms, chain: w.reload_type === 'chain', pickup: !!w.pickup_only };
  };
  return on.map(row).sort((a, b) => a.pickup - b.pickup || a.ttk - b.ttk);
}

/** The voices, as a player reads them on the phone. */
export function voices(repo) {
  return voiceKeys(reader(repo)).map(k => k.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' '));
}

/** The medals and the awards, by key and label. */
export function honours(repo) {
  const read = reader(repo);
  const list = name => [...pyList(read, 'mcp/brx_mcp/mc/types.py', name).matchAll(/"key": "(\w+)",[\s\S]*?"label": "([^"]+)"/g)].map(m => ({ key: m[1], label: m[2] }));
  return { medals: list('MEDALS'), awards: list('AWARDS') };
}

/** The work, counted. Only the commits are a fixed estimate. */
export function work(repo) {
  const read = reader(repo);
  const logs = fs.readdirSync(path.join(repo, 'docs/experiment-log')).filter(f => /^20\d\d-\d\d\.md$/.test(f)).map(f => read(`docs/experiment-log/${f}`));
  const days = new Set();
  for (const text of logs) {
    for (const l of text.match(/^#{2,3} .*$/gm) || []) {
      if (!/\((?:[^)]*\b)?(?:bench|field)\b/.test(l) || /NOT YET RUN/.test(l)) continue;
      const d = l.match(/20\d\d-\d\d-\d\d/);
      if (d) days.add(d[0]);
    }
  }
  const hits = [...read('docs/experiment-log/2026-12.md').matchAll(/^\| .*?\| on \| field 20\d\d-\d\d-\d\d: (\d+) hits/gm)].map(m => +m[1]);
  atLeast(hits.length, 11, 'weapons with field hits');
  const closed = (read('docs/archive/followups-closed.md').match(/^- 20\d\d-\d\d-\d\d \*\*[A-Z]+\d+/gm) || []).length;
  const commands = pyList(read, 'mcp/brx_mcp/protocol.py', 'KNOWN_COMMANDS').match(/_c\([^,]+, (?:True|False)/g) || [];
  return {
    commits: COMMITS,
    tests: countTests(repo),
    days: atLeast(days.size, 20, 'bench and field days'),
    hits: hits.reduce((a, b) => a + b, 0),
    closed: atLeast(closed, 300, 'closed issues'),
    commands: atLeast(commands.length, 30, 'commands'),
    proven: commands.filter(c => c.endsWith('True')).length,
    logWords: atLeast(logs.join(' ').split(/\s+/).length, 100000, 'words in the log'),
  };
}

/** Dated moments, each with a source that must still say so. */
export function milestones(repo) {
  const read = reader(repo);
  return MILESTONES.map(m => {
    for (const s of m.src) checkSource(read, s, m.title);
    return { date: m.date, title: m.title, text: m.text };
  });
}
